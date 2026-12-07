import logging
import smtplib
import ssl
from dataclasses import dataclass
from datetime import datetime
from email.message import EmailMessage
from html import escape

from app.core.config.smtp import SMTPSetting
from app.shared.services.email_layout import (
  INK,
  LINE,
  MUTED,
  detail_rows,
  format_vnd,
  order_tracking_url,
  plain_footer,
  public_url,
  render_email,
  status_badge,
)

logger = logging.getLogger(__name__)

ORDER_TYPE_LABELS = {
  "RETAIL": "Sản phẩm lẻ",
  "SUBSCRIPTION": "Box trả trước",
  "GROOMING": "Dịch vụ Grooming",
  "MIXED": "Đơn hàng tổng hợp",
}
ORDER_STATUS_LABELS = {
  "CONFIRMED": "Đã xác nhận",
  "PACKING": "Đang đóng gói",
  "SHIPPING": "Đang giao hàng",
  "DELIVERY_FAILED": "Giao hàng thất bại",
  "DELIVERED": "Đã giao hàng",
  "CANCELLED": "Đã hủy",
}


@dataclass(frozen=True)
class PaymentConfirmationItem:
  name: str
  quantity: int
  unit_price_vnd: int


@dataclass(frozen=True)
class PaymentConfirmationOrder:
  order_code: str
  order_type: str
  amount_vnd: int
  items: tuple[PaymentConfirmationItem, ...]


ORDER_STATUS_TONES = {
  "DELIVERED": "success",
  "DELIVERY_FAILED": "danger",
  "CANCELLED": "danger",
  "SHIPPING": "brand",
}
ORDER_STATUS_MESSAGES = {
  "CONFIRMED": "SenBox đã xác nhận đơn hàng của bạn và sẽ sớm chuẩn bị hàng.",
  "PACKING": "Đơn hàng của bạn đang được đóng gói cẩn thận.",
  "SHIPPING": "Đơn hàng đã được giao cho đơn vị vận chuyển và đang trên đường tới bạn.",
  "DELIVERY_FAILED": "Đơn vị vận chuyển chưa giao được đơn hàng. SenBox sẽ liên hệ để sắp xếp lại.",
  "DELIVERED": "Đơn hàng đã được giao thành công. Cảm ơn bạn đã tin chọn SenBox!",
  "CANCELLED": "Đơn hàng của bạn đã được hủy.",
}


def _format_vnd(amount: int) -> str:
  return format_vnd(amount)


def _order_link(order: "PaymentConfirmationOrder", recipient_email: str) -> str:
  """Grooming bookings live in the account; every other order can be tracked publicly."""
  if order.order_type == "GROOMING":
    return public_url("/account/overview?tab=bookings")
  return order_tracking_url(order.order_code, recipient_email)


def _send(message: EmailMessage, smtp_settings: SMTPSetting) -> None:
  password = (
    None
    if smtp_settings.password is None
    else smtp_settings.password.get_secret_value()
  )
  if not smtp_settings.host or not smtp_settings.email or not password:
    logger.error("Cannot send order email: SMTP configuration is incomplete")
    raise RuntimeError(
      "Configure SMTP_HOST, SMTP_EMAIL, and SMTP_PASSWORD to send order emails",
    )

  message["From"] = smtp_settings.email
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
    logger.exception("Could not send order email")
    raise


def send_payment_confirmation_email(
  recipient_email: str,
  customer_name: str,
  payment_code: str,
  amount_vnd: int,
  orders: tuple[PaymentConfirmationOrder, ...],
  smtp_settings: SMTPSetting,
) -> None:
  order_lines = []
  order_blocks = []
  for order in orders:
    type_label = ORDER_TYPE_LABELS.get(order.order_type, order.order_type)
    link = _order_link(order, recipient_email)
    order_lines.append(f"- {order.order_code} · {type_label} · {_format_vnd(order.amount_vnd)}")
    order_lines.extend(
      f"    {item.name} × {item.quantity} · {_format_vnd(item.unit_price_vnd)}" for item in order.items
    )
    order_lines.append(f"    Tra cứu: {link}")
    item_rows = "".join(
      f'<tr><td style="padding:8px 0;border-top:1px solid {LINE};font-size:14px;color:{INK}">'
      f"{escape(item.name)} <span style=\"color:{MUTED}\">× {item.quantity}</span></td>"
      f'<td style="padding:8px 0;border-top:1px solid {LINE};font-size:14px;text-align:right;white-space:nowrap">'
      f"{_format_vnd(item.unit_price_vnd * item.quantity)}</td></tr>"
      for item in order.items
    )
    order_blocks.append(
      f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
      f'style="border:1px solid {LINE};border-radius:12px;margin:0 0 14px">'
      f'<tr><td style="padding:14px 16px">'
      f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0">'
      f'<tr><td style="font-size:15px;font-weight:700;color:{INK}">{escape(order.order_code)}'
      f'<div style="font-size:12px;font-weight:400;color:{MUTED}">{escape(type_label)}</div></td>'
      f'<td style="text-align:right;font-size:15px;font-weight:700;color:{INK}">{_format_vnd(order.amount_vnd)}</td></tr>'
      f"{item_rows}"
      f'<tr><td colspan="2" style="padding-top:10px"><a href="{escape(link, quote=True)}" '
      f'style="color:#C8451A;font-size:13px;font-weight:700;text-decoration:none">Tra cứu đơn {escape(order.order_code)} →</a></td></tr>'
      f"</table></td></tr></table>",
    )

  primary = orders[0] if orders else None
  cta = (
    ("Tra cứu đơn hàng", _order_link(primary, recipient_email))
    if primary is not None
    else None
  )

  message = EmailMessage()
  message["Subject"] = f"SenBox · Thanh toán thành công {payment_code}"
  message["To"] = recipient_email
  message.set_content(
    f"""Xin chào {customer_name},

SenBox đã nhận được thanh toán của bạn. Cảm ơn bạn!

Mã giao dịch: {payment_code}
Tổng thanh toán: {_format_vnd(amount_vnd)}

Đơn hàng:
{chr(10).join(order_lines)}

Tra cứu đơn hàng bất cứ lúc nào bằng các liên kết trên, hoặc nhập mã đơn và email này tại {public_url("/track-order")}.
{plain_footer()}""",
  )
  message.add_alternative(
    render_email(
      preheader=f"Đã nhận {_format_vnd(amount_vnd)} cho giao dịch {payment_code}.",
      title="Thanh toán thành công",
      greeting_name=customer_name,
      intro="SenBox đã nhận được thanh toán của bạn. Dưới đây là thông tin đơn hàng.",
      badge=status_badge("Đã thanh toán", "success"),
      body_html=detail_rows([
        ("Mã giao dịch", escape(payment_code)),
        ("Tổng thanh toán", f'<span style="color:#C8451A;font-size:16px">{_format_vnd(amount_vnd)}</span>'),
      ]) + "".join(order_blocks),
      cta=cta,
      note="Bạn có thể tra cứu đơn hàng bằng mã đơn và email này mà không cần đăng nhập.",
    ),
    subtype="html",
  )
  _send(message, smtp_settings)


def send_order_status_email(
  recipient_email: str,
  customer_name: str,
  order_code: str,
  status: str,
  shipping_carrier: str | None,
  tracking_number: str | None,
  scheduled_delivery_at: datetime | None,
  delivery_failure_reason: str | None,
  smtp_settings: SMTPSetting,
) -> None:
  status_label = ORDER_STATUS_LABELS.get(status, status)
  status_message = ORDER_STATUS_MESSAGES.get(status, f"Đơn hàng vừa được cập nhật: {status_label}.")
  tracking_link = order_tracking_url(order_code, recipient_email)
  rows: list[tuple[str, str]] = [
    ("Mã đơn hàng", escape(order_code)),
    ("Trạng thái", escape(status_label)),
  ]
  plain_rows = [f"Mã đơn hàng: {order_code}", f"Trạng thái: {status_label}"]
  if shipping_carrier:
    rows.append(("Đơn vị vận chuyển", escape(shipping_carrier)))
    plain_rows.append(f"Đơn vị vận chuyển: {shipping_carrier}")
  if tracking_number:
    rows.append(("Mã vận đơn", f'<span style="font-family:monospace">{escape(tracking_number)}</span>'))
    plain_rows.append(f"Mã vận đơn: {tracking_number}")
  if scheduled_delivery_at:
    rows.append(("Hạn giao dự kiến", f"{scheduled_delivery_at:%d/%m/%Y}"))
    plain_rows.append(f"Hạn giao dự kiến: {scheduled_delivery_at:%d/%m/%Y}")
  if delivery_failure_reason:
    rows.append(("Lý do giao hàng thất bại", escape(delivery_failure_reason)))
    plain_rows.append(f"Lý do giao hàng thất bại: {delivery_failure_reason}")

  completed = status == "DELIVERED"
  message = EmailMessage()
  message["Subject"] = f"SenBox · Đơn {order_code}: {status_label}"
  message["To"] = recipient_email
  message.set_content(
    f"""Xin chào {customer_name},

{status_message}

{chr(10).join(plain_rows)}

Tra cứu đơn hàng: {tracking_link}
{plain_footer()}""",
  )
  message.add_alternative(
    render_email(
      preheader=f"Đơn {order_code}: {status_label}.",
      title="Đơn hàng đã giao thành công" if completed else "Cập nhật đơn hàng",
      greeting_name=customer_name,
      intro=status_message,
      badge=status_badge(status_label, ORDER_STATUS_TONES.get(status, "brand")),
      body_html=detail_rows(rows),
      cta=("Tra cứu đơn hàng", tracking_link),
      note=(
        "Nếu có vấn đề với sản phẩm, hãy liên hệ SenBox kèm mã đơn hàng để được hỗ trợ đổi trả."
        if completed
        else "Bạn có thể tra cứu đơn hàng bằng mã đơn và email này mà không cần đăng nhập."
      ),
    ),
    subtype="html",
  )
  _send(message, smtp_settings)
