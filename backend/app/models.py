from datetime import datetime, date
from sqlalchemy import (Column, Integer, String, Boolean, Date, DateTime,
                        ForeignKey, Text, Numeric, UniqueConstraint)
from sqlalchemy.orm import relationship
from .database import Base


class House(Base):
    __tablename__ = "houses"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    code = Column(String(6), unique=True, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    members = relationship("User", back_populates="house")


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    color = Column(String(7), default="#2e7d32")
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    house = relationship("House", back_populates="members")


class Chore(Base):
    __tablename__ = "chores"
    id = Column(Integer, primary_key=True)
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, default="")
    icon = Column(String(50), default="cleaning_services")
    frequency_days = Column(Integer, nullable=False)   # ogni X giorni
    people_per_shift = Column(Integer, default=1)      # svolto da X persone
    start_date = Column(Date, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    participants = relationship("ChoreParticipant", cascade="all, delete-orphan",
                                order_by="ChoreParticipant.position")
    shifts = relationship("Shift", cascade="all, delete-orphan")


class ChoreParticipant(Base):
    __tablename__ = "chore_participants"
    id = Column(Integer, primary_key=True)
    chore_id = Column(Integer, ForeignKey("chores.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    position = Column(Integer, nullable=False)  # ordine di rotazione
    user = relationship("User")
    __table_args__ = (UniqueConstraint("chore_id", "user_id"),)


class Shift(Base):
    __tablename__ = "shifts"
    id = Column(Integer, primary_key=True)
    chore_id = Column(Integer, ForeignKey("chores.id"), nullable=False, index=True)
    seq = Column(Integer, nullable=False)  # indice periodo (0,1,2..)
    period_start = Column(Date, nullable=False, index=True)
    period_end = Column(Date, nullable=False)
    assignments = relationship("ShiftAssignment", cascade="all, delete-orphan")
    chore = relationship("Chore", overlaps="shifts")
    __table_args__ = (UniqueConstraint("chore_id", "seq"),)


class ShiftAssignment(Base):
    __tablename__ = "shift_assignments"
    id = Column(Integer, primary_key=True)
    shift_id = Column(Integer, ForeignKey("shifts.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    done = Column(Boolean, default=False)
    done_at = Column(DateTime, nullable=True)
    shift = relationship("Shift", overlaps="assignments")
    user = relationship("User")


class SwapRequest(Base):
    __tablename__ = "swap_requests"
    id = Column(Integer, primary_key=True)
    assignment_id = Column(Integer, ForeignKey("shift_assignments.id"), nullable=False)
    requester_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    target_assignment_id = Column(Integer, ForeignKey("shift_assignments.id"), nullable=False)
    target_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(20), default="pending")  # pending|accepted|expired
    created_at = Column(DateTime, default=datetime.utcnow)
    assignment = relationship("ShiftAssignment", foreign_keys=[assignment_id])
    target_assignment = relationship("ShiftAssignment", foreign_keys=[target_assignment_id])
    requester = relationship("User", foreign_keys=[requester_id])
    target_user = relationship("User", foreign_keys=[target_user_id])


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(String(30), nullable=False)  # task_done|remind|swap_request|swap_accepted|swap_expired|reminder|bill|chat
    title = Column(String(200), nullable=False)
    body = Column(Text, default="")
    data = Column(Text, default="{}")  # JSON extra
    read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Reminder(Base):
    __tablename__ = "reminders"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    chore_id = Column(Integer, ForeignKey("chores.id"), nullable=True)  # null = tutti i lavori
    days_before = Column(Integer, default=0)        # giorni prima della fine periodo
    time_of_day = Column(String(5), default="18:00")
    message = Column(String(200), default="")
    enabled = Column(Boolean, default=True)
    last_sent = Column(Date, nullable=True)
    chore = relationship("Chore")


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True)
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    user = relationship("User")
    attachment = relationship("MessageAttachment", uselist=False,
                              cascade="all, delete-orphan")


class MessageAttachment(Base):
    """Allegato di un messaggio chat: foto, video o messaggio vocale."""
    __tablename__ = "message_attachments"
    id = Column(Integer, primary_key=True)
    message_id = Column(Integer, ForeignKey("messages.id"), nullable=False, unique=True)
    kind = Column(String(10), nullable=False)  # image|video|audio
    path = Column(String(255), nullable=False)  # nome file in MEDIA_DIR
    mime = Column(String(100), nullable=False)


class Poll(Base):
    __tablename__ = "polls"
    id = Column(Integer, primary_key=True)
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=False, index=True)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    question = Column(String(300), nullable=False)
    is_task = Column(Boolean, default=False)  # sondaggio speciale @task
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    creator = relationship("User")
    options = relationship("PollOption", cascade="all, delete-orphan",
                           order_by="PollOption.position")


class PollOption(Base):
    __tablename__ = "poll_options"
    id = Column(Integer, primary_key=True)
    poll_id = Column(Integer, ForeignKey("polls.id"), nullable=False, index=True)
    text = Column(String(100), nullable=False)
    position = Column(Integer, default=0)
    votes = relationship("PollVote", cascade="all, delete-orphan")


class PollVote(Base):
    __tablename__ = "poll_votes"
    id = Column(Integer, primary_key=True)
    poll_id = Column(Integer, ForeignKey("polls.id"), nullable=False, index=True)
    option_id = Column(Integer, ForeignKey("poll_options.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    user = relationship("User")
    __table_args__ = (UniqueConstraint("poll_id", "user_id"),)


class AdHocTask(Base):
    """Attività una tantum nate da un sondaggio @task ("lo faccio io")."""
    __tablename__ = "adhoc_tasks"
    id = Column(Integer, primary_key=True)
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=False, index=True)
    poll_id = Column(Integer, ForeignKey("polls.id"), nullable=True)
    title = Column(String(300), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    done = Column(Boolean, default=False)
    done_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    user = relationship("User")


class Expense(Base):
    __tablename__ = "expenses"
    id = Column(Integer, primary_key=True)
    house_id = Column(Integer, ForeignKey("houses.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    category = Column(String(30), default="spesa")  # spesa|bolletta|altro
    paid_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)   # per bollette
    is_paid = Column(Boolean, default=True)  # bollette: False finché non pagata
    notes = Column(Text, default="")
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_by = relationship("User", foreign_keys=[paid_by_id])
    splits = relationship("ExpenseSplit", cascade="all, delete-orphan")


class ExpenseSplit(Base):
    __tablename__ = "expense_splits"
    id = Column(Integer, primary_key=True)
    expense_id = Column(Integer, ForeignKey("expenses.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    settled = Column(Boolean, default=False)
    user = relationship("User")
    expense = relationship("Expense", overlaps="splits")


class PushSubscription(Base):
    __tablename__ = "push_subscriptions"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    endpoint = Column(Text, unique=True, nullable=False)
    p256dh = Column(Text, nullable=False)
    auth = Column(Text, nullable=False)
