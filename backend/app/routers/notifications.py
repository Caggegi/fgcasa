from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from .. import models, schemas

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[schemas.NotificationOut])
def list_notifications(limit: int = 50, user: models.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    return (db.query(models.Notification).filter_by(user_id=user.id)
            .order_by(models.Notification.created_at.desc()).limit(limit).all())


@router.get("/unread-count")
def unread_count(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(models.Notification).filter_by(user_id=user.id, read=False).count()
    return {"count": n}


@router.post("/read-all")
def read_all(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(models.Notification).filter_by(user_id=user.id, read=False)\
        .update({"read": True})
    db.commit()
    return {"ok": True}


@router.post("/{notification_id}/read")
def read_one(notification_id: int, user: models.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    db.query(models.Notification).filter_by(id=notification_id, user_id=user.id)\
        .update({"read": True})
    db.commit()
    return {"ok": True}
