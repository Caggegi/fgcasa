import asyncio
import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from .database import Base, engine
from . import services
from .config import MEDIA_DIR
from .scheduler import start_scheduler, scheduler
from .routers import (auth, house, chores, shifts, notifications, reminders,
                      chat, expenses, push, polls)

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    services.MAIN_LOOP = asyncio.get_running_loop()
    start_scheduler()
    yield
    scheduler.shutdown(wait=False)


app = FastAPI(title="Figghiozzi Casa API", version="1.0.0", lifespan=lifespan,
              root_path="/api")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth.router, house.router, chores.router, shifts.router,
          notifications.router, reminders.router, chat.router,
          expenses.router, push.router, polls.router):
    app.include_router(r)

os.makedirs(MEDIA_DIR, exist_ok=True)


@app.get("/media/{name}")
def media(name: str):
    """Serve foto/video/vocali della chat (nomi file UUID non indovinabili)."""
    if "/" in name or "\\" in name or ".." in name:
        raise HTTPException(404)
    path = os.path.join(MEDIA_DIR, name)
    if not os.path.isfile(path):
        raise HTTPException(404)
    return FileResponse(path)


@app.get("/health")
def health():
    return {"status": "ok"}
