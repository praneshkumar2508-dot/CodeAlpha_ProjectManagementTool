from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import (
    Project, ProjectMember, User, Workspace, Task, ActivityLog, Notification
)
from app.schemas.schemas import (
    ProjectCreate, ProjectOut, ProjectUpdate, ProjectMemberAdd, ProjectMemberOut
)
from app.dependencies import get_current_user
from app.security.permissions import can_manage_project, SystemRole, ProjectRole
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/projects", tags=["Projects"])

@router.get("", response_model=List[ProjectOut])
def get_projects(
    workspace_id: Optional[int] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Project)
    if workspace_id:
        query = query.filter(Project.workspace_id == workspace_id)
    if status:
        query = query.filter(Project.status == status)
    else:
        # Default: exclude ARCHIVED unless explicitly requested
        query = query.filter(Project.status != "ARCHIVED")

    if search:
        query = query.filter(
            (Project.name.ilike(f"%{search}%")) |
            (Project.key.ilike(f"%{search}%")) |
            (Project.description.ilike(f"%{search}%"))
        )

    # Filter by user permissions if not Admin; ALWAYS isolate private sandboxes per owner
    member_pids = [m[0] for m in db.query(ProjectMember.project_id).filter(
        ProjectMember.user_id == current_user.id
    ).all()]

    if current_user.role != SystemRole.ADMIN:
        query = query.filter(
            (Project.manager_id == current_user.id) |
            (Project.created_by_id == current_user.id) |
            (Project.id.in_(member_pids))
        )
    else:
        query = query.filter(
            (Project.is_sandbox == False) |
            (Project.created_by_id == current_user.id) |
            (Project.manager_id == current_user.id)
        )

    projects = query.all()

    # Populate task counts
    for p in projects:
        p.task_count = db.query(Task).filter(Task.project_id == p.id).count()
        p.completed_task_count = db.query(Task).filter(
            Task.project_id == p.id,
            Task.status == "COMPLETED"
        ).count()

    return projects

@router.post("", response_model=ProjectOut)
async def create_project(
    project_in: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Check workspace exists and verify sandbox authorization
    workspace = db.query(Workspace).filter(Workspace.id == project_in.workspace_id).first()
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    if (workspace.is_sandbox or workspace.is_practice) and workspace.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot create projects inside another user's isolated sandbox")

    # Manager defaults to creator if not specified
    manager_id = project_in.manager_id or current_user.id
    is_sbx = bool(workspace.is_sandbox or workspace.is_practice or project_in.is_sandbox or project_in.is_practice)

    new_project = Project(
        workspace_id=project_in.workspace_id,
        name=project_in.name,
        key=project_in.key.upper(),
        description=project_in.description,
        problem_statement=project_in.problem_statement,
        objectives=project_in.objectives,
        tech_stack=project_in.tech_stack,
        expected_outcomes=project_in.expected_outcomes,
        budget_resources=project_in.budget_resources,
        status=project_in.status or "ACTIVE",
        priority=project_in.priority or "MEDIUM",
        is_practice=is_sbx,
        is_sandbox=is_sbx,
        start_date=project_in.start_date or datetime.utcnow(),
        target_end_date=project_in.target_end_date,
        manager_id=manager_id,
        created_by_id=current_user.id,
    )
    db.add(new_project)
    db.commit()
    db.refresh(new_project)

    # Automatically add creator / manager as project member
    member = ProjectMember(
        project_id=new_project.id,
        user_id=manager_id,
        project_role=ProjectRole.MANAGER
    )
    db.add(member)

    # If creator is different from manager, also add creator
    if current_user.id != manager_id:
        creator_member = ProjectMember(
            project_id=new_project.id,
            user_id=current_user.id,
            project_role=ProjectRole.LEAD
        )
        db.add(creator_member)

    # Activity log
    log = ActivityLog(
        project_id=new_project.id,
        user_id=current_user.id,
        action="created_project",
        entity_type="project",
        entity_id=new_project.id,
        details=f"Created project '{new_project.name}' with key '{new_project.key}'"
    )
    db.add(log)
    db.commit()
    db.refresh(new_project)

    new_project.task_count = 0
    new_project.completed_task_count = 0
    return new_project

@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")

    project.task_count = db.query(Task).filter(Task.project_id == project.id).count()
    project.completed_task_count = db.query(Task).filter(
        Task.project_id == project.id,
        Task.status == "COMPLETED"
    ).count()

    return project

@router.put("/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: int,
    project_update: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")

    # Permission check
    pm = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == current_user.id
    ).first()
    user_p_role = pm.project_role if pm else None

    if not can_manage_project(current_user.role, user_p_role) and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Permission denied to edit this project")

    update_data = project_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(project, key, value)

    log = ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="updated_project",
        entity_type="project",
        entity_id=project.id,
        details=f"Updated project settings: {', '.join(update_data.keys())}"
    )
    db.add(log)
    db.commit()
    db.refresh(project)

    await ws_manager.broadcast_to_project({
        "type": "PROJECT_UPDATED",
        "project_id": project.id,
        "name": project.name,
        "status": project.status,
    }, project.id)

    project.task_count = db.query(Task).filter(Task.project_id == project.id).count()
    project.completed_task_count = db.query(Task).filter(
        Task.project_id == project.id,
        Task.status == "COMPLETED"
    ).count()

    return project

@router.post("/{project_id}/archive")
def archive_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")

    if current_user.role != SystemRole.ADMIN and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only Admins or Project Managers can archive this project")

    project.status = "ARCHIVED"
    db.commit()
    return {"message": "Project archived successfully"}

@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")

    if current_user.role != SystemRole.ADMIN and project.manager_id != current_user.id and project.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Permission denied to delete this project")

    db.delete(project)
    db.commit()
    return {"message": "Project deleted successfully"}

# Project Members Management
@router.get("/{project_id}/members", response_model=List[ProjectMemberOut])
def get_project_members(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(ProjectMember).filter(ProjectMember.project_id == project_id).all()

@router.post("/{project_id}/members", response_model=ProjectMemberOut)
async def add_project_member(
    project_id: int,
    member_in: ProjectMemberAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project")

    existing = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == member_in.user_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="User is already a member of this project")

    target_user = db.query(User).filter(User.id == member_in.user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")

    new_member = ProjectMember(
        project_id=project_id,
        user_id=member_in.user_id,
        project_role=member_in.project_role or "CONTRIBUTOR",
        responsibilities=member_in.responsibilities,
        assigned_skills=member_in.assigned_skills,
    )
    db.add(new_member)

    is_sbx = bool(project.is_sandbox or project.is_practice)

    if not is_sbx:
        # Create persistent notification for real project user
        notif = Notification(
            user_id=member_in.user_id,
            project_id=project_id,
            title="Added to Project",
            message=f"You have been added to project '{project.name}' as {new_member.project_role}.",
            type="MEMBER_ADDED",
            link_url=f"/projects/{project_id}"
        )
        db.add(notif)

    # Activity log
    log = ActivityLog(
        project_id=project_id,
        user_id=current_user.id,
        action="added_member",
        entity_type="project_member",
        entity_id=member_in.user_id,
        details=f"Added {target_user.full_name} as {new_member.project_role}"
    )
    db.add(log)
    db.commit()
    db.refresh(new_member)

    if not is_sbx:
        # Real-time WebSocket push
        await ws_manager.send_personal_message({
            "type": "NOTIFICATION",
            "notification": {
                "title": "Added to Project",
                "message": f"You have been added to project '{project.name}' as {new_member.project_role}.",
                "link_url": f"/projects/{project_id}",
            }
        }, member_in.user_id)

    await ws_manager.broadcast_to_project({
        "type": "MEMBER_ADDED",
        "project_id": project_id,
        "user": {
            "id": target_user.id,
            "full_name": target_user.full_name,
            "role": new_member.project_role
        }
    }, project_id)

    return new_member

@router.put("/{project_id}/members/{user_id}", response_model=ProjectMemberOut)
def update_project_member(
    project_id: int,
    user_id: int,
    member_in: ProjectMemberAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox modification")

    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user_id
    ).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found in project")

    if member_in.project_role:
        member.project_role = member_in.project_role
    if member_in.responsibilities is not None:
        member.responsibilities = member_in.responsibilities
    if member_in.assigned_skills is not None:
        member.assigned_skills = member_in.assigned_skills

    db.commit()
    db.refresh(member)
    return member

@router.delete("/{project_id}/members/{user_id}")
def remove_project_member(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user_id
    ).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found in project")

    db.delete(member)
    db.commit()
    return {"message": "Member removed from project"}

