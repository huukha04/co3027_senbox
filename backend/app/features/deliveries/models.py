from sqlalchemy import Boolean, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin


class ShippingCarrier(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "shipping_carriers"
  __table_args__ = (
    UniqueConstraint("name", name="uq_shipping_carriers_name"),
  )

  name: Mapped[str] = mapped_column(String(100), nullable=False)
  is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)