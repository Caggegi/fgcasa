from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from ..database import get_db
from ..deps import get_house_user
from ..services import find_swap_target, notify
from ..ws import manager
from .. import models, schemas

router = APIRouter(prefix="/shifts", tags=["shifts"])


def _shift_out(s: models.Shift) -> dict:
    return {"id": s.id, "chore_id": s.chore_id, "chore_name": s.chore.name,
            "chore_icon": s.chore.icon, "seq": s.seq, "period_start": s.period_start,
            "period_end": s.period_end,
            "assignments": [{"id": a.id, "user": a.user, "done": a.done, "done_at": a.done_at}
                            for a in s.assignments]}


def _swap_out(sr: models.SwapRequest) -> dict:
    return {"id": sr.id, "status": sr.status, "requester": sr.requester,
            "target_user": sr.target_user, "chore_name": sr.assignment.shift.chore.name,
            "period_start": sr.assignment.shift.period_start,
            "period_end": sr.assignment.shift.period_end,
            "target_period_start": sr.target_assignment.shift.period_start,
            "target_period_end": sr.target_assignment.shift.period_end,
            "created_at": sr.created_at, "assignment_id": sr.assignment_id}


@router.get("/calendar", response_model=list[schemas.ShiftOut])
def calendar(date_from: date, date_to: date, chore_id: int | None = None,
             user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    q = (db.query(models.Shift).join(models.Chore)
         .options(joinedload(models.Shift.assignments).joinedload(models.ShiftAssignment.user),
                  joinedload(models.Shift.chore))
         .filter(models.Chore.house_id == user.house_id,
                 models.Shift.period_start <= date_to,
                 models.Shift.period_end >= date_from))
    if chore_id:
        q = q.filter(models.Shift.chore_id == chore_id)
    return [_shift_out(s) for s in q.order_by(models.Shift.period_start).all()]


@router.get("/mine", response_model=list[schemas.ShiftOut])
def my_shifts(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    """Turni correnti e futuri dell'utente."""
    today = date.today()
    rows = (db.query(models.Shift).join(models.ShiftAssignment)
            .options(joinedload(models.Shift.assignments).joinedload(models.ShiftAssignment.user),
                     joinedload(models.Shift.chore))
            .filter(models.ShiftAssignment.user_id == user.id,
                    models.Shift.period_end >= today)
            .order_by(models.Shift.period_start).all())
    return [_shift_out(s) for s in rows]


@router.post("/assignments/{assignment_id}/done")
async def mark_done(assignment_id: int, user: models.User = Depends(get_house_user),
                    db: Session = Depends(get_db)):
    a = db.get(models.ShiftAssignment, assignment_id)
    if not a or a.shift.chore.house_id != user.house_id:
        raise HTTPException(404, "Turno non trovato")
    if a.user_id != user.id:
        raise HTTPException(403, "Non è il tuo turno")
    a.done = True
    a.done_at = datetime.utcnow()
    db.commit()
    chore = a.shift.chore
    members = db.query(models.User).filter_by(house_id=user.house_id).all()
    for m in members:
        if m.id != user.id:
            await notify(db, m.id, "task_done", f"{chore.name} completato ✓",
                         f"{user.name} ha completato il lavoro", {"chore_id": chore.id})
    await manager.broadcast_house(user.house_id, {"event": "shift_done",
                                                  "assignment_id": a.id,
                                                  "chore_id": chore.id})
    return {"ok": True}


@router.post("/assignments/{assignment_id}/remind")
async def remind(assignment_id: int, user: models.User = Depends(get_house_user),
                 db: Session = Depends(get_db)):
    a = db.get(models.ShiftAssignment, assignment_id)
    if not a or a.shift.chore.house_id != user.house_id:
        raise HTTPException(404, "Turno non trovato")
    if a.user_id == user.id:
        raise HTTPException(400, "Non puoi ricordarlo a te stesso")
    if a.done:
        raise HTTPException(400, "Turno già completato")
    await notify(db, a.user_id, "remind", f"Promemoria: {a.shift.chore.name}",
                 f"{user.name} ti ricorda di fare questo lavoro",
                 {"chore_id": a.shift.chore_id, "assignment_id": a.id})
    return {"ok": True}


# ---------- Scambi turno ----------

@router.post("/assignments/{assignment_id}/swap", response_model=schemas.SwapRequestOut)
async def request_swap(assignment_id: int, user: models.User = Depends(get_house_user),
                       db: Session = Depends(get_db)):
    a = db.get(models.ShiftAssignment, assignment_id)
    if not a or a.shift.chore.house_id != user.house_id:
        raise HTTPException(404, "Turno non trovato")
    if a.user_id != user.id:
        raise HTTPException(403, "Non è il tuo turno")
    if a.done:
        raise HTTPException(400, "Turno già completato")
    if a.shift.period_end < date.today():
        raise HTTPException(400, "Il periodo è già passato")
    existing = (db.query(models.SwapRequest)
                .filter_by(assignment_id=a.id, status="pending").first())
    if existing:
        raise HTTPException(409, "Hai già una richiesta di scambio in corso per questo turno")
    target = find_swap_target(db, a.shift.chore, user.id, a.shift.seq)
    if not target:
        raise HTTPException(400, "Scambio non possibile: il prossimo turno è di nuovo il tuo")
    sr = models.SwapRequest(assignment_id=a.id, requester_id=user.id,
                            target_assignment_id=target.id, target_user_id=target.user_id)
    db.add(sr)
    db.commit()
    db.refresh(sr)
    await notify(db, target.user_id, "swap_request",
                 f"Richiesta di scambio: {a.shift.chore.name}",
                 f"{user.name} ti chiede di scambiare il turno "
                 f"({a.shift.period_start.strftime('%d/%m')} - {a.shift.period_end.strftime('%d/%m')})",
                 {"swap_id": sr.id})
    return _swap_out(sr)


@router.get("/swaps", response_model=list[schemas.SwapRequestOut])
def list_swaps(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    rows = (db.query(models.SwapRequest)
            .filter((models.SwapRequest.requester_id == user.id) |
                    (models.SwapRequest.target_user_id == user.id))
            .order_by(models.SwapRequest.created_at.desc()).limit(50).all())
    return [_swap_out(sr) for sr in rows]


@router.post("/swaps/{swap_id}/accept", response_model=schemas.SwapRequestOut)
async def accept_swap(swap_id: int, user: models.User = Depends(get_house_user),
                      db: Session = Depends(get_db)):
    sr = db.get(models.SwapRequest, swap_id)
    if not sr or sr.status != "pending":
        raise HTTPException(404, "Richiesta non trovata o non più attiva")
    if sr.target_user_id != user.id:
        raise HTTPException(403, "La richiesta non è rivolta a te")
    # scambia gli assegnatari dei due turni
    a, b = sr.assignment, sr.target_assignment
    a.user_id, b.user_id = b.user_id, a.user_id
    sr.status = "accepted"
    db.commit()
    db.refresh(sr)
    await notify(db, sr.requester_id, "swap_accepted",
                 f"Scambio accettato: {a.shift.chore.name}",
                 f"{user.name} farà il tuo turno. A te toccherà il periodo "
                 f"{b.shift.period_start.strftime('%d/%m')} - {b.shift.period_end.strftime('%d/%m')}",
                 {"swap_id": sr.id})
    await manager.broadcast_house(user.house_id, {"event": "shifts_changed",
                                                  "chore_id": a.shift.chore_id})
    return _swap_out(sr)


@router.post("/swaps/{swap_id}/decline", response_model=schemas.SwapRequestOut)
async def decline_swap(swap_id: int, user: models.User = Depends(get_house_user),
                       db: Session = Depends(get_db)):
    """Il destinatario rifiuta: la richiesta passa al successore. Se si arriva
    al turno successivo del richiedente, la richiesta scade e deve fare il turno."""
    sr = db.get(models.SwapRequest, swap_id)
    if not sr or sr.status != "pending":
        raise HTTPException(404, "Richiesta non trovata o non più attiva")
    if sr.target_user_id != user.id:
        raise HTTPException(403, "La richiesta non è rivolta a te")
    chore = sr.assignment.shift.chore
    nxt = find_swap_target(db, chore, sr.requester_id, sr.target_assignment.shift.seq)
    if nxt:
        sr.target_assignment_id = nxt.id
        sr.target_user_id = nxt.user_id
        db.commit()
        db.refresh(sr)
        await notify(db, nxt.user_id, "swap_request",
                     f"Richiesta di scambio: {chore.name}",
                     f"{sr.requester.name} ti chiede di scambiare il turno",
                     {"swap_id": sr.id})
    else:
        sr.status = "expired"
        db.commit()
        db.refresh(sr)
        await notify(db, sr.requester_id, "swap_expired",
                     f"Scambio non possibile: {chore.name}",
                     "Nessuno può sostituirti: il turno resta tuo.",
                     {"swap_id": sr.id})
    return _swap_out(sr)
