from datetime import datetime, timedelta
import hashlib
import uuid
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import HTTPException

from app.config import settings
from app.models.models import (
    OAuthExchangeToken,
    OAuthState,
    PasswordResetToken,
    User,
    Workspace,
)
from app.routers.auth import (
    exchange_google_login_code,
    forgot_password,
    google_oauth_callback,
    login_json,
    register,
    reset_password,
    start_google_oauth,
    validate_reset_token,
)
from app.schemas.schemas import (
    ForgotPasswordRequest,
    GoogleOAuthExchangeRequest,
    ResetPasswordRequest,
    UserCreate,
    UserLogin,
)
from app.security.rate_limit import auth_rate_limiter
from app.services.email_service import EmailDeliveryError, send_password_reset_email


def _create_test_user(db_session, prefix="pwdtest"):
    uid = uuid.uuid4().hex[:6]
    email = f"{prefix}_{uid}@teamflow.ai"
    username = f"{prefix}_{uid}"
    password = "InitialPassword123!"
    res = register(
        user_in=UserCreate(
            email=email,
            username=username,
            full_name=f"User {uid}",
            password=password,
            role="PROJECT_MANAGER",
            department="Engineering",
        ),
        db=db_session,
    )
    return res["user"], email, password


def test_forgot_password_requires_smtp_and_never_fakes_success(db_session, monkeypatch):
    auth_rate_limiter.reset()
    user, email, _ = _create_test_user(db_session, "nosmtp")

    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
    monkeypatch.setattr(settings, "SMTP_HOST", "")
    monkeypatch.setattr(settings, "SMTP_USER", "")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "")

    with pytest.raises(HTTPException) as exc:
        forgot_password(body=ForgotPasswordRequest(email=email), request=None, db=db_session)
    assert exc.value.status_code == 503


def test_forgot_password_delivery_failure_rolls_back_and_errors(db_session, monkeypatch):
    auth_rate_limiter.reset()
    user, email, _ = _create_test_user(db_session, "smtpfail")

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_USER", "apikey")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "secret")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "no-reply@teamflow.ai")

    with patch(
        "app.routers.auth.send_password_reset_email",
        side_effect=EmailDeliveryError("SMTP server refused connection"),
    ):
        with pytest.raises(HTTPException) as exc:
            forgot_password(body=ForgotPasswordRequest(email=email), request=None, db=db_session)
        assert exc.value.status_code == 502

    # Ensure rolled-back token was not persisted on delivery failure
    assert (
        db_session.query(PasswordResetToken)
        .filter(PasswordResetToken.user_id == user.id)
        .count()
        == 0
    )


def test_forgot_password_anti_enumeration_and_rate_limit(db_session, monkeypatch):
    auth_rate_limiter.reset()
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_USER", "apikey")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "secret")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "no-reply@teamflow.ai")

    unknown_email = f"unknown_{uuid.uuid4().hex[:6]}@teamflow.ai"
    with patch("app.routers.auth.send_password_reset_email") as mock_send:
        res = forgot_password(
            body=ForgotPasswordRequest(email=unknown_email),
            request=None,
            db=db_session,
        )
        assert res["message"] == "If an account with that email exists, a password reset link has been sent."
        mock_send.assert_not_called()

    # Rate limit after 5 attempts on the same email
    for _ in range(4):
        forgot_password(
            body=ForgotPasswordRequest(email=unknown_email),
            request=None,
            db=db_session,
        )
    with pytest.raises(HTTPException) as exc:
        forgot_password(
            body=ForgotPasswordRequest(email=unknown_email),
            request=None,
            db=db_session,
        )
    assert exc.value.status_code == 429


def test_forgot_and_reset_password_full_lifecycle(db_session, monkeypatch):
    auth_rate_limiter.reset()
    user, email, old_password = _create_test_user(db_session, "resetflow")

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_USER", "apikey")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "secret")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "no-reply@teamflow.ai")
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://127.0.0.1:5173")

    captured = {}

    def fake_send(to_email, full_name, reset_url, expires_minutes):
        captured["to_email"] = to_email
        captured["reset_url"] = reset_url

    with patch("app.routers.auth.send_password_reset_email", side_effect=fake_send):
        res = forgot_password(body=ForgotPasswordRequest(email=email), request=None, db=db_session)
        assert "reset link has been sent" in res["message"]

    assert captured["to_email"] == email
    parsed = urlparse(captured["reset_url"])
    assert parsed.path == "/reset-password"
    raw_token = parse_qs(parsed.query)["token"][0]

    # DB must store only SHA-256 hash, never raw token
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    token_row = (
        db_session.query(PasswordResetToken)
        .filter(PasswordResetToken.user_id == user.id, PasswordResetToken.is_used == False)
        .first()
    )
    assert token_row is not None
    assert token_row.token_hash == token_hash
    assert token_row.token_hash != raw_token

    # Valid token check
    val_ok = validate_reset_token(token=raw_token, db=db_session)
    assert val_ok["valid"] is True

    # Reset password succeeds
    new_password = "BrandNewSecurePassword456!"
    reset_res = reset_password(
        body=ResetPasswordRequest(token=raw_token, new_password=new_password),
        db=db_session,
    )
    assert "updated" in reset_res["message"]

    # Reused token fails
    assert validate_reset_token(token=raw_token, db=db_session)["valid"] is False
    with pytest.raises(HTTPException) as reuse_exc:
        reset_password(
            body=ResetPasswordRequest(token=raw_token, new_password="AnotherPassword789!"),
            db=db_session,
        )
    assert reuse_exc.value.status_code == 400

    # Login with old password fails; new password succeeds
    with pytest.raises(HTTPException) as old_exc:
        login_json(creds=UserLogin(email=email, password=old_password), db=db_session)
    assert old_exc.value.status_code == 401

    login_ok = login_json(creds=UserLogin(email=email, password=new_password), db=db_session)
    assert login_ok["access_token"]
    assert login_ok["user"].email == email

    # Expired token test
    expired_raw = "expired_token_" + uuid.uuid4().hex
    expired_row = PasswordResetToken(
        user_id=user.id,
        token_hash=hashlib.sha256(expired_raw.encode("utf-8")).hexdigest(),
        expires_at=datetime.utcnow() - timedelta(minutes=5),
        is_used=False,
    )
    db_session.add(expired_row)
    db_session.commit()

    assert validate_reset_token(token=expired_raw, db=db_session)["valid"] is False
    with pytest.raises(HTTPException) as exp_exc:
        reset_password(
            body=ResetPasswordRequest(token=expired_raw, new_password="AnotherPassword999!"),
            db=db_session,
        )
    assert exp_exc.value.status_code == 400


def test_google_oauth_requires_config(db_session, monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "")

    with pytest.raises(HTTPException) as exc:
        start_google_oauth(db=db_session)
    assert exc.value.status_code == 503


def test_google_oauth_first_time_existing_linking_cancellation_and_errors(db_session, monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "test-client-secret")
    monkeypatch.setattr(settings, "GOOGLE_REDIRECT_URI", "http://127.0.0.1:8000/api/v1/auth/google/callback")
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://127.0.0.1:5173")

    # 1. Start OAuth -> verify PKCE + state + nonce generated
    start_res = start_google_oauth(db=db_session)
    auth_url = start_res["authorization_url"]
    parsed_auth = urlparse(auth_url)
    qs = parse_qs(parsed_auth.query)
    assert parsed_auth.netloc == "accounts.google.com"
    assert qs["code_challenge_method"] == ["S256"]
    assert len(qs["state"][0]) > 16
    assert len(qs["nonce"][0]) > 16
    state_1 = qs["state"][0]

    # 2. First-time Google user login -> creates account, workspace, onboarding, exchange code
    uid = uuid.uuid4().hex[:6]
    google_email = f"guser_{uid}@gmail.com"
    google_sub = f"google-sub-{uid}"

    with patch(
        "app.routers.auth.exchange_code_and_verify_id_token",
        return_value={
            "sub": google_sub,
            "email": google_email,
            "full_name": "Google Explorer",
            "avatar_url": "https://lh3.googleusercontent.com/a/example",
            "email_verified": True,
        },
    ):
        cb_res = google_oauth_callback(code="google_auth_code_1", state=state_1, db=db_session)

    assert cb_res.status_code == 302
    cb_qs = parse_qs(urlparse(cb_res.headers["location"]).query)
    assert "code" in cb_qs
    exchange_code = cb_qs["code"][0]

    # Replaying same OAuth state must fail
    replay_cb = google_oauth_callback(code="google_auth_code_1", state=state_1, db=db_session)
    assert "error=invalid_state" in replay_cb.headers["location"]

    # Exchange single-use code for JWT
    tok_res = exchange_google_login_code(body=GoogleOAuthExchangeRequest(code=exchange_code), db=db_session)
    assert tok_res["access_token"]
    created_user = tok_res["user"]
    assert created_user.email == google_email
    assert created_user.auth_provider == "GOOGLE"
    assert created_user.google_sub == google_sub
    assert created_user.has_seen_onboarding is False
    assert db_session.query(Workspace).filter(Workspace.owner_id == created_user.id).count() == 1

    # Reusing single-use exchange code must fail
    with pytest.raises(HTTPException) as exc_replay:
        exchange_google_login_code(body=GoogleOAuthExchangeRequest(code=exchange_code), db=db_session)
    assert exc_replay.value.status_code == 400

    # 3. Existing Google user logs in again -> NO duplicate account created
    start_res_2 = start_google_oauth(db=db_session)
    state_2 = parse_qs(urlparse(start_res_2["authorization_url"]).query)["state"][0]
    with patch(
        "app.routers.auth.exchange_code_and_verify_id_token",
        return_value={
            "sub": google_sub,
            "email": google_email,
            "full_name": "Google Explorer",
            "avatar_url": "https://lh3.googleusercontent.com/a/example",
            "email_verified": True,
        },
    ):
        cb_res_2 = google_oauth_callback(code="google_auth_code_2", state=state_2, db=db_session)
    ex_2 = parse_qs(urlparse(cb_res_2.headers["location"]).query)["code"][0]
    tok_res_2 = exchange_google_login_code(body=GoogleOAuthExchangeRequest(code=ex_2), db=db_session)
    assert tok_res_2["user"].id == created_user.id
    assert db_session.query(User).filter(User.email == google_email).count() == 1

    # 4. Existing LOCAL email user signs in with Google -> safely links without duplicate & keeps password login
    local_user, local_email, local_pwd = _create_test_user(db_session, "locallink")
    start_res_3 = start_google_oauth(db=db_session)
    state_3 = parse_qs(urlparse(start_res_3["authorization_url"]).query)["state"][0]
    with patch(
        "app.routers.auth.exchange_code_and_verify_id_token",
        return_value={
            "sub": f"sub-link-{uid}",
            "email": local_email,
            "full_name": local_user.full_name,
            "avatar_url": None,
            "email_verified": True,
        },
    ):
        cb_res_3 = google_oauth_callback(code="google_auth_code_3", state=state_3, db=db_session)
    ex_3 = parse_qs(urlparse(cb_res_3.headers["location"]).query)["code"][0]
    tok_res_3 = exchange_google_login_code(body=GoogleOAuthExchangeRequest(code=ex_3), db=db_session)
    assert tok_res_3["user"].id == local_user.id
    assert tok_res_3["user"].auth_provider == "HYBRID"
    assert tok_res_3["user"].google_sub == f"sub-link-{uid}"

    # Local password still works after safe linking!
    local_login = login_json(creds=UserLogin(email=local_email, password=local_pwd), db=db_session)
    assert local_login["user"].id == local_user.id

    # 5. OAuth Cancellation handled gracefully
    start_res_4 = start_google_oauth(db=db_session)
    state_4 = parse_qs(urlparse(start_res_4["authorization_url"]).query)["state"][0]
    cancel_res = google_oauth_callback(
        error="access_denied",
        error_description="User cancelled",
        state=state_4,
        db=db_session,
    )
    assert cancel_res.status_code == 302
    assert "error=access_denied" in cancel_res.headers["location"]


def test_email_service_builds_mime_and_strips_gmail_app_password_spaces(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_USER", "sender@gmail.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "abcd efgh ijkl mnop")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "sender@gmail.com")
    monkeypatch.setattr(settings, "SMTP_USE_TLS", True)
    monkeypatch.setattr(settings, "SMTP_USE_SSL", False)

    sent_data = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout=15):
            sent_data["host"] = host
            sent_data["port"] = port

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def ehlo(self):
            sent_data["ehlo"] = sent_data.get("ehlo", 0) + 1

        def starttls(self, context=None):
            sent_data["tls"] = True

        def login(self, user, password):
            sent_data["user"] = user
            sent_data["password"] = password

        def send_message(self, msg):
            sent_data["to"] = msg["To"]
            sent_data["subject"] = msg["Subject"]
            sent_data["plain_body"] = msg.get_body(preferencelist=("plain",)).get_content()

    with patch("app.services.email_service.smtplib.SMTP", FakeSMTP):
        send_password_reset_email(
            to_email="target@teamflow.ai",
            full_name="Test User",
            reset_url="http://127.0.0.1:5173/reset-password?token=secure_tok_123",
            expires_minutes=30,
        )

    assert sent_data["host"] == "smtp.gmail.com"
    assert sent_data["port"] == 587
    assert sent_data["tls"] is True
    assert sent_data["password"] == "abcdefghijklmnop"
    assert sent_data["to"] == "target@teamflow.ai"
    assert "http://127.0.0.1:5173/reset-password?token=secure_tok_123" in sent_data["plain_body"]


def test_email_service_uses_https_brevo_api_when_configured(monkeypatch):
    monkeypatch.setattr(settings, "BREVO_API_KEY", "xkeysib-test-123")
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "sender@teamflow.ai")
    monkeypatch.setattr(settings, "SMTP_FROM_NAME", "TeamFlow AI")

    captured = {}

    class FakeResp:
        status_code = 201

    class FakeClient:
        def __init__(self, timeout=15.0):
            captured["timeout"] = timeout

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def post(self, url, headers=None, json=None):
            captured["url"] = url
            captured["headers"] = headers
            captured["json"] = json
            return FakeResp()

    with patch("app.services.email_service.httpx.Client", FakeClient):
        send_password_reset_email(
            to_email="user@teamflow.ai",
            full_name="Alex",
            reset_url="https://code-alpha-project-management-tool-delta.vercel.app/reset-password?token=abc",
            expires_minutes=30,
        )

    assert captured["url"] == "https://api.brevo.com/v3/smtp/email"
    assert captured["headers"]["api-key"] == "xkeysib-test-123"
    assert captured["json"]["sender"]["email"] == "sender@teamflow.ai"
    assert captured["json"]["to"] == [{"email": "user@teamflow.ai"}]
    assert "https://code-alpha-project-management-tool-delta.vercel.app/reset-password?token=abc" in captured["json"]["textContent"]
