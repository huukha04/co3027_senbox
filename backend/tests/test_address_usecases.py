from datetime import datetime, timezone
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError

from app.features.addresses.models import Address
from app.features.addresses.schemas import AddressCreateRequest
from app.features.addresses.usecases import AddressUseCases


class FakeAddressRepository:
  def __init__(self) -> None:
    self.addresses: list[Address] = []

  def list_for_user(self, user_id: UUID) -> list[Address]:
    return [address for address in self.addresses if address.user_id == user_id]

  def create(
    self,
    user_id: UUID,
    recipient_name: str,
    address: str,
    phone: str,
    is_default: bool,
  ) -> Address:
    if is_default:
      for existing in self.addresses:
        if existing.user_id == user_id:
          existing.is_default = False

    saved_address = Address(
      id=uuid4(),
      user_id=user_id,
      recipient_name=recipient_name,
      address=address,
      phone=phone,
      is_default=is_default,
      created_at=datetime.now(timezone.utc),
      updated_at=datetime.now(timezone.utc),
    )
    self.addresses.append(saved_address)
    return saved_address


def create_payload(*, is_default: bool = False) -> AddressCreateRequest:
  return AddressCreateRequest(
    recipient_name="Nguyen Minh Anh",
    address="123 Nguyen Van Troi, Phu Nhuan, Ho Chi Minh City",
    phone="0901234567",
    is_default=is_default,
  )


def test_first_address_is_default_even_when_not_requested() -> None:
  repository = FakeAddressRepository()
  usecases = AddressUseCases(repository)
  user_id = uuid4()

  saved_address = usecases.create(user_id, create_payload())

  assert saved_address.is_default is True
  assert saved_address.user_id == user_id


def test_only_requested_address_becomes_default() -> None:
  repository = FakeAddressRepository()
  usecases = AddressUseCases(repository)
  user_id = uuid4()
  first = usecases.create(user_id, create_payload())

  second = usecases.create(user_id, create_payload(is_default=True))
  addresses = repository.list_for_user(user_id)

  assert first.is_default is False
  assert second.is_default is True
  assert sum(address.is_default for address in addresses) == 1


def test_client_cannot_assign_an_address_to_another_user() -> None:
  with pytest.raises(ValidationError, match="user_id"):
    AddressCreateRequest(
      recipient_name="Nguyen Minh Anh",
      address="123 Nguyen Van Troi, Phu Nhuan, Ho Chi Minh City",
      phone="0901234567",
      user_id=str(uuid4()),
    )
