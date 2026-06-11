import json
import logging
from pywebpush import webpush, WebPushException
from sqlalchemy.orm import Session
from . import models
from .config import VAPID_PRIVATE_KEY, VAPID_CLAIMS_EMAIL

log = logging.getLogger("push")


def send_web_push(db: Session, user_id: int, title: str, body: str, data: dict | None = None):
    """Invia una notifica Web Push a tutte le sottoscrizioni dell'utente."""
    if not VAPID_PRIVATE_KEY:
        return
    subs = db.query(models.PushSubscription).filter_by(user_id=user_id).all()
    payload = json.dumps({"title": title, "body": body, "data": data or {}})
    for sub in subs:
        try:
            webpush(
                subscription_info={"endpoint": sub.endpoint,
                                   "keys": {"p256dh": sub.p256dh, "auth": sub.auth}},
                data=payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims={"sub": VAPID_CLAIMS_EMAIL},
            )
        except WebPushException as e:
            log.warning("Push fallita: %s", e)
            if e.response is not None and e.response.status_code in (404, 410):
                db.delete(sub)
                db.commit()
        except Exception as e:
            log.warning("Push errore: %s", e)
