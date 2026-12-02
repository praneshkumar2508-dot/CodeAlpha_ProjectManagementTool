from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import ActivityLog, Project, User
from app.schemas.schemas import ActivityLogOut
from app.dependencies import get_current_user
from app.security.permissions import assert_project_access, get_accessible_project_ids

router = APIRouter(prefix="/activities", tags=["Activities"])

@router.get("", response_model=List[ActivityLogOut])
def get_activities(
    project_id: Optional[int] = None,
    limit: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ActivityLog)
    if project_id:
        project = db.query(Project).filter(Project.id == project_id).first()
        assert_project_access(project, current_user, db)
        query = query.filter(ActivityLog.project_id == project_id)
    else:
        allowed_pids = get_accessible_project_ids(current_user, db)
        if not allowed_pids:
            return []
        query = query.filter(ActivityLog.project_id.in_(allowed_pids))
    return query.order_by(ActivityLog.created_at.desc()).limit(limit).all()

