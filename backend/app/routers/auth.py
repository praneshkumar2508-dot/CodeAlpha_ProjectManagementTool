from datetime import datetime, timedelta
import hashlib
import logging
import secrets
from typing import Optional
from urllib.parse import urlencode
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.models import (
    OAuthExchangeToken,
    OAuthState,
    OnboardingProgress,
    PasswordResetToken,
    User,
    Workspace,
    WorkspaceMember,
)
from app.schemas.schemas import (
    AuthMessageResponse,
    ForgotPasswordRequest,
    GoogleOAuthExchangeRequest,
    GoogleOAuthStartOut,
    ResetPasswordRequest,
    ResetTokenValidationOut,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserOut,
    UserUpdate,
)
from app.security.jwt import create_access_token
from app.security.passwords import get_password_hash, verify_password
from app.security.rate_limit import auth_rate_limiter
from app.services.email_service import (
    EmailConfigurationError,
    EmailDeliveryError,
    is_email_delivery_configured,
    send_password_reset_email,
)
from app.services.google_oauth_service import (
    GoogleOAuthConfigurationError,
    GoogleOAuthVerificationError,
    build_google_authorization_url,
    exchange_code_and_verify_id_token,
    generate_pkce_pair,
    is_google_oauth_configured,
)

logger = logging.getLogger("teamflow.auth")

router = APIRouter(prefix="/auth", tags=["Authentication"])

GENERIC_RESET_MESSAGE = (
    "If an account with that email exists, a password reset link has been sent."
)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _provision_user_workspace_and_onboarding(user: User, db: Session) -> None:
    """Creates default workspace, membership, and onboarding record for a new account."""
    base_slug = f"ws-{user.username.lower()}"
    existing_slug = db.query(Workspace).filter(Workspace.slug == base_slug).first()
    slug = f"{base_slug}-{uuid.uuid4().hex[:5]}" if existing_slug else base_slug

    default_ws = Workspace(
        name=f"{user.full_name}'s Workspace",
        slug=slug,
        description="Default collaborative workspace",
        owner_id=user.id,
    )
    db.add(default_ws)
    db.flush()

    db.add(
        WorkspaceMember(
            workspace_id=default_ws.id,
            user_id=user.id,
            role="ADMIN" if user.role == "ADMIN" else "PROJECT_MANAGER",
        )
    )
    db.add(
        OnboardingProgress(
            user_id=user.id,
            status="NOT_STARTED",
            current_stage=1,
            completed_stages="[]",
            last_visited_step="welcome",
            is_skipped=False,
        )
    )


def _generate_unique_username(email: str, full_name: str, db: Session) -> str:
    seed = (email.split("@")[0] if "@" in email else full_name).lower()
    cleaned = "".join(c for c in seed if c.isalnum() or c == "_")[:24]
    if len(cleaned) < 3:
        cleaned = f"user_{uuid.uuid4().hex[:4]}"
    candidate = cleaned
    while db.query(User).filter(User.username == candidate).first():
        candidate = f"{cleaned[:18]}_{uuid.uuid4().hex[:5]}"
    return candidate


def _frontend_oauth_callback_redirect(error_code: Optional[str] = None, code: Optional[str] = None, detail: Optional[str] = None) -> RedirectResponse:
    base_url = f"{settings.FRONTEND_URL.rstrip('/')}/auth/google/callback"
    params = {}
    if error_code:
        params["error"] = error_code
    if detail:
        params["error_description"] = detail
    if code:
        params["code"] = code
    target = f"{base_url}?{urlencode(params)}" if params else base_url
    return RedirectResponse(url=target, status_code=status.HTTP_302_FOUND)


@router.post("/register", response_model=TokenResponse)
def register(user_in: UserCreate, request: Request = None, db: Session = Depends(get_db)):
    if request and request.client:
        auth_rate_limiter.check_limit(f"register:ip:{request.client.host}", max_requests=20, window_seconds=900)
    normalized_email = user_in.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == normalized_email).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists.")
    if db.query(User).filter(User.username == user_in.username).first():
        raise HTTPException(status_code=400, detail="A user with this username already exists.")

    new_user = User(
        email=normalized_email,
        username=user_in.username,
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        role=user_in.role or "TEAM_MEMBER",
        department=user_in.department,
        bio=user_in.bio,
        avatar_url=user_in.avatar_url or f"https://api.dicebear.com/7.x/initials/svg?seed={user_in.full_name}",
        auth_provider="LOCAL",
        email_verified=False,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    _provision_user_workspace_and_onboarding(new_user, db)
    db.commit()

    token = create_access_token(subject=str(new_user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": new_user,
    }


@router.post("/login", response_model=TokenResponse)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    request: Request = None,
    db: Session = Depends(get_db),
):
    if request and request.client:
        auth_rate_limiter.check_limit(f"login:ip:{request.client.host}", max_requests=30, window_seconds=300)
    identifier = form_data.username.strip()
    user = db.query(User).filter(
        (func.lower(User.email) == identifier.lower()) | (User.username == identifier)
    ).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email/username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="User account is deactivated.")

    token = create_access_token(subject=str(user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/login/json", response_model=TokenResponse)
def login_json(creds: UserLogin, request: Request = None, db: Session = Depends(get_db)):
    if request and request.client:
        auth_rate_limiter.check_limit(f"login:ip:{request.client.host}", max_requests=30, window_seconds=300)
    identifier = creds.email.strip()
    user = db.query(User).filter(
        (func.lower(User.email) == identifier.lower()) | (User.username == identifier)
    ).first()
    if not user or not verify_password(creds.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="User account is deactivated.")

    token = create_access_token(subject=str(user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/forgot-password", response_model=AuthMessageResponse)
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    """
    Initiates a password reset workflow with real SMTP email delivery.
    - Rate limited per client IP and email to prevent abuse.
    - Never exposes account existence (returns identical 200 text whether email exists or not).
    - Never fakes success if SMTP configuration is missing or delivery fails.
    """
    normalized_email = body.email.strip().lower()
    client_ip = request.client.host if (request and request.client) else "local"

    auth_rate_limiter.check_limit(f"forgot:ip:{client_ip}", max_requests=10, window_seconds=900)
    auth_rate_limiter.check_limit(f"forgot:email:{normalized_email}", max_requests=5, window_seconds=900)

    if not is_email_delivery_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery service is not configured. Please configure SMTP settings or an HTTPS email API key.",
        )

    user = db.query(User).filter(
        func.lower(User.email) == normalized_email,
        User.is_sandbox == False,
    ).first()

    if not user or not user.is_active:
        # Prevent email enumeration: return same response without touching DB or sending mail
        return {"message": GENERIC_RESET_MESSAGE}

    # Invalidate previously issued unused tokens for this user
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.is_used == False,
    ).update({"is_used": True, "used_at": datetime.utcnow()})

    raw_token = secrets.token_urlsafe(48)
    token_hash = _hash_token(raw_token)
    expires_minutes = settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
    expires_at = datetime.utcnow() + timedelta(minutes=expires_minutes)

    reset_entry = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
        is_used=False,
    )
    db.add(reset_entry)
    db.flush()

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"

    try:
        send_password_reset_email(
            to_email=user.email,
            full_name=user.full_name,
            reset_url=reset_url,
            expires_minutes=expires_minutes,
        )
    except EmailConfigurationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except EmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    db.commit()
    return {"message": GENERIC_RESET_MESSAGE}


@router.get("/reset-password/validate", response_model=ResetTokenValidationOut)
def validate_reset_token(
    token: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
):
    token_hash = _hash_token(token.strip())
    record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash
    ).first()

    if not record or record.is_used or record.expires_at <= datetime.utcnow():
        return {
            "valid": False,
            "message": "This password reset link is invalid, expired, or has already been used.",
        }

    user = db.query(User).filter(User.id == record.user_id, User.is_active == True).first()
    if not user:
        return {
            "valid": False,
            "message": "The account associated with this reset link is unavailable.",
        }

    return {"valid": True, "message": "Reset token is valid."}


@router.post("/reset-password", response_model=AuthMessageResponse)
def reset_password(
    body: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """
    Verifies a hashed single-use password reset token, updates password with bcrypt,
    and invalidates the token immediately.
    """
    token_hash = _hash_token(body.token.strip())
    record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash
    ).first()

    now = datetime.utcnow()
    if not record or record.is_used or record.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset link is invalid, expired, or has already been used.",
        )

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account is unavailable for password reset.",
        )

    user.hashed_password = get_password_hash(body.new_password)
    if user.auth_provider == "GOOGLE":
        user.auth_provider = "HYBRID"
    user.updated_at = now

    record.is_used = True
    record.used_at = now

    # Also invalidate any remaining active reset tokens for the same user
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.id != record.id,
        PasswordResetToken.is_used == False,
    ).update({"is_used": True, "used_at": now})

    db.commit()
    return {"message": "Your password has been updated. You can now sign in with your new password."}


@router.get("/google/start", response_model=GoogleOAuthStartOut)
def start_google_oauth(db: Session = Depends(get_db)):
    """
    Initializes Authorization Code Flow with PKCE (S256), CSRF state, and OIDC nonce.
    """
    if not is_google_oauth_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in backend .env.",
        )

    raw_state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    code_verifier, code_challenge = generate_pkce_pair()

    oauth_state = OAuthState(
        provider="google",
        state_hash=_hash_token(raw_state),
        nonce=nonce,
        code_verifier=code_verifier,
        redirect_to="/dashboard",
        expires_at=datetime.utcnow() + timedelta(minutes=10),
        used=False,
    )
    db.add(oauth_state)
    db.commit()

    try:
        auth_url = build_google_authorization_url(
            state=raw_state,
            nonce=nonce,
            code_challenge=code_challenge,
        )
    except GoogleOAuthConfigurationError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    return {"authorization_url": auth_url}


@router.get("/google/callback")
def google_oauth_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    error_description: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """
    Handles Google OAuth 2.0 callback:
    - Handles user cancellation or rejected responses gracefully.
    - Validates single-use OAuth state and TTL.
    - Exchanges authorization code with PKCE + client secret on the backend.
    - Verifies Google ID token signature, issuer, audience, expiration, and nonce.
    - Safely logs in, links existing accounts, or creates new accounts without duplicates.
    - Redirects to frontend callback with a short-lived single-use exchange code.
    """
    # Consume state if provided so cancelled/error states cannot be replayed
    oauth_state = None
    if state:
        state_hash = _hash_token(state)
        oauth_state = db.query(OAuthState).filter(
            OAuthState.state_hash == state_hash
        ).first()

    if error:
        if oauth_state and not oauth_state.used:
            oauth_state.used = True
            db.commit()
        code_name = "access_denied" if error == "access_denied" else "oauth_rejected"
        return _frontend_oauth_callback_redirect(
            error_code=code_name,
            detail=error_description or "Google sign-in was cancelled or rejected.",
        )

    if not code or not state:
        return _frontend_oauth_callback_redirect(
            error_code="invalid_request",
            detail="Missing authorization code or state parameter from Google.",
        )

    now = datetime.utcnow()
    if not oauth_state or oauth_state.used or oauth_state.expires_at <= now:
        return _frontend_oauth_callback_redirect(
            error_code="invalid_state",
            detail="OAuth session expired or invalid. Please try signing in again.",
        )

    # Mark state single-use before token exchange
    oauth_state.used = True
    db.commit()

    try:
        identity = exchange_code_and_verify_id_token(
            code=code,
            code_verifier=oauth_state.code_verifier,
            expected_nonce=oauth_state.nonce,
        )
    except (GoogleOAuthConfigurationError, GoogleOAuthVerificationError) as exc:
        logger.warning("Google OAuth verification failed: %s", exc)
        return _frontend_oauth_callback_redirect(
            error_code="verification_failed",
            detail="Unable to verify Google authentication token.",
        )

    sub = identity["sub"]
    email = identity["email"]
    full_name = identity["full_name"]
    avatar_url = identity.get("avatar_url")

    # 1. Lookup by verified Google subject identifier (prevents issues if user ever changed email)
    user = db.query(User).filter(
        User.google_sub == sub,
        User.is_sandbox == False,
    ).first()

    # 2. Safe lookup & linking by verified email if google_sub not yet bound
    if not user:
        user = db.query(User).filter(
            func.lower(User.email) == email,
            User.is_sandbox == False,
        ).first()
        if user:
            if user.google_sub and user.google_sub != sub:
                return _frontend_oauth_callback_redirect(
                    error_code="account_conflict",
                    detail="This email is already linked to a different Google account.",
                )
            user.google_sub = sub
            user.email_verified = True
            if user.auth_provider == "LOCAL":
                user.auth_provider = "HYBRID"
            if avatar_url and (not user.avatar_url or "dicebear.com" in user.avatar_url):
                user.avatar_url = avatar_url
            db.commit()
            db.refresh(user)

    # 3. First-time Google user -> provision account + default workspace + onboarding state
    if not user:
        username = _generate_unique_username(email, full_name, db)
        user = User(
            email=email,
            username=username,
            full_name=full_name,
            hashed_password=get_password_hash(secrets.token_urlsafe(32)),
            role="PROJECT_MANAGER",
            department="Product & Engineering",
            avatar_url=avatar_url or f"https://api.dicebear.com/7.x/initials/svg?seed={full_name}",
            auth_provider="GOOGLE",
            google_sub=sub,
            email_verified=True,
            has_seen_onboarding=False,
            is_active=True,
        )
        db.add(user)
        db.flush()
        _provision_user_workspace_and_onboarding(user, db)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        return _frontend_oauth_callback_redirect(
            error_code="account_disabled",
            detail="Your account is deactivated. Contact your administrator.",
        )

    # Issue a short-lived single-use backend exchange code so JWT never appears in URL query params
    raw_exchange_code = secrets.token_urlsafe(32)
    exchange_entry = OAuthExchangeToken(
        user_id=user.id,
        code_hash=_hash_token(raw_exchange_code),
        redirect_to="/onboarding" if not user.has_seen_onboarding else "/dashboard",
        expires_at=datetime.utcnow() + timedelta(minutes=2),
        used=False,
    )
    db.add(exchange_entry)
    db.commit()

    return _frontend_oauth_callback_redirect(code=raw_exchange_code)


@router.post("/google/exchange", response_model=TokenResponse)
def exchange_google_login_code(
    body: GoogleOAuthExchangeRequest,
    db: Session = Depends(get_db),
):
    """
    Exchanges a single-use short-lived OAuth exchange code for a TeamFlow AI JWT session.
    """
    code_hash = _hash_token(body.code.strip())
    record = db.query(OAuthExchangeToken).filter(
        OAuthExchangeToken.code_hash == code_hash
    ).first()

    now = datetime.utcnow()
    if not record or record.used or record.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google login session expired or already used. Please sign in again.",
        )

    record.used = True
    user = db.query(User).filter(User.id == record.user_id).first()
    if not user or not user.is_active:
        db.commit()
        raise HTTPException(status_code=400, detail="User account is unavailable or deactivated.")

    db.commit()
    token = create_access_token(subject=str(user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserOut)
def update_me(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user_update.full_name is not None:
        current_user.full_name = user_update.full_name
    if user_update.bio is not None:
        current_user.bio = user_update.bio
    if user_update.department is not None:
        current_user.department = user_update.department
    if user_update.avatar_url is not None:
        current_user.avatar_url = user_update.avatar_url
    if user_update.role is not None and current_user.role == "ADMIN":
        current_user.role = user_update.role

    db.commit()
    db.refresh(current_user)
    return current_user
