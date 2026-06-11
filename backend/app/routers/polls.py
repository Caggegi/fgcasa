from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from ..database import get_db
from ..deps import get_house_user
from ..services import notify
from ..ws import manager
from .. import models, schemas

router = APIRouter(prefix="/polls", tags=["polls"])

TASK_OPTIONS = ["Lo faccio io 💪", "Non posso 🙅"]


def _poll_out(p: models.Poll) -> dict:
    return {"id": p.id, "question": p.question, "is_task": p.is_task,
            "created_at": p.created_at, "creator": p.creator,
            "options": [{"id": o.id, "text": o.text,
                         "voters": [v.user for v in o.votes]} for o in p.options]}


def _poll_ws(p: models.Poll) -> dict:
    return {"id": p.id, "question": p.question, "is_task": p.is_task,
            "created_at": p.created_at.isoformat(),
            "creator": {"id": p.creator.id, "name": p.creator.name,
                        "color": p.creator.color, "email": p.creator.email,
                        "house_id": p.creator.house_id},
            "options": [{"id": o.id, "text": o.text,
                         "voters": [{"id": v.user.id, "name": v.user.name,
                                     "color": v.user.color, "email": v.user.email,
                                     "house_id": v.user.house_id}
                                    for v in o.votes]} for o in p.options]}


def _load(db: Session, poll_id: int) -> models.Poll:
    return (db.query(models.Poll)
            .options(joinedload(models.Poll.options).joinedload(models.PollOption.votes)
                     .joinedload(models.PollVote.user),
                     joinedload(models.Poll.creator))
            .filter_by(id=poll_id).one())


@router.get("", response_model=list[schemas.PollOut])
def list_polls(limit: int = 50, user: models.User = Depends(get_house_user),
               db: Session = Depends(get_db)):
    rows = (db.query(models.Poll)
            .options(joinedload(models.Poll.options).joinedload(models.PollOption.votes)
                     .joinedload(models.PollVote.user),
                     joinedload(models.Poll.creator))
            .filter_by(house_id=user.house_id)
            .order_by(models.Poll.id.desc()).limit(limit).all())
    return [_poll_out(p) for p in reversed(rows)]


@router.post("", response_model=schemas.PollOut)
async def create_poll(body: schemas.PollCreateIn, user: models.User = Depends(get_house_user),
                      db: Session = Depends(get_db)):
    options = TASK_OPTIONS if body.is_task else [o.strip() for o in body.options if o.strip()]
    if len(options) < 2:
        raise HTTPException(400, "Servono almeno 2 opzioni")
    poll = models.Poll(house_id=user.house_id, creator_id=user.id,
                       question=body.question.strip(), is_task=body.is_task)
    db.add(poll)
    db.flush()
    for i, text in enumerate(options[:10]):
        db.add(models.PollOption(poll_id=poll.id, text=text[:100], position=i))
    db.commit()
    poll = _load(db, poll.id)
    members = db.query(models.User).filter_by(house_id=user.house_id).all()
    label = "Nuova attività proposta" if body.is_task else "Nuovo sondaggio"
    for m in members:
        if m.id != user.id:
            await notify(db, m.id, "poll", f"{label}: {poll.question}",
                         f"di {user.name} — vota nella chat!", {"poll_id": poll.id})
    await manager.broadcast_house(user.house_id, {"event": "poll", "poll": _poll_ws(poll)})
    return _poll_out(poll)


@router.post("/{poll_id}/vote", response_model=schemas.PollOut)
async def vote(poll_id: int, body: schemas.PollVoteIn,
               user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    poll = db.get(models.Poll, poll_id)
    if not poll or poll.house_id != user.house_id:
        raise HTTPException(404, "Sondaggio non trovato")
    option = db.get(models.PollOption, body.option_id)
    if not option or option.poll_id != poll.id:
        raise HTTPException(400, "Opzione non valida")
    existing = db.query(models.PollVote).filter_by(poll_id=poll.id, user_id=user.id).first()
    if existing:
        existing.option_id = option.id
    else:
        db.add(models.PollVote(poll_id=poll.id, option_id=option.id, user_id=user.id))
    db.commit()

    if poll.is_task:
        task = (db.query(models.AdHocTask)
                .filter_by(poll_id=poll.id, user_id=user.id).first())
        if option.position == 0:  # "Lo faccio io"
            if not task:
                db.add(models.AdHocTask(house_id=user.house_id, poll_id=poll.id,
                                        title=poll.question, user_id=user.id))
                db.commit()
                if poll.creator_id != user.id:
                    await notify(db, poll.creator_id, "adhoc",
                                 f"{user.name} se ne occupa!",
                                 f'"{poll.question}"', {"poll_id": poll.id})
        elif task and not task.done:
            db.delete(task)
            db.commit()

    poll = _load(db, poll_id)
    await manager.broadcast_house(user.house_id, {"event": "poll_update",
                                                  "poll": _poll_ws(poll)})
    return _poll_out(poll)


# ---------- Attività extra (da sondaggi @task) ----------

@router.get("/adhoc", response_model=list[schemas.AdHocTaskOut])
def my_adhoc(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    return (db.query(models.AdHocTask)
            .filter_by(house_id=user.house_id, user_id=user.id, done=False)
            .order_by(models.AdHocTask.created_at.desc()).all())


@router.post("/adhoc/{task_id}/done")
async def adhoc_done(task_id: int, user: models.User = Depends(get_house_user),
                     db: Session = Depends(get_db)):
    t = db.get(models.AdHocTask, task_id)
    if not t or t.house_id != user.house_id:
        raise HTTPException(404, "Attività non trovata")
    if t.user_id != user.id:
        raise HTTPException(403, "Non è una tua attività")
    t.done = True
    t.done_at = datetime.utcnow()
    db.commit()
    members = db.query(models.User).filter_by(house_id=user.house_id).all()
    for m in members:
        if m.id != user.id:
            await notify(db, m.id, "task_done", f"Fatto: {t.title} ✓",
                         f"{user.name} ha completato l'attività", {})
    return {"ok": True}
