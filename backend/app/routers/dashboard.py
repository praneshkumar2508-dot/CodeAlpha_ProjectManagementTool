from typing import Dict, Any, List
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import (
    Project, Task, User, ActivityLog, ProjectMember, UserSkill
)
from app.dependencies import get_current_user
from app.security.permissions import SystemRole

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/metrics")
def get_dashboard_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Projects stats
    if current_user.role == SystemRole.ADMIN:
        admin_projects = db.query(Project).filter(
            Project.status != "ARCHIVED",
            (Project.is_sandbox == False)
            | (Project.created_by_id == current_user.id)
            | (Project.manager_id == current_user.id)
        ).all()
        total_projects = len(admin_projects)
        active_projects = len([p for p in admin_projects if p.status == "ACTIVE"])
        completed_projects = len([p for p in admin_projects if p.status == "COMPLETED"])
        p_ids = [p.id for p in admin_projects]
    else:
        member_pids = [
            m.project_id for m in db.query(ProjectMember.project_id).filter(
                ProjectMember.user_id == current_user.id
            ).all()
        ]
        user_projects = db.query(Project).filter(
            (Project.id.in_(member_pids)) | (Project.manager_id == current_user.id),
            Project.status != "ARCHIVED"
        ).all()
        total_projects = len(user_projects)
        active_projects = len([p for p in user_projects if p.status == "ACTIVE"])
        completed_projects = len([p for p in user_projects if p.status == "COMPLETED"])
        p_ids = [p.id for p in user_projects]

    # 2. Tasks metrics
    tasks_query = db.query(Task).filter(Task.project_id.in_(p_ids)) if p_ids else db.query(Task).filter(Task.id == -1)
    
    total_tasks = tasks_query.count()
    completed_tasks = tasks_query.filter(Task.status == "COMPLETED").count()
    pending_tasks = total_tasks - completed_tasks
    
    now = datetime.utcnow()
    overdue_tasks = tasks_query.filter(
        Task.due_date < now,
        Task.status != "COMPLETED"
    ).count()

    # 3. My assignments
    my_tasks = db.query(Task).filter(
        Task.assignee_id == current_user.id,
        Task.status != "COMPLETED"
    ).order_by(Task.due_date.asc().nullslast()).limit(5).all()

    my_tasks_data = [
        {
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "priority": t.priority,
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "project_id": t.project_id,
            "project_name": t.project.name if t.project else "",
        }
        for t in my_tasks
    ]

    # 4. Status Breakdown
    status_counts = {
        "TODO": tasks_query.filter(Task.status == "TODO").count(),
        "IN_PROGRESS": tasks_query.filter(Task.status == "IN_PROGRESS").count(),
        "IN_REVIEW": tasks_query.filter(Task.status == "IN_REVIEW").count(),
        "COMPLETED": completed_tasks,
        "BLOCKED": tasks_query.filter(Task.status == "BLOCKED").count(),
    }

    # 5. Team Workload chart data (exclude synthetic sandbox users)
    all_users = db.query(User).filter(
        User.is_active == True,
        User.is_sandbox == False,
    ).limit(8).all()
    workload_data = []
    for u in all_users:
        u_skill = db.query(UserSkill).filter(UserSkill.user_id == u.id).first()
        assigned_c = db.query(Task).filter(
            Task.assignee_id == u.id,
            Task.status != "COMPLETED"
        ).count()
        workload_pct = u_skill.current_workload if u_skill else min(100, assigned_c * 20)
        workload_data.append({
            "name": u.full_name.split()[0],
            "workload": workload_pct,
            "active_tasks": assigned_c
        })

    # 6. Upcoming deadlines
    upcoming = tasks_query.filter(
        Task.due_date >= now,
        Task.status != "COMPLETED"
    ).order_by(Task.due_date.asc()).limit(5).all()

    upcoming_data = [
        {
            "id": t.id,
            "title": t.title,
            "project_name": t.project.name if t.project else "",
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "priority": t.priority,
            "assignee_name": t.assignee.full_name if t.assignee else "Unassigned",
        }
        for t in upcoming
    ]

    # 7. Recent activities
    recent_logs = db.query(ActivityLog).filter(
        ActivityLog.project_id.in_(p_ids) if p_ids else ActivityLog.id == -1
    ).order_by(ActivityLog.created_at.desc()).limit(6).all()

    recent_activities = [
        {
            "id": l.id,
            "user_name": l.user.full_name if l.user else "System",
            "action": l.action,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in recent_logs
    ]

    return {
        "total_projects": total_projects,
        "active_projects": active_projects,
        "completed_projects": completed_projects,
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "pending_tasks": pending_tasks,
        "overdue_tasks": overdue_tasks,
        "status_breakdown": status_counts,
        "my_assignments": my_tasks_data,
        "team_workload": workload_data,
        "upcoming_deadlines": upcoming_data,
        "recent_activities": recent_activities,
    }

