"""Development only. Mailpit is bound to the loopback interface."""

import smtplib
from email.message import EmailMessage
from fastapi import HTTPException


def deliver(email: str, code: str):
    letter = EmailMessage()
    letter["From"] = "Nivo <login@nivo.local>"
    letter["To"] = email
    letter["Subject"] = "Подтвердите адрес для Nivo"
    letter.set_content(
        f"Код подтверждения Nivo — {code}. Он действует 10 минут.\n"
        "Если вы не запрашивали код, проигнорируйте письмо."
    )
    try:
        with smtplib.SMTP("127.0.0.1", 1025, timeout=5) as smtp:
            smtp.send_message(letter)
    except OSError as exc:
        raise HTTPException(
            503, "Локальная почта недоступна. Запустите Mailpit."
        ) from exc
