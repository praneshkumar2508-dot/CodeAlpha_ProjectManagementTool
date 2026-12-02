from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import (
    Task, TaskDependency, Project, ProjectMember, User, ActivityLog, Notification
)
from app.schemas.schemas import (
    TaskCreate, TaskOut, TaskUpdate, TaskDependencyCreate, TaskDependencyOut
)
from app.dependencies import get_current_user
from app.security.permissions import (
    can_edit_task, assert_project_access, get_accessible_project_ids, SystemRole
)
from app.algorithms.scheduling import detect_cycle
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/tasks", tags=["Tasks"])

@router.get("", response_model=List[TaskOut])
def get_tasks(
    project_id: Optional[int] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assignee_id: Optional[int] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Task)
    if project_id:
        proj = db.query(Project).filter(Project.id == project_id).first()
        assert_project_access(proj, current_user, db)
        query = query.filter(Task.project_id == project_id)
    else:
        allowed_pids = get_accessible_project_ids(current_user, db)
        if not allowed_pids:
            return []
        query = query.filter(Task.project_id.in_(allowed_pids))
    if status:
        query = query.filter(Task.status == status)
    if priority:
        query = query.filter(Task.priority == priority)
    if assignee_id:
        query = query.filter(Task.assignee_id == assignee_id)
    if search:
        query = query.filter(
            (Task.title.ilike(f"%{search}%")) |
            (Task.description.ilike(f"%{search}%"))
        )

    # Order by status and order_index
    tasks = query.order_by(Task.order_index.asc(), Task.created_at.asc()).all()
    return tasks

@router.get("/my-tasks", response_model=List[TaskOut])
def get_my_tasks(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Task).filter(Task.assignee_id == current_user.id)
    if status:
        query = query.filter(Task.status == status)
    return query.order_by(Task.due_date.asc(), Task.priority.desc()).all()

@router.get("/{task_id}", response_model=TaskOut)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)
    return task

@router.post("", response_model=TaskOut)
async def create_task(
    task_in: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == task_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to sandbox project")

    # Get max order_index for column
    max_order = db.query(Task.order_index).filter(
        Task.project_id == task_in.project_id,
        Task.status == (task_in.status or "TODO")
    ).order_by(Task.order_index.desc()).first()
    next_order = (max_order[0] + 1) if max_order else 0

    new_task = Task(
        project_id=task_in.project_id,
        title=task_in.title,
        description=task_in.description,
        status=task_in.status or "TODO",
        priority=task_in.priority or "MEDIUM",
        assignee_id=task_in.assignee_id,
        creator_id=current_user.id,
        due_date=task_in.due_date,
        estimated_hours=task_in.estimated_hours or 4.0,
        actual_hours=task_in.actual_hours or 0.0,
        labels=task_in.labels or "[]",
        order_index=next_order,
        evidence_notes=task_in.evidence_notes,
        evidence_link=task_in.evidence_link,
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)

    # Activity log
    log = ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="created_task",
        entity_type="task",
        entity_id=new_task.id,
        details=f"Created task '{new_task.title}' ({new_task.status})"
    )
    db.add(log)

    # Notification if assigned on real production project
    if new_task.assignee_id and new_task.assignee_id != current_user.id and not (project.is_sandbox or project.is_practice):
        notif = Notification(
            user_id=new_task.assignee_id,
            project_id=project.id,
            title="New Task Assigned",
            message=f"You have been assigned to task: '{new_task.title}' in {project.name}",
            type="TASK_ASSIGNED",
            link_url=f"/projects/{project.id}?taskId={new_task.id}"
        )
        db.add(notif)
        db.commit()

        await ws_manager.send_personal_message({
            "type": "NOTIFICATION",
            "notification": {
                "title": notif.title,
                "message": notif.message,
                "link_url": notif.link_url,
            }
        }, new_task.assignee_id)
    else:
        db.commit()

    # Real-time WebSocket event for project room
    await ws_manager.broadcast_to_project({
        "type": "TASK_CREATED",
        "project_id": project.id,
        "task_id": new_task.id,
        "title": new_task.title,
        "status": new_task.status,
    }, project.id)

    return new_task

@router.put("/{task_id}", response_model=TaskOut)
async def update_task(
    task_id: int,
    task_update: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)

    old_assignee_id = task.assignee_id
    old_status = task.status

    update_data = task_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(task, key, value)

    task.updated_at = datetime.utcnow()

    # Activity log
    log = ActivityLog(
        project_id=task.project_id,
        user_id=current_user.id,
        action="updated_task",
        entity_type="task",
        entity_id=task.id,
        details=f"Updated task: {', '.join(update_data.keys())}"
    )
    db.add(log)

    # Notify new assignee if changed
    if task.assignee_id and task.assignee_id != old_assignee_id and task.assignee_id != current_user.id:
        notif = Notification(
            user_id=task.assignee_id,
            project_id=task.project_id,
            title="Task Assignment",
            message=f"You were assigned to task: '{task.title}'",
            type="TASK_ASSIGNED",
            link_url=f"/projects/{task.project_id}?taskId={task.id}"
        )
        db.add(notif)
        db.commit()

        await ws_manager.send_personal_message({
            "type": "NOTIFICATION",
            "notification": {
                "title": notif.title,
                "message": notif.message,
                "link_url": notif.link_url,
            }
        }, task.assignee_id)
    else:
        db.commit()

    db.refresh(task)

    # WebSocket broadcast
    await ws_manager.broadcast_to_project({
        "type": "TASK_UPDATED",
        "project_id": task.project_id,
        "task_id": task.id,
        "status": task.status,
        "assignee_id": task.assignee_id,
    }, task.project_id)

    return task

@router.put("/{task_id}/move", response_model=TaskOut)
async def move_task(
    task_id: int,
    status: str = Query(...),
    order_index: int = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Dedicated endpoint for Kanban drag-and-drop movements.
    Persists new status and column order index to database.
    """
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)

    old_status = task.status
    task.status = status
    task.order_index = order_index
    task.updated_at = datetime.utcnow()

    log = ActivityLog(
        project_id=task.project_id,
        user_id=current_user.id,
        action="moved_task",
        entity_type="task",
        entity_id=task.id,
        details=f"Moved task '{task.title}' from {old_status} to {status}"
    )
    db.add(log)

    # If status changed and assignee is other user, notify them
    if old_status != status and task.assignee_id and task.assignee_id != current_user.id:
        notif = Notification(
            user_id=task.assignee_id,
            project_id=task.project_id,
            title="Task Status Changed",
            message=f"Task '{task.title}' was moved to {status}",
            type="STATUS_CHANGED",
            link_url=f"/projects/{task.project_id}?taskId={task.id}"
        )
        db.add(notif)

    db.commit()
    db.refresh(task)

    await ws_manager.broadcast_to_project({
        "type": "TASK_MOVED",
        "project_id": task.project_id,
        "task_id": task.id,
        "old_status": old_status,
        "new_status": status,
        "order_index": order_index,
    }, task.project_id)

    return task

@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)

    project = task.project
    if current_user.role != SystemRole.ADMIN and project.manager_id != current_user.id and task.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Permission denied to delete this task")

    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully"}

# Task Dependencies
@router.post("/dependencies", response_model=TaskDependencyOut)
def add_task_dependency(
    dep_in: TaskDependencyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if dep_in.task_id == dep_in.depends_on_task_id:
        raise HTTPException(status_code=400, detail="A task cannot depend upon itself.")

    task = db.query(Task).filter(Task.id == dep_in.task_id).first()
    prereq = db.query(Task).filter(Task.id == dep_in.depends_on_task_id).first()
    if not task or not prereq:
        raise HTTPException(status_code=404, detail="One or both tasks not found")

    if task.project_id != prereq.project_id:
        raise HTTPException(status_code=400, detail="Dependencies must be within the same project")
    assert_project_access(task.project, current_user, db)

    # Cycle Detection check
    existing_deps = db.query(TaskDependency).join(Task, TaskDependency.task_id == Task.id).filter(
        Task.project_id == task.project_id
    ).all()

    edges = [(d.task_id, d.depends_on_task_id) for d in existing_deps]
    # Add candidate edge
    edges.append((dep_in.task_id, dep_in.depends_on_task_id))

    all_task_ids = [t.id for t in db.query(Task.id).filter(Task.project_id == task.project_id).all()]
    if detect_cycle(all_task_ids, edges):
        raise HTTPException(
            status_code=400,
            detail="Cannot add dependency: It creates a cyclic dependency loop in the project DAG."
        )

    new_dep = TaskDependency(
        task_id=dep_in.task_id,
        depends_on_task_id=dep_in.depends_on_task_id,
        dependency_type=dep_in.dependency_type or "FINISH_TO_START"
    )
    db.add(new_dep)
    db.commit()
    db.refresh(new_dep)
    return new_dep

@router.delete("/dependencies/{dependency_id}")
def delete_task_dependency(
    dependency_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    dep = db.query(TaskDependency).filter(TaskDependency.id == dependency_id).first()
    if not dep:
        raise HTTPException(status_code=404, detail="Dependency link not found")
    if dep.task:
        assert_project_access(dep.task.project, current_user, db)

    db.delete(dep)
    db.commit()
    return {"message": "Dependency removed"}

