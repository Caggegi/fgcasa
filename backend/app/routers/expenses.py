from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from ..database import get_db
from ..deps import get_house_user
from ..services import notify
from .. import models, schemas

router = APIRouter(prefix="/expenses", tags=["expenses"])


def _load(db: Session, house_id: int):
    return (db.query(models.Expense)
            .options(joinedload(models.Expense.splits).joinedload(models.ExpenseSplit.user),
                     joinedload(models.Expense.paid_by))
            .filter_by(house_id=house_id)
            .order_by(models.Expense.date.desc(), models.Expense.id.desc()))


@router.get("", response_model=list[schemas.ExpenseOut])
def list_expenses(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    return _load(db, user.house_id).limit(200).all()


@router.post("", response_model=schemas.ExpenseOut)
async def create_expense(body: schemas.ExpenseCreateIn,
                         user: models.User = Depends(get_house_user),
                         db: Session = Depends(get_db)):
    members = {u.id for u in db.query(models.User).filter_by(house_id=user.house_id).all()}
    if not set(body.split_user_ids).issubset(members):
        raise HTTPException(400, "Alcuni utenti non fanno parte della casa")
    is_bill = body.category == "bolletta"
    exp = models.Expense(house_id=user.house_id, title=body.title, amount=body.amount,
                         category=body.category, date=body.date, due_date=body.due_date,
                         is_paid=body.is_paid if is_bill else True,
                         paid_by_id=user.id if (not is_bill or body.is_paid) else None,
                         notes=body.notes, created_by=user.id)
    db.add(exp)
    db.flush()
    n = len(body.split_user_ids)
    share = (body.amount / n).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    rest = body.amount - share * n
    for i, uid in enumerate(body.split_user_ids):
        amt = share + (rest if i == 0 else 0)
        db.add(models.ExpenseSplit(expense_id=exp.id, user_id=uid, amount=amt,
                                   settled=(uid == exp.paid_by_id)))
    db.commit()
    for uid in body.split_user_ids:
        if uid != user.id:
            label = "bolletta" if is_bill else "spesa"
            await notify(db, uid, "expense", f"Nuova {label}: {exp.title}",
                         f"{user.name} ha aggiunto {exp.amount}€ (la tua parte: {share}€)",
                         {"expense_id": exp.id})
    return _load(db, user.house_id).filter(models.Expense.id == exp.id).one()


@router.post("/{expense_id}/pay", response_model=schemas.ExpenseOut)
async def pay_bill(expense_id: int, user: models.User = Depends(get_house_user),
                   db: Session = Depends(get_db)):
    exp = db.get(models.Expense, expense_id)
    if not exp or exp.house_id != user.house_id:
        raise HTTPException(404, "Spesa non trovata")
    if exp.is_paid:
        raise HTTPException(400, "Già pagata")
    exp.is_paid = True
    exp.paid_by_id = user.id
    for s in exp.splits:
        if s.user_id == user.id:
            s.settled = True
    db.commit()
    others = db.query(models.User).filter(models.User.house_id == user.house_id,
                                          models.User.id != user.id).all()
    for m in others:
        await notify(db, m.id, "bill", f"Bolletta pagata: {exp.title}",
                     f"{user.name} ha pagato {exp.amount}€", {"expense_id": exp.id})
    return _load(db, user.house_id).filter(models.Expense.id == exp.id).one()


@router.post("/splits/{split_id}/settle")
def settle_split(split_id: int, user: models.User = Depends(get_house_user),
                 db: Session = Depends(get_db)):
    s = db.get(models.ExpenseSplit, split_id)
    if not s or s.expense.house_id != user.house_id:
        raise HTTPException(404, "Quota non trovata")
    if user.id not in (s.user_id, s.expense.paid_by_id):
        raise HTTPException(403, "Solo il debitore o chi ha pagato può saldare")
    s.settled = True
    db.commit()
    return {"ok": True}


@router.delete("/{expense_id}")
def delete_expense(expense_id: int, user: models.User = Depends(get_house_user),
                   db: Session = Depends(get_db)):
    exp = db.get(models.Expense, expense_id)
    if not exp or exp.house_id != user.house_id:
        raise HTTPException(404, "Spesa non trovata")
    if exp.created_by != user.id:
        raise HTTPException(403, "Solo chi l'ha creata può eliminarla")
    db.delete(exp)
    db.commit()
    return {"ok": True}


@router.get("/balances", response_model=list[schemas.BalanceOut])
def balances(user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    """Saldi netti tra coppie di coinquilini (quote non saldate di spese pagate)."""
    rows = (db.query(models.ExpenseSplit).join(models.Expense)
            .options(joinedload(models.ExpenseSplit.user),
                     joinedload(models.ExpenseSplit.expense).joinedload(models.Expense.paid_by))
            .filter(models.Expense.house_id == user.house_id,
                    models.ExpenseSplit.settled == False,  # noqa: E712
                    models.Expense.paid_by_id.isnot(None)).all())
    net: dict[tuple[int, int], Decimal] = defaultdict(lambda: Decimal("0"))
    users: dict[int, models.User] = {}
    for s in rows:
        payer = s.expense.paid_by
        if s.user_id == payer.id:
            continue
        users[s.user_id] = s.user
        users[payer.id] = payer
        a, b = sorted((s.user_id, payer.id))
        # positivo: a deve a b
        net[(a, b)] += s.amount if s.user_id == a else -s.amount
    out = []
    for (a, b), amt in net.items():
        if amt > Decimal("0.005"):
            out.append({"from_user": users[a], "to_user": users[b], "amount": amt})
        elif amt < Decimal("-0.005"):
            out.append({"from_user": users[b], "to_user": users[a], "amount": -amt})
    return out
