"""Job in background: estensione turni, promemoria, scadenza bollette e scambi."""
import logging
from datetime import date, datetime, timedelta
from apscheduler.schedulers.background import BackgroundScheduler
from .database import SessionLocal
from . import models
from .services import ensure_shifts, notify_threadsafe

log = logging.getLogger("scheduler")
scheduler = BackgroundScheduler(timezone="Europe/Rome")


def extend_all_shifts():
    db = SessionLocal()
    try:
        for chore in db.query(models.Chore).all():
            ensure_shifts(db, chore)
    finally:
        db.close()


def process_reminders():
    """Promemoria personalizzati: avvisa l'utente dei suoi turni in scadenza."""
    db = SessionLocal()
    try:
        now = datetime.now()
        today = date.today()
        reminders = db.query(models.Reminder).filter_by(enabled=True).all()
        for r in reminders:
            if r.last_sent == today:
                continue
            try:
                hh, mm = map(int, r.time_of_day.split(":"))
            except ValueError:
                hh, mm = 18, 0
            if (now.hour, now.minute) < (hh, mm):
                continue
            target_end = today + timedelta(days=r.days_before)
            q = (db.query(models.ShiftAssignment).join(models.Shift)
                 .filter(models.ShiftAssignment.user_id == r.user_id,
                         models.ShiftAssignment.done == False,  # noqa: E712
                         models.Shift.period_end == target_end,
                         models.Shift.period_start <= today + timedelta(days=r.days_before)))
            if r.chore_id:
                q = q.filter(models.Shift.chore_id == r.chore_id)
            pending = q.all()
            if pending:
                names = ", ".join(sorted({a.shift.chore.name for a in pending}))
                body = r.message or f"Da fare entro il {target_end.strftime('%d/%m')}: {names}"
                notify_threadsafe(db, r.user_id, "reminder", "Promemoria turni", body, {})
                r.last_sent = today
                db.commit()
    finally:
        db.close()


def process_bills():
    """Avvisa la casa delle bollette in scadenza (domani o oggi) non pagate."""
    db = SessionLocal()
    try:
        today = date.today()
        bills = (db.query(models.Expense)
                 .filter(models.Expense.is_paid == False,  # noqa: E712
                         models.Expense.due_date.isnot(None),
                         models.Expense.due_date <= today + timedelta(days=1)).all())
        for b in bills:
            # una sola notifica al giorno per bolletta: usa notes come marcatore semplice
            marker = f"[notified:{today.isoformat()}]"
            if marker in (b.notes or ""):
                continue
            members = db.query(models.User).filter_by(house_id=b.house_id).all()
            when = "oggi" if b.due_date <= today else "domani"
            for m in members:
                notify_threadsafe(db, m.id, "bill", f"Bolletta in scadenza {when}",
                                  f"{b.title}: {b.amount}€", {"expense_id": b.id})
            b.notes = (b.notes or "") + marker
            db.commit()
    finally:
        db.close()


def expire_old_swaps():
    """Le richieste di scambio pendenti su periodi ormai conclusi scadono."""
    db = SessionLocal()
    try:
        today = date.today()
        rows = db.query(models.SwapRequest).filter_by(status="pending").all()
        for sr in rows:
            if sr.assignment.shift.period_end < today:
                sr.status = "expired"
                db.commit()
                notify_threadsafe(db, sr.requester_id, "swap_expired",
                                  "Richiesta di scambio scaduta",
                                  f"{sr.assignment.shift.chore.name}: il periodo è terminato.",
                                  {"swap_id": sr.id})
    finally:
        db.close()


def start_scheduler():
    scheduler.add_job(extend_all_shifts, "interval", hours=6, id="extend_shifts")
    scheduler.add_job(process_reminders, "interval", minutes=5, id="reminders")
    scheduler.add_job(process_bills, "interval", hours=1, id="bills")
    scheduler.add_job(expire_old_swaps, "interval", hours=1, id="swaps")
    scheduler.start()
    log.info("Scheduler avviato")
