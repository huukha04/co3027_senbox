"""Remove expired challenges, including pending registration hashes, when idle."""
import asyncio
import logging
import time
from sqlalchemy import delete
from app.core.database import SessionLocal
from app.features.auth.advanced_models import EmailChallenge, GoogleFlow

logger = logging.getLogger(__name__)


def purge_expired_challenges():
  now = int(time.time())
  with SessionLocal() as db:
    db.execute(delete(EmailChallenge).where(EmailChallenge.expires_at <= now))
    db.execute(delete(GoogleFlow).where(GoogleFlow.expires_at <= now))
    db.commit()


async def run_auth_challenge_cleanup_worker():
  while True:
    try:
      await asyncio.to_thread(purge_expired_challenges)
    except Exception:
      logger.warning("Authentication challenge cleanup temporarily unavailable")
    await asyncio.sleep(60)


class OAuthCallbackLogFilter(logging.Filter):
  """OAuth codes/state must not enter ordinary Uvicorn access logs."""
  def filter(self, record: logging.LogRecord) -> bool:
    args = record.args
    if isinstance(args, tuple) and len(args) >= 3 and isinstance(args[2], str):
      if "/auth/google/callback" in args[2].split("?", 1)[0]:
        return False
    return True
