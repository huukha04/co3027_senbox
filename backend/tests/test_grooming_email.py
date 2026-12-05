from datetime import date, time
from email.message import EmailMessage

import pytest
from pydantic import SecretStr

from app.core.config.smtp import SMTPSetting
from app.features.grooming_bookings.email_service import (
  BookingEmailEvent,
  SMTPConfigurationError,
  send_grooming_booking_email,
)


@pytest.mark.parametrize(
  ("event", "expected_subject", "expected_phrase"),
  [
    ("booking_received", "Xác nhận đặt lịch chăm sóc thú cưng", "đã được xác nhận"),
    ("cancelled", "Thông báo hủy lịch chăm sóc thú cưng", "đã bị hủy"),
  ],
)
def test_sends_grooming_booking_email(
  monkeypatch: pytest.MonkeyPatch,
  event: BookingEmailEvent,
  expected_subject: str,
  expected_phrase: str,
) -> None:
  messages: list[EmailMessage] = []
  login: list[tuple[str, str]] = []

  class FakeSMTP:
    def __init__(self, host: str, port: int, timeout: int) -> None:
      assert host == "smtp.example.test"
      assert port == 587
      assert timeout == 20

    def __enter__(self):
      return self

    def __exit__(self, *_args: object) -> None:
      return None

    def ehlo(self) -> None:
      pass

    def starttls(self, *, context) -> None:
      assert context is not None

    def login(self, username: str, password: str) -> None:
      login.append((username, password))

    def send_message(self, message: EmailMessage) -> None:
      messages.append(message)

  monkeypatch.setattr(
    "app.features.grooming_bookings.email_service.smtplib.SMTP",
    FakeSMTP,
  )
  smtp_settings = SMTPSetting(
    host="smtp.example.test",
    port=587,
    email="sender@example.test",
    password=SecretStr("test-password"),
    timeout_seconds=20,
  )

  send_grooming_booking_email(
    "customer@example.test",
    "Customer",
    "Milo",
    "Bath",
    "SenBox branch",
    date(2026, 11, 29),
    time(16, 0),
    event,
    smtp_settings,
    cancellation_reason="Staff unavailable" if event == "cancelled" else None,
  )

  assert len(messages) == 1
  assert messages[0]["To"] == "customer@example.test"
  assert messages[0]["From"] == "sender@example.test"
  assert messages[0]["Subject"] == expected_subject
  plain_body = messages[0].get_body(preferencelist=("plain",))
  assert plain_body is not None
  assert expected_phrase in plain_body.get_content()
  html_body = messages[0].get_body(preferencelist=("html",))
  assert html_body is not None
  html_content = html_body.get_content()
  assert "background: #f1f5f9" in html_content
  assert "SenBox" in html_content
  if event == "cancelled":
    assert "Lý do hủy: Staff unavailable" in plain_body.get_content()
    assert "Lý do hủy" in html_content
  assert login == [("sender@example.test", "test-password")]


def test_escapes_customer_content_in_html_email(
  monkeypatch: pytest.MonkeyPatch,
) -> None:
  messages: list[EmailMessage] = []

  class FakeSMTP:
    def __init__(self, *_args, **_kwargs) -> None:
      pass

    def __enter__(self):
      return self

    def __exit__(self, *_args: object) -> None:
      return None

    def ehlo(self) -> None:
      pass

    def starttls(self, *, context) -> None:
      pass

    def login(self, *_args) -> None:
      pass

    def send_message(self, message: EmailMessage) -> None:
      messages.append(message)

  monkeypatch.setattr(
    "app.features.grooming_bookings.email_service.smtplib.SMTP",
    FakeSMTP,
  )
  smtp_settings = SMTPSetting(
    host="smtp.example.test",
    email="sender@example.test",
    password=SecretStr("test-password"),
  )

  send_grooming_booking_email(
    "customer@example.test",
    "<img src=x onerror=alert(1)>",
    "Milo",
    "Bath",
    "SenBox branch",
    date(2026, 11, 29),
    time(16, 0),
    "booking_received",
    smtp_settings,
  )

  html_body = messages[0].get_body(preferencelist=("html",))
  assert html_body is not None
  assert "&lt;img src=x onerror=alert(1)&gt;" in html_body.get_content()
  assert "<img src=x onerror=alert(1)>" not in html_body.get_content()


def test_requires_smtp_configuration(caplog: pytest.LogCaptureFixture) -> None:
  with pytest.raises(SMTPConfigurationError, match="SMTP_HOST"):
    send_grooming_booking_email(
      "customer@example.test",
      "Customer",
      "Milo",
      "Bath",
      "SenBox branch",
      date(2026, 11, 29),
      time(16, 0),
      "booking_received",
      SMTPSetting(host="", email="", password=None),
    )
  assert "SMTP configuration is incomplete" in caplog.text
