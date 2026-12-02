import pytest
import uuid
from datetime import datetime, timedelta
from app.models.models import User, Workspace, WorkspaceMember, Project, ProjectMember, Task, TaskDependency, TaskComment, Notification
from app.schemas.schemas import ProjectCreate, TaskCreate, TaskDependencyCreate
from app.algorithms.scheduling import detect_cycle

def test_full_project_and_task_lifecycle(db_session):
    uid = uuid.uuid4().hex[:6]

    # 1. Create PM and Developer
    pm = User(
        email=f"pm_{uid}@teamflow.ai",
        username=f"pm_{uid}",
        full_name="Lifecycle PM",
        hashed_password="pw_hash_sample",
        role="PROJECT_MANAGER"
    )
    dev = User(
        email=f"dev_{uid}@teamflow.ai",
        username=f"dev_{uid}",
        full_name="Lifecycle Dev",
        hashed_password="pw_hash_sample",
        role="TEAM_MEMBER"
    )
    db_session.add(pm)
    db_session.add(dev)
    db_session.commit()
    db_session.refresh(pm)
    db_session.refresh(dev)

    # 2. Workspace creation
    ws = Workspace(
        name="Lifecycle Workspace",
        slug=f"ws-{uid}",
        owner_id=pm.id
    )
    db_session.add(ws)
    db_session.commit()
    db_session.refresh(ws)

    # 3. Project creation
    proj = Project(
        workspace_id=ws.id,
        name=f"Mobile Navigation Hub {uid}",
        key=f"M{uid[:3].upper()}",
        description="Campus navigation system",
        status="ACTIVE",
        priority="HIGH",
        manager_id=pm.id,
        created_by_id=pm.id
    )
    db_session.add(proj)
    db_session.commit()
    db_session.refresh(proj)
    assert proj.id is not None

    # Add dev to project
    member = ProjectMember(
        project_id=proj.id,
        user_id=dev.id,
        project_role="CONTRIBUTOR"
    )
    db_session.add(member)
    db_session.commit()

    # 4. Create Tasks across columns
    task_todo = Task(
        project_id=proj.id,
        title="Map Directory UI",
        status="TODO",
        priority="HIGH",
        assignee_id=dev.id,
        creator_id=pm.id,
        estimated_hours=6.0,
        order_index=0
    )
    task_progress = Task(
        project_id=proj.id,
        title="Routing Algorithms",
        status="IN_PROGRESS",
        priority="HIGH",
        assignee_id=dev.id,
        creator_id=pm.id,
        estimated_hours=10.0,
        order_index=1
    )
    db_session.add(task_todo)
    db_session.add(task_progress)
    db_session.commit()
    db_session.refresh(task_todo)
    db_session.refresh(task_progress)

    # 5. Task Dependency: Directory UI depends on Routing Algorithms
    dep = TaskDependency(
        task_id=task_todo.id,
        depends_on_task_id=task_progress.id,
        dependency_type="FINISH_TO_START"
    )
    db_session.add(dep)
    db_session.commit()

    # Verify cycle prevention algorithm
    assert detect_cycle([task_todo.id, task_progress.id], [(task_todo.id, task_progress.id)]) is False
    assert detect_cycle([task_todo.id, task_progress.id], [(task_todo.id, task_progress.id), (task_progress.id, task_todo.id)]) is True

    # 6. Simulate Drag and Drop movement: move task_todo to IN_REVIEW with order_index 0
    task_todo.status = "IN_REVIEW"
    task_todo.order_index = 0
    db_session.commit()
    db_session.refresh(task_todo)
    assert task_todo.status == "IN_REVIEW"
    assert task_todo.order_index == 0

    # 7. Add Comment to task
    comment = TaskComment(
        task_id=task_todo.id,
        user_id=dev.id,
        content="UI Map component passed initial visual inspection."
    )
    db_session.add(comment)
    db_session.commit()
    db_session.refresh(comment)
    assert comment.id is not None
    assert comment.user_id == dev.id

    # Verify task relationships
    assert len(task_todo.comments) == 1
    assert task_todo.comments[0].content == "UI Map component passed initial visual inspection."
    assert len(task_todo.dependencies) == 1
    assert task_todo.dependencies[0].depends_on_task_id == task_progress.id

def test_dashboard_metrics_endpoint(db_session):
    from app.routers.dashboard import get_dashboard_metrics
    uid = uuid.uuid4().hex[:6]
    test_user = User(
        email=f"dash_{uid}@teamflow.ai",
        username=f"dash_{uid}",
        full_name="Dashboard User",
        hashed_password="hash",
        role="ADMIN"
    )
    db_session.add(test_user)
    db_session.commit()
    db_session.refresh(test_user)

    metrics = get_dashboard_metrics(db=db_session, current_user=test_user)
    assert "total_projects" in metrics
    assert "total_tasks" in metrics
    assert "status_breakdown" in metrics
    assert "team_workload" in metrics
    assert "my_assignments" in metrics
