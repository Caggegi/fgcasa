from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_house_user
from .. import models, schemas

router = APIRouter(prefix="/reminders", tags=["reminders"])


def _out(r: models.Reminder) -> dict:
    return {"id": r.id, "chore_id": r.chore_id,
            "chore_name": r.chore.name if r.chore else None,
            "days_before": r.days_before, "time_of_day": r.time_of_day,
            "message": r.message, "enabled": r.enabled}


@router.get("", response_model=list[schemas.ReminderOut])
def list_reminders(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    rows = db.query(models.Reminder).filter_by(user_id=user.id).all()
    return [_out(r) for r in rows]


@router.post("", response_model=schemas.ReminderOut)
def create_reminder(body: schemas.ReminderIn, user: models.User = Depends(get_house_user),
                    db: Session = Depends(get_db)):
    if body.chore_id:
        chore = db.get(models.Chore, body.chore_id)
        if not chore or chore.house_id != user.house_id:
            raise HTTPException(404, "Lavoro non trovato")
    r = models.Reminder(user_id=user.id, **body.model_dump())
    db.add(r)
    db.commit()
    db.refresh(r)
    return _out(r)


@router.put("/{reminder_id}", response_model=schemas.ReminderOut)
def update_reminder(reminder_id: int, body: schemas.ReminderIn,
                    user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    r = db.get(models.Reminder, reminder_id)
    if not r or r.user_id != user.id:
        raise HTTPException(404, "Promemoria non trovato")
    for k, v in body.model_dump().items():
        setattr(r, k, v)
    db.commit()
    db.refresh(r)
    return _out(r)


@router.delete("/{reminder_id}")
def delete_reminder(reminder_id: int, user: models.User = Depends(get_house_user),
                    db: Session = Depends(get_db)):
    r = db.get(models.Reminder, reminder_id)
    if not r or r.user_id != user.id:
        raise HTTPException(404, "Promemoria non trovato")
    db.delete(r)
    db.commit()
    return {"ok": True}
