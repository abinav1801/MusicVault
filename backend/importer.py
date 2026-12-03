import asyncio
import logging
import math
import os
import random
import re
import shutil
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

import static_ffmpeg
import yt_dlp
from spotify_scraper import SpotifyClient
from telegram import Audio, Bot, Document, Message, Update
from telegram.error import RetryAfter, TelegramError
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from auth import TELEGRAM_CHANNEL_ID, supabase

# Register static-ffmpeg binaries on PATH for non-root containers (e.g., Hugging Face Spaces)
static_ffmpeg.add_paths()

logger = logging.getLogger("music_vault.importer")

TEMP_BASE_DIR = "/tmp" if Path("/tmp").exists() else tempfile.gettempdir()

BATCH_SIZE = 25
BATCH_COOLDOWN_SECONDS = 60
DEFAULT_COVER_URL = (
    "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60"
)

# Process one import request at a time
_import_semaphore = asyncio.Semaphore(1)

SPOTIFY_URL_RE = re.compile(r"https?://open\.spotify\.com/(playlist|track|album)/[A-Za-z0-9]+", re.I)
YOUTUBE_URL_RE = re.compile(
    r"https?://(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)/\S+",
    re.I,
)


@dataclass
class TrackRequest:
    query_or_url: str
    title_hint: Optional[str] = None
    artist_hint: Optional[str] = None
    cover_hint: Optional[str] = None


def chunk_tracks(
    tracks: List[TrackRequest], batch_size: int = BATCH_SIZE
) -> List[List[TrackRequest]]:
    """Split track list into batches of batch_size."""
    if not tracks:
        return []
    return [tracks[i : i + batch_size] for i in range(0, len(tracks), batch_size)]


def upsert_song_to_supabase(
    *,
    title: str,
    artist: str,
    duration: int,
    file_id: str,
    file_unique_id: str,
    cover_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Upsert song metadata into Supabase songs table on conflict file_unique_id."""
    payload = {
        "title": (title or "Unknown Title").strip()[:255],
        "artist": (artist or "Unknown Artist").strip()[:255],
        "duration": max(0, int(duration or 0)),
        "file_id": file_id,
        "file_unique_id": file_unique_id,
        "cover_url": cover_url or DEFAULT_COVER_URL,
    }
    resp = (
        supabase.table("songs")
        .upsert(payload, on_conflict="file_unique_id")
        .execute()
    )
    rows = getattr(resp, "data", None) or []
    return rows[0] if rows else payload


def _get_field(obj: Any, name: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(name, default)
    return getattr(obj, name, default)


def _extract_cover_from_spotify_obj(obj: Any) -> Optional[str]:
    album = _get_field(obj, "album")
    images = _get_field(obj, "images") or _get_field(album, "images") or []
    if isinstance(images, list) and images:
        first = images[0]
        url = _get_field(first, "url")
        if isinstance(url, str) and url:
            return url
        if isinstance(first, str):
            return first
    return _get_field(obj, "cover_url") or _get_field(obj, "thumbnail")


def _extract_artists_from_spotify_obj(obj: Any) -> str:
    artists = _get_field(obj, "artists")
    if isinstance(artists, list) and artists:
        names = [
            (_get_field(a, "name") or (a if isinstance(a, str) else "")).strip()
            for a in artists
        ]
        joined = ", ".join(n for n in names if n)
        if joined:
            return joined
    single_artist = _get_field(obj, "artist")
    if isinstance(single_artist, str) and single_artist.strip():
        return single_artist.strip()
    return "Unknown Artist"


def _scrape_spotify_sync(url: str) -> List[TrackRequest]:
    """Scrape full public Spotify playlist/album/track metadata using spotify_scraper."""
    client = SpotifyClient()
    try:
        lower = url.lower()
        if "/playlist/" in lower:
            info = client.get_playlist(url)
            raw_tracks = _get_field(info, "tracks") or []
            playlist_cover = _extract_cover_from_spotify_obj(info)
            results: List[TrackRequest] = []
            for item in raw_tracks:
                track_obj = _get_field(item, "track") or item
                title = (_get_field(track_obj, "name") or _get_field(track_obj, "title") or "").strip()
                if not title:
                    continue
                artist = _extract_artists_from_spotify_obj(track_obj)
                cover = _extract_cover_from_spotify_obj(track_obj) or playlist_cover
                results.append(
                    TrackRequest(
                        query_or_url=f"ytsearch1:{artist} - {title}",
                        title_hint=title,
                        artist_hint=artist,
                        cover_hint=cover,
                    )
                )
            return results

        if "/album/" in lower:
            info = client.get_album(url)
            raw_tracks = _get_field(info, "tracks") or []
            album_cover = _extract_cover_from_spotify_obj(info)
            album_artist = _extract_artists_from_spotify_obj(info)
            results = []
            for track_obj in raw_tracks:
                title = (_get_field(track_obj, "name") or _get_field(track_obj, "title") or "").strip()
                if not title:
                    continue
                artist = _extract_artists_from_spotify_obj(track_obj)
                if artist == "Unknown Artist":
                    artist = album_artist
                results.append(
                    TrackRequest(
                        query_or_url=f"ytsearch1:{artist} - {title}",
                        title_hint=title,
                        artist_hint=artist,
                        cover_hint=_extract_cover_from_spotify_obj(track_obj) or album_cover,
                    )
                )
            return results

        # Single Spotify track
        info = client.get_track(url)
        title = (_get_field(info, "name") or _get_field(info, "title") or "").strip()
        if not title:
            return []
        artist = _extract_artists_from_spotify_obj(info)
        return [
            TrackRequest(
                query_or_url=f"ytsearch1:{artist} - {title}",
                title_hint=title,
                artist_hint=artist,
                cover_hint=_extract_cover_from_spotify_obj(info),
            )
        ]
    finally:
        try:
            client.close()
        except Exception:
            pass


def _expand_youtube_sync(url: str) -> List[TrackRequest]:
    """Expand a full YouTube video or playlist URL without truncating tracks."""
    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "cachedir": False,
        "extract_flat": "in_playlist",
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)

    if not info:
        return []

    if info.get("_type") == "playlist" and info.get("entries"):
        tracks: List[TrackRequest] = []
        for entry in list(info["entries"]):
            if not entry:
                continue
            entry_url = entry.get("webpage_url") or entry.get("url")
            if entry_url and not str(entry_url).startswith("http"):
                entry_url = f"https://www.youtube.com/watch?v={entry_url}"
            if not entry_url:
                continue
            tracks.append(
                TrackRequest(
                    query_or_url=entry_url,
                    title_hint=entry.get("title"),
                    artist_hint=entry.get("uploader") or entry.get("channel"),
                    cover_hint=entry.get("thumbnail"),
                )
            )
        return tracks

    return [
        TrackRequest(
            query_or_url=info.get("webpage_url") or url,
            title_hint=info.get("title"),
            artist_hint=info.get("artist") or info.get("uploader") or info.get("channel"),
            cover_hint=info.get("thumbnail"),
        )
    ]


def parse_import_request_sync(text: str) -> List[TrackRequest]:
    """Parse Spotify URL, YouTube URL, or plain-text song names (one per line)."""
    cleaned = (text or "").strip()
    if not cleaned:
        return []

    spotify_match = SPOTIFY_URL_RE.search(cleaned)
    if spotify_match and "\n" not in cleaned:
        return _scrape_spotify_sync(spotify_match.group(0))

    youtube_match = YOUTUBE_URL_RE.search(cleaned)
    if youtube_match and "\n" not in cleaned:
        return _expand_youtube_sync(youtube_match.group(0))

    requests: List[TrackRequest] = []
    for raw_line in cleaned.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if SPOTIFY_URL_RE.match(line):
            requests.extend(_scrape_spotify_sync(line))
        elif YOUTUBE_URL_RE.match(line):
            requests.extend(_expand_youtube_sync(line))
        else:
            requests.append(TrackRequest(query_or_url=f"ytsearch1:{line}", title_hint=line))

    return requests


def _find_ffmpeg_location() -> Optional[str]:
    found = shutil.which("ffmpeg")
    if found:
        return str(Path(found).parent)
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        winget_dir = Path(local_app_data) / "Microsoft" / "WinGet" / "Packages"
        if winget_dir.exists():
            for exe in winget_dir.glob("Gyan.FFmpeg*/**/bin/ffmpeg.exe"):
                return str(exe.parent)
    return None


def _download_mp3_sync(track: TrackRequest, temp_dir: str) -> Dict[str, Any]:
    """Download audio via yt-dlp as a 192kbps MP3 strictly inside temp_dir (/tmp)."""
    outtmpl = str(Path(temp_dir) / "%(id)s.%(ext)s")
    ydl_opts: Dict[str, Any] = {
        "format": "bestaudio/best",
        "outtmpl": outtmpl,
        "paths": {"home": temp_dir, "temp": temp_dir},
        "cachedir": False,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "default_search": "ytsearch1",
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ],
    }
    ffmpeg_loc = _find_ffmpeg_location()
    if ffmpeg_loc:
        ydl_opts["ffmpeg_location"] = ffmpeg_loc

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(track.query_or_url, download=True)

    if not info:
        raise RuntimeError(f"No results found for {track.query_or_url}")

    if "entries" in info and info["entries"]:
        info = info["entries"][0]

    video_id = info.get("id")
    mp3_path = Path(temp_dir) / f"{video_id}.mp3"
    if not mp3_path.exists():
        # Fallback: locate any .mp3 generated in temp_dir
        mp3_files = list(Path(temp_dir).glob("*.mp3"))
        if not mp3_files:
            raise FileNotFoundError("MP3 output file was not produced by yt-dlp/ffmpeg")
        mp3_path = mp3_files[0]

    raw_title = track.title_hint or info.get("track") or info.get("title") or "Unknown Title"
    raw_artist = (
        track.artist_hint
        or info.get("artist")
        or info.get("creator")
        or info.get("uploader")
        or "Unknown Artist"
    )
    duration = int(info.get("duration") or 0)
    cover_url = track.cover_hint or info.get("thumbnail") or DEFAULT_COVER_URL

    return {
        "mp3_path": str(mp3_path),
        "title": str(raw_title).strip(),
        "artist": str(raw_artist).strip(),
        "duration": duration,
        "cover_url": cover_url,
    }


async def _send_audio_with_retry(
    bot: Bot,
    *,
    mp3_path: str,
    title: str,
    artist: str,
    duration: int,
) -> Message:
    """Upload MP3 to TELEGRAM_CHANNEL_ID, retrying cleanly on Telegram RetryAfter."""
    while True:
        try:
            with open(mp3_path, "rb") as audio_file:
                return await bot.send_audio(
                    chat_id=TELEGRAM_CHANNEL_ID,
                    audio=audio_file,
                    title=title,
                    performer=artist,
                    duration=duration if duration > 0 else None,
                    read_timeout=120,
                    write_timeout=120,
                    connect_timeout=30,
                )
        except RetryAfter as err:
            wait_sec = float(err.retry_after) + 2.0
            logger.warning("Telegram RetryAfter hit; sleeping %.1fs before retry", wait_sec)
            await asyncio.sleep(wait_sec)


def extract_audio_from_message(msg: Message) -> Optional[Dict[str, Any]]:
    """Extract Telegram audio/document metadata from a channel post or message."""
    media: Audio | Document | None = msg.audio or msg.document
    if not media:
        return None

    if isinstance(media, Document):
        mime = (media.mime_type or "").lower()
        if not mime.startswith("audio/"):
            return None
        file_name = Path(media.file_name or "Unknown Track").stem
        title = file_name
        artist = "Unknown Artist"
        duration = 0
    else:
        raw_name = Path(media.file_name or "").stem
        title = media.title or raw_name or "Unknown Track"
        artist = media.performer or "Unknown Artist"
        duration = int(media.duration or 0)

    return {
        "file_id": media.file_id,
        "file_unique_id": media.file_unique_id,
        "title": title,
        "artist": artist,
        "duration": duration,
        "cover_url": DEFAULT_COVER_URL,
    }


async def _safe_edit_status(status_msg: Optional[Message], text: str) -> None:
    if not status_msg:
        return
    try:
        await status_msg.edit_text(text)
    except TelegramError:
        pass


async def run_batched_import(
    bot: Bot,
    tracks: List[TrackRequest],
    status_msg: Optional[Message] = None,
) -> Dict[str, Any]:
    """Process tracks in batches of 25 with per-track random delay and 60s batch cooldown."""
    batches = chunk_tracks(tracks, BATCH_SIZE)
    total_tracks = len(tracks)
    total_batches = len(batches)
    succeeded = 0
    failed: List[str] = []

    async with _import_semaphore:
        logger.info(
            "Starting batched import: %d track(s) across %d batch(es)",
            total_tracks,
            total_batches,
        )
        await _safe_edit_status(
            status_msg,
            f"Found {total_tracks} track(s) across {total_batches} batch(es). Starting import...",
        )

        processed_count = 0
        for batch_idx, batch in enumerate(batches, start=1):
            batch_len = len(batch)
            for item_idx, track in enumerate(batch, start=1):
                processed_count += 1
                label = track.title_hint or track.query_or_url

                await _safe_edit_status(
                    status_msg,
                    f"[Batch {batch_idx}/{total_batches} • {processed_count}/{total_tracks}] "
                    f"Downloading: {label}...",
                )

                try:
                    with tempfile.TemporaryDirectory(dir=TEMP_BASE_DIR) as tmp_dir:
                        downloaded = await asyncio.to_thread(_download_mp3_sync, track, tmp_dir)
                        mp3_path = downloaded["mp3_path"]

                        try:
                            await _safe_edit_status(
                                status_msg,
                                f"[Batch {batch_idx}/{total_batches} • {processed_count}/{total_tracks}] "
                                f"Uploading: {downloaded['title']}...",
                            )

                            sent_msg = await _send_audio_with_retry(
                                bot,
                                mp3_path=mp3_path,
                                title=downloaded["title"],
                                artist=downloaded["artist"],
                                duration=downloaded["duration"],
                            )
                        finally:
                            if os.path.exists(mp3_path):
                                os.remove(mp3_path)

                        audio_meta = extract_audio_from_message(sent_msg)
                        if not audio_meta:
                            raise RuntimeError("Uploaded message did not return audio file_id")

                        await asyncio.to_thread(
                            upsert_song_to_supabase,
                            title=downloaded["title"],
                            artist=downloaded["artist"],
                            duration=downloaded["duration"],
                            file_id=audio_meta["file_id"],
                            file_unique_id=audio_meta["file_unique_id"],
                            cover_url=downloaded["cover_url"],
                        )
                        succeeded += 1
                except Exception as exc:
                    logger.exception("Failed importing track %s", label)
                    failed.append(f"{label}: {exc}")

                # Small random delay between tracks within the batch
                if item_idx < batch_len:
                    await asyncio.sleep(random.uniform(4, 8))

            # 60-second cooldown after each batch when more batches remain
            if batch_idx < total_batches:
                cooldown_msg = (
                    f"Batch {batch_idx}/{total_batches} complete — cooling down for 60 seconds"
                )
                logger.info(cooldown_msg)
                await _safe_edit_status(status_msg, cooldown_msg)
                await asyncio.sleep(BATCH_COOLDOWN_SECONDS)

        summary = f"Import complete: {succeeded}/{total_tracks} track(s) added to Music Vault."
        if failed:
            preview_errors = "\n".join(failed[:5])
            summary += f"\n\nFailed ({len(failed)}):\n{preview_errors}"

        await _safe_edit_status(status_msg, summary)
        logger.info("Batched import finished: %d/%d succeeded", succeeded, total_tracks)

    return {
        "total_tracks": total_tracks,
        "total_batches": total_batches,
        "succeeded": succeeded,
        "failed": failed,
        "summary": summary,
    }


async def handle_start_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.effective_message:
        return
    await update.effective_message.reply_text(
        "Music Vault Importer Ready!\n\n"
        "Send me:\n"
        "- A public Spotify playlist/track URL (open.spotify.com/...)\n"
        "- A YouTube video or playlist URL\n"
        "- Song names (one per line)\n\n"
        f"Large playlists are processed in batches of {BATCH_SIZE} with a 60s cooldown."
    )


async def handle_private_import_request(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    message = update.effective_message
    if not message or not message.text:
        return

    if _import_semaphore.locked():
        await message.reply_text("Another import is running. Your request is queued...")

    status_msg = await message.reply_text("Parsing your request...")
    try:
        tracks = await asyncio.to_thread(parse_import_request_sync, message.text)
    except Exception as exc:
        logger.exception("Failed to parse request")
        await _safe_edit_status(status_msg, f"Could not parse request: {exc}")
        return

    if not tracks:
        await _safe_edit_status(
            status_msg,
            "No playable tracks found. Send a Spotify playlist URL, YouTube URL, or song name(s).",
        )
        return

    total_batches = math.ceil(len(tracks) / BATCH_SIZE)
    logger.info("Queued Telegram import: %d tracks, %d batches", len(tracks), total_batches)
    await run_batched_import(context.bot, tracks, status_msg=status_msg)


def register_importer_handlers(application: Application) -> None:
    """Register private-message song/playlist importer handlers on the Telegram app."""
    application.add_handler(
        CommandHandler("start", handle_start_command, filters=filters.ChatType.PRIVATE)
    )
    application.add_handler(
        CommandHandler("help", handle_start_command, filters=filters.ChatType.PRIVATE)
    )
    application.add_handler(
        MessageHandler(
            filters.ChatType.PRIVATE & filters.TEXT & ~filters.COMMAND,
            handle_private_import_request,
        )
    )
