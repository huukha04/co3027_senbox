from uuid import UUID

from app.features.addresses.repositories import AddressRepository
from app.features.addresses.schemas import AddressCreateRequest, AddressUpdateRequest
from app.features.addresses.models import Address


class AddressUseCases:
  def __init__(self, repository: AddressRepository) -> None:
    self.repository = repository

  def list_for_user(self, user_id: UUID) -> list[Address]:
    return self.repository.list_for_user(user_id)

  def create(self, user_id: UUID, payload: AddressCreateRequest) -> Address:
    has_addresses = bool(self.repository.list_for_user(user_id))
    return self.repository.create(
      user_id=user_id,
      recipient_name=payload.recipient_name,
      address=payload.address,
      phone=payload.phone,
      is_default=payload.is_default or not has_addresses,
    )

  def update(
    self,
    user_id: UUID,
    address_id: UUID,
    payload: AddressUpdateRequest,
  ) -> Address | None:
    saved_address = self.repository.find_for_user(user_id, address_id)
    if saved_address is None:
      return None
    return self.repository.update(
      saved_address,
      recipient_name=payload.recipient_name,
      address=payload.address,
      phone=payload.phone,
    )

  def set_default(self, user_id: UUID, address_id: UUID) -> Address | None:
    saved_address = self.repository.find_for_user(user_id, address_id)
    if saved_address is None:
      return None
    if saved_address.is_default:
      return saved_address
    return self.repository.set_default(saved_address)

  def delete(self, user_id: UUID, address_id: UUID) -> bool:
    saved_address = self.repository.find_for_user(user_id, address_id)
    if saved_address is None:
      return False
    self.repository.delete(saved_address)
    return True
