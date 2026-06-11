from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_house_user
from ..services import ensure_shifts, notify
from .. import models, schemas

router = APIRouter(prefix="/chores", tags=["chores"])


def _to_out(c: models.Chore) -> dict:
    return {"id": c.id, "name": c.name, "description": c.description, "icon": c.icon,
            "frequency_days": c.frequency_days, "people_per_shift": c.people_per_shift,
            "start_date": c.start_date, "created_by": c.created_by,
            "participants": [p.user for p in
                             sorted(c.participants, key=lambda p: p.position)]}


@router.get("", response_model=list[schemas.ChoreOut])
def list_chores(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    chores = db.query(models.Chore).filter_by(house_id=user.house_id).all()
    return [_to_out(c) for c in chores]


@router.post("", response_model=schemas.ChoreOut)
async def create_chore(body: schemas.ChoreCreateIn, user: models.User = Depends(get_house_user),
                       db: Session = Depends(get_db)):
    members = {u.id for u in db.query(models.User).filter_by(house_id=user.house_id).all()}
    if not set(body.participant_ids).issubset(members):
        raise HTTPException(400, "Alcuni partecipanti non fanno parte della casa")
    chore = models.Chore(house_id=user.house_id, name=body.name, description=body.description,
                         icon=body.icon, frequency_days=body.frequency_days,
                         people_per_shift=min(body.people_per_shift, len(body.participant_ids)),
                         start_date=body.start_date, created_by=user.id)
    db.add(chore)
    db.flush()
    for i, uid in enumerate(body.participant_ids):
        db.add(models.ChoreParticipant(chore_id=chore.id, user_id=uid, position=i))
    db.commit()
    db.refresh(chore)
    ensure_shifts(db, chore)
    for uid in body.participant_ids:
        if uid != user.id:
            await notify(db, uid, "chore_new", f"Nuovo lavoro: {chore.name}",
                         f"{user.name} ti ha incluso nella rotazione", {"chore_id": chore.id})
    return _to_out(chore)


@router.delete("/{chore_id}")
def delete_chore(chore_id: int, user: models.User = Depends(get_house_user),
                 db: Session = Depends(get_db)):
    chore = db.get(models.Chore, chore_id)
    if not chore or chore.house_id != user.house_id:
        raise HTTPException(404, "Lavoro non trovato")
    db.query(models.SwapRequest).filter(
        models.SwapRequest.assignment_id.in_(
            db.query(models.ShiftAssignment.id).join(models.Shift)
            .filter(models.Shift.chore_id == chore.id))).delete(synchronize_session=False)
    db.delete(chore)
    db.commit()
    return {"ok": True}
