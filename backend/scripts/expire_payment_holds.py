"""Run one bounded hold-expiry batch; suitable for an external scheduler."""

import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.features.payments.expiry import process_expired_payment_holds


def main() -> None:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--limit", type=int, default=100)
  args = parser.parse_args()
  if not 1 <= args.limit <= 1000:
    parser.error("--limit must be between 1 and 1000")
  print(f"Expired {process_expired_payment_holds(args.limit)} checkout holds")


if __name__ == "__main__":
  main()
