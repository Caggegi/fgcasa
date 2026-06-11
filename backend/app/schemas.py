from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- Auth / Utenti ----
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1, max_length=100)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: int
    email: str
    name: str
    color: str
    house_id: int | None


class TokenOut(BaseModel):
    access_token: str
    user: UserOut


# ---- Casa ----
class HouseCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class HouseJoinIn(BaseModel):
    code: str = Field(min_length=6, max_length=6)


class HouseOut(ORM):
    id: int
    name: str
    code: str
    members: list[UserOut] = []


# ---- Lavori ----
class ChoreCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    icon: str = "cleaning_services"
    frequency_days: int = Field(ge=1, le=365)
    people_per_shift: int = Field(default=1, ge=1)
    start_date: date
    participant_ids: list[int] = Field(min_length=1)  # ordine = ordine di rotazione


class ChoreOut(ORM):
    id: int
    name: str
    description: str
    icon: str
    frequency_days: int
    people_per_shift: int
    start_date: date
    created_by: int | None
    participants: list[UserOut] = []


# ---- Turni ----
class AssignmentOut(ORM):
    id: int
    user: UserOut
    done: bool
    done_at: datetime | None


class ShiftOut(ORM):
    id: int
    chore_id: int
    chore_name: str
    chore_icon: str
    seq: int
    period_start: date
    period_end: date
    assignments: list[AssignmentOut] = []


class SwapRequestOut(ORM):
    id: int
    status: str
    requester: UserOut
    target_user: UserOut
    chore_name: str
    period_start: date
    period_end: date
    target_period_start: date
    target_period_end: date
    created_at: datetime
    assignment_id: int


# ---- Notifiche ----
class NotificationOut(ORM):
    id: int
    type: str
    title: str
    body: str
    data: str
    read: bool
    created_at: datetime


# ---- Promemoria ----
class ReminderIn(BaseModel):
    chore_id: int | None = None
    days_before: int = Field(default=0, ge=0, le=30)
    time_of_day: str = Field(default="18:00", pattern=r"^\d{2}:\d{2}$")
    message: str = ""
    enabled: bool = True


class ReminderOut(ORM):
    id: int
    chore_id: int | None
    chore_name: str | None = None
    days_before: int
    time_of_day: str
    message: str
    enabled: bool


# ---- Chat ----
class AttachmentOut(BaseModel):
    kind: str   # image|video|audio
    url: str
    mime: str


class MessageOut(ORM):
    id: int
    user: UserOut
    content: str
    created_at: datetime
    attachment: AttachmentOut | None = None


# ---- Sondaggi ----
class PollCreateIn(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    options: list[str] = []
    is_task: bool = False


class PollVoteIn(BaseModel):
    option_id: int


class PollOptionOut(BaseModel):
    id: int
    text: str
    voters: list[UserOut] = []


class PollOut(BaseModel):
    id: int
    question: str
    is_task: bool
    created_at: datetime
    creator: UserOut
    options: list[PollOptionOut] = []


class AdHocTaskOut(ORM):
    id: int
    title: str
    done: bool
    created_at: datetime
    user: UserOut


# ---- Spese ----
class ExpenseCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0)
    category: str = "spesa"
    date: date
    due_date: date | None = None
    is_paid: bool = True
    notes: str = ""
    split_user_ids: list[int] = Field(min_length=1)


class SplitOut(ORM):
    id: int
    user: UserOut
    amount: Decimal
    settled: bool


class ExpenseOut(ORM):
    id: int
    title: str
    amount: Decimal
    category: str
    paid_by: UserOut | None
    date: date
    due_date: date | None
    is_paid: bool
    notes: str
    created_by: int | None
    splits: list[SplitOut] = []


class BalanceOut(BaseModel):
    from_user: UserOut   # chi deve
    to_user: UserOut     # a chi
    amount: Decimal


# ---- Push ----
class PushSubIn(BaseModel):
    endpoint: str
    keys: dict  # {p256dh, auth}
