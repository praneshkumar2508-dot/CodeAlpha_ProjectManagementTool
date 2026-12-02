from enum import Enum
from typing import List
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Project, ProjectMember, User, Workspace, WorkspaceMember


class SystemRole(str, Enum):
    ADMIN = "ADMIN"
    PROJECT_MANAGER = "PROJECT_MANAGER"
    TEAM_MEMBER = "TEAM_MEMBER"


class ProjectRole(str, Enum):
    MANAGER = "MANAGER"
    LEAD = "LEAD"
    CONTRIBUTOR = "CONTRIBUTOR"
    VIEWER = "VIEWER"


def can_manage_project(user_role: str, project_role: str = None) -> bool:
    if user_role == SystemRole.ADMIN:
        return True
    if user_role == SystemRole.PROJECT_MANAGER and (
        project_role in [ProjectRole.MANAGER, ProjectRole.LEAD, "TEAM_LEADER"] or project_role is None
    ):
        return True
    return project_role in [ProjectRole.MANAGER, ProjectRole.LEAD, "TEAM_LEADER"]


def can_edit_task(user_id: int, user_role: str, task_assignee_id: int = None, project_role: str = None) -> bool:
    if user_role == SystemRole.ADMIN:
        return True
    if user_role == SystemRole.PROJECT_MANAGER and project_role in [ProjectRole.MANAGER, ProjectRole.LEAD, "TEAM_LEADER"]:
        return True
    if task_assignee_id and task_assignee_id == user_id:
        return True
    return False


def assert_workspace_access(workspace: Workspace, current_user: User, db: Session) -> Workspace:
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    if (workspace.is_sandbox or workspace.is_practice) and workspace.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox workspace")
    if current_user.role == SystemRole.ADMIN or workspace.owner_id == current_user.id:
        return workspace
    is_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == workspace.id,
        WorkspaceMember.user_id == current_user.id,
    ).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Unauthorized access to workspace")
    return workspace


def assert_project_access(project: Project, current_user: User, db: Session) -> Project:
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    is_sbx = bool(project.is_sandbox or project.is_practice)
    if is_sbx:
        if project.created_by_id != current_user.id and project.manager_id != current_user.id:
            raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")
        return project

    if current_user.role == SystemRole.ADMIN:
        return project

    if project.created_by_id == current_user.id or project.manager_id == current_user.id:
        return project

    is_project_member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project.id,
        ProjectMember.user_id == current_user.id,
    ).first()
    if is_project_member:
        return project

    is_ws_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project.workspace_id,
        WorkspaceMember.user_id == current_user.id,
    ).first()
    if is_ws_member:
        return project

    raise HTTPException(status_code=403, detail="Unauthorized access to project")


def get_accessible_project_ids(current_user: User, db: Session) -> List[int]:
    if current_user.role == SystemRole.ADMIN:
        rows = db.query(Project.id).filter(
            (Project.is_sandbox == False)
            | (Project.created_by_id == current_user.id)
            | (Project.manager_id == current_user.id)
        ).all()
        return [r[0] for r in rows]

    pm_pids = [
        r[0]
        for r in db.query(ProjectMember.project_id).filter(ProjectMember.user_id == current_user.id).all()
    ]
    ws_ids = [
        r[0]
        for r in db.query(WorkspaceMember.workspace_id).filter(WorkspaceMember.user_id == current_user.id).all()
    ]
    rows = db.query(Project.id).filter(
        (Project.created_by_id == current_user.id)
        | (Project.manager_id == current_user.id)
        | (Project.id.in_(pm_pids) if pm_pids else False)
        | ((Project.workspace_id.in_(ws_ids)) & (Project.is_sandbox == False) if ws_ids else False)
    ).all()
    return [r[0] for r in rows]
