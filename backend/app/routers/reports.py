from typing import List, Optional
import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Response, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    GeneratedReport, Project, Task, ProjectMember, ProjectDecision,
    KnowledgeRecord, User, ActivityLog, ProjectRequirement
)
from app.schemas.schemas import ReportGenerateRequest, ReportOut
from app.dependencies import get_current_user
from app.security.permissions import assert_project_access
from app.algorithms.report_generator import (
    generate_project_report, generate_report_csv, generate_printable_html_report
)

router = APIRouter(prefix="/reports", tags=["Project Analytics & Intelligence Reports"])

@router.post("/preview")
def preview_report(
    req: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Computes real-time project analytics and generates preview of one of the 6 report types:
    - PROJECT_PERFORMANCE
    - TASK_COMPLETION
    - TEAM_WORKLOAD
    - INDIVIDUAL_CONTRIBUTION
    - TEAM_FORMATION
    - PROJECT_PROGRESS
    """
    project = db.query(Project).filter(Project.id == req.project_id).first()
    assert_project_access(project, current_user, db)

    tasks = db.query(Task).filter(Task.project_id == project.id).all()
    members = db.query(ProjectMember).filter(ProjectMember.project_id == project.id).all()
    decisions = db.query(ProjectDecision).filter(ProjectDecision.project_id == project.id).all()
    records = db.query(KnowledgeRecord).filter(KnowledgeRecord.project_id == project.id).all()
    requirements = db.query(ProjectRequirement).filter(ProjectRequirement.project_id == project.id).first()

    project_dict = {
        "name": project.name,
        "key": project.key,
        "description": project.description,
        "problem_statement": project.problem_statement,
        "objectives": project.objectives,
        "tech_stack": project.tech_stack,
        "expected_outcomes": project.expected_outcomes,
        "status": project.status,
        "start_date": project.start_date,
        "target_end_date": project.target_end_date,
        "manager": {"full_name": project.manager.full_name} if project.manager else None,
    }

    tasks_dicts = [
        {
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "priority": t.priority,
            "estimated_hours": t.estimated_hours,
            "assignee_id": t.assignee_id,
            "created_at": t.created_at,
            "due_date": t.due_date,
            "assignee": {"full_name": t.assignee.full_name} if t.assignee else None,
        }
        for t in tasks
    ]

    members_dicts = [
        {
            "user_id": m.user_id,
            "project_role": m.project_role,
            "user": {"full_name": m.user.full_name} if m.user else None
        }
        for m in members
    ]

    decisions_dicts = [
        {"title": d.title, "description": d.description, "category": d.category, "status": d.status}
        for d in decisions
    ]

    req_dict = None
    if requirements:
        req_dict = {
            "required_skills": requirements.required_skills,
            "target_team_size": requirements.required_team_size,
            "experience_level": requirements.preferred_experience_level,
        }

    records_dicts = [
        {"title": r.title, "category": r.category, "content": r.content}
        for r in records
    ]

    report = generate_project_report(
        project=project_dict,
        report_type=req.report_type,
        tasks=tasks_dicts,
        members=members_dicts,
        decisions=decisions_dicts,
        knowledge_records=records_dicts,
        requirements=req_dict,
        date_start=req.date_range_start,
        date_end=req.date_range_end
    )
    return report


@router.post("/save", response_model=ReportOut)
def save_generated_report(
    req: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Generates and saves the verified intelligence report to the permanent database history.
    """
    preview_res = preview_report(req, db, current_user)

    new_report = GeneratedReport(
        project_id=req.project_id,
        author_id=current_user.id,
        title=req.title or preview_res["title"],
        report_type=req.report_type,
        date_range_start=req.date_range_start,
        date_range_end=req.date_range_end,
        content_markdown=preview_res["content_markdown"],
        metrics_snapshot=json.dumps(preview_res["metrics_snapshot"]),
        export_formats="markdown,html,pdf,csv",
    )
    db.add(new_report)

    log = ActivityLog(
        project_id=req.project_id,
        user_id=current_user.id,
        action="generated_report",
        entity_type="report",
        entity_id=new_report.id,
        details=f"Generated report '{new_report.title}'"
    )
    db.add(log)
    db.commit()
    db.refresh(new_report)

    return {
        "id": new_report.id,
        "project_id": new_report.project_id,
        "author_id": new_report.author_id,
        "title": new_report.title,
        "report_type": new_report.report_type,
        "date_range_start": new_report.date_range_start,
        "date_range_end": new_report.date_range_end,
        "content_markdown": new_report.content_markdown,
        "metrics_snapshot": json.loads(new_report.metrics_snapshot),
        "export_formats": new_report.export_formats,
        "created_at": new_report.created_at,
        "author": current_user,
    }


@router.get("/history/{project_id}")
def get_report_history(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists past generated intelligence reports for a project.
    """
    project = db.query(Project).filter(Project.id == project_id).first()
    assert_project_access(project, current_user, db)

    reports = db.query(GeneratedReport).filter(
        GeneratedReport.project_id == project_id
    ).order_by(GeneratedReport.created_at.desc()).all()

    out = []
    for r in reports:
        snapshot = {}
        try:
            snapshot = json.loads(r.metrics_snapshot) if r.metrics_snapshot else {}
        except Exception:
            snapshot = {}

        out.append({
            "id": r.id,
            "project_id": r.project_id,
            "author_id": r.author_id,
            "title": r.title,
            "report_type": r.report_type,
            "date_range_start": r.date_range_start,
            "date_range_end": r.date_range_end,
            "content_markdown": r.content_markdown,
            "metrics_snapshot": snapshot,
            "export_formats": r.export_formats,
            "created_at": r.created_at,
            "author": r.author,
        })
    return out


@router.get("/{report_id}/download")
def download_report(
    report_id: int,
    format: str = Query("markdown", pattern="^(markdown|html|pdf|csv)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Exports report in Markdown, High-Resolution Printable HTML / PDF, or Tabular CSV.
    """
    report = db.query(GeneratedReport).filter(GeneratedReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    project = db.query(Project).filter(Project.id == report.project_id).first()
    assert_project_access(project, current_user, db)
    project_name = project.name if project else "Project"

    snapshot = {}
    try:
        snapshot = json.loads(report.metrics_snapshot) if report.metrics_snapshot else {}
    except Exception:
        snapshot = {}

    sanitized_title = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in report.title)

    if format in ("html", "pdf"):
        html_content = generate_printable_html_report(
            title=report.title,
            project_name=project_name,
            markdown_content=report.content_markdown,
            snapshot=snapshot
        )
        return Response(
            content=html_content,
            media_type="text/html",
            headers={"Content-Disposition": f"inline; filename={sanitized_title}.html"}
        )

    elif format == "csv":
        tasks = db.query(Task).filter(Task.project_id == report.project_id).all()
        members = db.query(ProjectMember).filter(ProjectMember.project_id == report.project_id).all()
        
        tasks_dicts = [
            {
                "id": t.id,
                "title": t.title,
                "status": t.status,
                "priority": t.priority,
                "estimated_hours": t.estimated_hours,
                "due_date": t.due_date,
                "assignee": {"full_name": t.assignee.full_name} if t.assignee else None,
            }
            for t in tasks
        ]
        members_dicts = [
            {
                "user_id": m.user_id,
                "project_role": m.project_role,
                "user": {"full_name": m.user.full_name} if m.user else None
            }
            for m in members
        ]

        csv_content = generate_report_csv(
            report_title=report.title,
            project_name=project_name,
            tasks=tasks_dicts,
            members=members_dicts,
            snapshot=snapshot
        )
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={sanitized_title}.csv"}
        )

    # Default markdown
    return Response(
        content=report.content_markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename={sanitized_title}.md"}
    )
