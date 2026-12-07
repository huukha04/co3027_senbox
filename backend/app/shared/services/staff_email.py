import logging
import smtplib
import ssl
from email.message import EmailMessage
from html import escape

from app.core.config.smtp import SMTPSetting
from app.shared.services.email_layout import detail_rows, plain_footer, public_url, render_email

logger = logging.getLogger(__name__)


class StaffEmailDeliveryError(RuntimeError):
  pass


def send_staff_credentials_email(
  recipient: str,
  username: str,
  temporary_password: str,
  smtp_settings: SMTPSetting,
) -> None:
  password = (
    None
    if smtp_settings.password is None
    else smtp_settings.password.get_secret_value()
  )
  if not smtp_settings.host or not smtp_settings.email or not password:
    raise StaffEmailDeliveryError(
      "Configure SMTP_HOST, SMTP_EMAIL, and SMTP_PASSWORD to send staff credentials",
    )

  message = EmailMessage()
  message["Subject"] = "Tài khoản nhân sự SenBox"
  message["From"] = smtp_settings.email
  message["To"] = recipient
  login_url = public_url("/admin/login")
  message.set_content(
    f"""Xin chào,

Tài khoản quản lý SenBox của bạn đã được tạo.

Tên đăng nhập: {username}
Mật khẩu tạm thời: {temporary_password}
Đăng nhập: {login_url}

Vui lòng giữ kín thông tin đăng nhập này và đổi mật khẩu sau lần đăng nhập đầu tiên.
{plain_footer()}""",
  )
  message.add_alternative(
    render_email(
      preheader="Thông tin đăng nhập trang quản trị SenBox.",
      title="Tài khoản nhân sự SenBox",
      greeting_name=None,
      intro="Tài khoản quản lý SenBox của bạn đã được tạo. Dùng thông tin dưới đây để đăng nhập.",
      body_html=detail_rows([
        ("Tên đăng nhập", escape(username)),
        ("Mật khẩu tạm thời", f'<span style="font-family:monospace">{escape(temporary_password)}</span>'),
      ]),
      cta=("Đăng nhập trang quản trị", login_url),
      note="Vui lòng giữ kín thông tin này và đổi mật khẩu sau lần đăng nhập đầu tiên.",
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
  except (OSError, smtplib.SMTPException) as exc:
    logger.exception("Could not send generated staff credentials")
    raise StaffEmailDeliveryError(
      "Could not email staff credentials; the account was not created",
    ) from exc
