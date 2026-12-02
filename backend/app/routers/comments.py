from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import TaskComment, Task, User, Notification, ActivityLog
from app.schemas.schemas import TaskCommentCreate, TaskCommentUpdate, TaskCommentOut
from app.dependencies import get_current_user
from app.security.permissions import assert_project_access, SystemRole
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/comments", tags=["Comments"])

@router.get("/task/{task_id}", response_model=List[TaskCommentOut])
def get_task_comments(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)
    return db.query(TaskComment).filter(
        TaskComment.task_id == task_id
    ).order_by(TaskComment.created_at.asc()).all()

@router.post("", response_model=TaskCommentOut)
async def create_task_comment(
    comment_in: TaskCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == comment_in.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    assert_project_access(task.project, current_user, db)

    new_comment = TaskComment(
        task_id=comment_in.task_id,
        user_id=current_user.id,
        content=comment_in.content,
        is_edited=False
    )
    db.add(new_comment)
    db.commit()
    db.refresh(new_comment)

    # Activity log
    log = ActivityLog(
        project_id=task.project_id,
        user_id=current_user.id,
        action="posted_comment",
        entity_type="comment",
        entity_id=new_comment.id,
        details=f"Commented on task '{task.title}'"
    )
    db.add(log)

    # Notify assignee if someone else comments on non-sandbox project
    is_sbx = bool(task.project and (task.project.is_sandbox or task.project.is_practice))
    target_user_id = task.assignee_id if task.assignee_id != current_user.id else task.creator_id
    if not is_sbx and target_user_id and target_user_id != current_user.id:
        notif = Notification(
            user_id=target_user_id,
            project_id=task.project_id,
            title="New Comment on Task",
            message=f"{current_user.full_name} commented on '{task.title}': {comment_in.content[:60]}...",
            type="NEW_COMMENT",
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
        }, target_user_id)
    else:
        db.commit()

    # WebSocket broadcast
    await ws_manager.broadcast_to_project({
        "type": "NEW_COMMENT",
        "task_id": task.id,
        "comment_id": new_comment.id,
        "author": current_user.full_name,
        "content": new_comment.content,
    }, task.project_id)

    return new_comment

@router.put("/{comment_id}", response_model=TaskCommentOut)
def update_task_comment(
    comment_id: int,
    comment_update: TaskCommentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    comment = db.query(TaskComment).filter(TaskComment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.task:
        assert_project_access(comment.task.project, current_user, db)

    if comment.user_id != current_user.id and current_user.role != SystemRole.ADMIN:
        raise HTTPException(status_code=403, detail="Can only edit your own comment")

    comment.content = comment_update.content
    comment.is_edited = True
    comment.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(comment)
    return comment

@router.delete("/{comment_id}")
def delete_task_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    comment = db.query(TaskComment).filter(TaskComment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.task:
        assert_project_access(comment.task.project, current_user, db)

    if comment.user_id != current_user.id and current_user.role != SystemRole.ADMIN:
        raise HTTPException(status_code=403, detail="Permission denied to delete this comment")

    db.delete(comment)
    db.commit()
    return {"message": "Comment deleted successfully"}

