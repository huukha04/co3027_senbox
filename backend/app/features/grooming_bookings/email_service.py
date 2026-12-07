import logging
import smtplib
import ssl
from datetime import date, time
from html import escape
from email.message import EmailMessage
from typing import Literal

from app.core.config.smtp import SMTPSetting
from app.shared.services.email_layout import (
  detail_rows,
  plain_footer,
  public_url,
  render_email,
  status_badge,
)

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
  rows = [
    ("Thú cưng", escape(pet_name)),
    ("Dịch vụ", escape(service_name)),
    ("Chi nhánh", escape(branch_name)),
    ("Ngày & giờ", f"{booking_date:%d/%m/%Y} · {starts_at:%H:%M}"),
  ]
  if event == "cancelled" and cancellation_reason:
    rows.append(("Lý do hủy", escape(cancellation_reason)))
  bookings_url = public_url("/account/overview?tab=bookings")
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
Xem lịch hẹn: {bookings_url}
{plain_footer()}""",
  )
  message.add_alternative(
    render_email(
      preheader=f"{service_name} cho {pet_name} · {booking_date:%d/%m/%Y} {starts_at:%H:%M}",
      title=subject,
      greeting_name=customer_name,
      intro=f"Yêu cầu đặt lịch chăm sóc thú cưng của bạn {booking_message}.",
      badge=status_badge(
        "Đã xác nhận" if event == "booking_received" else "Đã hủy",
        "success" if event == "booking_received" else "danger",
      ),
      body_html=detail_rows(rows),
      cta=(
        ("Xem lịch hẹn", bookings_url)
        if event == "booking_received"
        else ("Đặt lịch mới", public_url("/grooming/book"))
      ),
      note=(
        "Vui lòng đến trước giờ hẹn 10 phút. Cảm ơn bạn đã tin tưởng SenBox chăm sóc người bạn nhỏ của mình."
        if event == "booking_received"
        else "Rất tiếc vì sự bất tiện này. Bạn có thể đặt lại một khung giờ khác bất cứ lúc nào."
      ),
    ),
    subtype="html",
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
    logger.info("Sent email '%s' to %s", message["Subject"], message["To"])
  except (OSError, smtplib.SMTPException):
    logger.exception("Could not send grooming booking email")
    raise
