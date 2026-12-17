import os
import smtplib
from email.message import EmailMessage

import httpx
from fastapi import HTTPException


def deliver(email: str, code: str):
    if os.getenv("NIVO_MAIL_DISABLED") == "1":
        raise HTTPException(503, "Отправка кодов временно недоступна.")
    subject = "Подтвердите адрес для Nivo"
    notice = "Если вы не запрашивали код, проигнорируйте письмо."
    text = f"Код подтверждения Nivo — {code}. Он действует 10 минут.\n{notice}"
    try:
        if os.getenv("NIVO_ENV") == "production":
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
