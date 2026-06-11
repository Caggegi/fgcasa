import json
from collections import defaultdict
from fastapi import WebSocket


class ConnectionManager:
    """Gestisce le connessioni WebSocket per casa e per utente."""

    def __init__(self):
        self.by_house: dict[int, list[tuple[int, WebSocket]]] = defaultdict(list)

    async def connect(self, house_id: int, user_id: int, ws: WebSocket):
        await ws.accept()
        self.by_house[house_id].append((user_id, ws))

    def disconnect(self, house_id: int, user_id: int, ws: WebSocket):
        self.by_house[house_id] = [(u, w) for u, w in self.by_house[house_id] if w is not ws]

    async def broadcast_house(self, house_id: int, payload: dict):
        dead = []
        for u, w in self.by_house.get(house_id, []):
            try:
                await w.send_text(json.dumps(payload, default=str))
            except Exception:
                dead.append((u, w))
        for u, w in dead:
            self.disconnect(house_id, u, w)

    async def send_user(self, house_id: int | None, user_id: int, payload: dict):
        for hid, conns in list(self.by_house.items()):
            if house_id is not None and hid != house_id:
                continue
            for u, w in conns:
                if u == user_id:
                    try:
                        await w.send_text(json.dumps(payload, default=str))
                    except Exception:
                        pass


manager = ConnectionManager()
