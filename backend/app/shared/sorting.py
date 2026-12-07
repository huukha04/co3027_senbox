"""Whitelisted column sorting for admin list endpoints."""

from typing import Literal

from sqlalchemy.sql.elements import ColumnElement

SortDirection = Literal["asc", "desc"]


def sort_clauses(
  columns: tuple[ColumnElement, ...] | ColumnElement,
  direction: SortDirection,
  *tiebreakers: ColumnElement,
) -> tuple[ColumnElement, ...]:
  """Order by the chosen column(s) in the given direction, then by stable tiebreakers."""
  chosen = columns if isinstance(columns, tuple) else (columns,)
  ordered = tuple(column.asc() if direction == "asc" else column.desc() for column in chosen)
  return ordered + tuple(tiebreakers)
