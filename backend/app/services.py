"""Logica di dominio: codici casa, rotazione turni, scambi, notifiche."""
import asyncio
import json
import random
import string
from datetime import date, timedelta
from sqlalchemy.orm import Session
from . import models
from .config import SHIFT_HORIZON_PERIODS
from .push import send_web_push
from .ws import manager

# Loop asyncio principale, impostato all'avvio (serve allo scheduler in thread separato)
MAIN_LOOP: asyncio.AbstractEventLoop | None = None


def gen_house_code(db: Session) -> str:
    chars = string.ascii_uppercase + string.digits
    while True:
        code = "".join(random.choices(chars, k=6))
        if not db.query(models.House).filter_by(code=code).first():
            return code


# ---------- Notifiche ----------

def _notify_db(db: Session, user_id: int, ntype: str, title: str, body: str = "",
               data: dict | None = None) -> models.Notification:
    n = models.Notification(user_id=user_id, type=ntype, title=title, body=body,
                            data=json.dumps(data or {}))
    db.add(n)
    db.commit()
    db.refresh(n)
    send_web_push(db, user_id, title, body, data)
    return n


def _ws_payload(n: models.Notification) -> dict:
    return {"event": "notification",
            "notification": {"id": n.id, "type": n.type, "title": n.title,
                             "body": n.body, "data": n.data, "read": n.read,
                             "created_at": n.created_at.isoformat()}}


async def notify(db: Session, user_id: int, ntype: str, title: str, body: str = "",
                 data: dict | None = None):
    """Da endpoint async: DB + push + WebSocket."""
    n = _notify_db(db, user_id, ntype, title, body, data)
    await manager.send_user(None, user_id, _ws_payload(n))


def notify_threadsafe(db: Session, user_id: int, ntype: str, title: str, body: str = "",
                      data: dict | None = None):
    """Dallo scheduler (thread separato)."""
    n = _notify_db(db, user_id, ntype, title, body, data)
    if MAIN_LOOP and MAIN_LOOP.is_running():
        asyncio.run_coroutine_threadsafe(
            manager.send_user(None, user_id, _ws_payload(n)), MAIN_LOOP)


# ---------- Rotazione turni ----------

def ensure_shifts(db: Session, chore: models.Chore):
    """Genera i turni futuri mancanti. La rotazione è deterministica sul numero
    di periodo (seq): periodo k -> partecipanti con indice (k*n + j) % m."""
    parts = sorted(chore.participants, key=lambda p: p.position)
    m = len(parts)
    if m == 0:
        return
    n = min(chore.people_per_shift, m)
    today = date.today()
    last = (db.query(models.Shift).filter_by(chore_id=chore.id)
            .order_by(models.Shift.seq.desc()).first())
    if last:
        k = last.seq + 1
    else:
        # primo periodo che non è già completamente passato
        if today > chore.start_date:
            k = (today - chore.start_date).days // chore.frequency_days
        else:
            k = 0
    horizon = today + timedelta(days=SHIFT_HORIZON_PERIODS * chore.frequency_days)
    while True:
        start = chore.start_date + timedelta(days=k * chore.frequency_days)
        if start > horizon:
            break
        shift = models.Shift(chore_id=chore.id, seq=k, period_start=start,
                             period_end=start + timedelta(days=chore.frequency_days - 1))
        db.add(shift)
        db.flush()
        for j in range(n):
            user = parts[(k * n + j) % m].user_id
            db.add(models.ShiftAssignment(shift_id=shift.id, user_id=user))
        k += 1
    db.commit()


def find_swap_target(db: Session, chore: models.Chore, requester_id: int,
                     after_seq: int) -> models.ShiftAssignment | None:
    """Trova il prossimo assegnatario (diverso dal richiedente) dopo il periodo
    after_seq. Se prima si incontra di nuovo il richiedente (il suo turno
    successivo), lo scambio non è più possibile -> None."""
    rows = (db.query(models.ShiftAssignment)
            .join(models.Shift)
            .filter(models.Shift.chore_id == chore.id, models.Shift.seq > after_seq,
                    models.ShiftAssignment.done == False)  # noqa: E712
            .order_by(models.Shift.seq, models.ShiftAssignment.id)
            .all())
    for a in rows:
        if a.user_id == requester_id:
            return None  # raggiunto il proprio turno successivo: stop
        return a  # il primo assegnatario diverso dal richiedente
    return None
