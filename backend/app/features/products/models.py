from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, ForeignKey, Integer, JSON, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.features.categories.models import ProductCategory


class Product(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "products"
  __table_args__ = (
    CheckConstraint("price_vnd >= 0", name="ck_products_price_nonnegative"),
    CheckConstraint("stock_quantity >= 0", name="ck_products_stock_nonnegative"),
    CheckConstraint("reserved_quantity >= 0", name="ck_products_reserved_nonnegative"),
    CheckConstraint(
      "reserved_quantity <= stock_quantity",
      name="ck_products_reserved_within_stock",
    ),
  )

  name: Mapped[str] = mapped_column(String(180), nullable=False)
  slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
  category: Mapped[str] = mapped_column(String(120), default="", nullable=False)
  category_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("product_categories.id"),
    nullable=True,
    index=True,
  )
  category_record: Mapped[ProductCategory | None] = relationship()
  species: Mapped[str] = mapped_column(String(16), default="ALL", nullable=False)
  brand: Mapped[str] = mapped_column(String(120), default="", nullable=False)
  description: Mapped[str] = mapped_column(Text, default="", nullable=False)
  allergen_tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
  image_url: Mapped[str] = mapped_column(String(1000), default="", nullable=False)
  price_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  stock_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  reserved_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  is_active: Mapped[bool] = mapped_column(
    Boolean,
    default=True,
    server_default=text("true"),
    nullable=False,
  )
