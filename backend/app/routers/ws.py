import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.websocket.manager import ws_manager

router = APIRouter(tags=["WebSockets"])

@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: int):
    await ws_manager.connect_user(websocket, user_id)
    try:
        while True:
            data_text = await websocket.receive_text()
            try:
                data = json.loads(data_text)
                action = data.get("action")
                if action == "join_project":
                    project_id = data.get("project_id")
                    if project_id:
                        ws_manager.join_project(websocket, int(project_id))
                        await websocket.send_text(json.dumps({
                            "type": "JOINED_ROOM",
                            "project_id": project_id
                        }))
                elif action == "leave_project":
                    project_id = data.get("project_id")
                    if project_id:
                        ws_manager.leave_project(websocket, int(project_id))
                elif action == "ping":
                    await websocket.send_text(json.dumps({"type": "pong"}))
            except Exception:
                pass
    except WebSocketDisconnect:
        ws_manager.disconnect_user(websocket, user_id)
    except Exception:
        ws_manager.disconnect_user(websocket, user_id)

