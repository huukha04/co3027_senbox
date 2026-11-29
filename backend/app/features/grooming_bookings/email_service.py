import logging
import smtplib
import ssl
from datetime import date, time
from email.message import EmailMessage
from typing import Literal

from app.core.config.smtp import SMTPSetting

logger = logging.getLogger(__name__)

BookingEmailEvent = Literal["booking_received", "cancelled"]


class SMTPConfigurationError(RuntimeError):
  pass


def send_grooming_booking_email(
  recipient_email: str,
  customer_name: str,
  pet_name: str,
  service_name: str,
  branch_name: str,
  booking_date: date,
  starts_at: time,
  event: BookingEmailEvent,
  smtp_settings: SMTPSetting,
  cancellation_reason: str | None = None,
) -> None:
  password = (
    None
    if smtp_settings.password is None
    else smtp_settings.password.get_secret_value()
  )
  if not smtp_settings.host or not smtp_settings.email or not password:
    logger.error(
      "Cannot send grooming booking email: SMTP configuration is incomplete",
    )
    raise SMTPConfigurationError(
      "Configure SMTP_HOST, SMTP_EMAIL, and SMTP_PASSWORD to send booking emails",
    )

  if event == "booking_received":
    subject = "Xác nhận đặt lịch chăm sóc thú cưng"
    booking_message = "đã được xác nhận"
  else:
    subject = "Thông báo hủy lịch chăm sóc thú cưng"
    booking_message = "đã bị hủy"

  cancellation_details = (
    f"Lý do hủy: {cancellation_reason}\n"
    if event == "cancelled" and cancellation_reason
    else ""
  )
  message = EmailMessage()
  message["Subject"] = subject
  message["From"] = smtp_settings.email
  message["To"] = recipient_email
  message.set_content(
    f"""Xin chào {customer_name},

Yêu cầu đặt lịch chăm sóc thú cưng của bạn {booking_message}.

Thú cưng: {pet_name}
Dịch vụ: {service_name}
Chi nhánh: {branch_name}
Ngày: {booking_date:%d/%m/%Y}
Giờ: {starts_at:%H:%M}
{cancellation_details}

Trân trọng,
SenBox
""",
  )

  try:
    with smtplib.SMTP(
      smtp_settings.host,
      smtp_settings.port,
      timeout=smtp_settings.timeout_seconds,
    ) as server:
      server.ehlo()
      server.starttls(context=ssl.create_default_context())
      server.ehlo()
      server.login(smtp_settings.email, password)
      server.send_message(message)
  except (OSError, smtplib.SMTPException):
    logger.exception("Could not send grooming booking email")
    raise
