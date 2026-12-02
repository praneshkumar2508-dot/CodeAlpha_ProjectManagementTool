from typing import List, Optional
import json
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    KnowledgeRecord, TaskHandover, Task, TaskComment, Project, ProjectMember,
    User, UserSkill, ActivityLog, Notification, ProjectDecision, DecisionConflict,
    ProjectDocument, MemberTransition, GeneratedReport
)
from app.schemas.schemas import (
    KnowledgeRecordCreate, KnowledgeRecordOut, TaskHandoverCreate,
    TaskHandoverOut, TaskHandoverUpdate, ProjectDocumentCreate, ProjectDocumentOut,
    MemberTransitionCreate, MemberTransitionOut, NewMemberOnboardingCreate
)
from app.dependencies import get_current_user
from app.algorithms.handover_summarizer import (
    generate_handover_summary,
    generate_member_transition_report,
    generate_new_member_onboarding_report
)
from app.security.passwords import get_password_hash
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/memory", tags=["Project Memory Vault & Handover"])


def _verify_project_access(project: Project, current_user: User):
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project memory")


# --- Knowledge Vault ---
@router.get("/knowledge", response_model=List[KnowledgeRecordOut])
def get_knowledge_records(
    project_id: Optional[int] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(KnowledgeRecord)
    if project_id:
        proj = db.query(Project).filter(Project.id == project_id).first()
        _verify_project_access(proj, current_user)
        query = query.filter(KnowledgeRecord.project_id == project_id)
    if category:
        query = query.filter(KnowledgeRecord.category == category)
    if search:
        query = query.filter(
            (KnowledgeRecord.title.ilike(f"%{search}%")) |
            (KnowledgeRecord.content.ilike(f"%{search}%")) |
            (KnowledgeRecord.tags.ilike(f"%{search}%"))
        )
    return query.order_by(KnowledgeRecord.created_at.desc()).all()


@router.post("/knowledge", response_model=KnowledgeRecordOut)
def create_knowledge_record(
    rec_in: KnowledgeRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == rec_in.project_id).first()
    _verify_project_access(project, current_user)

    new_record = KnowledgeRecord(
        project_id=rec_in.project_id,
        task_id=rec_in.task_id,
        author_id=current_user.id,
        title=rec_in.title,
        category=rec_in.category or "TECHNICAL_DECISION",
        content=rec_in.content,
        tags=rec_in.tags or "[]",
        document_link=rec_in.document_link,
        github_ref=rec_in.github_ref,
    )
    db.add(new_record)
    db.flush()

    log = ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="created_knowledge_record",
        entity_type="memory",
        entity_id=new_record.id,
        details=f"Documented knowledge: '{new_record.title}' ({new_record.category})"
    )
    db.add(log)
    db.commit()
    db.refresh(new_record)
    return new_record


# --- Project Documents ---
@router.get("/documents/{project_id}", response_model=List[ProjectDocumentOut])
def get_project_documents(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    _verify_project_access(project, current_user)
    return db.query(ProjectDocument).filter(ProjectDocument.project_id == project_id).order_by(ProjectDocument.created_at.desc()).all()


@router.post("/documents", response_model=ProjectDocumentOut)
def add_project_document(
    doc_in: ProjectDocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == doc_in.project_id).first()
    _verify_project_access(project, current_user)

    doc = ProjectDocument(
        project_id=doc_in.project_id,
        uploaded_by_id=current_user.id,
        title=doc_in.title,
        file_url=doc_in.file_url,
        file_type=doc_in.file_type or "DOCUMENT",
        description=doc_in.description,
    )
    db.add(doc)
    db.flush()

    db.add(ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="uploaded_document",
        entity_type="document",
        entity_id=doc.id,
        details=f"Added project document '{doc.title}'"
    ))
    db.commit()
    db.refresh(doc)
    return doc


@router.get("/timeline/{project_id}")
def get_project_timeline(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    _verify_project_access(project, current_user)

    timeline_events = []

    timeline_events.append({
        "id": f"proj-{project.id}",
        "type": "PROJECT_CREATED",
        "title": f"Project '{project.name}' Initialized",
        "description": f"Workspace project launched with key {project.key}.",
        "timestamp": project.created_at.isoformat(),
        "actor": project.creator.full_name if project.creator else "System",
        "badge": "Milestone"
    })

    records = db.query(KnowledgeRecord).filter(KnowledgeRecord.project_id == project_id).all()
    for r in records:
        timeline_events.append({
            "id": f"know-{r.id}",
            "type": "KNOWLEDGE_RECORDED",
            "title": r.title,
            "description": r.content[:140] + ("..." if len(r.content) > 140 else ""),
            "timestamp": r.created_at.isoformat(),
            "actor": r.author.full_name if r.author else "Member",
            "badge": r.category
        })

    completed_tasks = db.query(Task).filter(
        Task.project_id == project_id,
        Task.status == "COMPLETED"
    ).all()
    for t in completed_tasks:
        timeline_events.append({
            "id": f"task-comp-{t.id}",
            "type": "TASK_COMPLETED",
            "title": f"Completed: {t.title}",
            "description": t.evidence_notes or t.description or "Task delivered and verified.",
            "timestamp": (t.updated_at or t.created_at).isoformat(),
            "actor": t.assignee.full_name if t.assignee else "Team",
            "badge": "Delivered"
        })

    handovers = db.query(TaskHandover).join(Task).filter(Task.project_id == project_id).all()
    for h in handovers:
        timeline_events.append({
            "id": f"handover-{h.id}",
            "type": "HANDOVER",
            "title": f"Task Handover: {h.task.title}",
            "description": f"Transferred responsibility from {h.from_user.full_name} to {h.to_user.full_name} (Status: {h.status}).",
            "timestamp": h.created_at.isoformat(),
            "actor": h.from_user.full_name,
            "badge": f"Handover ({h.status})"
        })

    transitions = db.query(MemberTransition).filter(MemberTransition.project_id == project_id).all()
    for tr in transitions:
        out_name = tr.outgoing_user.full_name if tr.outgoing_user else "Member"
        in_name = tr.incoming_user.full_name if tr.incoming_user else "Pending Replacement"
        timeline_events.append({
            "id": f"trans-{tr.id}",
            "type": "MEMBER_TRANSITION",
            "title": f"Member Transition: {out_name} -> {in_name}",
            "description": tr.reason or "Structured team handover & onboarding transition logged.",
            "timestamp": tr.created_at.isoformat(),
            "actor": tr.creator.full_name if tr.creator else "System",
            "badge": f"Transition ({tr.status})"
        })

    timeline_events.sort(key=lambda x: x["timestamp"], reverse=True)
    return timeline_events


# --- One-Click Task Handover ---
@router.post("/handover", response_model=TaskHandoverOut)
async def create_task_handover(
    handover_in: TaskHandoverCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(Task.id == handover_in.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    _verify_project_access(task.project, current_user)

    to_user = db.query(User).filter(User.id == handover_in.to_user_id).first()
    if not to_user:
        raise HTTPException(status_code=404, detail="Recipient user not found")

    comments_data = [
        {"author_name": c.author.full_name, "content": c.content}
        for c in task.comments
    ]

    decisions = db.query(ProjectDecision).filter(
        ProjectDecision.project_id == task.project_id
    ).all()
    decisions_data = [
        {"title": d.title, "description": d.description, "status": d.status}
        for d in decisions
    ]

    task_dict = {
        "title": task.title,
        "description": task.description,
        "status": task.status,
        "priority": task.priority,
        "due_date": task.due_date.isoformat() if task.due_date else None,
        "estimated_hours": task.estimated_hours,
        "evidence_notes": task.evidence_notes,
        "evidence_link": task.evidence_link,
    }
    from_dict = {"full_name": current_user.full_name, "role": current_user.role}
    to_dict = {"full_name": to_user.full_name, "role": to_user.role}

    auto_summary = generate_handover_summary(
        task=task_dict,
        from_user=from_dict,
        to_user=to_dict,
        comments=comments_data,
        decisions=decisions_data,
        custom_blockers=handover_in.blockers_and_notes or ""
    )

    handover = TaskHandover(
        task_id=task.id,
        from_user_id=current_user.id,
        to_user_id=to_user.id,
        status="PENDING",
        handover_summary=auto_summary,
        blockers_and_notes=handover_in.blockers_and_notes,
    )
    db.add(handover)
    task.assignee_id = to_user.id

    is_sbx = bool(task.project.is_sandbox or task.project.is_practice)
    if not is_sbx:
        notif = Notification(
            user_id=to_user.id,
            project_id=task.project_id,
            title="Task Handover Request",
            message=f"{current_user.full_name} initiated a one-click handover for task: '{task.title}'",
            type="HANDOVER",
            link_url=f"/projects/{task.project_id}?taskId={task.id}"
        )
        db.add(notif)

    log = ActivityLog(
        project_id=task.project_id,
        user_id=current_user.id,
        action="initiated_handover",
        entity_type="handover",
        entity_id=task.id,
        details=f"Handed over task '{task.title}' to {to_user.full_name}"
    )
    db.add(log)
    db.commit()
    db.refresh(handover)

    if not is_sbx:
        await ws_manager.send_personal_message({
            "type": "NOTIFICATION",
            "notification": {
                "title": "Task Handover Request",
                "message": f"{current_user.full_name} initiated a one-click handover for task: '{task.title}'",
                "link_url": f"/projects/{task.project_id}?taskId={task.id}",
            }
        }, to_user.id)

    return handover


@router.get("/handovers", response_model=List[TaskHandoverOut])
def get_handovers(
    project_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(TaskHandover)
    if project_id:
        proj = db.query(Project).filter(Project.id == project_id).first()
        _verify_project_access(proj, current_user)
        query = query.join(Task).filter(Task.project_id == project_id)
    return query.order_by(TaskHandover.created_at.desc()).all()


@router.put("/handover/{handover_id}", response_model=TaskHandoverOut)
def update_handover_status(
    handover_id: int,
    handover_update: TaskHandoverUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    handover = db.query(TaskHandover).filter(TaskHandover.id == handover_id).first()
    if not handover:
        raise HTTPException(status_code=404, detail="Handover record not found")

    handover.status = handover_update.status
    if handover_update.blockers_and_notes:
        handover.blockers_and_notes = handover_update.blockers_and_notes
    handover.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(handover)
    return handover


# --- Stage 5 & Part 7: Member Transition & New Member Onboarding Reports ---

def _collect_project_artifacts(project: Project, db: Session):
    tasks = db.query(Task).filter(Task.project_id == project.id).all()
    task_ids = [t.id for t in tasks]
    comments = db.query(TaskComment).filter(TaskComment.task_id.in_(task_ids)).order_by(TaskComment.created_at.asc()).all() if task_ids else []
    decisions = db.query(ProjectDecision).filter(ProjectDecision.project_id == project.id).order_by(ProjectDecision.created_at.desc()).all()
    knowledge = db.query(KnowledgeRecord).filter(KnowledgeRecord.project_id == project.id).order_by(KnowledgeRecord.created_at.desc()).all()
    documents = db.query(ProjectDocument).filter(ProjectDocument.project_id == project.id).all()
    conflicts = db.query(DecisionConflict).filter(DecisionConflict.project_id == project.id).all()

    task_title_map = {t.id: t.title for t in tasks}

    proj_dict = {
        "name": project.name,
        "key": project.key,
        "description": project.description,
        "problem_statement": project.problem_statement,
        "objectives": project.objectives,
        "tech_stack": project.tech_stack,
        "expected_outcomes": project.expected_outcomes,
        "status": project.status,
        "priority": project.priority,
        "target_end_date": project.target_end_date.strftime("%Y-%m-%d") if project.target_end_date else None,
    }
    tasks_list = [
        {
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "priority": t.priority,
            "assignee_id": t.assignee_id,
            "assignee_name": t.assignee.full_name if t.assignee else "Unassigned",
            "estimated_hours": t.estimated_hours,
            "due_date": t.due_date.strftime("%Y-%m-%d") if t.due_date else None,
            "evidence_notes": t.evidence_notes,
            "evidence_link": t.evidence_link,
        }
        for t in tasks
    ]
    comments_list = [
        {
            "id": c.id,
            "task_id": c.task_id,
            "task_title": task_title_map.get(c.task_id, f"Task #{c.task_id}"),
            "user_id": c.user_id,
            "author_name": c.author.full_name if c.author else "Member",
            "content": c.content,
            "created_at": c.created_at.isoformat(),
        }
        for c in comments
    ]
    decisions_list = [
        {
            "id": d.id,
            "title": d.title,
            "description": d.description,
            "status": d.status,
            "selected_alternative": d.selected_alternative,
            "rationale": d.rationale,
            "author_id": d.author_id,
            "reviewed_by_id": d.reviewed_by_id,
            "author_name": d.author.full_name if d.author else "Member",
        }
        for d in decisions
    ]
    kr_list = [
        {
            "id": k.id,
            "title": k.title,
            "category": k.category,
            "content": k.content,
            "author_id": k.author_id,
            "document_link": k.document_link,
            "github_ref": k.github_ref,
        }
        for k in knowledge
    ]
    docs_list = [
        {
            "title": doc.title,
            "file_url": doc.file_url,
            "file_type": doc.file_type,
            "uploaded_by_name": doc.uploaded_by.full_name if doc.uploaded_by else "Team",
        }
        for doc in documents
    ]
    conflicts_list = [
        {
            "severity": cf.severity,
            "status": cf.status,
            "conflict_reason": cf.conflict_reason,
        }
        for cf in conflicts
    ]
    return proj_dict, tasks_list, comments_list, decisions_list, kr_list, docs_list, conflicts_list


@router.get("/transitions/{project_id}", response_model=List[MemberTransitionOut])
def get_project_transitions(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    _verify_project_access(project, current_user)
    return db.query(MemberTransition).filter(
        MemberTransition.project_id == project_id
    ).order_by(MemberTransition.created_at.desc()).all()


@router.post("/transitions/member-report")
def generate_transition_report_endpoint(
    body: MemberTransitionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Collects all historical data for an outgoing member and saves a Member Transition Report.
    Preserves historical authorship and never invents missing details.
    """
    project = db.query(Project).filter(Project.id == body.project_id).first()
    _verify_project_access(project, current_user)

    out_user = db.query(User).filter(User.id == body.outgoing_user_id).first()
    if not out_user:
        raise HTTPException(status_code=404, detail="Outgoing user not found")

    pm = db.query(ProjectMember).filter(
        ProjectMember.project_id == project.id,
        ProjectMember.user_id == out_user.id
    ).first()

    outgoing_dict = {
        "user_id": out_user.id,
        "full_name": out_user.full_name,
        "project_role": pm.project_role if pm else out_user.headline or "Team Member",
        "responsibilities": pm.responsibilities if pm else None,
        "assigned_skills": pm.assigned_skills if pm else None,
    }

    proj_dict, tasks_list, comments_list, decisions_list, kr_list, docs_list, conflicts_list = _collect_project_artifacts(project, db)

    rep_data = generate_member_transition_report(
        project=proj_dict,
        outgoing_member=outgoing_dict,
        tasks=tasks_list,
        comments=comments_list,
        decisions=decisions_list,
        knowledge_records=kr_list,
        documents=docs_list,
        conflicts=conflicts_list,
        reason=body.reason or "Team role transition"
    )

    saved_report = GeneratedReport(
        project_id=project.id,
        author_id=current_user.id,
        title=rep_data["title"],
        report_type="MEMBER_TRANSITION",
        content_markdown=rep_data["content_markdown"],
        metrics_snapshot=json.dumps(rep_data["metrics_snapshot"]),
        export_formats="markdown,html,pdf"
    )
    db.add(saved_report)
    db.flush()

    transition = MemberTransition(
        project_id=project.id,
        outgoing_user_id=out_user.id,
        reason=body.reason,
        transition_report_id=saved_report.id,
        status="IN_PROGRESS",
        created_by_id=current_user.id
    )
    db.add(transition)
    db.flush()

    db.add(ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="generated_transition_report",
        entity_type="transition",
        entity_id=transition.id,
        details=f"Generated Member Transition Report for departing member {out_user.full_name}"
    ))
    db.commit()
    db.refresh(transition)
    db.refresh(saved_report)

    return {
        "transition_id": transition.id,
        "report_id": saved_report.id,
        "title": saved_report.title,
        "content_markdown": saved_report.content_markdown,
        "metrics_snapshot": rep_data["metrics_snapshot"],
        "outgoing_user": {"id": out_user.id, "full_name": out_user.full_name},
    }


@router.post("/transitions/onboarding-report")
def generate_onboarding_report_endpoint(
    body: NewMemberOnboardingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Introduces an incoming member (existing or newly provisioned isolated sandbox member),
    optionally transfers uncompleted tasks while preserving historical authorship,
    and generates the 11-section New Member Onboarding Report.
    """
    project = db.query(Project).filter(Project.id == body.project_id).first()
    _verify_project_access(project, current_user)

    out_user = db.query(User).filter(User.id == body.outgoing_user_id).first()
    if not out_user:
        raise HTTPException(status_code=404, detail="Outgoing user not found")

    in_user = None
    if body.incoming_user_id:
        in_user = db.query(User).filter(User.id == body.incoming_user_id).first()

    is_sbx = bool(project.is_sandbox or project.is_practice)

    if not in_user:
        if not body.incoming_name or not body.incoming_name.strip():
            raise HTTPException(status_code=400, detail="Provide incoming_user_id or incoming_name for the replacement member.")
        uid_slug = uuid.uuid4().hex[:6]
        safe_name = "".join(c for c in body.incoming_name.lower().replace(" ", "_") if c.isalnum() or c == "_")[:20] or "member"
        in_user = User(
            email=f"sbx_onboard_{current_user.id}_{safe_name}_{uid_slug}@sandbox.teamflow.ai",
            username=f"sbx_{current_user.id}_{safe_name}_{uid_slug}",
            full_name=body.incoming_name.strip(),
            hashed_password=get_password_hash(uuid.uuid4().hex),
            role="TEAM_MEMBER",
            department="Engineering",
            headline=body.incoming_role or "Backend Developer",
            avatar_url=f"https://api.dicebear.com/7.x/initials/svg?seed={body.incoming_name}",
            has_seen_onboarding=True,
            is_sandbox=is_sbx,
            sandbox_owner_id=current_user.id if is_sbx else None,
            is_active=True
        )
        db.add(in_user)
        db.flush()

        for sk in (body.incoming_skills or ["FastAPI", "Python", "PostgreSQL"]):
            db.add(UserSkill(
                user_id=in_user.id,
                skill_name=sk,
                proficiency=4,
                years_experience=3.0,
                availability_hours_per_week=35,
                current_workload=25,
                preferred_roles=body.incoming_role or "Backend Developer"
            ))

    # Add incoming member to project roster if not already present
    in_pm = db.query(ProjectMember).filter(
        ProjectMember.project_id == project.id,
        ProjectMember.user_id == in_user.id
    ).first()
    if not in_pm:
        in_pm = ProjectMember(
            project_id=project.id,
            user_id=in_user.id,
            project_role=body.incoming_role or "Backend Developer",
            responsibilities=body.incoming_responsibilities or f"Assuming ownership of {out_user.full_name}'s active responsibilities.",
            assigned_skills=json.dumps(body.incoming_skills or ["FastAPI", "Python", "PostgreSQL"])
        )
        db.add(in_pm)
        db.flush()

    # Transfer open/pending tasks to incoming user while NEVER altering creator_id or historical authorship
    if body.transfer_tasks:
        open_tasks = db.query(Task).filter(
            Task.project_id == project.id,
            Task.assignee_id == out_user.id,
            Task.status != "COMPLETED"
        ).all()
        for t in open_tasks:
            t.assignee_id = in_user.id

    db.flush()

    out_pm = db.query(ProjectMember).filter(
        ProjectMember.project_id == project.id,
        ProjectMember.user_id == out_user.id
    ).first()

    outgoing_dict = {
        "user_id": out_user.id,
        "full_name": out_user.full_name,
        "project_role": out_pm.project_role if out_pm else "Team Member",
    }
    incoming_dict = {
        "user_id": in_user.id,
        "full_name": in_user.full_name,
        "project_role": in_pm.project_role,
        "responsibilities": in_pm.responsibilities,
    }

    proj_dict, tasks_list, comments_list, decisions_list, kr_list, docs_list, _ = _collect_project_artifacts(project, db)

    onb_data = generate_new_member_onboarding_report(
        project=proj_dict,
        outgoing_member=outgoing_dict,
        incoming_member=incoming_dict,
        tasks=tasks_list,
        comments=comments_list,
        decisions=decisions_list,
        knowledge_records=kr_list,
        documents=docs_list
    )

    saved_report = GeneratedReport(
        project_id=project.id,
        author_id=current_user.id,
        title=onb_data["title"],
        report_type="MEMBER_ONBOARDING",
        content_markdown=onb_data["content_markdown"],
        metrics_snapshot=json.dumps(onb_data["metrics_snapshot"]),
        export_formats="markdown,html,pdf"
    )
    db.add(saved_report)
    db.flush()

    # Link to existing or create MemberTransition
    transition = None
    if body.transition_id:
        transition = db.query(MemberTransition).filter(MemberTransition.id == body.transition_id).first()
    if not transition:
        transition = db.query(MemberTransition).filter(
            MemberTransition.project_id == project.id,
            MemberTransition.outgoing_user_id == out_user.id
        ).order_by(MemberTransition.created_at.desc()).first()

    if transition:
        transition.incoming_user_id = in_user.id
        transition.onboarding_report_id = saved_report.id
        transition.status = "COMPLETED"
    else:
        transition = MemberTransition(
            project_id=project.id,
            outgoing_user_id=out_user.id,
            incoming_user_id=in_user.id,
            reason="New member onboarding & knowledge transfer",
            onboarding_report_id=saved_report.id,
            status="COMPLETED",
            created_by_id=current_user.id
        )
        db.add(transition)

    db.add(ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="generated_onboarding_report",
        entity_type="transition",
        entity_id=saved_report.id,
        details=f"Onboarded {in_user.full_name} ({in_pm.project_role}) transitioning from {out_user.full_name}"
    ))
    db.commit()
    db.refresh(saved_report)
    db.refresh(transition)

    return {
        "transition_id": transition.id,
        "report_id": saved_report.id,
        "title": saved_report.title,
        "content_markdown": saved_report.content_markdown,
        "metrics_snapshot": onb_data["metrics_snapshot"],
        "incoming_user": {"id": in_user.id, "full_name": in_user.full_name, "role": in_pm.project_role},
    }
