from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user, get_house_user
from ..services import gen_house_code, ensure_shifts, notify
from .. import models, schemas

router = APIRouter(prefix="/house", tags=["house"])


def _delete_swaps_for_assignments(db: Session, assignment_ids: list[int]):
    if not assignment_ids:
        return
    db.query(models.SwapRequest).filter(
        (models.SwapRequest.assignment_id.in_(assignment_ids)) |
        (models.SwapRequest.target_assignment_id.in_(assignment_ids))
    ).delete(synchronize_session=False)


def _purge_house(db: Session, house_id: int):
    """Elimina una casa rimasta senza membri, con tutti i suoi dati."""
    chore_ids = [c.id for c in db.query(models.Chore).filter_by(house_id=house_id)]
    if chore_ids:
        a_ids = [a for (a,) in db.query(models.ShiftAssignment.id)
                 .join(models.Shift).filter(models.Shift.chore_id.in_(chore_ids))]
        _delete_swaps_for_assignments(db, a_ids)
        db.query(models.Reminder).filter(models.Reminder.chore_id.in_(chore_ids))\
            .delete(synchronize_session=False)
        for c in db.query(models.Chore).filter(models.Chore.id.in_(chore_ids)):
            db.delete(c)
    db.query(models.Message).filter_by(house_id=house_id).delete(synchronize_session=False)
    for e in db.query(models.Expense).filter_by(house_id=house_id):
        db.delete(e)
    house = db.get(models.House, house_id)
    if house:
        db.delete(house)


@router.post("/create", response_model=schemas.HouseOut)
def create_house(body: schemas.HouseCreateIn, user: models.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    if user.house_id:
        raise HTTPException(409, "Fai già parte di una casa")
    house = models.House(name=body.name, code=gen_house_code(db))
    db.add(house)
    db.flush()
    user.house_id = house.id
    db.commit()
    db.refresh(house)
    return house


@router.post("/join", response_model=schemas.HouseOut)
def join_house(body: schemas.HouseJoinIn, user: models.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    if user.house_id:
        raise HTTPException(409, "Fai già parte di una casa")
    house = db.query(models.House).filter_by(code=body.code.upper()).first()
    if not house:
        raise HTTPException(404, "Codice casa non valido")
    user.house_id = house.id
    db.commit()
    db.refresh(house)
    return house


@router.get("", response_model=schemas.HouseOut)
def get_house(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    return db.get(models.House, user.house_id)


@router.post("/leave")
async def leave_house(user: models.User = Depends(get_house_user),
                      db: Session = Depends(get_db)):
    """Abbandona la casa: rimuove l'utente dalle rotazioni, rigenera i turni
    futuri senza di lui e fa scadere gli scambi pendenti che lo coinvolgono.
    Le spese restano come storico. Se la casa resta vuota viene eliminata."""
    house_id = user.house_id
    today = date.today()

    # 1. scambi pendenti che lo coinvolgono -> scaduti + notifica alla controparte
    pending = (db.query(models.SwapRequest).filter_by(status="pending")
               .filter((models.SwapRequest.requester_id == user.id) |
                       (models.SwapRequest.target_user_id == user.id)).all())
    for sr in pending:
        sr.status = "expired"
        other = sr.requester_id if sr.target_user_id == user.id else sr.target_user_id
        await notify(db, other, "swap_expired", "Scambio annullato",
                     f"{user.name} ha abbandonato la casa.", {"swap_id": sr.id})

    # 2. lavori a cui partecipa
    chores = (db.query(models.Chore).join(models.ChoreParticipant)
              .filter(models.Chore.house_id == house_id,
                      models.ChoreParticipant.user_id == user.id).all())
    for chore in chores:
        parts = sorted(chore.participants, key=lambda p: p.position)
        if len(parts) <= 1:
            # era l'unico partecipante: il lavoro non ha più senso
            a_ids = [a for (a,) in db.query(models.ShiftAssignment.id)
                     .join(models.Shift).filter(models.Shift.chore_id == chore.id)]
            _delete_swaps_for_assignments(db, a_ids)
            db.delete(chore)
            continue
        # elimina i turni futuri (verranno rigenerati senza di lui) e le sue
        # assegnazioni nel periodo corrente; lo storico resta intatto
        future = (db.query(models.Shift)
                  .filter(models.Shift.chore_id == chore.id,
                          models.Shift.period_start > today).all())
        current_mine = (db.query(models.ShiftAssignment).join(models.Shift)
                        .filter(models.Shift.chore_id == chore.id,
                                models.ShiftAssignment.user_id == user.id,
                                models.Shift.period_start <= today,
                                models.Shift.period_end >= today).all())
        a_ids = [a.id for s in future for a in s.assignments] + [a.id for a in current_mine]
        _delete_swaps_for_assignments(db, a_ids)
        for a in current_mine:
            db.delete(a)
        for s in future:
            db.delete(s)
        db.flush()
        # esce dalla rotazione e ricompatta le posizioni
        for p in parts:
            if p.user_id == user.id:
                db.delete(p)
        db.flush()
        remaining = sorted((p for p in chore.participants if p.user_id != user.id),
                           key=lambda p: p.position)
        for i, p in enumerate(remaining):
            p.position = i
        if chore.people_per_shift > len(remaining):
            chore.people_per_shift = len(remaining)
        db.commit()
        ensure_shifts(db, chore)

    # 3. promemoria personali
    db.query(models.Reminder).filter_by(user_id=user.id).delete(synchronize_session=False)

    # 4. esce dalla casa
    user.house_id = None
    db.commit()

    members = db.query(models.User).filter_by(house_id=house_id).all()
    if not members:
        _purge_house(db, house_id)
        db.commit()
    else:
        for m in members:
            await notify(db, m.id, "house", f"{user.name} ha lasciato la casa",
                         "I turni sono stati ricalcolati senza di lui/lei.", {})
    return {"ok": True}
