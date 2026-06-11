import json
import os
import uuid
from fastapi import (APIRouter, Depends, WebSocket, WebSocketDisconnect, Query,
                     UploadFile, File, Form, HTTPException)
from sqlalchemy.orm import Session, joinedload
from ..database import get_db, SessionLocal
from ..deps import get_house_user
from ..security import decode_token
from ..config import MEDIA_DIR, MAX_UPLOAD_MB
from ..ws import manager
from .. import models, schemas

router = APIRouter(tags=["chat"])

ALLOWED_PREFIXES = {"image/": "image", "video/": "video", "audio/": "audio"}


def _att_out(m: models.Message) -> dict | None:
    if not m.attachment:
        return None
    return {"kind": m.attachment.kind, "url": f"/api/media/{m.attachment.path}",
            "mime": m.attachment.mime}


def _msg_out(m: models.Message) -> dict:
    return {"id": m.id, "user": m.user, "content": m.content,
            "created_at": m.created_at, "attachment": _att_out(m)}


def _msg_ws(m: models.Message, u: models.User) -> dict:
    return {"id": m.id, "content": m.content, "created_at": m.created_at.isoformat(),
            "attachment": _att_out(m),
            "user": {"id": u.id, "name": u.name, "color": u.color,
                     "email": u.email, "house_id": u.house_id}}


@router.get("/chat/messages", response_model=list[schemas.MessageOut])
def messages(before_id: int | None = None, limit: int = 50,
             user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    q = (db.query(models.Message)
         .options(joinedload(models.Message.user), joinedload(models.Message.attachment))
         .filter_by(house_id=user.house_id))
    if before_id:
        q = q.filter(models.Message.id < before_id)
    rows = q.order_by(models.Message.id.desc()).limit(limit).all()
    return [_msg_out(m) for m in reversed(rows)]


@router.post("/chat/upload", response_model=schemas.MessageOut)
async def upload(file: UploadFile = File(...), caption: str = Form(""),
                 user: models.User = Depends(get_house_user), db: Session = Depends(get_db)):
    """Invia foto, video o messaggio vocale in chat."""
    kind = next((k for p, k in ALLOWED_PREFIXES.items()
                 if (file.content_type or "").startswith(p)), None)
    if not kind:
        raise HTTPException(400, "Tipo di file non supportato (solo foto, video, audio)")
    ext = os.path.splitext(file.filename or "")[1].lower()[:10] or {
        "image": ".jpg", "video": ".mp4", "audio": ".webm"}[kind]
    name = f"{uuid.uuid4().hex}{ext}"
    os.makedirs(MEDIA_DIR, exist_ok=True)
    size = 0
    with open(os.path.join(MEDIA_DIR, name), "wb") as out:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_UPLOAD_MB * 1024 * 1024:
                out.close()
                os.remove(os.path.join(MEDIA_DIR, name))
                raise HTTPException(413, f"File troppo grande (max {MAX_UPLOAD_MB} MB)")
            out.write(chunk)
    msg = models.Message(house_id=user.house_id, user_id=user.id,
                         content=caption.strip()[:2000])
    db.add(msg)
    db.flush()
    db.add(models.MessageAttachment(message_id=msg.id, kind=kind, path=name,
                                    mime=file.content_type or ""))
    db.commit()
    db.refresh(msg)
    await manager.broadcast_house(user.house_id, {"event": "chat",
                                                  "message": _msg_ws(msg, user)})
    return _msg_out(msg)


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket, token: str = Query(...)):
    user_id = decode_token(token)
    if not user_id:
        await ws.close(code=4401)
        return
    db = SessionLocal()
    try:
        user = db.get(models.User, user_id)
        if not user or not user.house_id:
            await ws.close(code=4403)
            return
        house_id = user.house_id
        await manager.connect(house_id, user_id, ws)
        try:
            while True:
                raw = await ws.receive_text()
                try:
                    data = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                if data.get("event") == "chat" and data.get("content", "").strip():
                    msg = models.Message(house_id=house_id, user_id=user_id,
                                         content=data["content"].strip()[:2000])
                    db.add(msg)
                    db.commit()
                    db.refresh(msg)
                    await manager.broadcast_house(house_id, {
                        "event": "chat", "message": _msg_ws(msg, user)})
                elif data.get("event") == "typing":
                    await manager.broadcast_house(house_id, {
                        "event": "typing", "user_id": user_id, "name": user.name})
        except WebSocketDisconnect:
            manager.disconnect(house_id, user_id, ws)
    finally:
        db.close()
