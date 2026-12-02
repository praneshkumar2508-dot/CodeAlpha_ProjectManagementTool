import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.database import SessionLocal
from app.models.models import Project, User
from app.security.jwt import decode_access_token
from app.security.permissions import assert_project_access
from app.websocket.manager import ws_manager

router = APIRouter(tags=["WebSockets"])


@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: int):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    payload = decode_access_token(token)
    if not payload or str(payload.get("sub")) != str(user_id):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
        if not user:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
    finally:
        db.close()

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
                        pid = int(project_id)
                        db_check = SessionLocal()
                        try:
                            user_obj = db_check.query(User).filter(User.id == user_id).first()
                            proj = db_check.query(Project).filter(Project.id == pid).first()
                            assert_project_access(proj, user_obj, db_check)
                            ws_manager.join_project(websocket, pid)
                            await websocket.send_text(json.dumps({
                                "type": "JOINED_ROOM",
                                "project_id": pid,
                            }))
                        except Exception:
                            await websocket.send_text(json.dumps({
                                "type": "ERROR",
                                "detail": "Unauthorized project room",
                            }))
                        finally:
                            db_check.close()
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
