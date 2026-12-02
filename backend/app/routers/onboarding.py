import json
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    User, UserSkill, Workspace, WorkspaceMember, Project, ProjectMember,
    Task, TaskComment, KnowledgeRecord, ProjectDecision, DecisionVote,
    DecisionConflict, Simulation, GeneratedReport, MemberTransition,
    ProjectDocument, ActivityLog, OnboardingProgress, TaskHandover
)
from app.schemas.schemas import (
    OnboardingProgressOut, OnboardingStepUpdate, StageValidationResponse,
    SandboxMemberCreate, SandboxLeaderAssign, ProjectMemberOut
)
from app.dependencies import get_current_user
from app.security.passwords import get_password_hash

router = APIRouter(prefix="/onboarding", tags=["Interactive Onboarding & Sandbox"])


def _serialize_progress(prog: OnboardingProgress, user: User) -> dict:
    try:
        comp = json.loads(prog.completed_stages) if prog.completed_stages else []
    except Exception:
        comp = []
    return {
        "id": prog.id,
        "user_id": prog.user_id,
        "status": prog.status,
        "current_stage": prog.current_stage,
        "completed_stages": comp,
        "last_visited_step": prog.last_visited_step,
        "sandbox_workspace_id": prog.sandbox_workspace_id,
        "sandbox_project_id": prog.sandbox_project_id,
        "is_skipped": bool(prog.is_skipped),
        "has_seen_onboarding": bool(user.has_seen_onboarding),
        "started_at": prog.started_at,
        "completed_at": prog.completed_at,
        "updated_at": prog.updated_at,
    }


def _get_or_create_progress(user: User, db: Session) -> OnboardingProgress:
    prog = db.query(OnboardingProgress).filter(OnboardingProgress.user_id == user.id).first()
    if not prog:
        prog = OnboardingProgress(
            user_id=user.id,
            status="NOT_STARTED",
            current_stage=1,
            completed_stages="[]",
            last_visited_step="welcome",
            is_skipped=False,
        )
        db.add(prog)
        db.commit()
        db.refresh(prog)
    return prog


def _get_or_create_sandbox_workspace(user: User, db: Session) -> Workspace:
    ws = db.query(Workspace).filter(
        Workspace.owner_id == user.id,
        Workspace.is_sandbox == True
    ).first()
    if not ws:
        ws = Workspace(
            name=f"[SANDBOX] Campus Connect – {user.full_name}",
            slug=f"sandbox-{user.id}-{uuid.uuid4().hex[:6]}",
            description="Isolated practical walkthrough sandbox workspace. Changes here never affect production projects.",
            owner_id=user.id,
            is_practice=True,
            is_sandbox=True,
        )
        db.add(ws)
        db.flush()
        db.add(WorkspaceMember(
            workspace_id=ws.id,
            user_id=user.id,
            role="ADMIN"
        ))
        db.commit()
        db.refresh(ws)
    return ws


def _purge_user_sandbox(user: User, db: Session) -> Workspace:
    """
    Completely deletes all user-owned sandbox projects, sandbox sample users,
    and child entities without ever touching production records (is_sandbox=False).
    """
    sandbox_workspaces = db.query(Workspace).filter(
        Workspace.owner_id == user.id,
        ((Workspace.is_sandbox == True) | (Workspace.is_practice == True))
    ).all()

    for ws in sandbox_workspaces:
        # Delete any project-level records explicitly before cascade
        sandbox_projects = db.query(Project).filter(Project.workspace_id == ws.id).all()
        for proj in sandbox_projects:
            db.query(MemberTransition).filter(MemberTransition.project_id == proj.id).delete()
            db.query(ProjectDocument).filter(ProjectDocument.project_id == proj.id).delete()
            db.query(GeneratedReport).filter(GeneratedReport.project_id == proj.id).delete()
            db.query(Simulation).filter(Simulation.project_id == proj.id).delete()
            decisions = db.query(ProjectDecision).filter(ProjectDecision.project_id == proj.id).all()
            for dec in decisions:
                db.query(DecisionVote).filter(DecisionVote.decision_id == dec.id).delete()
            db.query(DecisionConflict).filter(DecisionConflict.project_id == proj.id).delete()
            db.query(ProjectDecision).filter(ProjectDecision.project_id == proj.id).delete()
            db.query(KnowledgeRecord).filter(KnowledgeRecord.project_id == proj.id).delete()
            tasks = db.query(Task).filter(Task.project_id == proj.id).all()
            for t in tasks:
                db.query(TaskHandover).filter(TaskHandover.task_id == t.id).delete()
                db.query(TaskComment).filter(TaskComment.task_id == t.id).delete()
            db.query(Task).filter(Task.project_id == proj.id).delete()
            db.query(ActivityLog).filter(ActivityLog.project_id == proj.id).delete()
            db.query(ProjectMember).filter(ProjectMember.project_id == proj.id).delete()
            db.delete(proj)
        db.delete(ws)

    # Remove user-scoped sandbox sample users
    sandbox_users = db.query(User).filter(
        User.is_sandbox == True,
        User.sandbox_owner_id == user.id
    ).all()
    for su in sandbox_users:
        db.query(UserSkill).filter(UserSkill.user_id == su.id).delete()
        db.delete(su)

    db.commit()
    return _get_or_create_sandbox_workspace(user, db)


@router.get("/status", response_model=OnboardingProgressOut)
def get_onboarding_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    prog = _get_or_create_progress(current_user, db)
    return _serialize_progress(prog, current_user)


@router.post("/start", response_model=OnboardingProgressOut)
def start_or_resume_onboarding(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    prog = _get_or_create_progress(current_user, db)
    ws = _get_or_create_sandbox_workspace(current_user, db)

    prog.sandbox_workspace_id = ws.id
    if prog.status in ("NOT_STARTED", "SKIPPED"):
        prog.status = "IN_PROGRESS"
        prog.is_skipped = False
        if prog.current_stage < 1:
            prog.current_stage = 1
        if prog.last_visited_step == "welcome":
            prog.last_visited_step = "stage1-open-modal"
    if not prog.started_at:
        prog.started_at = datetime.utcnow()

    # Check if sandbox workspace already holds an active sandbox project
    if not prog.sandbox_project_id:
        existing_proj = db.query(Project).filter(
            Project.workspace_id == ws.id,
            Project.is_sandbox == True
        ).first()
        if existing_proj:
            prog.sandbox_project_id = existing_proj.id

    db.commit()
    db.refresh(prog)
    return _serialize_progress(prog, current_user)


@router.post("/skip", response_model=OnboardingProgressOut)
def skip_onboarding(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    prog = _get_or_create_progress(current_user, db)
    prog.status = "SKIPPED"
    prog.is_skipped = True
    current_user.has_seen_onboarding = True
    db.commit()
    db.refresh(prog)
    db.refresh(current_user)
    return _serialize_progress(prog, current_user)


@router.post("/restart", response_model=OnboardingProgressOut)
def restart_walkthrough(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Purges previous sandbox data and restarts the 5-stage Campus Connect AI Practical Walkthrough from Stage 1.
    Production data is strictly untouched.
    """
    ws = _purge_user_sandbox(current_user, db)
    prog = _get_or_create_progress(current_user, db)
    prog.status = "IN_PROGRESS"
    prog.current_stage = 1
    prog.completed_stages = "[]"
    prog.last_visited_step = "stage1-open-modal"
    prog.sandbox_workspace_id = ws.id
    prog.sandbox_project_id = None
    prog.is_skipped = False
    prog.started_at = datetime.utcnow()
    prog.completed_at = None
    db.commit()
    db.refresh(prog)
    return _serialize_progress(prog, current_user)


@router.post("/reset-sandbox", response_model=OnboardingProgressOut)
def reset_sandbox(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return restart_walkthrough(db=db, current_user=current_user)


@router.post("/step", response_model=OnboardingProgressOut)
def update_last_visited_step(
    body: OnboardingStepUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    prog = _get_or_create_progress(current_user, db)
    prog.last_visited_step = body.last_visited_step

    # Users may only jump back to already-completed stages or current active stage
    if body.current_stage is not None:
        try:
            comp = json.loads(prog.completed_stages) if prog.completed_stages else []
        except Exception:
            comp = []
        max_allowed = (max(comp) + 1) if comp else 1
        if 1 <= body.current_stage <= max_allowed:
            prog.current_stage = body.current_stage

    db.commit()
    db.refresh(prog)
    return _serialize_progress(prog, current_user)


@router.post("/validate-stage/{stage_num}", response_model=StageValidationResponse)
def validate_stage(
    stage_num: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Authoritative backend verification for each of the 5 stages.
    Refuses to mark a stage complete until real actions exist in the user's sandbox.
    """
    if stage_num not in (1, 2, 3, 4, 5):
        raise HTTPException(status_code=400, detail="Stage must be between 1 and 5.")

    prog = _get_or_create_progress(current_user, db)
    ws = _get_or_create_sandbox_workspace(current_user, db)
    prog.sandbox_workspace_id = ws.id

    try:
        completed = json.loads(prog.completed_stages) if prog.completed_stages else []
    except Exception:
        completed = []

    missing: List[str] = []

    proj = None
    if prog.sandbox_project_id:
        proj = db.query(Project).filter(Project.id == prog.sandbox_project_id).first()
    if not proj:
        proj = db.query(Project).filter(
            Project.workspace_id == ws.id,
            Project.created_by_id == current_user.id,
            Project.is_sandbox == True
        ).order_by(Project.created_at.desc()).first()
        if proj:
            prog.sandbox_project_id = proj.id

    if stage_num == 1:
        if not proj:
            missing.append("Create the Campus Connect AI project in your sandbox workspace.")
        else:
            if not (proj.name and proj.name.strip()):
                missing.append("Project name is required.")
            if not (proj.description and len(proj.description.strip()) >= 10):
                missing.append("Project description (at least 10 characters) is required.")
            if not (proj.problem_statement and proj.problem_statement.strip()):
                missing.append("Problem statement is required.")
            if not (proj.objectives and proj.objectives.strip()):
                missing.append("Project objectives are required.")
            if not (proj.tech_stack and proj.tech_stack.strip()):
                missing.append("Technology stack is required.")
            if not (proj.expected_outcomes and proj.expected_outcomes.strip()):
                missing.append("Expected outcomes are required.")
            if not proj.target_end_date:
                missing.append("Target timeline end date is required.")

    elif stage_num == 2:
        if not proj:
            missing.append("Complete Stage 1 (Project Creation) first.")
        else:
            members = db.query(ProjectMember).filter(ProjectMember.project_id == proj.id).all()
            leader_pm = next((m for m in members if m.user_id == current_user.id and m.project_role in ("TEAM_LEADER", "MANAGER", "LEAD")), None)
            if not leader_pm or not (leader_pm.responsibilities and leader_pm.responsibilities.strip()):
                missing.append("Assign yourself as Team Leader with defined responsibilities.")

            other_members = [m for m in members if m.user_id != current_user.id]
            if len(other_members) < 2:
                missing.append("Add at least 2 sample sandbox team members (e.g., Frontend Developer, Backend Developer, UI/UX Designer, Database Engineer).")
            else:
                members_without_details = [m for m in other_members if not m.responsibilities or not m.assigned_skills]
                if members_without_details:
                    missing.append("Define skills and responsibilities for every added team member.")

            tasks = db.query(Task).filter(Task.project_id == proj.id).all()
            assigned_tasks = [t for t in tasks if t.assignee_id is not None and t.due_date is not None]
            if len(assigned_tasks) < 2:
                missing.append("Create at least 2 tasks assigned to team members with priorities and deadlines.")

    elif stage_num == 3:
        if not proj:
            missing.append("Create your sandbox project first.")
        else:
            decisions = db.query(ProjectDecision).filter(ProjectDecision.project_id == proj.id).all()
            valid_decision = None
            for d in decisions:
                try:
                    alts = json.loads(d.alternatives_json) if d.alternatives_json else []
                except Exception:
                    alts = []
                if len(alts) >= 2 and d.status == "ACCEPTED" and d.selected_alternative and d.reviewed_by_id:
                    valid_decision = d
                    break

            if not valid_decision:
                missing.append("Create a backend technology decision with >= 2 alternatives (FastAPI, Django, Node.js), evaluate risks/AI analysis, select an alternative, and explicitly approve it.")
            else:
                votes_count = db.query(DecisionVote).filter(DecisionVote.decision_id == valid_decision.id).count()
                if votes_count < 1:
                    missing.append("Submit at least 1 team vote on the decision before final approval.")

            kr_count = db.query(KnowledgeRecord).filter(
                KnowledgeRecord.project_id == proj.id,
                KnowledgeRecord.category == "TECHNICAL_DECISION"
            ).count()
            if kr_count < 1:
                missing.append("Save the approved decision and its reasoning in Project Memory.")

    elif stage_num == 4:
        if not proj:
            missing.append("Create your sandbox project first.")
        else:
            sim_count = db.query(Simulation).filter(Simulation.project_id == proj.id).count()
            sim_logs = db.query(ActivityLog).filter(
                ActivityLog.project_id == proj.id,
                ActivityLog.action.in_(["ran_simulation", "saved_simulation", "applied_simulation"])
            ).count()
            if sim_count < 1 and sim_logs < 1:
                missing.append("Execute at least 1 What-If simulation scenario on your Campus Connect AI sandbox project.")

    elif stage_num == 5:
        if not proj:
            missing.append("Create your sandbox project first.")
        else:
            transitions = db.query(MemberTransition).filter(MemberTransition.project_id == proj.id).all()
            has_both = any(t.transition_report_id and t.onboarding_report_id for t in transitions)
            if not has_both:
                missing.append("Generate both a Member Transition Report for the departing member and a New Member Onboarding Report for the replacement member.")

    if missing:
        db.commit()
        return {
            "stage": stage_num,
            "validated": False,
            "message": "Stage validation incomplete. Complete all required actions in the real interface.",
            "missing_requirements": missing,
            "progress": _serialize_progress(prog, current_user)
        }

    # Mark stage completed
    if stage_num not in completed:
        completed.append(stage_num)
        completed.sort()
    prog.completed_stages = json.dumps(completed)

    if stage_num < 5:
        if prog.current_stage <= stage_num:
            prog.current_stage = stage_num + 1
        next_step_map = {
            1: "stage2-assign-leader",
            2: "stage3-create-decision",
            3: "stage4-select-scenario",
            4: "stage5-select-outgoing",
        }
        prog.last_visited_step = next_step_map.get(stage_num, prog.last_visited_step)
    else:
        # Stage 5 complete => entire walkthrough complete
        prog.status = "COMPLETED"
        prog.completed_at = datetime.utcnow()
        prog.last_visited_step = "completed"
        current_user.has_seen_onboarding = True

    db.commit()
    db.refresh(prog)
    db.refresh(current_user)

    return {
        "stage": stage_num,
        "validated": True,
        "message": f"Stage {stage_num} verified and completed!",
        "missing_requirements": [],
        "progress": _serialize_progress(prog, current_user)
    }


@router.post("/sandbox/assign-leader", response_model=ProjectMemberOut)
def assign_sandbox_leader(
    project_id: int,
    body: SandboxLeaderAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj or not (proj.is_sandbox or proj.is_practice) or proj.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox project")

    pm = db.query(ProjectMember).filter(
        ProjectMember.project_id == proj.id,
        ProjectMember.user_id == current_user.id
    ).first()
    skills_str = json.dumps(body.skills)

    if not pm:
        pm = ProjectMember(
            project_id=proj.id,
            user_id=current_user.id,
            project_role="TEAM_LEADER",
            responsibilities=body.responsibilities,
            assigned_skills=skills_str
        )
        db.add(pm)
    else:
        pm.project_role = "TEAM_LEADER"
        pm.responsibilities = body.responsibilities
        pm.assigned_skills = skills_str

    proj.manager_id = current_user.id

    # Upsert user's core leadership skills if missing
    for s_name in body.skills[:4]:
        existing_skill = db.query(UserSkill).filter(
            UserSkill.user_id == current_user.id,
            UserSkill.skill_name.ilike(s_name)
        ).first()
        if not existing_skill:
            db.add(UserSkill(
                user_id=current_user.id,
                skill_name=s_name,
                proficiency=4,
                years_experience=3.0,
                availability_hours_per_week=30,
                current_workload=35,
                preferred_roles="Team Leader"
            ))

    db.add(ActivityLog(
        project_id=proj.id,
        user_id=current_user.id,
        action="assigned_leader",
        entity_type="project_member",
        entity_id=current_user.id,
        details=f"Assigned {current_user.full_name} as Team Leader with responsibilities: {body.responsibilities[:80]}"
    ))
    db.commit()
    db.refresh(pm)
    return pm


@router.post("/sandbox/members", response_model=ProjectMemberOut)
def add_sandbox_sample_member(
    project_id: int,
    body: SandboxMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Creates an isolated sandbox sample team member (is_sandbox=True, sandbox_owner_id=current_user.id)
    and adds them to the user's sandbox project with role, skills, and responsibilities.
    Never creates real production notifications or sends emails.
    """
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj or not (proj.is_sandbox or proj.is_practice) or proj.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox project")

    uid_slug = uuid.uuid4().hex[:6]
    safe_name = body.full_name.lower().replace(" ", "_")
    safe_name = "".join(c for c in safe_name if c.isalnum() or c == "_")[:20] or "member"

    sandbox_user = User(
        email=f"sbx_{current_user.id}_{safe_name}_{uid_slug}@sandbox.teamflow.ai",
        username=f"sbx_{current_user.id}_{safe_name}_{uid_slug}",
        full_name=body.full_name.strip(),
        hashed_password=get_password_hash(uuid.uuid4().hex),
        role="TEAM_MEMBER",
        department="Sandbox Engineering",
        headline=body.role,
        bio=f"Sandbox sample team member assigned as {body.role}.",
        avatar_url=f"https://api.dicebear.com/7.x/initials/svg?seed={body.full_name}",
        has_seen_onboarding=True,
        is_sandbox=True,
        sandbox_owner_id=current_user.id,
        is_active=True
    )
    db.add(sandbox_user)
    db.flush()

    for skill in body.skills:
        s_clean = skill.strip()
        if s_clean:
            db.add(UserSkill(
                user_id=sandbox_user.id,
                skill_name=s_clean,
                proficiency=4,
                years_experience=body.years_experience,
                availability_hours_per_week=body.availability_hours_per_week,
                current_workload=35,
                preferred_roles=body.role
            ))

    pm = ProjectMember(
        project_id=proj.id,
        user_id=sandbox_user.id,
        project_role=body.role,
        responsibilities=body.responsibilities,
        assigned_skills=json.dumps(body.skills)
    )
    db.add(pm)

    db.add(ActivityLog(
        project_id=proj.id,
        user_id=current_user.id,
        action="added_sandbox_member",
        entity_type="project_member",
        entity_id=sandbox_user.id,
        details=f"Added sandbox member {sandbox_user.full_name} as {body.role}"
    ))

    db.commit()
    db.refresh(pm)
    return pm
