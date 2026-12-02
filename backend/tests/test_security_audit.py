from datetime import datetime, timedelta
import uuid
import pytest
from fastapi import HTTPException

from app.config import Settings
from app.main import health
from app.models.models import Project, Task, TaskComment, User
from app.routers.activities import get_activities
from app.routers.auth import register
from app.routers.comments import get_task_comments
from app.routers.projects import create_project, get_project, get_project_members
from app.routers.reports import download_report, get_report_history, preview_report, save_generated_report
from app.routers.tasks import create_task, get_task, get_tasks
from app.routers.workspaces import get_user_workspaces, get_workspace_members
from app.schemas.schemas import ProjectCreate, ReportGenerateRequest, TaskCreate, UserCreate
from app.algorithms.report_generator import generate_printable_html_report


def _run_coro(coro):
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    raise RuntimeError("Unexpected awaitable")


def _new_user(db_session, prefix: str):
    uid = uuid.uuid4().hex[:6]
    res = register(
        user_in=UserCreate(
            email=f"{prefix}_{uid}@teamflow.ai",
            username=f"{prefix}_{uid}",
            full_name=f"Sec User {uid}",
            password="StrongPassword123!",
            role="TEAM_MEMBER",
            department="Engineering",
        ),
        db=db_session,
    )
    return res["user"]


def test_cross_user_project_task_comment_report_idor_blocked(db_session):
    owner = _new_user(db_session, "owner")
    intruder = _new_user(db_session, "intruder")

    owner_ws = next(w for w in get_user_workspaces(db=db_session, current_user=owner) if not w.is_sandbox)
    proj = _run_coro(
        create_project(
            project_in=ProjectCreate(
                workspace_id=owner_ws.id,
                name="Confidential Alpha",
                key="CONF",
                description="Private workspace project for IDOR security test",
                target_end_date=datetime.utcnow() + timedelta(days=20),
            ),
            db=db_session,
            current_user=owner,
        )
    )
    task = _run_coro(
        create_task(
            task_in=TaskCreate(
                project_id=proj.id,
                title="Confidential Task",
                priority="HIGH",
                assignee_id=owner.id,
                due_date=datetime.utcnow() + timedelta(days=5),
            ),
            db=db_session,
            current_user=owner,
        )
    )
    saved_report = save_generated_report(
        req=ReportGenerateRequest(
            project_id=proj.id,
            title="Private Exec Report",
            report_type="PROJECT_PERFORMANCE",
        ),
        db=db_session,
        current_user=owner,
    )

    # Intruder cannot read project, members, tasks, comments, activities, workspace members, or reports
    for fn in [
        lambda: get_project(project_id=proj.id, db=db_session, current_user=intruder),
        lambda: get_project_members(project_id=proj.id, db=db_session, current_user=intruder),
        lambda: get_tasks(project_id=proj.id, db=db_session, current_user=intruder),
        lambda: get_task(task_id=task.id, db=db_session, current_user=intruder),
        lambda: get_task_comments(task_id=task.id, db=db_session, current_user=intruder),
        lambda: get_activities(project_id=proj.id, db=db_session, current_user=intruder),
        lambda: get_workspace_members(workspace_id=owner_ws.id, db=db_session, current_user=intruder),
        lambda: preview_report(
            req=ReportGenerateRequest(project_id=proj.id, title="X", report_type="PROJECT_PERFORMANCE"),
            db=db_session,
            current_user=intruder,
        ),
        lambda: get_report_history(project_id=proj.id, db=db_session, current_user=intruder),
        lambda: download_report(report_id=saved_report["id"], format="markdown", db=db_session, current_user=intruder),
    ]:
        with pytest.raises(HTTPException) as exc:
            fn()
        assert exc.value.status_code == 403

    # Unscoped list calls must not leak owner's private task or activity
    intruder_tasks = get_tasks(project_id=None, db=db_session, current_user=intruder)
    assert all(t.id != task.id for t in intruder_tasks)
    intruder_acts = get_activities(project_id=None, db=db_session, current_user=intruder)
    assert all(a.project_id != proj.id for a in intruder_acts)


def test_html_report_escapes_script_tags_and_formats_markdown():
    rendered = generate_printable_html_report(
        title="<script>alert(1)</script> Security Check",
        project_name="Test",
        markdown_content="# <img src=x onerror=alert(1)>\n**Bold Item** with `code`",
        snapshot={},
    )
    assert "<script>alert(1)</script>" not in rendered
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in rendered
    assert "&lt;img src=x onerror=alert(1)&gt;" in rendered
    assert "<strong>Bold Item</strong>" in rendered
    assert "<code>code</code>" in rendered


def test_production_config_cors_postgres_normalization_and_health():
    s = Settings(
        DATABASE_URL="postgres://user:pass@host:5432/postgres?sslmode=require",
        CORS_ORIGINS="https://app.vercel.app/, https://preview.vercel.app",
        FRONTEND_URL="https://app.vercel.app/",
        ENVIRONMENT="production",
    )
    assert s.is_production is True
    assert s.normalized_database_url.startswith("postgresql://")
    assert s.get_allowed_origins() == ["https://app.vercel.app", "https://preview.vercel.app"]

    health_res = health()
    assert health_res["status"] == "ok"
    assert health_res["database"] == "connected"
