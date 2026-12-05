import logging
import smtplib
import ssl
from datetime import date, time
from html import escape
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
  escaped_cancellation_reason = escape(cancellation_reason or "")
  cancellation_row = (
    f"""
      <tr>
        <td style="padding: 12px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Lý do hủy</td>
        <td style="padding: 12px 0; color: #0f172a; border-top: 1px solid #e2e8f0; text-align: right;">{escaped_cancellation_reason}</td>
      </tr>
    """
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
  message.add_alternative(
    f"""\
<!doctype html>
<html lang="vi">
  <body style="margin: 0; padding: 32px 12px; background: #f1f5f9; color: #1e293b; font-family: Arial, Helvetica, sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width: 100%; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
            <tr>
              <td style="padding: 20px 24px; background: #fb4b1f; color: #ffffff;">
                <div style="font-size: 20px; font-weight: 700;">SenBox</div>
                <div style="margin-top: 4px; font-size: 13px;">Thông tin lịch chăm sóc thú cưng</div>
              </td>
            </tr>
            <tr>
              <td style="padding: 28px 24px;">
                <h1 style="margin: 0 0 16px; color: #0f172a; font-size: 21px; line-height: 1.4;">{escape(subject)}</h1>
                <p style="margin: 0 0 12px; font-size: 15px;">Xin chào {escape(customer_name)},</p>
                <p style="margin: 0 0 22px; color: #475569; font-size: 14px; line-height: 1.7;">
                  Yêu cầu đặt lịch chăm sóc thú cưng của bạn <strong>{escape(booking_message)}</strong>.
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; padding: 0 16px; background: #f8fafc;">
                  <tr>
                    <td style="padding: 12px 0; color: #64748b;">Thú cưng</td>
                    <td style="padding: 12px 0; color: #0f172a; text-align: right; font-weight: 600;">{escape(pet_name)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Dịch vụ</td>
                    <td style="padding: 12px 0; color: #0f172a; border-top: 1px solid #e2e8f0; text-align: right;">{escape(service_name)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Chi nhánh</td>
                    <td style="padding: 12px 0; color: #0f172a; border-top: 1px solid #e2e8f0; text-align: right;">{escape(branch_name)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Ngày &amp; giờ</td>
                    <td style="padding: 12px 0; color: #0f172a; border-top: 1px solid #e2e8f0; text-align: right; font-weight: 600;">{booking_date:%d/%m/%Y} · {starts_at:%H:%M}</td>
                  </tr>
                  {cancellation_row}
                </table>
                <p style="margin: 22px 0 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                  Cảm ơn bạn đã tin tưởng SenBox chăm sóc người bạn nhỏ của mình.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding: 16px 24px; border-top: 1px solid #e2e8f0; background: #f8fafc; color: #94a3b8; font-size: 12px; line-height: 1.6;">
                Email tự động từ SenBox. Vui lòng liên hệ SenBox nếu bạn cần hỗ trợ.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
""",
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
  except (OSError, smtplib.SMTPException):
    logger.exception("Could not send grooming booking email")
    raise
