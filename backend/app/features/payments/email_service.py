import logging
import smtplib
import ssl
from dataclasses import dataclass
from datetime import datetime
from email.message import EmailMessage
from html import escape

from app.core.config.smtp import SMTPSetting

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


def _format_vnd(amount: int) -> str:
  return f"{amount:,} VNĐ"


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
  order_html = []
  for order in orders:
    type_label = ORDER_TYPE_LABELS.get(order.order_type, order.order_type)
    order_lines.append(f"- {order.order_code} · {type_label} · {_format_vnd(order.amount_vnd)}")
    item_lines = [
      f"  • {item.name} × {item.quantity} · {_format_vnd(item.unit_price_vnd)}"
      for item in order.items
    ]
    order_lines.extend(item_lines)
    escaped_items = "".join(
      f"<li>{escape(item.name)} × {item.quantity} · {_format_vnd(item.unit_price_vnd)}</li>"
      for item in order.items
    )
    order_html.append(
      f"<h3>{escape(order.order_code)} · {escape(type_label)} "
      f"· {_format_vnd(order.amount_vnd)}</h3><ul>{escaped_items}</ul>",
    )

  message = EmailMessage()
  message["Subject"] = f"Xác nhận thanh toán thành công · {payment_code}"
  message["To"] = recipient_email
  message.set_content(
    f"""Xin chào {customer_name},

SenBox đã nhận được thanh toán của bạn.

Mã giao dịch: {payment_code}
Tổng thanh toán: {_format_vnd(amount_vnd)}

Đơn hàng:
{chr(10).join(order_lines)}

Bạn có thể dùng mã đơn hàng và email này để tra cứu trạng thái giao hàng trên SenBox.

Trân trọng,
SenBox
""",
  )
  message.add_alternative(
    f"""\
<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:32px 12px;background:#f1f5f9;color:#1e293b;font-family:Arial,Helvetica,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:14px">
          <tr><td style="padding:20px 24px;background:#fb4b1f;color:#fff;font-size:20px;font-weight:700">SenBox</td></tr>
          <tr><td style="padding:28px 24px">
            <h1 style="font-size:21px">Thanh toán thành công</h1>
            <p>Xin chào {escape(customer_name)}, SenBox đã nhận được thanh toán của bạn.</p>
            <p>Mã giao dịch: <strong>{escape(payment_code)}</strong></p>
            <p>Tổng thanh toán: <strong>{_format_vnd(amount_vnd)}</strong></p>
            {''.join(order_html)}
            <p style="color:#64748b">Dùng mã đơn hàng và email này để tra cứu trạng thái giao hàng trên SenBox.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>
""",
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
  carrier_line = f"Đơn vị vận chuyển: {shipping_carrier}\n" if shipping_carrier else ""
  tracking_line = f"Mã vận đơn: {tracking_number}\n" if tracking_number else ""
  delivery_line = (
    f"Hạn giao dự kiến: {scheduled_delivery_at:%d/%m/%Y}\n"
    if scheduled_delivery_at
    else ""
  )
  failure_reason_line = (
    f"Lý do giao hàng thất bại: {delivery_failure_reason}\n"
    if delivery_failure_reason
    else ""
  )
  message = EmailMessage()
  message["Subject"] = f"Cập nhật đơn hàng {order_code}: {status_label}"
  message["To"] = recipient_email
  message.set_content(
    f"""Xin chào {customer_name},

Đơn hàng {order_code} vừa được cập nhật: {status_label}.
{carrier_line}{tracking_line}{delivery_line}
{failure_reason_line}
Bạn có thể tra cứu trạng thái bằng mã đơn hàng và email này trên SenBox.

Trân trọng,
SenBox
""",
  )
  message.add_alternative(
    f"""\
<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:32px 12px;background:#f1f5f9;color:#1e293b;font-family:Arial,Helvetica,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:14px">
          <tr><td style="padding:20px 24px;background:#fb4b1f;color:#fff;font-size:20px;font-weight:700">SenBox</td></tr>
          <tr><td style="padding:28px 24px">
            <h1 style="font-size:21px">Cập nhật trạng thái đơn hàng</h1>
            <p>Xin chào {escape(customer_name)},</p>
            <p>Đơn hàng <strong>{escape(order_code)}</strong> hiện ở trạng thái
              <strong>{escape(status_label)}</strong>.</p>
            {f"<p>Đơn vị vận chuyển: {escape(shipping_carrier)}</p>" if shipping_carrier else ""}
            {f"<p>Mã vận đơn: {escape(tracking_number)}</p>" if tracking_number else ""}
            {f"<p>Hạn giao dự kiến: {scheduled_delivery_at:%d/%m/%Y}</p>" if scheduled_delivery_at else ""}
            {f"<p>Lý do giao hàng thất bại: {escape(delivery_failure_reason)}</p>" if delivery_failure_reason else ""}
            <p style="color:#64748b">Dùng mã đơn hàng và email này để tra cứu trạng thái trên SenBox.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>
""",
    subtype="html",
  )
  _send(message, smtp_settings)
