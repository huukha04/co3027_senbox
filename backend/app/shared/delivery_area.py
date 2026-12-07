"""Delivery coverage rules shared by saved addresses and checkout."""

import unicodedata

SUPPORTED_DELIVERY_AREA_ERROR = "SenBox currently delivers only within Ho Chi Minh City"

# Accepted spellings of Ho Chi Minh City, compared without accents, case, or punctuation.
_HCMC_MARKERS = ("ho chi minh", "hochiminh", "tphcm", "tp hcm", "hcmc")


def _normalize(value: str) -> str:
  decomposed = unicodedata.normalize("NFD", value.replace("đ", "d").replace("Đ", "D"))
  ascii_text = "".join(char for char in decomposed if unicodedata.category(char) != "Mn")
  cleaned = "".join(char if char.isalnum() else " " for char in ascii_text.lower())
  return " ".join(cleaned.split())


def is_supported_delivery_address(address: str) -> bool:
  normalized = _normalize(address)
  return any(marker in normalized for marker in _HCMC_MARKERS)


def require_supported_delivery_address(address: str | None) -> str | None:
  if address is not None and not is_supported_delivery_address(address):
    raise ValueError(SUPPORTED_DELIVERY_AREA_ERROR)
  return address
