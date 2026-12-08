"""Short-lived authentication challenges and stable Google identities.

Imported by auth.router before startup Base.metadata.create_all. No existing
user columns or password hashes need migration.
"""
from uuid import UUID
from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


class EmailChallenge(Base):
  __tablename__ = "auth_email_challenges"
  key: Mapped[str] = mapped_column(String(64), primary_key=True)
  purpose: Mapped[str] = mapped_column(String(16), nullable=False)
  email: Mapped[str] = mapped_column(String(255), nullable=False)
  user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
  admin_id: Mapped[UUID | None] = mapped_column(ForeignKey("admins.id", ondelete="CASCADE"), nullable=True)
  password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
  digest: Mapped[str] = mapped_column(String(64), nullable=False)
  expires_at: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
  sent_at: Mapped[int] = mapped_column(Integer, nullable=False)
  attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class GoogleFlow(Base):
  __tablename__ = "auth_google_flows"
  key: Mapped[str] = mapped_column(String(64), primary_key=True)
  purpose: Mapped[str] = mapped_column(String(16), nullable=False)
  browser_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
  nonce: Mapped[str | None] = mapped_column(String(128), nullable=True)
  verifier: Mapped[str | None] = mapped_column(String(128), nullable=True)
  user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
  expires_at: Mapped[int] = mapped_column(Integer, index=True, nullable=False)


class GoogleIdentity(Base):
  __tablename__ = "auth_google_identities"
  subject: Mapped[str] = mapped_column(String(255), primary_key=True)
  user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
