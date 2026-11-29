from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.features.addresses.errors import AddressDefaultConflictError
from app.features.addresses.models import Address


class AddressRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_for_user(self, user_id: UUID) -> list[Address]:
    addresses = self.db.scalars(
      select(Address)
      .where(Address.user_id == user_id, Address.deleted_at.is_(None))
      .order_by(Address.is_default.desc(), Address.created_at.desc()),
    )
    return list(addresses)

  def find_for_user(self, user_id: UUID, address_id: UUID) -> Address | None:
    return self.db.scalar(
      select(Address).where(
        Address.id == address_id,
        Address.user_id == user_id,
        Address.deleted_at.is_(None),
      ),
    )

  def create(
    self,
    user_id: UUID,
    recipient_name: str,
    address: str,
    phone: str,
    is_default: bool,
  ) -> Address:
    if is_default:
      self._clear_default(user_id)

    saved_address = Address(
      user_id=user_id,
      recipient_name=recipient_name,
      address=address,
      phone=phone,
      is_default=is_default,
    )
    self.db.add(saved_address)
    self._commit()
    self.db.refresh(saved_address)
    return saved_address

  def update(
    self,
    saved_address: Address,
    recipient_name: str,
    address: str,
    phone: str,
  ) -> Address:
    saved_address.recipient_name = recipient_name
    saved_address.address = address
    saved_address.phone = phone
    self._commit()
    self.db.refresh(saved_address)
    return saved_address

  def set_default(self, saved_address: Address) -> Address:
    self._clear_default(saved_address.user_id)
    saved_address.is_default = True
    self._commit()
    self.db.refresh(saved_address)
    return saved_address

  def delete(self, saved_address: Address) -> None:
    if saved_address.is_default:
      next_default = self.db.scalar(
        select(Address)
        .where(
          Address.user_id == saved_address.user_id,
          Address.id != saved_address.id,
          Address.deleted_at.is_(None),
        )
        .order_by(Address.created_at.desc())
        .limit(1),
      )
      saved_address.is_default = False
      self.db.flush()
      if next_default is not None:
        next_default.is_default = True

    saved_address.deleted_at = datetime.now(timezone.utc)
    self._commit()

  def _clear_default(self, user_id: UUID) -> None:
    self.db.execute(
      update(Address)
      .where(
        Address.user_id == user_id,
        Address.is_default.is_(True),
        Address.deleted_at.is_(None),
      )
      .values(is_default=False),
    )
    self.db.flush()

  def _commit(self) -> None:
    try:
      self.db.commit()
    except IntegrityError as exc:
      self.db.rollback()
      raise AddressDefaultConflictError(
        "The default address changed concurrently. Refresh and try again.",
      ) from exc
