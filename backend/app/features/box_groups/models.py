from __future__ import annotations

from uuid import UUID

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.features.categories.models import ProductCategory


class BoxGroup(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "box_groups"
  __table_args__ = (
    CheckConstraint("display_order >= 0", name="ck_box_groups_nonnegative_order"),
  )

  name_en: Mapped[str] = mapped_column(String(120), nullable=False)
  name_vi: Mapped[str] = mapped_column(String(120), nullable=False)
  description_en: Mapped[str] = mapped_column(String(240), default="", nullable=False)
  description_vi: Mapped[str] = mapped_column(String(240), default="", nullable=False)
  species: Mapped[str] = mapped_column(
    String(3),
    default="DOG",
    server_default=text("'DOG'"),
    nullable=False,
  )
  is_active: Mapped[bool] = mapped_column(
    Boolean,
    default=True,
    server_default=text("true"),
    nullable=False,
  )
  display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  categories: Mapped[list[BoxGroupCategory]] = relationship(
    back_populates="group",
    cascade="all, delete-orphan",
    order_by="BoxGroupCategory.display_order",
  )


class BoxGroupCategory(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "box_group_categories"
  __table_args__ = (
    CheckConstraint(
      "display_order >= 0",
      name="ck_box_group_categories_nonnegative_order",
    ),
  )

  group_id: Mapped[UUID] = mapped_column(
    ForeignKey("box_groups.id", ondelete="CASCADE"),
    nullable=False,
    index=True,
  )
  category_id: Mapped[UUID] = mapped_column(
    ForeignKey("product_categories.id"),
    nullable=False,
    index=True,
  )
  required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
  display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  group: Mapped[BoxGroup] = relationship(back_populates="categories")
  category: Mapped[ProductCategory] = relationship()
