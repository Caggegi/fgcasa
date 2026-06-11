from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from ..security import hash_password, verify_password, create_access_token
from .. import models, schemas

router = APIRouter(prefix="/auth", tags=["auth"])

COLORS = ["#2e7d32", "#00695c", "#558b2f", "#33691e", "#1b5e20",
          "#00897b", "#7cb342", "#43a047", "#388e3c", "#689f38"]


@router.post("/register", response_model=schemas.TokenOut)
def register(body: schemas.RegisterIn, db: Session = Depends(get_db)):
    if db.query(models.User).filter_by(email=body.email.lower()).first():
        raise HTTPException(409, "Email già registrata")
    user = models.User(email=body.email.lower(), name=body.name,
                       hashed_password=hash_password(body.password),
                       color=COLORS[db.query(models.User).count() % len(COLORS)])
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user.id), "user": user}


@router.post("/login", response_model=schemas.TokenOut)
def login(body: schemas.LoginIn, db: Session = Depends(get_db)):
    user = db.query(models.User).filter_by(email=body.email.lower()).first()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(401, "Credenziali non valide")
    return {"access_token": create_access_token(user.id), "user": user}


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(get_current_user)):
    return user
