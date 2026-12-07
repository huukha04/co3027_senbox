"""Shared SenBox email layout: brand header, detail table, call-to-action, footer.

Email clients ignore most CSS, so everything uses inline styles and tables.
Colors follow .docs/brand_identity (orange #FB4B1F, ink #263238, paper #FFF4EE).
"""

from collections.abc import Sequence
from html import escape
from urllib.parse import urlencode

from app.core.config import settings

BRAND = "#FB4B1F"
BRAND_DARK = "#C8451A"
INK = "#263238"
PAPER = "#FFF4EE"
BLUSH = "#FFE3D6"
MUTED = "#6B7780"
LINE = "#F0E2DA"
LEAF = "#2E8B6E"
LEAF_TINT = "#E3F3EC"
DANGER = "#C0392B"
DANGER_TINT = "#FBE6E3"
SUN_TINT = "#FFF1D6"
SUN_INK = "#8A5A00"

Tone = str  # "brand" | "success" | "danger" | "warning"

_TONES: dict[str, tuple[str, str]] = {
  "brand": (BLUSH, BRAND_DARK),
  "success": (LEAF_TINT, LEAF),
  "danger": (DANGER_TINT, DANGER),
  "warning": (SUN_TINT, SUN_INK),
}

FONT = "'Be Vietnam Pro', 'Segoe UI', Arial, Helvetica, sans-serif"


def public_url(path: str = "/") -> str:
  return f"{settings.app.public_url.rstrip('/')}{path}"


def order_tracking_url(order_code: str, email: str) -> str:
  return public_url(f"/track-order?{urlencode({'orderCode': order_code, 'email': email})}")


def format_vnd(amount: int) -> str:
  return f"{amount:,}".replace(",", ".") + " ₫"


def status_badge(label: str, tone: Tone = "brand") -> str:
  background, color = _TONES.get(tone, _TONES["brand"])
  return (
    f'<span style="display:inline-block;padding:4px 12px;border-radius:999px;'
    f'background:{background};color:{color};font-size:12px;font-weight:700">{escape(label)}</span>'
  )


def detail_rows(rows: Sequence[tuple[str, str]]) -> str:
  """Label/value table. Values are HTML (escape plain text before passing it)."""
  cells = []
  for index, (label, value) in enumerate(rows):
    border = "" if index == 0 else f"border-top:1px solid {LINE};"
    cells.append(
      f'<tr><td style="padding:12px 16px;{border}color:{MUTED};font-size:14px">{escape(label)}</td>'
      f'<td style="padding:12px 16px;{border}color:{INK};font-size:14px;text-align:right;font-weight:600">{value}</td></tr>',
    )
  return (
    f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
    f'style="border-collapse:separate;background:{PAPER};border-radius:12px;margin:0 0 20px">{"".join(cells)}</table>'
  )


def button(label: str, url: str) -> str:
  return (
    f'<table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 20px"><tr>'
    f'<td style="border-radius:10px;background:{BRAND_DARK}">'
    f'<a href="{escape(url, quote=True)}" style="display:inline-block;padding:13px 24px;color:#ffffff;'
    f'font-size:15px;font-weight:700;text-decoration:none;border-radius:10px">{escape(label)}</a>'
    f'</td></tr></table>'
  )


def render_email(
  *,
  preheader: str,
  title: str,
  greeting_name: str | None,
  intro: str,
  badge: str = "",
  body_html: str = "",
  cta: tuple[str, str] | None = None,
  note: str = "",
) -> str:
  """Full HTML document. `intro` and `note` are plain text; `badge` and `body_html` are HTML."""
  greeting = (
    f'<p style="margin:0 0 8px;font-size:15px;color:{INK}">Xin chào <strong>{escape(greeting_name)}</strong>,</p>'
    if greeting_name
    else ""
  )
  cta_html = button(*cta) if cta else ""
  link_fallback = (
    f'<p style="margin:0 0 20px;font-size:12px;line-height:1.6;color:{MUTED}">'
    f'Nếu nút không hoạt động, mở liên kết sau: <a href="{escape(cta[1], quote=True)}" '
    f'style="color:{BRAND_DARK};word-break:break-all">{escape(cta[1])}</a></p>'
    if cta
    else ""
  )
  note_html = (
    f'<p style="margin:0;font-size:13px;line-height:1.7;color:{MUTED}">{escape(note)}</p>' if note else ""
  )
  return f"""\
<!doctype html>
<html lang="vi">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)}</title></head>
  <body style="margin:0;padding:0;background:{PAPER};font-family:{FONT};color:{INK}">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:{PAPER};padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px">
          <tr><td style="padding:0 4px 16px">
            <a href="{escape(public_url(), quote=True)}" style="text-decoration:none;font-size:24px;font-weight:800;letter-spacing:-0.5px">
              <span style="color:{BRAND}">Sen</span><span style="color:{INK}">Box</span>
            </a>
          </td></tr>
          <tr><td style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid {LINE}">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              <tr><td style="height:6px;background:{BRAND};font-size:0;line-height:0">&nbsp;</td></tr>
              <tr><td style="padding:28px 28px 8px">
                {f'<div style="margin:0 0 14px">{badge}</div>' if badge else ""}
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.35;color:{INK}">{escape(title)}</h1>
                {greeting}
                <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#455A64">{escape(intro)}</p>
                {body_html}
                {cta_html}
                {link_fallback}
                {note_html}
              </td></tr>
              <tr><td style="padding:20px 28px 28px"></td></tr>
            </table>
          </td></tr>
          <tr><td style="padding:20px 8px;text-align:center;font-size:12px;line-height:1.7;color:{MUTED}">
            SenBox · Chăm sóc tận tâm, giao tận tay.<br>
            Email tự động, vui lòng không trả lời. Cần hỗ trợ? <a href="{escape(public_url('/support#contact'), quote=True)}" style="color:{BRAND_DARK}">Liên hệ SenBox</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>
"""


def plain_footer() -> str:
  return f"\n--\nSenBox · Chăm sóc tận tâm, giao tận tay.\nHỗ trợ: {public_url('/support#contact')}\n"
