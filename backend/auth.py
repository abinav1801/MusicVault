import asyncio
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, Tuple

from dotenv import load_dotenv
from fastapi import Header, HTTPException, status
from supabase import Client, create_client

# Load /backend/.env explicitly
ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)


def normalize_supabase_url(raw_url: str) -> str:
    """Convert a Supabase dashboard URL into the project's API URL if needed."""
    cleaned = (raw_url or "").strip().rstrip("/")
    match = re.match(
        r"^https?://supabase\.com/dashboard/project/([a-z0-9]+)",
        cleaned,
        flags=re.IGNORECASE,
    )
    if match:
        return f"https://{match.group(1)}.supabase.co"
    return cleaned


SUPABASE_URL = normalize_supabase_url(os.getenv("SUPABASE_URL", ""))
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHANNEL_ID = int(os.getenv("TELEGRAM_CHANNEL_ID", "0"))

if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
    raise RuntimeError(
        "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in /backend/.env"
    )

supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

# In-memory TTL cache: token -> (user_id, expires_at_monotonic)
# Caches approved users for 3 minutes so HTTP Range seeking stays instant.
_AUTH_CACHE_TTL_SECONDS = 180.0
_auth_cache: Dict[str, Tuple[str, float]] = {}
_auth_cache_lock = asyncio.Lock()


def _validate_user_and_approval_sync(token: str) -> str:
    """Validate JWT with Supabase Auth and verify profiles.status == 'approved'."""
    try:
        user_resp = supabase.auth.get_user(token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {exc}",
        ) from exc

    user = getattr(user_resp, "user", None)
    if not user or not getattr(user, "id", None):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    user_id = str(user.id)

    try:
        profile_resp = (
            supabase.table("profiles")
            .select("status")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to verify user approval status: {exc}",
        ) from exc

    profile_data = getattr(profile_resp, "data", None)
    if not profile_data or profile_data.get("status") != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is not approved",
        )

    return user_id


async def verify_approved_user(
    authorization: str | None = Header(default=None),
) -> Dict[str, Any]:
    """FastAPI dependency that verifies Bearer JWT and approved profile status."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization Bearer header",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empty Bearer token",
        )

    now = time.monotonic()
    async with _auth_cache_lock:
        cached = _auth_cache.get(token)
        if cached and cached[1] > now:
            return {"user_id": cached[0], "status": "approved"}
        if cached:
            _auth_cache.pop(token, None)

    user_id = await asyncio.to_thread(_validate_user_and_approval_sync, token)

    async with _auth_cache_lock:
        # Opportunistically prune expired entries if cache grows
        if len(_auth_cache) > 512:
            expired = [k for k, (_, exp) in _auth_cache.items() if exp <= now]
            for k in expired:
                _auth_cache.pop(k, None)
        _auth_cache[token] = (user_id, time.monotonic() + _AUTH_CACHE_TTL_SECONDS)

    return {"user_id": user_id, "status": "approved"}
