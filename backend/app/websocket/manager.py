from typing import Dict, List, Set, Any
import json
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        # Maps user_id -> Set of active WebSockets
        self.user_connections: Dict[int, Set[WebSocket]] = {}
        # Maps project_id -> Set of active WebSockets
        self.project_rooms: Dict[int, Set[WebSocket]] = {}

    async def connect_user(self, websocket: WebSocket, user_id: int):
        await websocket.accept()
        if user_id not in self.user_connections:
            self.user_connections[user_id] = set()
        self.user_connections[user_id].add(websocket)

    def disconnect_user(self, websocket: WebSocket, user_id: int):
        if user_id in self.user_connections:
            self.user_connections[user_id].discard(websocket)
            if not self.user_connections[user_id]:
                del self.user_connections[user_id]
        
        # Remove from any project rooms
        for project_id, conns in list(self.project_rooms.items()):
            conns.discard(websocket)
            if not conns:
                del self.project_rooms[project_id]

    def join_project(self, websocket: WebSocket, project_id: int):
        if project_id not in self.project_rooms:
            self.project_rooms[project_id] = set()
        self.project_rooms[project_id].add(websocket)

    def leave_project(self, websocket: WebSocket, project_id: int):
        if project_id in self.project_rooms:
            self.project_rooms[project_id].discard(websocket)
            if not self.project_rooms[project_id]:
                del self.project_rooms[project_id]

    async def send_personal_message(self, data: dict, user_id: int):
        if user_id in self.user_connections:
            message_str = json.dumps(data)
            for connection in list(self.user_connections[user_id]):
                try:
                    await connection.send_text(message_str)
                except Exception:
                    self.user_connections[user_id].discard(connection)

    async def broadcast_to_project(self, data: dict, project_id: int):
        if project_id in self.project_rooms:
            message_str = json.dumps(data)
            for connection in list(self.project_rooms[project_id]):
                try:
                    await connection.send_text(message_str)
                except Exception:
                    self.project_rooms[project_id].discard(connection)

ws_manager = ConnectionManager()

