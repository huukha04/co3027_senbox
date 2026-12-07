from sqlalchemy import Boolean, CheckConstraint, Integer, JSON, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class ProductCategory(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "product_categories"
  __table_args__ = (
    CheckConstraint("species IN ('ALL', 'DOG', 'CAT')", name="ck_product_categories_species"),
    CheckConstraint("display_order >= 0", name="ck_product_categories_nonnegative_order"),
  )

  slug: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
  name_en: Mapped[str] = mapped_column(String(120), nullable=False)
  name_vi: Mapped[str] = mapped_column(String(120), nullable=False)
  species: Mapped[str] = mapped_column(String(3), default="ALL", nullable=False)
  slot_keys: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
  is_active: Mapped[bool] = mapped_column(
    Boolean,
    default=True,
    server_default=text("true"),
    nullable=False,
  )
  display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
