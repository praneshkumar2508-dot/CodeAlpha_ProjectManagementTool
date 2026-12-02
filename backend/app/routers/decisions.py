import json
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    ProjectDecision, DecisionVote, DecisionConflict, Project, ProjectMember,
    User, ActivityLog, Notification, KnowledgeRecord
)
from app.schemas.schemas import (
    ProjectDecisionCreate, ProjectDecisionOut, ProjectDecisionUpdate,
    DecisionConflictOut, ConflictResolutionRequest,
    DecisionAnalyzeRequest, DecisionVoteCreate, DecisionVoteOut, DecisionApproveRequest
)
from app.dependencies import get_current_user
from app.algorithms.conflict_detector import analyze_decision_conflicts
from app.services.ai_decision_advisor import analyze_decision_alternatives
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/decisions", tags=["Decision Conflict Detector"])


def _verify_project_access(project: Project, current_user: User):
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to isolated sandbox project decisions")


@router.get("", response_model=List[ProjectDecisionOut])
def get_decisions(
    project_id: int,
    status: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    _verify_project_access(project, current_user)

    query = db.query(ProjectDecision).filter(ProjectDecision.project_id == project_id)
    if status:
        query = query.filter(ProjectDecision.status == status)
    if category:
        query = query.filter(ProjectDecision.category == category)
    return query.order_by(ProjectDecision.created_at.desc()).all()


@router.post("/analyze-alternatives")
def analyze_alternatives_endpoint(
    req: DecisionAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    AI Decision Advisor: Evaluates alternatives (pros, cons, cost, complexity, risk).
    Never approves or mutates decisions automatically.
    """
    project = db.query(Project).filter(Project.id == req.project_id).first()
    _verify_project_access(project, current_user)

    analysis = analyze_decision_alternatives(
        title=req.title,
        description=req.description or "",
        alternatives=req.alternatives,
        project_context={
            "name": project.name,
            "tech_stack": project.tech_stack or "",
            "objectives": project.objectives or "",
        }
    )
    return analysis


@router.post("", response_model=ProjectDecisionOut)
async def create_decision(
    decision_in: ProjectDecisionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == decision_in.project_id).first()
    _verify_project_access(project, current_user)

    alternatives_payload = "[]"
    if decision_in.alternatives:
        alternatives_payload = json.dumps([a.dict() for a in decision_in.alternatives])

    # Important: Force initial status to PROPOSED or UNDER_REVIEW if AI isn't allowed to auto-approve;
    # preserve explicit status only if passed intentionally for legacy callers/tests, defaulting to PROPOSED.
    new_decision = ProjectDecision(
        project_id=decision_in.project_id,
        author_id=current_user.id,
        title=decision_in.title,
        description=decision_in.description,
        category=decision_in.category or "ARCHITECTURE",
        status=decision_in.status or "PROPOSED",
        impact_area=decision_in.impact_area,
        rationale=decision_in.rationale,
        alternatives_json=alternatives_payload,
        selected_alternative=decision_in.selected_alternative,
        ai_recommendation=decision_in.ai_recommendation,
        risk_analysis=decision_in.risk_analysis,
    )
    db.add(new_decision)
    db.commit()
    db.refresh(new_decision)

    # Activity log
    log = ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="recorded_decision",
        entity_type="decision",
        entity_id=new_decision.id,
        details=f"Recorded decision '{new_decision.title}' ({new_decision.status})"
    )
    db.add(log)
    db.commit()

    # Automatically run Conflict Detector against existing project decisions
    all_decisions = db.query(ProjectDecision).filter(
        ProjectDecision.project_id == project.id
    ).all()

    decisions_list = [
        {
            "id": d.id,
            "title": d.title,
            "description": f"{d.description} {d.selected_alternative or ''}",
            "category": d.category,
            "status": d.status
        }
        for d in all_decisions
    ]

    detected = analyze_decision_conflicts(decisions_list)
    new_conflicts_created = 0
    is_sbx = bool(project.is_sandbox or project.is_practice)

    for c in detected:
        existing_c = db.query(DecisionConflict).filter(
            DecisionConflict.project_id == project.id,
            (
                ((DecisionConflict.decision_a_id == c["decision_a_id"]) & (DecisionConflict.decision_b_id == c["decision_b_id"])) |
                ((DecisionConflict.decision_a_id == c["decision_b_id"]) & (DecisionConflict.decision_b_id == c["decision_a_id"]))
            )
        ).first()

        if not existing_c:
            conflict_rec = DecisionConflict(
                project_id=project.id,
                decision_a_id=c["decision_a_id"],
                decision_b_id=c["decision_b_id"],
                conflict_reason=c["conflict_reason"],
                severity=c["severity"],
                status="DETECTED"
            )
            db.add(conflict_rec)
            new_conflicts_created += 1

            # Notify project manager only for non-sandbox projects
            if project.manager_id and not is_sbx:
                notif = Notification(
                    user_id=project.manager_id,
                    project_id=project.id,
                    title="Potential Decision Conflict Detected",
                    message=f"Conflict detected between Decision #{c['decision_a_id']} and #{c['decision_b_id']}.",
                    type="CONFLICT",
                    link_url=f"/decisions?projectId={project.id}"
                )
                db.add(notif)

    if new_conflicts_created > 0:
        db.commit()
        if not is_sbx:
            await ws_manager.broadcast_to_project({
                "type": "DECISION_CONFLICT_DETECTED",
                "project_id": project.id,
                "conflict_count": new_conflicts_created,
            }, project.id)

    db.refresh(new_decision)
    return new_decision


@router.put("/{decision_id}", response_model=ProjectDecisionOut)
def update_decision(
    decision_id: int,
    update_in: ProjectDecisionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    decision = db.query(ProjectDecision).filter(ProjectDecision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    _verify_project_access(decision.project, current_user)

    update_data = update_in.dict(exclude_unset=True)
    if "alternatives" in update_data:
        alts = update_data.pop("alternatives")
        if alts is not None:
            decision.alternatives_json = json.dumps(alts)

    for key, value in update_data.items():
        setattr(decision, key, value)

    decision.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(decision)
    return decision


@router.post("/{decision_id}/vote", response_model=DecisionVoteOut)
def vote_on_decision(
    decision_id: int,
    vote_in: DecisionVoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Records or updates a team member's vote on a proposed architectural decision.
    """
    decision = db.query(ProjectDecision).filter(ProjectDecision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    _verify_project_access(decision.project, current_user)

    existing_vote = db.query(DecisionVote).filter(
        DecisionVote.decision_id == decision_id,
        DecisionVote.user_id == current_user.id
    ).first()

    if existing_vote:
        existing_vote.selected_alternative = vote_in.selected_alternative or existing_vote.selected_alternative
        existing_vote.vote = vote_in.vote
        existing_vote.comment = vote_in.comment
        vote_obj = existing_vote
    else:
        vote_obj = DecisionVote(
            decision_id=decision_id,
            user_id=current_user.id,
            selected_alternative=vote_in.selected_alternative,
            vote=vote_in.vote,
            comment=vote_in.comment
        )
        db.add(vote_obj)

    if decision.status == "PROPOSED":
        decision.status = "UNDER_REVIEW"

    db.add(ActivityLog(
        project_id=decision.project_id,
        user_id=current_user.id,
        action="voted_decision",
        entity_type="decision",
        entity_id=decision.id,
        details=f"Cast vote '{vote_in.vote}' ({vote_in.selected_alternative or 'no option'}) on '{decision.title}'"
    ))

    db.commit()
    db.refresh(vote_obj)
    return vote_obj


@router.post("/{decision_id}/approve", response_model=ProjectDecisionOut)
def approve_decision(
    decision_id: int,
    body: DecisionApproveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Explicit Human Approval Gate:
    Approves a decision, sets final alternative and rationale, and optionally archives
    the approved decision + reasoning into the Project Memory Vault.
    """
    decision = db.query(ProjectDecision).filter(ProjectDecision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    _verify_project_access(decision.project, current_user)

    if body.selected_alternative:
        decision.selected_alternative = body.selected_alternative
    if body.rationale:
        decision.rationale = body.rationale

    decision.status = "ACCEPTED"
    decision.reviewed_by_id = current_user.id
    decision.reviewed_at = datetime.utcnow()
    decision.updated_at = datetime.utcnow()

    db.add(ActivityLog(
        project_id=decision.project_id,
        user_id=current_user.id,
        action="approved_decision",
        entity_type="decision",
        entity_id=decision.id,
        details=f"Approved decision '{decision.title}' selecting '{decision.selected_alternative or 'Confirmed'}'"
    ))

    if body.save_to_memory:
        try:
            alts = json.loads(decision.alternatives_json) if decision.alternatives_json else []
            alt_names = ", ".join(a.get("name", "") for a in alts if isinstance(a, dict))
        except Exception:
            alt_names = ""

        memory_content = (
            f"**Decision Question:** {decision.title}\n"
            f"**Selected Alternative:** {decision.selected_alternative or 'Confirmed'}\n"
            f"**Alternatives Evaluated:** {alt_names or 'Single Proposal'}\n\n"
            f"**Rationale & Reasoning:**\n{decision.rationale or decision.description}\n\n"
            f"**AI Advisory Context:**\n{decision.ai_recommendation or 'None attached'}\n\n"
            f"**Risk Analysis:**\n{decision.risk_analysis or 'Standard review'}\n"
            f"**Approved By:** {current_user.full_name} ({datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')})"
        )

        # Avoid duplicate memory record for same decision title
        existing_kr = db.query(KnowledgeRecord).filter(
            KnowledgeRecord.project_id == decision.project_id,
            KnowledgeRecord.title == f"Decision: {decision.title}"
        ).first()
        if not existing_kr:
            db.add(KnowledgeRecord(
                project_id=decision.project_id,
                author_id=current_user.id,
                title=f"Decision: {decision.title}",
                category="TECHNICAL_DECISION",
                content=memory_content,
                tags=json.dumps([decision.category.lower(), "approved-decision", (decision.selected_alternative or "decision").lower()])
            ))

    db.commit()
    db.refresh(decision)
    return decision


@router.get("/conflicts/{project_id}", response_model=List[DecisionConflictOut])
def get_conflicts(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    _verify_project_access(project, current_user)
    return db.query(DecisionConflict).filter(
        DecisionConflict.project_id == project_id
    ).order_by(DecisionConflict.created_at.desc()).all()


@router.put("/conflicts/{conflict_id}/resolve", response_model=DecisionConflictOut)
def resolve_conflict(
    conflict_id: int,
    res_in: ConflictResolutionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conflict = db.query(DecisionConflict).filter(DecisionConflict.id == conflict_id).first()
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    _verify_project_access(conflict.project, current_user)

    conflict.status = res_in.status  # RESOLVED or DISMISSED
    conflict.resolution_note = res_in.resolution_note
    conflict.resolved_by_id = current_user.id
    conflict.resolved_at = datetime.utcnow()

    log = ActivityLog(
        project_id=conflict.project_id,
        user_id=current_user.id,
        action="resolved_decision_conflict",
        entity_type="decision_conflict",
        entity_id=conflict.id,
        details=f"Resolved conflict: {res_in.resolution_note}"
    )
    db.add(log)
    db.commit()
    db.refresh(conflict)
    return conflict
