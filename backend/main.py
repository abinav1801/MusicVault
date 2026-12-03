import asyncio
import logging
import re
import time
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

import httpx
from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from telegram import Bot, Update
from telegram.error import TelegramError
from telegram.ext import Application, ContextTypes, MessageHandler, filters

from auth import TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID, supabase, verify_approved_user
from importer import (
    BATCH_SIZE,
    cancel_active_imports,
    chunk_tracks,
    extract_audio_from_message,
    normalize_track_key,
    parse_import_request_sync,
    register_importer_handlers,
    schedule_import_task,
    upsert_song_to_supabase,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("music_vault.api")

# Cache Telegram getFile resolution: file_id -> (file_path, file_size, expires_at)
_FILE_CACHE_TTL = 1800.0
_tg_file_cache: Dict[str, Tuple[str, Optional[int], float]] = {}
_tg_file_cache_lock = asyncio.Lock()

_RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def is_channel_duplicate_sync(
    file_unique_id: str,
    title: str,
    artist: str,
    duration: int,
) -> bool:
    """Check Supabase for an existing track by file_unique_id or normalized (title, artist) + duration (±2s)."""
    resp = (
        supabase.table("songs")
        .select("id, file_unique_id, title, artist, duration")
        .execute()
    )
    rows = getattr(resp, "data", None) or []
    incoming_key = normalize_track_key(title, artist)
    incoming_dur = int(duration or 0)

    for row in rows:
        if file_unique_id and row.get("file_unique_id") == file_unique_id:
            return True

        row_key = normalize_track_key(
            str(row.get("title") or ""), str(row.get("artist") or "")
        )
        if incoming_key[0] and row_key == incoming_key:
            row_dur = int(row.get("duration") or 0)
            if abs(row_dur - incoming_dur) <= 2:
                return True

    return False


async def handle_channel_audio_post(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    """Auto-upsert any non-duplicate audio posted or forwarded into TELEGRAM_CHANNEL_ID."""
    msg = update.channel_post or update.effective_message
    if not msg:
        return

    meta = extract_audio_from_message(msg)
    if not meta:
        return

    try:
        is_dup = await asyncio.to_thread(
            is_channel_duplicate_sync,
            meta["file_unique_id"],
            meta["title"],
            meta["artist"],
            meta["duration"],
        )
        if is_dup:
            logger.info(
                "Skipping duplicate channel audio: %s - %s (%s)",
                meta["title"],
                meta["artist"],
                meta["file_unique_id"],
            )
            return

        await asyncio.to_thread(
            upsert_song_to_supabase,
            title=meta["title"],
            artist=meta["artist"],
            duration=meta["duration"],
            file_id=meta["file_id"],
            file_unique_id=meta["file_unique_id"],
            cover_url=meta["cover_url"],
        )
        logger.info(
            "Auto-upserted channel audio '%s' (%s)",
            meta["title"],
            meta["file_unique_id"],
        )
    except Exception:
        logger.exception("Failed to upsert channel audio into Supabase")


@asynccontextmanager
async def lifespan(app: FastAPI):
    http_client = httpx.AsyncClient(
        timeout=httpx.Timeout(connect=15.0, read=60.0, write=30.0, pool=15.0),
        follow_redirects=True,
    )
    app.state.http_client = http_client

    tg_app: Optional[Application] = None
    if TELEGRAM_BOT_TOKEN:
        tg_app = Application.builder().token(TELEGRAM_BOT_TOKEN).build()
        register_importer_handlers(tg_app)

        if TELEGRAM_CHANNEL_ID:
            tg_app.add_handler(
                MessageHandler(
                    filters.Chat(chat_id=TELEGRAM_CHANNEL_ID)
                    & (filters.AUDIO | filters.Document.AUDIO),
                    handle_channel_audio_post,
                )
            )

        await tg_app.initialize()
        await tg_app.start()
        if tg_app.updater:
            await tg_app.updater.start_polling(allowed_updates=Update.ALL_TYPES)
        logger.info(
            "Telegram bot polling started (channel_id=%s)",
            TELEGRAM_CHANNEL_ID,
        )
    else:
        logger.warning("TELEGRAM_BOT_TOKEN is not set; Telegram polling disabled.")

    app.state.tg_app = tg_app

    try:
        yield
    finally:
        await cancel_active_imports()
        if tg_app:
            try:
                if tg_app.updater and tg_app.updater.running:
                    await tg_app.updater.stop()
                await tg_app.stop()
                await tg_app.shutdown()
            except Exception:
                logger.exception("Error while shutting down Telegram bot")
        await http_client.aclose()


app = FastAPI(title="Music Vault API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length"],
)


@app.get("/")
async def root() -> Dict[str, str]:
    return {"status": "ok", "service": "Music Vault API", "ui": "/ui"}


@app.get("/health")
async def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.get("/tracks")
async def list_tracks(
    q: Optional[str] = Query(default=None, description="Optional title/artist search"),
    _user: Dict[str, Any] = Depends(verify_approved_user),
) -> Dict[str, Any]:
    """Return songs stored in Supabase for approved users."""

    def _query_songs():
        query = supabase.table("songs").select("*").order("created_at", desc=True)
        if q and q.strip():
            term = q.strip()
            query = query.or_(f"title.ilike.%{term}%,artist.ilike.%{term}%")
        resp = query.execute()
        return getattr(resp, "data", None) or []

    tracks = await asyncio.to_thread(_query_songs)
    return {"tracks": tracks, "count": len(tracks)}


class ImportRequest(BaseModel):
    query: Optional[str] = None
    url: Optional[str] = None
    songs: Optional[List[str]] = None


@app.post("/import")
async def import_playlist_or_songs(
    payload: ImportRequest,
    background_tasks: BackgroundTasks,
    _user: Dict[str, Any] = Depends(verify_approved_user),
) -> Dict[str, Any]:
    """Queue a full playlist or song list for non-blocking batched background import."""
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHANNEL_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Telegram bot/channel configuration is missing",
        )

    raw_text = (payload.url or payload.query or "").strip()
    if not raw_text and payload.songs:
        raw_text = "\n".join(s.strip() for s in payload.songs if s and s.strip())

    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide 'url', 'query', or 'songs' to import",
        )

    try:
        tracks = await asyncio.to_thread(parse_import_request_sync, raw_text)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse import request: {exc}",
        ) from exc

    if not tracks:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No playable tracks found in import request",
        )

    batches = chunk_tracks(tracks, BATCH_SIZE)
    total_tracks = len(tracks)
    total_batches = len(batches)

    tg_app: Optional[Application] = getattr(app.state, "tg_app", None)
    bot = tg_app.bot if tg_app is not None else Bot(token=TELEGRAM_BOT_TOKEN)

    async def _run_tracked_import() -> None:
        task = schedule_import_task(bot, tracks)
        await task

    background_tasks.add_task(_run_tracked_import)

    return {
        "status": "queued",
        "total_tracks": total_tracks,
        "total_batches": total_batches,
        "batch_size": BATCH_SIZE,
    }


@app.delete("/songs/unknown-artist")
async def delete_unknown_artist_songs(
    _user: Dict[str, Any] = Depends(verify_approved_user),
) -> Dict[str, Any]:
    """Delete Supabase songs with missing/'Unknown Artist' and remove their Telegram posts if tracked."""

    def _find_unknown_rows() -> List[Dict[str, Any]]:
        resp = supabase.table("songs").select("*").execute()
        rows = getattr(resp, "data", None) or []
        matched: List[Dict[str, Any]] = []
        for row in rows:
            artist_val = (row.get("artist") or "").strip()
            if not artist_val or artist_val.lower() == "unknown artist":
                matched.append(row)
        return matched

    rows_to_delete = await asyncio.to_thread(_find_unknown_rows)
    if not rows_to_delete:
        return {
            "status": "ok",
            "deleted_songs": 0,
            "deleted_telegram_messages": 0,
        }

    tg_app: Optional[Application] = getattr(app.state, "tg_app", None)
    bot: Optional[Bot] = (
        tg_app.bot
        if tg_app is not None
        else (Bot(token=TELEGRAM_BOT_TOKEN) if TELEGRAM_BOT_TOKEN else None)
    )

    deleted_tg_messages = 0
    if bot and TELEGRAM_CHANNEL_ID:
        for row in rows_to_delete:
            msg_id = row.get("message_id")
            if msg_id is None:
                continue
            try:
                await bot.delete_message(
                    chat_id=TELEGRAM_CHANNEL_ID,
                    message_id=int(msg_id),
                )
                deleted_tg_messages += 1
            except TelegramError as exc:
                logger.warning(
                    "Could not delete Telegram message %s: %s", msg_id, exc
                )

    ids_to_delete = [row["id"] for row in rows_to_delete if row.get("id")]

    def _delete_song_rows() -> int:
        if not ids_to_delete:
            return 0
        resp = supabase.table("songs").delete().in_("id", ids_to_delete).execute()
        deleted = getattr(resp, "data", None)
        return len(deleted) if isinstance(deleted, list) else len(ids_to_delete)

    deleted_songs = await asyncio.to_thread(_delete_song_rows)
    logger.info(
        "Deleted %d Unknown Artist song(s) and %d Telegram message(s)",
        deleted_songs,
        deleted_tg_messages,
    )

    return {
        "status": "ok",
        "deleted_songs": deleted_songs,
        "deleted_telegram_messages": deleted_tg_messages,
    }


async def _resolve_telegram_file(
    client: httpx.AsyncClient, file_id: str, *, force_refresh: bool = False
) -> Tuple[str, Optional[int]]:
    """Resolve Telegram file_id to (file_path, file_size) with 30-min cache."""
    if not TELEGRAM_BOT_TOKEN:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TELEGRAM_BOT_TOKEN is not configured",
        )

    now = time.monotonic()
    if not force_refresh:
        async with _tg_file_cache_lock:
            cached = _tg_file_cache.get(file_id)
            if cached and cached[2] > now:
                return cached[0], cached[1]

    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/getFile"
    resp = await client.get(url, params={"file_id": file_id})
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Could not resolve Telegram file_id",
        )

    payload = resp.json()
    result = payload.get("result") if payload.get("ok") else None
    file_path = result.get("file_path") if isinstance(result, dict) else None
    file_size = result.get("file_size") if isinstance(result, dict) else None

    if not file_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Telegram file_path not available",
        )

    async with _tg_file_cache_lock:
        _tg_file_cache[file_id] = (
            file_path,
            int(file_size) if file_size is not None else None,
            time.monotonic() + _FILE_CACHE_TTL,
        )

    return file_path, int(file_size) if file_size is not None else None


def _parse_range_header(
    range_header: str, total_size: Optional[int]
) -> Tuple[int, Optional[int]]:
    """Parse an HTTP Range header into (start_byte, end_byte)."""
    match = _RANGE_RE.match(range_header.strip())
    if not match:
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Malformed Range header",
        )

    start_str, end_str = match.group(1), match.group(2)
    if not start_str and not end_str:
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Empty Range header",
        )

    if start_str == "":
        # Suffix byte range: bytes=-500
        if total_size is None:
            return 0, None
        suffix_len = int(end_str)
        start = max(0, total_size - suffix_len)
        end = total_size - 1
        return start, end

    start = int(start_str)
    end = int(end_str) if end_str else (total_size - 1 if total_size is not None else None)

    if total_size is not None:
        if start >= total_size:
            raise HTTPException(
                status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
                detail="Requested range start exceeds file size",
                headers={"Content-Range": f"bytes */{total_size}"},
            )
        if end is not None and end >= total_size:
            end = total_size - 1

    if end is not None and end < start:
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Requested range end precedes start",
        )

    return start, end


@app.get("/stream/{file_id}")
async def stream_audio(
    file_id: str,
    range_header: Optional[str] = Header(default=None, alias="Range"),
    _user: Dict[str, Any] = Depends(verify_approved_user),
):
    """Stream Telegram audio by file_id with HTTP 206 Partial Content Range support."""
    client: httpx.AsyncClient = app.state.http_client
    file_path, cached_size = await _resolve_telegram_file(client, file_id)
    tg_file_url = f"https://api.telegram.org/file/bot{TELEGRAM_BOT_TOKEN}/{file_path}"

    req_headers: Dict[str, str] = {}
    if range_header:
        start, end = _parse_range_header(range_header, cached_size)
        req_headers["Range"] = (
            f"bytes={start}-{end}" if end is not None else f"bytes={start}-"
        )

    tg_stream_ctx = client.stream("GET", tg_file_url, headers=req_headers)
    tg_resp = await tg_stream_ctx.__aenter__()

    # If cached Telegram file_path expired, refresh getFile once
    if tg_resp.status_code in (400, 404):
        await tg_stream_ctx.__aexit__(None, None, None)
        file_path, cached_size = await _resolve_telegram_file(
            client, file_id, force_refresh=True
        )
        tg_file_url = f"https://api.telegram.org/file/bot{TELEGRAM_BOT_TOKEN}/{file_path}"
        if range_header:
            start, end = _parse_range_header(range_header, cached_size)
            req_headers["Range"] = (
                f"bytes={start}-{end}" if end is not None else f"bytes={start}-"
            )
        tg_stream_ctx = client.stream("GET", tg_file_url, headers=req_headers)
        tg_resp = await tg_stream_ctx.__aenter__()

    if tg_resp.status_code not in (200, 206):
        status_code = tg_resp.status_code
        await tg_stream_ctx.__aexit__(None, None, None)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Telegram file download failed with status {status_code}",
        )

    response_headers: Dict[str, str] = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=1800",
    }
    if "content-length" in tg_resp.headers:
        response_headers["Content-Length"] = tg_resp.headers["content-length"]
    if "content-range" in tg_resp.headers:
        response_headers["Content-Range"] = tg_resp.headers["content-range"]

    media_type = tg_resp.headers.get("content-type") or "audio/mpeg"
    if media_type == "application/octet-stream":
        media_type = "audio/mpeg"

    async def byte_generator() -> AsyncIterator[bytes]:
        try:
            async for chunk in tg_resp.aiter_bytes(chunk_size=64 * 1024):
                yield chunk
        finally:
            await tg_stream_ctx.__aexit__(None, None, None)

    return StreamingResponse(
        byte_generator(),
        status_code=tg_resp.status_code,
        headers=response_headers,
        media_type=media_type,
    )
