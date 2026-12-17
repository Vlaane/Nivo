import base64
import hmac
import json
import os
import re
import secrets
import time
import smtplib
from email.message import EmailMessage

import httpx
from fastapi import HTTPException


def temporary_gmail(email: str, code: str) -> bool:
    now = int(time.time())
    expires = int(os.getenv("NIVO_GMAIL_UNTIL", "0"))
    if now >= expires:
        return False

    endpoint = os.getenv("NIVO_GMAIL_URL", "")
    secret = os.getenv("NIVO_GMAIL_SECRET", "")
    if (
        not re.fullmatch(
            r"https://script[.]google[.]com/macros/s/[a-zA-Z0-9_-]+/exec", endpoint
        )
        or len(secret) != 64
    ):
        raise HTTPException(503, "Отправка кодов временно недоступна.")
    payload = json.dumps(
        dict(
            email=email, code=code, ts=now, expires=expires, nonce=secrets.token_hex(16)
        )
    )
    signature = hmac.digest(secret.encode(), payload.encode(), "sha256")
    with httpx.Client(timeout=15, trust_env=False) as client:
        response = client.post(
            endpoint,
            json={
                "payload": payload,
                "signature": base64.b64encode(signature).decode(),
            },
        )
        # Apps Script returns ContentService output on a separate Google host.
        if response.status_code in (302, 303):
            target = httpx.URL(response.headers.get("location", ""))
            if (
                target.scheme == "https"
                and target.host == "script.googleusercontent.com"
            ):
                response = client.get(target)
        response.raise_for_status()
        if response.text.strip() != "sent":
            raise HTTPException(503, "Не удалось отправить код. Попробуйте позже.")
    return True


def deliver(email: str, code: str):
    if os.getenv("NIVO_MAIL_DISABLED") == "1":
        raise HTTPException(503, "Отправка кодов временно недоступна.")
    subject = "Подтвердите адрес для Nivo"
    notice = "Если вы не запрашивали код, проигнорируйте письмо."
    text = f"Код подтверждения Nivo — {code}. Он действует 10 минут.\n{notice}"
    try:
        if os.getenv("NIVO_ENV") == "production":
            if temporary_gmail(email, code):
                return
            key = os.getenv("SMTPBZ_API_KEY", "").strip()
            if not key:
                raise HTTPException(503, "Отправка кодов временно недоступна.")
            fields = {
                "from": "login@nivoapp.space",
                "name": "Nivo",
                "to": email,
                "subject": subject,
                "text": text,
                "html": (
                    "<p>Код подтверждения Nivo</p>"
                    f'<p style="font-size:28px"><strong>{code}</strong></p>'
                    f"<p>Код действует 10 минут.</p><p>{notice}</p>"
                ),
            }
            response = httpx.post(
                "https://api.smtp.bz/v1/smtp/send",
                headers={"Authorization": key},
                files={name: (None, value) for name, value in fields.items()},
                timeout=10,
                trust_env=False,
            )
            response.raise_for_status()
        else:
            letter = EmailMessage()
            letter["From"] = "Nivo <login@nivo.local>"
            letter["To"] = email
            letter["Subject"] = subject
            letter.set_content(text)
            with smtplib.SMTP("127.0.0.1", 1025, timeout=5) as smtp:
                smtp.send_message(letter)
    except (OSError, httpx.HTTPError) as exc:
        raise HTTPException(503, "Не удалось отправить код. Попробуйте позже.") from exc
