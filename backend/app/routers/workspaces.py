from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import Workspace, WorkspaceMember, User
from app.schemas.schemas import WorkspaceCreate, WorkspaceOut, WorkspaceMemberOut
from app.dependencies import get_current_user, require_admin
from app.security.permissions import assert_workspace_access

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])

@router.get("", response_model=List[WorkspaceOut])
def get_user_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Workspaces where user is owner or member
    member_ws_ids = [m[0] for m in db.query(WorkspaceMember.workspace_id).filter(
        WorkspaceMember.user_id == current_user.id
    ).all()]
    
    workspaces = db.query(Workspace).filter(
        (Workspace.owner_id == current_user.id) |
        (Workspace.id.in_(member_ws_ids))
    ).all()
    return workspaces

@router.post("", response_model=WorkspaceOut)
def create_workspace(
    ws_in: WorkspaceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    slug = ws_in.slug or ws_in.name.lower().replace(" ", "-")
    existing = db.query(Workspace).filter(Workspace.slug == slug).first()
    if existing:
        slug = f"{slug}-{current_user.id}"

    workspace = Workspace(
        name=ws_in.name,
        slug=slug,
        description=ws_in.description,
        owner_id=current_user.id
    )
    db.add(workspace)
    db.commit()
    db.refresh(workspace)

    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=current_user.id,
        role="ADMIN"
    )
    db.add(member)
    db.commit()
    return workspace

@router.get("/{workspace_id}/members", response_model=List[WorkspaceMemberOut])
def get_workspace_members(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ws = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    assert_workspace_access(ws, current_user, db)
    return db.query(WorkspaceMember).filter(WorkspaceMember.workspace_id == workspace_id).all()

