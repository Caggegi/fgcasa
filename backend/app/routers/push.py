from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from ..config import VAPID_PUBLIC_KEY
from .. import models, schemas

router = APIRouter(prefix="/push", tags=["push"])


@router.get("/public-key")
def public_key():
    return {"publicKey": VAPID_PUBLIC_KEY}


@router.post("/subscribe")
def subscribe(body: schemas.PushSubIn, user: models.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    existing = db.query(models.PushSubscription).filter_by(endpoint=body.endpoint).first()
    if existing:
        existing.user_id = user.id
        existing.p256dh = body.keys.get("p256dh", "")
        existing.auth = body.keys.get("auth", "")
    else:
        db.add(models.PushSubscription(user_id=user.id, endpoint=body.endpoint,
                                       p256dh=body.keys.get("p256dh", ""),
                                       auth=body.keys.get("auth", "")))
    db.commit()
    return {"ok": True}


@router.post("/unsubscribe")
def unsubscribe(body: schemas.PushSubIn, user: models.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    db.query(models.PushSubscription).filter_by(endpoint=body.endpoint,
                                                user_id=user.id).delete()
    db.commit()
    return {"ok": True}
