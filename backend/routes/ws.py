import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool

from database.dependencies import get_db
from utils.auth import user_from_token

router = APIRouter()

AUTH_TIMEOUT_SECONDS = 10


class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[WebSocket, int] = {}

    def connect(self, websocket: WebSocket, user_id: int):
        self.active_connections[websocket] = user_id

    def disconnect(self, websocket: WebSocket):
        self.active_connections.pop(websocket, None)

    async def broadcast(self, message: dict, user_ids: set):
        """Send a message only to the connections of the given users."""
        for connection, user_id in list(self.active_connections.items()):
            if user_id not in user_ids:
                continue
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)


manager = ConnectionManager()


def _authenticate(websocket: WebSocket, token: str):
    # Open a short lived session; a dependency would hold it for the whole socket.
    provider = websocket.app.dependency_overrides.get(get_db, get_db)
    sessions = provider()
    try:
        return user_from_token(token, next(sessions))
    finally:
        sessions.close()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    # The first message is the access token: a query string would end up in server logs.
    await websocket.accept()
    try:
        token = await asyncio.wait_for(websocket.receive_text(), AUTH_TIMEOUT_SECONDS)
        user = await run_in_threadpool(_authenticate, websocket, token)
        if not user:
            await websocket.close(code=1008)
            return
        manager.connect(websocket, user["user_id"])
        await websocket.send_json({"type": "ready"})
        while True:
            await websocket.receive_text()  # server push only
    except asyncio.TimeoutError:
        await websocket.close(code=1008)
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket)
