import asyncio
import logging
import math
import os
import random
import re
import shutil
import subprocess
import tempfile
import urllib.parse
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from curl_cffi import requests as curl_requests
import httpx
import mutagen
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

ALLOWED_EXTRACTORS = [
    "soundcloud",
    "soundcloud:search",
    "Bandcamp",
    "Audius",
    "audiomack",
    "archive.org",
    "Mixcloud",
    "generic",
]
AUDIUS_SEARCH_URL = "https://api.audius.co/v1/tracks/search"
AUDIUS_STREAM_URL = "https://api.audius.co/v1/tracks/{track_id}/stream"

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
    """Raised when a matched track exceeds MAX_TRACK_DURATION_SECONDS."""


class YouTubeDisabledError(ValueError):
    """Raised when a user supplies a YouTube link while YouTube extraction is disabled."""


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
SUPPORTED_AUDIO_URL_RE = re.compile(
    r"https?://(?:[^\s/]+\.)?(?:"
    r"soundcloud\.com|bandcamp\.com|audius\.co|audiomack\.com|archive\.org|mixcloud\.com"
    r")/\S+",
    re.I,
)
DIRECT_HTTP_URL_RE = re.compile(r"^https?://\S+$", re.I)
DIRECT_AUDIO_EXTENSIONS = {".mp3", ".m4a", ".flac", ".ogg", ".wav"}
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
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
_SITE_WATERMARK_RE = re.compile(
    r"\s*[\(\[]\s*(?:[^)\]]*\.(?:com|net|org|in|dev|cc|io|me|info|biz|co(?:\.[a-z]{2})?)"
    r"|koshalworld|masstamilan|pagalworld|pagalnew|djpunjab|mr-jatt)[^)\]]*[\)\]]",
    re.IGNORECASE,
)
_FROM_SUFFIX_RE = re.compile(
    r"\s*(?:\(\s*from\s+[^)]*\)|\[\s*from\s+[^\]]*\]|-\s*from\s+[\"']?.*$)",
    re.IGNORECASE,
)
_YT_ID_RE = re.compile(r"(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})")


def _is_unknown_artist(artist: Optional[str]) -> bool:
    cleaned = (artist or "").strip().lower()
    return not cleaned or cleaned == "unknown artist"


def _clean_search_text(text: str) -> str:
    cleaned = _FROM_SUFFIX_RE.sub("", text or "")
    cleaned = _SUFFIX_NOISE_RE.sub("", cleaned)
    return " ".join(cleaned.split()).strip()


def build_search_query(title: str, artist: Optional[str] = None) -> str:
    """Build a clean search query without '(From ...)' suffixes or 'Unknown Artist'."""
    clean_title = _clean_search_text(title) or (title or "").strip()
    if not _is_unknown_artist(artist):
        clean_artist = _clean_search_text(artist or "")
        if clean_artist:
            return f"{clean_title} {clean_artist}".strip()
    return clean_title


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


def is_duplicate_track(title: str, artist: str) -> bool:
    """Check Supabase songs table for an existing track matching normalized (title, artist)."""
    return (
        find_existing_song_sync(
            TrackRequest(query_or_url="", title_hint=title, artist_hint=artist)
        )
        is not None
    )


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
    if isinstance(images, (list, tuple)) and images:
        first = images[0]
        url = _get_field(first, "url")
        if isinstance(url, str) and url:
            return url
        if isinstance(first, str):
            return first
    return _get_field(obj, "cover_url") or _get_field(obj, "thumbnail")


def _extract_artists_from_spotify_obj(obj: Any) -> str:
    artists = _get_field(obj, "artists")
    if isinstance(artists, (list, tuple)) and artists:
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
    album = _get_field(obj, "album")
    album_artists = _get_field(album, "artists")
    if isinstance(album_artists, (list, tuple)) and album_artists:
        names = [
            (_get_field(a, "name") or (a if isinstance(a, str) else "")).strip()
            for a in album_artists
        ]
        joined = ", ".join(n for n in names if n)
        if joined:
            return joined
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
                        query_or_url=f"scsearch5:{build_search_query(title, artist)}",
                        title_hint=title,
                        artist_hint=artist,
                        cover_hint=cover,
                        exact_metadata=not _is_unknown_artist(artist),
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
                        query_or_url=f"scsearch5:{build_search_query(title, artist)}",
                        title_hint=title,
                        artist_hint=artist,
                        cover_hint=_extract_cover_from_spotify_obj(track_obj) or album_cover,
                        exact_metadata=not _is_unknown_artist(artist),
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
                query_or_url=f"scsearch5:{build_search_query(title, artist)}",
                title_hint=title,
                artist_hint=artist,
                cover_hint=_extract_cover_from_spotify_obj(info),
                exact_metadata=not _is_unknown_artist(artist),
            )
        ]
    finally:
        try:
            client.close()
        except Exception:
            pass


def _expand_audio_url_sync(url: str) -> List[TrackRequest]:
    """Expand a supported non-YouTube audio URL or playlist (SoundCloud, Bandcamp, Audius, etc.)."""
    if YOUTUBE_URL_RE.search(url):
        raise YouTubeDisabledError(
            "YouTube extraction is disabled on the cloud server. "
            "Please send a Spotify link, SoundCloud/Bandcamp/Audius/archive.org link, "
            "direct .mp3/.m4a URL, or song name(s)."
        )

    ydl_opts: Dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "cachedir": False,
        "extract_flat": "in_playlist",
        "allowed_extractors": ALLOWED_EXTRACTORS,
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

    parsed_title, parsed_artist = parse_artist_and_title(
        info.get("title") or "",
        info.get("artist"),
        info.get("uploader") or info.get("channel"),
    )
    return [
        TrackRequest(
            query_or_url=info.get("webpage_url") or url,
            title_hint=parsed_title,
            artist_hint=parsed_artist,
            cover_hint=info.get("thumbnail"),
        )
    ]


def parse_import_request_sync(text: str) -> List[TrackRequest]:
    """Parse Spotify URL, supported non-YouTube audio URL, or plain-text song names."""
    cleaned = (text or "").strip()
    if not cleaned:
        return []

    if YOUTUBE_URL_RE.search(cleaned):
        raise YouTubeDisabledError(
            "YouTube extraction is disabled on the cloud server. "
            "Please send a Spotify link, SoundCloud/Bandcamp/Audius/archive.org link, "
            "direct .mp3/.m4a URL, or song name(s)."
        )

    spotify_match = SPOTIFY_URL_RE.search(cleaned)
    if spotify_match and "\n" not in cleaned:
        return _scrape_spotify_sync(spotify_match.group(0))

    audio_url_match = SUPPORTED_AUDIO_URL_RE.search(cleaned)
    if audio_url_match and "\n" not in cleaned:
        return _expand_audio_url_sync(audio_url_match.group(0))

    requests: List[TrackRequest] = []
    for raw_line in cleaned.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if YOUTUBE_URL_RE.search(line):
            raise YouTubeDisabledError(
                "YouTube extraction is disabled on the cloud server."
            )
        if SPOTIFY_URL_RE.match(line):
            requests.extend(_scrape_spotify_sync(line))
        elif SUPPORTED_AUDIO_URL_RE.match(line):
            requests.extend(_expand_audio_url_sync(line))
        else:
            parsed_title, parsed_artist = parse_artist_and_title(line)
            if not _is_unknown_artist(parsed_artist):
                requests.append(
                    TrackRequest(
                        query_or_url=f"scsearch5:{build_search_query(parsed_title, parsed_artist)}",
                        title_hint=parsed_title,
                        artist_hint=parsed_artist,
                    )
                )
            else:
                requests.append(
                    TrackRequest(
                        query_or_url=f"scsearch5:{build_search_query(line)}",
                        title_hint=line,
                    )
                )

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


def _download_from_audius_sync(
    title: str,
    artist: str,
    temp_dir: str,
    *,
    cover_hint: Optional[str] = None,
    ffmpeg_loc: Optional[str] = None,
) -> Dict[str, Any]:
    """Fallback: search Audius public API and download its /stream MP3."""
    search_query = build_search_query(title, artist)
    if not search_query:
        raise RuntimeError("Empty Audius search query")

    with httpx.Client(timeout=20.0, follow_redirects=True) as client:
        resp = client.get(
            AUDIUS_SEARCH_URL,
            params={"query": search_query, "app_name": "MusicVault"},
        )
        resp.raise_for_status()
        items = (resp.json() or {}).get("data") or []
        if not items:
            raise RuntimeError(f"No Audius match found for '{search_query}'")

        chosen = items[0]
        track_id = chosen.get("id")
        if not track_id:
            raise RuntimeError("Audius result missing track id")

        duration = int(chosen.get("duration") or 0)
        if duration > MAX_TRACK_DURATION_SECONDS:
            raise OversizedTrackError(
                f"Audius track duration {duration}s exceeds {MAX_TRACK_DURATION_SECONDS}s (12m) limit"
            )

        final_title = title or str(chosen.get("title") or "Unknown Title").strip()
        audius_user = chosen.get("user") or {}
        final_artist = (
            artist
            if artist and artist != "Unknown Artist"
            else str(audius_user.get("name") or "Unknown Artist").strip()
        )
        artwork = chosen.get("artwork") or {}
        cover_url = (
            cover_hint
            or artwork.get("480x480")
            or artwork.get("150x150")
            or DEFAULT_COVER_URL
        )

        stream_url = AUDIUS_STREAM_URL.format(track_id=track_id)
        raw_path = Path(temp_dir) / f"audius_{track_id}.raw"
        mp3_path = Path(temp_dir) / f"audius_{track_id}.mp3"

        with client.stream("GET", stream_url, params={"app_name": "MusicVault"}) as stream_resp:
            stream_resp.raise_for_status()
            with open(raw_path, "wb") as f:
                for chunk in stream_resp.iter_bytes(chunk_size=64 * 1024):
                    if chunk:
                        f.write(chunk)

    ffmpeg_exe = str(Path(ffmpeg_loc) / "ffmpeg") if ffmpeg_loc else (shutil.which("ffmpeg") or "ffmpeg")
    subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-i",
            str(raw_path),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "192k",
            "-metadata",
            f"artist={final_artist}",
            "-metadata",
            f"title={final_title}",
            str(mp3_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if raw_path.exists():
        raw_path.unlink(missing_ok=True)

    return {
        "mp3_path": str(mp3_path),
        "title": final_title,
        "artist": final_artist,
        "duration": duration,
        "cover_url": cover_url,
    }


def _is_drm_entry(entry: Dict[str, Any]) -> bool:
    if entry.get("drm"):
        return True
    formats = entry.get("formats") or []
    if formats and all(isinstance(f, dict) and f.get("has_drm") for f in formats):
        return True
    return False


def _resolve_track_metadata(track: TrackRequest, info: Dict[str, Any]) -> Tuple[str, str]:
    if track.exact_metadata and track.title_hint and not _is_unknown_artist(track.artist_hint):
        return track.title_hint.strip(), (track.artist_hint or "").strip()
    raw_src_title = info.get("track") or info.get("title") or track.title_hint or "Unknown Title"
    raw_src_artist = info.get("artist") or info.get("creator") or track.artist_hint
    uploader = info.get("uploader") or info.get("channel")
    return parse_artist_and_title(
        str(raw_src_title),
        str(raw_src_artist) if raw_src_artist else None,
        str(uploader) if uploader else None,
    )


def _download_mp3_sync(track: TrackRequest, temp_dir: str) -> Dict[str, Any]:
    """Probe duration/metadata, then download via non-YouTube sources (SoundCloud -> Audius fallback)."""
    if YOUTUBE_URL_RE.search(track.query_or_url):
        raise YouTubeDisabledError("YouTube extraction is disabled on the cloud server.")

    ffmpeg_loc = _find_ffmpeg_location()
    is_search_query = track.query_or_url.startswith(("scsearch1:", "scsearch5:"))
    if is_search_query:
        if track.title_hint:
            clean_query = build_search_query(track.title_hint, track.artist_hint)
        else:
            raw_q = re.sub(r"^scsearch\d+:", "", track.query_or_url).strip()
            raw_q = re.sub(r"\bunknown\s+artist\b", "", raw_q, flags=re.IGNORECASE).strip()
            clean_query = build_search_query(raw_q)
        search_target = f"scsearch5:{clean_query}"
    else:
        search_target = track.query_or_url

    probe_opts: Dict[str, Any] = {
        "format": "bestaudio/best",
        "cachedir": False,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "ignoreerrors": True,
        "default_search": "scsearch5",
        "allowed_extractors": ALLOWED_EXTRACTORS,
    }

    candidates: List[Dict[str, Any]] = []
    try:
        with yt_dlp.YoutubeDL(probe_opts) as ydl:
            info = ydl.extract_info(search_target, download=False)
        if info and "entries" in info:
            candidates = [e for e in (info.get("entries") or []) if isinstance(e, dict)]
        elif isinstance(info, dict):
            candidates = [info]
    except Exception as exc:
        logger.info("yt-dlp probe returned no match for '%s' (%s); trying Audius fallback", search_target, exc)
        candidates = []

    saw_oversized = False
    valid_candidates: List[Dict[str, Any]] = []
    for entry in candidates:
        if _is_drm_entry(entry):
            logger.info("Skipping DRM-protected SoundCloud result: %s", entry.get("title") or entry.get("id"))
            continue
        duration = int(entry.get("duration") or 0)
        if duration > MAX_TRACK_DURATION_SECONDS:
            saw_oversized = True
            continue
        valid_candidates.append(entry)

    if candidates and not valid_candidates and saw_oversized:
        raise OversizedTrackError(
            f"All matched tracks exceed {MAX_TRACK_DURATION_SECONDS}s (12m) limit"
        )

    for entry in valid_candidates:
        duration = int(entry.get("duration") or 0)
        final_title, final_artist = _resolve_track_metadata(track, entry)
        target_url = entry.get("webpage_url") or entry.get("url") or search_target
        outtmpl = str(Path(temp_dir) / "%(id)s.%(ext)s")
        ydl_opts: Dict[str, Any] = {
            "format": "bestaudio/best",
            "outtmpl": outtmpl,
            "paths": {"home": temp_dir, "temp": temp_dir},
            "cachedir": False,
            "noplaylist": True,
            "quiet": True,
            "no_warnings": True,
            "default_search": "scsearch5",
            "allowed_extractors": ALLOWED_EXTRACTORS,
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

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                dl_info = ydl.extract_info(target_url, download=True)
        except Exception as exc:
            logger.info("SoundCloud candidate '%s' failed (%s); trying next result", target_url, exc)
            continue

        if dl_info and "entries" in dl_info and dl_info["entries"]:
            dl_info = dl_info["entries"][0]

        video_id = (dl_info or entry).get("id")
        mp3_path = Path(temp_dir) / f"{video_id}.mp3"
        if not mp3_path.exists():
            mp3_files = list(Path(temp_dir).glob("*.mp3"))
            if not mp3_files:
                logger.info("SoundCloud candidate '%s' produced no MP3; trying next result", target_url)
                continue
            mp3_path = mp3_files[0]

        cover_url = track.cover_hint or (dl_info or entry).get("thumbnail") or DEFAULT_COVER_URL
        return {
            "mp3_path": str(mp3_path),
            "title": final_title,
            "artist": final_artist,
            "duration": duration,
            "cover_url": cover_url,
        }

    if is_search_query or track.title_hint:
        fallback_title = track.title_hint or re.sub(r"^scsearch\d+:", "", search_target).strip()
        fallback_artist = "" if _is_unknown_artist(track.artist_hint) else (track.artist_hint or "")
        logger.info("All SoundCloud candidates failed or missing for '%s'; falling back to Audius", search_target)
        return _download_from_audius_sync(
            fallback_title,
            fallback_artist,
            temp_dir,
            cover_hint=track.cover_hint,
            ffmpeg_loc=ffmpeg_loc,
        )

    raise RuntimeError(f"No playable results found for {track.query_or_url}")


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


def _build_browser_headers(url: str) -> Dict[str, str]:
    parsed = urllib.parse.urlparse(url)
    origin = f"{parsed.scheme}://{parsed.netloc}/" if parsed.scheme and parsed.netloc else ""
    headers = {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept": "*/*",
        "Accept-Language": "en-US,en;q=0.9",
    }
    if origin:
        headers["Referer"] = origin
        headers["Origin"] = origin.rstrip("/")
    return headers


def _extract_filename_from_headers(headers: Any, final_url: str, original_url: str) -> str:
    content_disp = (headers.get("content-disposition") if headers else None) or ""
    match_utf8 = re.search(r"filename\*\s*=\s*UTF-8''([^;\r\n]+)", content_disp, re.IGNORECASE)
    if match_utf8:
        return Path(urllib.parse.unquote(match_utf8.group(1).strip().strip('"'))).name
    match_plain = re.search(r'filename\s*=\s*"?([^";\r\n]+)"?', content_disp, re.IGNORECASE)
    if match_plain:
        return Path(match_plain.group(1).strip()).name
    final_path = urllib.parse.unquote(
        urllib.parse.urlparse(final_url or original_url).path or ""
    )
    return Path(final_path).name or "download.bin"


def _extract_mutagen_metadata(audio_path: Path) -> Tuple[str, str, int]:
    """Extract (title, artist, duration) with mutagen, falling back to cleaned filename."""
    easy = None
    raw = None
    try:
        easy = mutagen.File(str(audio_path), easy=True)
    except Exception:
        easy = None
    try:
        raw = mutagen.File(str(audio_path))
    except Exception:
        raw = None

    def _first_tag(obj: Any, keys: Tuple[str, ...]) -> Optional[str]:
        if not obj:
            return None
        for key in keys:
            val = obj.get(key)
            if isinstance(val, (list, tuple)) and val:
                text = str(val[0]).strip()
                if text:
                    return text
            elif isinstance(val, str) and val.strip():
                return val.strip()
        return None

    tag_title = _first_tag(easy, ("title",))
    if tag_title:
        tag_title = " ".join(_SITE_WATERMARK_RE.sub("", tag_title).split()).strip() or None
    tag_artist = _first_tag(easy, ("artist", "albumartist", "performer"))

    stem_clean = re.sub(r"[_]+", " ", audio_path.stem)
    stem_clean = " ".join(_SITE_WATERMARK_RE.sub("", stem_clean).split()).strip()
    fallback_title, fallback_artist = parse_artist_and_title(stem_clean)

    final_title = tag_title or fallback_title
    final_artist = (
        strip_topic_suffix(tag_artist)
        if tag_artist and tag_artist.strip().lower() != "unknown artist"
        else fallback_artist
    )

    duration = 0
    info_obj = getattr(raw, "info", None) or getattr(easy, "info", None)
    if info_obj and getattr(info_obj, "length", None):
        duration = int(round(float(info_obj.length)))

    return final_title, final_artist, duration


def _is_valid_audio_file(file_path: Path, content_type: str = "") -> bool:
    ext = file_path.suffix.lower()
    if ext in DIRECT_AUDIO_EXTENSIONS:
        return True
    if content_type.lower().split(";")[0].strip().startswith("audio/"):
        return True
    try:
        return mutagen.File(str(file_path)) is not None
    except Exception:
        return False


def _safe_extract_zip_audio(zip_path: Path, extract_dir: Path) -> List[Path]:
    """Safely extract a ZIP archive (blocking Zip Slip) and return sorted audio files."""
    extract_dir.mkdir(parents=True, exist_ok=True)
    resolved_root = extract_dir.resolve()

    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            member_parts = Path(member.filename).parts
            if any(part == "__MACOSX" or part.startswith("._") for part in member_parts):
                continue
            target_path = (resolved_root / member.filename).resolve()
            if target_path != resolved_root and resolved_root not in target_path.parents:
                raise ValueError(f"Unsafe path in ZIP archive: {member.filename}")
            target_path.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member, "r") as src, open(target_path, "wb") as dst:
                shutil.copyfileobj(src, dst)

    audio_files: List[Path] = []
    for path in extract_dir.rglob("*"):
        if not path.is_file():
            continue
        if any(part == "__MACOSX" or part.startswith("._") for part in path.parts):
            continue
        if path.suffix.lower() in DIRECT_AUDIO_EXTENSIONS:
            audio_files.append(path)

    return sorted(audio_files, key=lambda p: str(p).lower())


def _download_direct_url_sync(url: str, temp_dir: str) -> Tuple[Path, str]:
    """Stream-download a direct HTTP/HTTPS URL into temp_dir, with curl_cffi fallback on 403/503."""
    headers = _build_browser_headers(url)
    fallback_needed = False

    with httpx.Client(timeout=120.0, follow_redirects=True, headers=headers) as client:
        with client.stream("GET", url) as resp:
            if resp.status_code in (403, 503):
                logger.info("httpx got HTTP %d for %s; retrying with curl_cffi", resp.status_code, url)
                fallback_needed = True
            else:
                resp.raise_for_status()
                content_type = resp.headers.get("content-type") or ""
                filename = _extract_filename_from_headers(resp.headers, str(resp.url), url)
                safe_name = Path(filename).name or "download.bin"
                dest_path = Path(temp_dir) / safe_name
                with open(dest_path, "wb") as f:
                    for chunk in resp.iter_bytes(chunk_size=64 * 1024):
                        if chunk:
                            f.write(chunk)
                return dest_path, content_type

    if fallback_needed:
        cffi_headers = {k: v for k, v in headers.items() if k != "User-Agent"}
        cffi_resp = curl_requests.get(
            url,
            impersonate="chrome",
            headers=cffi_headers,
            allow_redirects=True,
            timeout=60,
        )
        cffi_resp.raise_for_status()
        content_type = (cffi_resp.headers.get("content-type") if cffi_resp.headers else None) or ""
        filename = _extract_filename_from_headers(
            cffi_resp.headers, str(getattr(cffi_resp, "url", "") or url), url
        )
        safe_name = Path(filename).name or "download.bin"
        dest_path = Path(temp_dir) / safe_name
        with open(dest_path, "wb") as f:
            f.write(cffi_resp.content)
        return dest_path, content_type

    raise RuntimeError(f"Failed to download {url}")


def _prepare_upload_audio_sync(
    audio_path: Path,
    temp_dir: Path,
    title: str,
    artist: str,
) -> Tuple[Path, bool]:
    """Convert non-MP3/M4A audio to MP3 via ffmpeg; return (upload_path, should_delete_after)."""
    if audio_path.suffix.lower() in {".mp3", ".m4a"}:
        return audio_path, False

    ffmpeg_loc = _find_ffmpeg_location()
    ffmpeg_exe = (
        str(Path(ffmpeg_loc) / "ffmpeg")
        if ffmpeg_loc
        else (shutil.which("ffmpeg") or "ffmpeg")
    )
    out_mp3 = temp_dir / f"converted_{audio_path.stem}.mp3"
    subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-i",
            str(audio_path),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "192k",
            "-metadata",
            f"artist={artist}",
            "-metadata",
            f"title={title}",
            str(out_mp3),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_mp3, True


async def _process_downloaded_archive_or_audio(
    bot: Bot,
    downloaded_path: Path,
    content_type: str,
    temp_root: Path,
    status_msg: Optional[Message] = None,
) -> Dict[str, Any]:
    """Process a downloaded audio file or ZIP archive, upload to Telegram & Supabase, and summarize."""
    succeeded = 0
    skipped_duplicates = 0
    failed: List[str] = []
    total = 0

    ct_clean = content_type.lower().split(";")[0].strip()
    is_zip = zipfile.is_zipfile(downloaded_path) or (
        downloaded_path.suffix.lower() == ".zip"
        or ct_clean in {"application/zip", "application/x-zip-compressed"}
    )

    audio_files: List[Path] = []
    if is_zip:
        if not zipfile.is_zipfile(downloaded_path):
            await _safe_edit_status(
                status_msg,
                "The file did not point to a valid audio file or ZIP archive.",
            )
            return {"total_tracks": 0, "succeeded": 0, "skipped_duplicates": 0, "failed": []}
        extract_dir = temp_root / "extracted"
        audio_files = await asyncio.to_thread(
            _safe_extract_zip_audio, downloaded_path, extract_dir
        )
        if not audio_files:
            await _safe_edit_status(
                status_msg,
                "No supported audio files (.mp3, .m4a, .flac, .ogg, .wav) found in the ZIP archive.",
            )
            return {"total_tracks": 0, "succeeded": 0, "skipped_duplicates": 0, "failed": []}
        total = len(audio_files)
        await _safe_edit_status(
            status_msg,
            f"Found {total} track(s) in archive, uploading...",
        )
    elif _is_valid_audio_file(downloaded_path, content_type):
        audio_files = [downloaded_path]
        total = 1
    else:
        await _safe_edit_status(
            status_msg,
            "The file did not point to a valid audio file or ZIP archive.",
        )
        return {"total_tracks": 0, "succeeded": 0, "skipped_duplicates": 0, "failed": []}

    for idx, audio_path in enumerate(audio_files, start=1):
        try:
            title, artist, duration = await asyncio.to_thread(
                _extract_mutagen_metadata, audio_path
            )

            is_dup = await asyncio.to_thread(is_duplicate_track, title, artist)
            if is_dup:
                logger.info("Skipping duplicate: %s - %s", title, artist)
                skipped_duplicates += 1
                await _safe_edit_status(
                    status_msg,
                    f"[{idx}/{total}] Skipped duplicate: {title} - {artist}",
                )
                continue

            await _safe_edit_status(
                status_msg,
                f"[{idx}/{total}] Uploading: {title} - {artist}...",
            )

            upload_path, should_delete = await asyncio.to_thread(
                _prepare_upload_audio_sync, audio_path, temp_root, title, artist
            )
            try:
                sent_msg = await _send_audio_with_retry(
                    bot,
                    mp3_path=str(upload_path),
                    title=title,
                    artist=artist,
                    duration=duration,
                )
            finally:
                if should_delete and upload_path.exists():
                    upload_path.unlink(missing_ok=True)

            audio_meta = extract_audio_from_message(sent_msg)
            if not audio_meta:
                raise RuntimeError("Uploaded message did not return audio file_id")

            await asyncio.to_thread(
                upsert_song_to_supabase,
                title=title,
                artist=artist,
                duration=duration or audio_meta["duration"],
                file_id=audio_meta["file_id"],
                file_unique_id=audio_meta["file_unique_id"],
                cover_url=DEFAULT_COVER_URL,
            )
            succeeded += 1
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.exception("Failed uploading %s", audio_path.name)
            failed.append(f"{audio_path.name}: {exc}")

        if idx < total:
            await asyncio.sleep(random.uniform(1.5, 2.0))

    summary = f"Uploaded {succeeded}/{total} track(s) to Music Vault"
    if skipped_duplicates:
        summary += f" ({skipped_duplicates} duplicate(s) skipped)"
    summary += "."
    if failed:
        summary += "\n\nFailed:\n" + "\n".join(failed[:5])
    await _safe_edit_status(status_msg, summary)
    return {
        "total_tracks": total,
        "succeeded": succeeded,
        "skipped_duplicates": skipped_duplicates,
        "failed": failed,
        "summary": summary,
    }


async def run_direct_url_import(
    bot: Bot,
    url: str,
    status_msg: Optional[Message] = None,
) -> Dict[str, Any]:
    """Download a direct audio or ZIP URL, upload tracks to Telegram & Supabase, and clean up."""
    temp_dir_obj = tempfile.TemporaryDirectory(prefix="mv_direct_", dir=TEMP_BASE_DIR)
    temp_root = Path(temp_dir_obj.name)

    try:
        async with _import_semaphore:
            await _safe_edit_status(status_msg, "Downloading file from URL...")
            downloaded_path, content_type = await asyncio.to_thread(
                _download_direct_url_sync, url, str(temp_root)
            )
            return await _process_downloaded_archive_or_audio(
                bot, downloaded_path, content_type, temp_root, status_msg=status_msg
            )
    except asyncio.CancelledError:
        logger.info("Direct URL import task cancelled cleanly on shutdown.")
        await _safe_edit_status(status_msg, "Import cancelled due to server shutdown.")
        raise
    except Exception as exc:
        logger.exception("Direct URL import failed for %s", url)
        await _safe_edit_status(status_msg, f"Direct URL import failed: {exc}")
        return {"total_tracks": 0, "succeeded": 0, "failed": [str(exc)]}
    finally:
        temp_dir_obj.cleanup()
        shutil.rmtree(temp_root, ignore_errors=True)


async def run_direct_attachment_import(
    bot: Bot,
    file_id: str,
    file_name: str,
    mime_type: str,
    status_msg: Optional[Message] = None,
) -> Dict[str, Any]:
    """Download a Telegram document/audio attachment, upload tracks to channel & Supabase, and clean up."""
    temp_dir_obj = tempfile.TemporaryDirectory(prefix="mv_attach_", dir=TEMP_BASE_DIR)
    temp_root = Path(temp_dir_obj.name)

    try:
        async with _import_semaphore:
            await _safe_edit_status(status_msg, f"Downloading attachment ({file_name})...")
            safe_name = Path(file_name).name or "attachment.bin"
            dest_path = temp_root / safe_name
            tg_file = await bot.get_file(file_id)
            await tg_file.download_to_drive(custom_path=str(dest_path))
            return await _process_downloaded_archive_or_audio(
                bot, dest_path, mime_type, temp_root, status_msg=status_msg
            )
    except asyncio.CancelledError:
        logger.info("Direct attachment import task cancelled cleanly on shutdown.")
        await _safe_edit_status(status_msg, "Import cancelled due to server shutdown.")
        raise
    except Exception as exc:
        logger.exception("Direct attachment import failed for %s", file_name)
        await _safe_edit_status(status_msg, f"Attachment import failed: {exc}")
        return {"total_tracks": 0, "succeeded": 0, "failed": [str(exc)]}
    finally:
        temp_dir_obj.cleanup()
        shutil.rmtree(temp_root, ignore_errors=True)


async def handle_start_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.effective_message:
        return
    await update.effective_message.reply_text(
        "Music Vault Importer Ready!\n\n"
        "Send me:\n"
        "- A public Spotify playlist/album/track URL (open.spotify.com/...)\n"
        "- A direct HTTP/HTTPS audio link (.mp3, .m4a, .flac, .ogg, .wav) or .zip archive link\n"
        "- A SoundCloud, Bandcamp, Audius, or archive.org URL\n"
        "- Song names (one per line)\n\n"
        "Note: YouTube links are disabled on the cloud server.\n"
        f"Large playlists are processed in batches of {BATCH_SIZE} with a 60s cooldown."
    )


async def handle_private_import_request(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    message = update.effective_message
    if not message or not message.text:
        return

    raw_text = message.text.strip()

    if YOUTUBE_URL_RE.search(raw_text):
        await message.reply_text(
            "YouTube extraction is disabled on the cloud server. "
            "Please send a Spotify link, direct audio/ZIP URL, SoundCloud/Bandcamp/Audius/archive.org link, "
            "or song name(s)."
        )
        return

    if (
        DIRECT_HTTP_URL_RE.match(raw_text)
        and not SPOTIFY_URL_RE.match(raw_text)
        and not SUPPORTED_AUDIO_URL_RE.match(raw_text)
    ):
        if _import_semaphore.locked():
            await message.reply_text("Another import is running. Your request is queued...")
        status_msg = await message.reply_text("Fetching URL...")
        task = asyncio.create_task(run_direct_url_import(context.bot, raw_text, status_msg=status_msg))
        _active_import_tasks.add(task)
        task.add_done_callback(_active_import_tasks.discard)
        await task
        return

    if _import_semaphore.locked():
        await message.reply_text("Another import is running. Your request is queued...")

    status_msg = await message.reply_text("Parsing your request...")
    try:
        tracks = await asyncio.to_thread(parse_import_request_sync, raw_text)
    except YouTubeDisabledError as exc:
        await _safe_edit_status(status_msg, str(exc))
        return
    except Exception as exc:
        logger.exception("Failed to parse request")
        await _safe_edit_status(status_msg, f"Could not parse request: {exc}")
        return

    if not tracks:
        await _safe_edit_status(
            status_msg,
            "No playable tracks found. Send a Spotify URL, direct audio/ZIP URL, "
            "SoundCloud/Bandcamp/Audius/archive.org link, or song name(s).",
        )
        return

    total_batches = math.ceil(len(tracks) / BATCH_SIZE)
    logger.info("Queued Telegram import: %d tracks, %d batches", len(tracks), total_batches)
    task = schedule_import_task(context.bot, tracks, status_msg=status_msg)
    await task


async def handle_private_attachment_request(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    message = update.effective_message
    if not message:
        return

    attachment = message.document or message.audio
    if not attachment:
        return

    mime_type = (getattr(attachment, "mime_type", None) or "").strip()
    default_name = "audio.mp3" if message.audio else "attachment.bin"
    file_name = (getattr(attachment, "file_name", None) or default_name).strip()
    ext = Path(file_name).suffix.lower()

    is_supported = (
        ext in (DIRECT_AUDIO_EXTENSIONS | {".zip"})
        or mime_type.lower().startswith("audio/")
        or mime_type.lower() in {"application/zip", "application/x-zip-compressed"}
    )
    if not is_supported:
        await message.reply_text(
            "Unsupported attachment type. Please send an .mp3, .m4a, .flac, .ogg, .wav, or .zip file."
        )
        return

    if _import_semaphore.locked():
        await message.reply_text("Another import is running. Your request is queued...")

    status_msg = await message.reply_text(f"Processing {file_name}...")
    task = asyncio.create_task(
        run_direct_attachment_import(
            context.bot,
            attachment.file_id,
            file_name,
            mime_type,
            status_msg=status_msg,
        )
    )
    _active_import_tasks.add(task)
    task.add_done_callback(_active_import_tasks.discard)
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
            filters.ChatType.PRIVATE & (filters.Document.ALL | filters.AUDIO),
            handle_private_attachment_request,
        )
    )
    application.add_handler(
        MessageHandler(
            filters.ChatType.PRIVATE & filters.TEXT & ~filters.COMMAND,
            handle_private_import_request,
        )
    )
