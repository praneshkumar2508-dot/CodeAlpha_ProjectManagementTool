from email.message import EmailMessage
from email.utils import formataddr
import html
import logging
import smtplib
import ssl
from typing import Optional

import httpx

from app.config import settings

logger = logging.getLogger("teamflow.email")


class EmailConfigurationError(RuntimeError):
    """Raised when required SMTP credentials or server settings are missing."""


class EmailDeliveryError(RuntimeError):
    """Raised when an external SMTP server rejects or fails to deliver an email."""


def is_brevo_configured() -> bool:
    return bool(settings.BREVO_API_KEY.strip() and settings.SMTP_FROM_EMAIL.strip())


def is_resend_configured() -> bool:
    return bool(settings.RESEND_API_KEY.strip() and settings.SMTP_FROM_EMAIL.strip())


def is_smtp_configured() -> bool:
    return all([
        bool(settings.SMTP_HOST.strip()),
        bool(settings.SMTP_PORT),
        bool(settings.SMTP_FROM_EMAIL.strip()),
        bool(settings.SMTP_USER.strip()),
        bool(settings.SMTP_PASSWORD),
    ])


def is_email_delivery_configured() -> bool:
    return is_brevo_configured() or is_resend_configured() or is_smtp_configured()


def _post_https_email(
    provider_name: str,
    url: str,
    headers: dict,
    payload: dict,
    timeout: int,
) -> None:
    try:
        with httpx.Client(timeout=float(timeout)) as client:
            resp = client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        logger.error("%s email delivery network error: %s", provider_name, type(exc).__name__)
        raise EmailDeliveryError("Failed to contact email delivery provider.") from exc

    if resp.status_code not in (200, 201, 202):
        logger.error("%s email API rejected delivery with status=%s", provider_name, resp.status_code)
        raise EmailDeliveryError("Email provider rejected the delivery request.")


def _send_email_brevo(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: Optional[str],
    timeout: int,
) -> None:
    payload = {
        "sender": {
            "name": settings.SMTP_FROM_NAME.strip() or "TeamFlow AI",
            "email": settings.SMTP_FROM_EMAIL.strip(),
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": text_body,
    }
    if html_body:
        payload["htmlContent"] = html_body

    _post_https_email(
        provider_name="Brevo",
        url="https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": settings.BREVO_API_KEY.strip(),
            "accept": "application/json",
            "content-type": "application/json",
        },
        payload=payload,
        timeout=timeout,
    )


def _send_email_resend(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: Optional[str],
    timeout: int,
) -> None:
    from_addr = formataddr((settings.SMTP_FROM_NAME.strip() or "TeamFlow AI", settings.SMTP_FROM_EMAIL.strip()))
    payload = {
        "from": from_addr,
        "to": [to_email],
        "subject": subject,
        "text": text_body,
    }
    if html_body:
        payload["html"] = html_body

    _post_https_email(
        provider_name="Resend",
        url="https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY.strip()}",
            "content-type": "application/json",
        },
        payload=payload,
        timeout=timeout,
    )


def send_email_smtp(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: Optional[str] = None,
) -> None:
    """
    Delivers an email via HTTPS API (Brevo/Resend when configured, e.g. on hosts blocking SMTP ports)
    or through the configured SMTP/TLS provider. Never logs credentials or sensitive token URLs.
    """
    timeout = settings.SMTP_TIMEOUT_SECONDS or 15

    if is_brevo_configured():
        _send_email_brevo(to_email, subject, text_body, html_body, timeout)
        return

    if is_resend_configured():
        _send_email_resend(to_email, subject, text_body, html_body, timeout)
        return

    if not is_smtp_configured():
        raise EmailConfigurationError(
            "Email delivery service is not configured. Set BREVO_API_KEY/RESEND_API_KEY or SMTP settings."
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.SMTP_FROM_NAME, settings.SMTP_FROM_EMAIL.strip()))
    msg["To"] = to_email
    msg.set_content(text_body)
    if html_body:
        msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    host = settings.SMTP_HOST.strip()
    port = int(settings.SMTP_PORT)
    user = settings.SMTP_USER.strip()
    # Google App Passwords are often copied with spaces ("xxxx xxxx xxxx xxxx")
    password = settings.SMTP_PASSWORD.replace(" ", "") if host.lower() == "smtp.gmail.com" else settings.SMTP_PASSWORD
    use_ssl = bool(settings.SMTP_USE_SSL or port == 465)

    try:
        if use_ssl:
            with smtplib.SMTP_SSL(
                host,
                port,
                timeout=timeout,
                context=context,
            ) as server:
                server.login(user, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(
                host,
                port,
                timeout=timeout,
            ) as server:
                server.ehlo()
                if settings.SMTP_USE_TLS:
                    server.starttls(context=context)
                    server.ehlo()
                server.login(user, password)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        logger.error("SMTP authentication failed for host=%s user=%s", settings.SMTP_HOST, settings.SMTP_USER)
        raise EmailDeliveryError("Email provider authentication failed. Verify SMTP credentials.") from exc
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        logger.error(
            "SMTP delivery error on host=%s port=%s: %s",
            settings.SMTP_HOST,
            settings.SMTP_PORT,
            type(exc).__name__,
        )
        raise EmailDeliveryError("Failed to deliver email through the SMTP provider.") from exc


def send_password_reset_email(
    to_email: str,
    full_name: str,
    reset_url: str,
    expires_minutes: int,
) -> None:
    safe_name = html.escape(full_name or "there")
    safe_url = html.escape(reset_url, quote=True)
    subject = "Reset your TeamFlow AI password"

    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        f"We received a request to reset the password for your TeamFlow AI account.\n\n"
        f"Open the link below within {expires_minutes} minutes to choose a new password:\n"
        f"{reset_url}\n\n"
        f"This link can only be used once. If you did not request a password reset, you can safely ignore this email.\n\n"
        f"— TeamFlow AI Security"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#FAFAFA;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#18181B;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:12px;padding:32px;">
    <div style="margin-bottom:20px;">
      <span style="display:inline-block;padding:4px 10px;border-radius:6px;background:#18181B;color:#FFFFFF;font-size:12px;font-weight:700;letter-spacing:0.04em;">
        TEAMFLOW AI
      </span>
    </div>
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#09090B;">
      Reset your password
    </h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#3F3F46;">
      Hi {safe_name},
    </p>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#3F3F46;">
      We received a request to reset your TeamFlow AI workspace password. Click the button below to set a new password. For security, this single-use link expires in <strong>{expires_minutes} minutes</strong>.
    </p>
    <div style="margin:0 0 24px;">
      <a href="{safe_url}" style="display:inline-block;padding:12px 20px;background-color:#0070F3;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;border-radius:8px;">
        Reset Password
      </a>
    </div>
    <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717A;">
      If the button doesn&apos;t work, copy and paste this URL into your browser:
    </p>
    <p style="margin:0 0 24px;font-size:12px;word-break:break-all;color:#0070F3;">
      {safe_url}
    </p>
    <hr style="border:none;border-top:1px solid #F4F4F5;margin:20px 0;" />
    <p style="margin:0;font-size:12px;line-height:1.5;color:#71717A;">
      If you didn&apos;t request a password reset, you can safely ignore this message. Your password has not been changed.
    </p>
  </div>
</body>
</html>"""

    send_email_smtp(
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )
