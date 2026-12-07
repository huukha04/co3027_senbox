from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class InventoryMovement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "inventory_movements"
  __table_args__ = (
    CheckConstraint("quantity_delta <> 0", name="ck_inventory_movements_nonzero_delta"),
    CheckConstraint("quantity_before >= 0", name="ck_inventory_movements_nonnegative_before"),
    CheckConstraint("quantity_after >= 0", name="ck_inventory_movements_nonnegative_after"),
    Index(
      "ix_inventory_movements_product_created",
      "product_id",
      "created_at",
    ),
  )

  product_id: Mapped[UUID] = mapped_column(
    ForeignKey("products.id", ondelete="RESTRICT"),
    nullable=False,
  )
  admin_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("admins.id", ondelete="SET NULL"),
    nullable=True,
  )
  quantity_delta: Mapped[int] = mapped_column(Integer, nullable=False)
  quantity_before: Mapped[int] = mapped_column(Integer, nullable=False)
  quantity_after: Mapped[int] = mapped_column(Integer, nullable=False)
  reason: Mapped[str] = mapped_column(String(500), nullable=False)
