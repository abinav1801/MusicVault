import asyncio
import base64
import logging
import math
import os
import random
import re
import shutil
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import yt_dlp
from spotify_scraper import SpotifyClient
from telegram import Audio, Bot, Document, Message, Update
from telegram.error import RetryAfter, TelegramError
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from auth import TELEGRAM_CHANNEL_ID, supabase

logger = logging.getLogger("music_vault.importer")

try:
    import static_ffmpeg

    # Register static-ffmpeg binaries on PATH for non-root containers (e.g., Hugging Face Spaces)
    if not shutil.which("ffmpeg"):
        static_ffmpeg.add_paths()
except Exception as exc:
    logger.warning("static_ffmpeg setup skipped (%s); using system ffmpeg if available", exc)

TEMP_BASE_DIR = "/tmp" if Path("/tmp").exists() else tempfile.gettempdir()
YOUTUBE_COOKIES_PATH = Path(TEMP_BASE_DIR) / "yt_cookies.txt"


def _resolve_youtube_cookiefile() -> Optional[str]:
    """Decode YOUTUBE_COOKIES_B64 (or YOUTUBE_COOKIES) into /tmp/yt_cookies.txt if set."""
    raw_b64 = (os.environ.get("YOUTUBE_COOKIES_B64") or "").strip()
    raw_plain = (os.environ.get("YOUTUBE_COOKIES") or "").strip()

    if not raw_b64 and not raw_plain:
        return None

    try:
        if raw_b64:
            decoded_bytes = base64.b64decode(raw_b64)
            cookie_text = decoded_bytes.decode("utf-8", errors="replace")
        else:
            cookie_text = raw_plain

        if not cookie_text.strip():
            return None

        YOUTUBE_COOKIES_PATH.write_text(cookie_text, encoding="utf-8")
        return str(YOUTUBE_COOKIES_PATH)
    except Exception as exc:
        logger.warning("Failed to decode YouTube cookies env var: %s", exc)
        return None


# Initialize cookies file on startup if configured
_resolve_youtube_cookiefile()

BATCH_SIZE = 25
BATCH_COOLDOWN_SECONDS = 60
MAX_TRACK_DURATION_SECONDS = 720  # 12 minutes
DEFAULT_COVER_URL = (
    "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60"
)

# Process one import request at a time and track active tasks for instant shutdown cancellation
_import_semaphore = asyncio.Semaphore(1)
_active_import_tasks: Set[asyncio.Task[Any]] = set()


class OversizedTrackError(Exception):
    """Raised when a YouTube match exceeds MAX_TRACK_DURATION_SECONDS."""


def strip_topic_suffix(name: Optional[str]) -> str:
    return _TOPIC_SUFFIX_RE.sub("", (name or "")).strip()


def parse_artist_and_title(
    raw_title: str,
    raw_artist: Optional[str] = None,
    uploader: Optional[str] = None,
) -> Tuple[str, str]:
    """Resolve clean (title, artist), parsing 'Artist - Title' when artist is missing."""
    title_clean = (raw_title or "").strip() or "Unknown Title"
    artist_clean = strip_topic_suffix(raw_artist)

    if artist_clean and artist_clean.lower() != "unknown artist":
        return title_clean, artist_clean

    if " - " in title_clean:
        left, right = title_clean.split(" - ", 1)
        parsed_artist = strip_topic_suffix(left)
        parsed_title = right.strip()
        if parsed_artist and parsed_title:
            return parsed_title, parsed_artist

    fallback_artist = strip_topic_suffix(uploader)
    if fallback_artist and fallback_artist.lower() != "unknown artist":
        return title_clean, fallback_artist

    return title_clean, "Unknown Artist"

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
    exact_metadata: bool = False


_SUFFIX_NOISE_RE = re.compile(
    r"\s*[\(\[](?:"
    r"official\s*(?:music\s*)?(?:audio|video|lyric\s*video|visualizer)"
    r"|lyrics?(?:\s*video)?"
    r"|audio|video|visualizer"
    r"|hd|4k|hq|explicit|clean"
    r"|remaster(?:ed)?(?:\s*\d{4})?"
    r")[\)\]]",
    re.IGNORECASE,
)
_TOPIC_SUFFIX_RE = re.compile(r"\s*-\s*topic$", re.IGNORECASE)
_YT_ID_RE = re.compile(r"(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})")


def _clean_text_part(value: str) -> str:
    cleaned = _SUFFIX_NOISE_RE.sub("", value or "")
    cleaned = _TOPIC_SUFFIX_RE.sub("", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip().lower()
    return cleaned


def normalize_track_key(title: str, artist: str) -> Tuple[str, str]:
    """Normalize (title, artist) by lowercasing, trimming, and stripping media suffixes."""
    return (_clean_text_part(title), _clean_text_part(artist))


def _extract_source_id(query_or_url: str) -> Optional[str]:
    if not query_or_url:
        return None
    yt_match = _YT_ID_RE.search(query_or_url)
    if yt_match:
        return yt_match.group(1)
    sp_match = SPOTIFY_URL_RE.search(query_or_url)
    if sp_match:
        return sp_match.group(0).rstrip("/").split("/")[-1]
    return None


def find_existing_song_sync(track: TrackRequest) -> Optional[Dict[str, Any]]:
    """Query Supabase songs table for an existing track matching normalized (title, artist) or source ID/URL."""
    resp = supabase.table("songs").select("*").execute()
    rows = getattr(resp, "data", None) or []
    if not rows:
        return None

    source_id = _extract_source_id(track.query_or_url)
    raw_url = track.query_or_url.strip() if track.query_or_url.startswith("http") else None

    title_hint = (track.title_hint or "").strip()
    artist_hint = (track.artist_hint or "").strip()
    norm_title, norm_artist = normalize_track_key(title_hint, artist_hint)

    # Support plain-text "Artist - Title" or "Title - Artist" queries when artist_hint is absent
    dash_pair_a: Optional[Tuple[str, str]] = None
    dash_pair_b: Optional[Tuple[str, str]] = None
    if title_hint and not artist_hint and " - " in title_hint:
        left, right = title_hint.split(" - ", 1)
        dash_pair_a = normalize_track_key(right, left)
        dash_pair_b = normalize_track_key(left, right)

    for row in rows:
        if source_id and (
            row.get("source_id") == source_id
            or row.get("telegram_file_id") == source_id
            or row.get("file_unique_id") == source_id
        ):
            return row
        if raw_url and row.get("source_url") == raw_url:
            return row

        row_key = normalize_track_key(str(row.get("title") or ""), str(row.get("artist") or ""))
        if norm_title and norm_artist:
            if row_key == (norm_title, norm_artist):
                return row
        elif norm_title:
            if row_key[0] == norm_title:
                return row
            if dash_pair_a and row_key == dash_pair_a:
                return row
            if dash_pair_b and row_key == dash_pair_b:
                return row

    return None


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
                        exact_metadata=True,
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
                        exact_metadata=True,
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
                exact_metadata=True,
            )
        ]
    finally:
        try:
            client.close()
        except Exception:
            pass


def _expand_youtube_sync(url: str) -> List[TrackRequest]:
    """Expand a full YouTube video or playlist URL without truncating tracks."""
    ydl_opts: Dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "cachedir": False,
        "extract_flat": "in_playlist",
    }
    cookie_file = _resolve_youtube_cookiefile()
    if cookie_file:
        ydl_opts["cookiefile"] = cookie_file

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
            entry_title, entry_artist = parse_artist_and_title(
                entry.get("title") or "",
                entry.get("artist"),
                entry.get("uploader") or entry.get("channel"),
            )
            tracks.append(
                TrackRequest(
                    query_or_url=entry_url,
                    title_hint=entry_title,
                    artist_hint=entry_artist,
                    cover_hint=entry.get("thumbnail"),
                )
            )
        return tracks

    yt_title, yt_artist = parse_artist_and_title(
        info.get("title") or "",
        info.get("artist"),
        info.get("uploader") or info.get("channel"),
    )
    return [
        TrackRequest(
            query_or_url=info.get("webpage_url") or url,
            title_hint=yt_title,
            artist_hint=yt_artist,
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
    """Probe duration/metadata, then download as a 192kbps MP3 strictly inside temp_dir (/tmp)."""
    ffmpeg_loc = _find_ffmpeg_location()
    cookie_file = _resolve_youtube_cookiefile()
    probe_opts: Dict[str, Any] = {
        "format": "bestaudio/best",
        "cachedir": False,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "default_search": "ytsearch1",
    }
    if cookie_file:
        probe_opts["cookiefile"] = cookie_file

    with yt_dlp.YoutubeDL(probe_opts) as ydl:
        info = ydl.extract_info(track.query_or_url, download=False)

    if not info:
        raise RuntimeError(f"No results found for {track.query_or_url}")

    if "entries" in info and info["entries"]:
        info = info["entries"][0]

    duration = int(info.get("duration") or 0)
    if duration > MAX_TRACK_DURATION_SECONDS:
        raise OversizedTrackError(
            f"Track duration {duration}s exceeds {MAX_TRACK_DURATION_SECONDS}s (12m) limit"
        )

    if track.exact_metadata and track.title_hint and track.artist_hint:
        final_title = track.title_hint.strip()
        final_artist = track.artist_hint.strip()
    else:
        raw_yt_title = info.get("track") or info.get("title") or track.title_hint or "Unknown Title"
        raw_yt_artist = info.get("artist") or info.get("creator") or track.artist_hint
        uploader = info.get("uploader") or info.get("channel")
        final_title, final_artist = parse_artist_and_title(
            str(raw_yt_title),
            str(raw_yt_artist) if raw_yt_artist else None,
            str(uploader) if uploader else None,
        )

    target_url = info.get("webpage_url") or track.query_or_url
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
        "postprocessor_args": {
            "extractaudio": [
                "-metadata",
                f"artist={final_artist}",
                "-metadata",
                f"title={final_title}",
            ]
        },
    }
    if ffmpeg_loc:
        ydl_opts["ffmpeg_location"] = ffmpeg_loc
    if cookie_file:
        ydl_opts["cookiefile"] = cookie_file

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        dl_info = ydl.extract_info(target_url, download=True)

    if dl_info and "entries" in dl_info and dl_info["entries"]:
        dl_info = dl_info["entries"][0]

    video_id = (dl_info or info).get("id")
    mp3_path = Path(temp_dir) / f"{video_id}.mp3"
    if not mp3_path.exists():
        # Fallback: locate any .mp3 generated in temp_dir
        mp3_files = list(Path(temp_dir).glob("*.mp3"))
        if not mp3_files:
            raise FileNotFoundError("MP3 output file was not produced by yt-dlp/ffmpeg")
        mp3_path = mp3_files[0]

    cover_url = track.cover_hint or (dl_info or info).get("thumbnail") or DEFAULT_COVER_URL

    return {
        "mp3_path": str(mp3_path),
        "title": final_title,
        "artist": final_artist,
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
        file_stem = Path(media.file_name or "Unknown Track").stem
        title, artist = parse_artist_and_title(file_stem)
        duration = 0
    else:
        raw_name = Path(media.file_name or "").stem
        raw_title = media.title or raw_name or "Unknown Track"
        title, artist = parse_artist_and_title(raw_title, media.performer)
        if artist == "Unknown Artist" and raw_name and raw_name != raw_title:
            parsed_title, parsed_artist = parse_artist_and_title(raw_name, media.performer)
            if parsed_artist != "Unknown Artist":
                artist = parsed_artist
                if not media.title:
                    title = parsed_title
        duration = int(media.duration or 0)

    return {
        "file_id": media.file_id,
        "file_unique_id": media.file_unique_id,
        "title": title,
        "artist": artist,
        "duration": duration,
        "cover_url": DEFAULT_COVER_URL,
        "message_id": msg.message_id,
    }


async def _safe_edit_status(status_msg: Optional[Message], text: str) -> None:
    if not status_msg:
        return
    try:
        await status_msg.edit_text(text)
    except TelegramError:
        pass


def schedule_import_task(
    bot: Bot,
    tracks: List[TrackRequest],
    status_msg: Optional[Message] = None,
) -> asyncio.Task[Dict[str, Any]]:
    """Create and track an import asyncio.Task so shutdown cancels it immediately."""
    task = asyncio.create_task(run_batched_import(bot, tracks, status_msg=status_msg))
    _active_import_tasks.add(task)
    task.add_done_callback(_active_import_tasks.discard)
    return task


async def cancel_active_imports() -> None:
    """Cancel all running import tasks immediately on server shutdown."""
    if not _active_import_tasks:
        return
    tasks = list(_active_import_tasks)
    logger.info("Cancelling %d active import task(s) on shutdown...", len(tasks))
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    _active_import_tasks.clear()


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
    skipped_duplicates = 0
    skipped_oversized = 0
    failed: List[str] = []

    try:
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
                    title_display = track.title_hint or track.query_or_url
                    artist_display = track.artist_hint or "Unknown Artist"

                    try:
                        existing = await asyncio.to_thread(find_existing_song_sync, track)
                    except Exception as exc:
                        logger.warning("Pre-download duplicate check failed for %s: %s", label, exc)
                        existing = None

                    if existing:
                        dup_title = existing.get("title") or title_display
                        dup_artist = existing.get("artist") or artist_display
                        logger.info("Skipping duplicate: %s - %s", dup_title, dup_artist)
                        skipped_duplicates += 1
                        await _safe_edit_status(
                            status_msg,
                            f"[Batch {batch_idx}/{total_batches} • {processed_count}/{total_tracks}] "
                            f"Skipping duplicate: {dup_title} - {dup_artist}",
                        )
                        continue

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
                    except OversizedTrackError as exc:
                        logger.info("Skipping oversized track (>12m): %s (%s)", label, exc)
                        skipped_oversized += 1
                        await _safe_edit_status(
                            status_msg,
                            f"[Batch {batch_idx}/{total_batches} • {processed_count}/{total_tracks}] "
                            f"Skipped (>12m): {label}",
                        )
                        continue
                    except asyncio.CancelledError:
                        raise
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

            summary = (
                f"Import complete: {succeeded}/{total_tracks} track(s) added to Music Vault"
                f" ({skipped_duplicates} duplicate(s) skipped, {skipped_oversized} oversized skipped)."
            )
            if failed:
                preview_errors = "\n".join(failed[:5])
                summary += f"\n\nFailed ({len(failed)}):\n{preview_errors}"

            await _safe_edit_status(status_msg, summary)
            logger.info(
                "Batched import finished: %d/%d succeeded, %d duplicate(s) skipped, %d oversized skipped",
                succeeded,
                total_tracks,
                skipped_duplicates,
                skipped_oversized,
            )

        return {
            "total_tracks": total_tracks,
            "total_batches": total_batches,
            "succeeded": succeeded,
            "skipped_duplicates": skipped_duplicates,
            "skipped_oversized": skipped_oversized,
            "failed": failed,
            "summary": summary,
        }
    except asyncio.CancelledError:
        logger.info("Active import task cancelled cleanly on shutdown.")
        await _safe_edit_status(status_msg, "Import cancelled due to server shutdown.")
        raise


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
    task = schedule_import_task(context.bot, tracks, status_msg=status_msg)
    await task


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
