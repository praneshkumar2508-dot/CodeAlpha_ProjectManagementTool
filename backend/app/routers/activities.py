from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import ActivityLog, User
from app.schemas.schemas import ActivityLogOut
from app.dependencies import get_current_user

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
        query = query.filter(ActivityLog.project_id == project_id)
    return query.order_by(ActivityLog.created_at.desc()).limit(limit).all()

