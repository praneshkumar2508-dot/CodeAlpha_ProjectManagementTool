import base64
import hashlib
import hmac
import logging
import secrets
from typing import Any, Dict, Tuple
from urllib.parse import urlencode

import httpx
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.config import settings

logger = logging.getLogger("teamflow.google_oauth")

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
ALLOWED_GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")


class GoogleOAuthConfigurationError(RuntimeError):
    """Raised when Google OAuth environment variables are missing."""


class GoogleOAuthVerificationError(RuntimeError):
    """Raised when token exchange or Google ID token validation fails."""


def is_google_oauth_configured() -> bool:
    return bool(
        settings.GOOGLE_CLIENT_ID.strip()
        and settings.GOOGLE_CLIENT_SECRET.strip()
        and settings.GOOGLE_REDIRECT_URI.strip()
    )


def generate_pkce_pair() -> Tuple[str, str]:
    """Generates a cryptographically random PKCE verifier and S256 challenge."""
    code_verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
    code_challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return code_verifier, code_challenge


def build_google_authorization_url(state: str, nonce: str, code_challenge: str) -> str:
    if not is_google_oauth_configured():
        raise GoogleOAuthConfigurationError(
            "Google OAuth 2.0 is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in .env."
        )

    params = {
        "client_id": settings.GOOGLE_CLIENT_ID.strip(),
        "redirect_uri": settings.GOOGLE_REDIRECT_URI.strip(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "access_type": "online",
        "prompt": "select_account",
    }
    return f"{GOOGLE_AUTH_ENDPOINT}?{urlencode(params)}"


def exchange_code_and_verify_id_token(
    code: str,
    code_verifier: str,
    expected_nonce: str,
) -> Dict[str, Any]:
    """
    Exchanges authorization code on the backend using client secret + PKCE verifier,
    then cryptographically verifies the returned Google ID token (signature, issuer,
    audience, expiration, nonce, and verified email).
    """
    if not is_google_oauth_configured():
        raise GoogleOAuthConfigurationError("Google OAuth 2.0 is not configured.")

    payload = {
        "client_id": settings.GOOGLE_CLIENT_ID.strip(),
        "client_secret": settings.GOOGLE_CLIENT_SECRET.strip(),
        "code": code,
        "code_verifier": code_verifier,
        "grant_type": "authorization_code",
        "redirect_uri": settings.GOOGLE_REDIRECT_URI.strip(),
    }

    try:
        with httpx.Client(timeout=15.0) as http_client:
            token_resp = http_client.post(
                GOOGLE_TOKEN_ENDPOINT,
                data=payload,
                headers={"Accept": "application/json"},
            )
    except httpx.HTTPError as exc:
        logger.error("Google token exchange network error: %s", type(exc).__name__)
        raise GoogleOAuthVerificationError("Failed to contact Google token endpoint.") from exc

    if token_resp.status_code != 200:
        logger.warning("Google token exchange rejected with status=%s", token_resp.status_code)
        raise GoogleOAuthVerificationError("Google rejected the authorization code exchange.")

    token_data = token_resp.json()
    raw_id_token = token_data.get("id_token")
    if not raw_id_token:
        raise GoogleOAuthVerificationError("Google token response did not include an id_token.")

    try:
        claims = google_id_token.verify_oauth2_token(
            raw_id_token,
            google_requests.Request(),
            audience=settings.GOOGLE_CLIENT_ID.strip(),
            clock_skew_in_seconds=10,
        )
    except ValueError as exc:
        logger.warning("Google ID token validation failed: %s", exc)
        raise GoogleOAuthVerificationError("Invalid or expired Google ID token.") from exc

    issuer = claims.get("iss")
    if issuer not in ALLOWED_GOOGLE_ISSUERS:
        raise GoogleOAuthVerificationError("Unexpected Google ID token issuer.")

    token_nonce = claims.get("nonce") or ""
    if not expected_nonce or not hmac.compare_digest(token_nonce, expected_nonce):
        raise GoogleOAuthVerificationError("OAuth nonce validation failed.")

    if not claims.get("email_verified"):
        raise GoogleOAuthVerificationError("Google account email is not verified.")

    sub = claims.get("sub")
    email = claims.get("email")
    if not sub or not email:
        raise GoogleOAuthVerificationError("Google ID token is missing required user claims.")

    return {
        "sub": str(sub),
        "email": str(email).strip().lower(),
        "full_name": (claims.get("name") or email.split("@")[0]).strip(),
        "avatar_url": claims.get("picture"),
        "email_verified": True,
    }
