import os
import smtplib
import ssl
from email.message import EmailMessage

EMAIL = os.getenv("SMTP_EMAIL", "")
PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
RECEIVER = os.getenv("SMTP_TEST_RECEIVER", "")


def send_email() -> None:
    if not EMAIL or not PASSWORD or not SMTP_HOST or not RECEIVER:
        raise ValueError(
            "Set SMTP_EMAIL, SMTP_PASSWORD, SMTP_HOST, and SMTP_TEST_RECEIVER"
        )

    msg = EmailMessage()
    msg["Subject"] = "SenBox SMTP Test"
    msg["From"] = EMAIL
    msg["To"] = RECEIVER
    msg.set_content("This is a SenBox SMTP configuration test.")

    context = ssl.create_default_context()
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(EMAIL, PASSWORD)
        server.send_message(msg)


if __name__ == "__main__":
    send_email()
