import json
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    User, UserSkill, Project, ProjectMember, ActivityLog, 
    Notification, ProjectRequirement, ExternalCandidate, TeamInvitation
)
from app.schemas.schemas import (
    TeamFormationRequest, TeamFormationResult, 
    ProjectRequirementCreate, ProjectRequirementOut,
    ExternalCandidateCreate, ExternalCandidateOut,
    SendInvitationsRequest, TeamInvitationOut, TeamInvitationRespond,
    SkillExtractionRequest, SkillExtractionResponse
)
from app.dependencies import get_current_user
from app.algorithms.hybrid_matching import run_hybrid_team_matching
from app.services.skill_extractor import extract_skills_from_text
from app.services.resume_parser import parse_resume_content
from app.services.github_service import fetch_github_profile
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/team-formation", tags=["Hybrid AI Team Formation"])


# --- 1. Project Requirement Analysis & AI Skill Extraction ---

@router.post("/extract-skills", response_model=SkillExtractionResponse)
def extract_project_skills(
    req: SkillExtractionRequest,
    current_user: User = Depends(get_current_user)
):
    """
    AI Extraction Engine: Extracts suggested technical skills, complementary roles,
    and recommended team size directly from project description and title.
    """
    result = extract_skills_from_text(req.project_description, req.project_name or "")
    return result


@router.post("/requirements", response_model=ProjectRequirementOut)
def save_project_requirements(
    req: ProjectRequirementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Saves or updates project requirements, required roles, and matching weights.
    """
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    existing = db.query(ProjectRequirement).filter(ProjectRequirement.project_id == req.project_id).first()
    
    weights_json = json.dumps(req.weights) if req.weights else '{"technical_skills": 0.35, "experience": 0.20, "availability": 0.20, "previous_projects": 0.15, "collaboration": 0.10}'
    skills_json = json.dumps(req.required_skills)
    roles_json = json.dumps(req.required_roles)

    if existing:
        existing.required_skills = skills_json
        existing.preferred_experience_level = req.preferred_experience_level or "MID"
        existing.required_team_size = req.required_team_size
        existing.project_duration_weeks = req.project_duration_weeks
        existing.required_roles = roles_json
        existing.weekly_time_commitment = req.weekly_time_commitment
        existing.weights = weights_json
        db.commit()
        db.refresh(existing)
        
        # Deserialize JSON for output
        return {
            "id": existing.id,
            "project_id": existing.project_id,
            "required_skills": json.loads(existing.required_skills),
            "preferred_experience_level": existing.preferred_experience_level,
            "required_team_size": existing.required_team_size,
            "project_duration_weeks": existing.project_duration_weeks,
            "required_roles": json.loads(existing.required_roles or "[]"),
            "weekly_time_commitment": existing.weekly_time_commitment,
            "weights": json.loads(existing.weights),
            "created_at": existing.created_at,
            "updated_at": existing.updated_at
        }

    new_req = ProjectRequirement(
        project_id=req.project_id,
        required_skills=skills_json,
        preferred_experience_level=req.preferred_experience_level or "MID",
        required_team_size=req.required_team_size,
        project_duration_weeks=req.project_duration_weeks,
        required_roles=roles_json,
        weekly_time_commitment=req.weekly_time_commitment,
        weights=weights_json
    )
    db.add(new_req)
    db.commit()
    db.refresh(new_req)

    return {
        "id": new_req.id,
        "project_id": new_req.project_id,
        "required_skills": json.loads(new_req.required_skills),
        "preferred_experience_level": new_req.preferred_experience_level,
        "required_team_size": new_req.required_team_size,
        "project_duration_weeks": new_req.project_duration_weeks,
        "required_roles": json.loads(new_req.required_roles or "[]"),
        "weekly_time_commitment": new_req.weekly_time_commitment,
        "weights": json.loads(new_req.weights),
        "created_at": new_req.created_at,
        "updated_at": new_req.updated_at
    }


@router.get("/requirements/{project_id}", response_model=Optional[ProjectRequirementOut])
def get_project_requirements(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Retrieves stored project requirements.
    """
    req = db.query(ProjectRequirement).filter(ProjectRequirement.project_id == project_id).first()
    if not req:
        return None

    return {
        "id": req.id,
        "project_id": req.project_id,
        "required_skills": json.loads(req.required_skills or "[]"),
        "preferred_experience_level": req.preferred_experience_level,
        "required_team_size": req.required_team_size,
        "project_duration_weeks": req.project_duration_weeks,
        "required_roles": json.loads(req.required_roles or "[]"),
        "weekly_time_commitment": req.weekly_time_commitment,
        "weights": json.loads(req.weights or "{}"),
        "created_at": req.created_at,
        "updated_at": req.updated_at
    }


# --- 2. Hybrid Team Formation Matching Engine ---

@router.post("/recommend", response_model=TeamFormationResult)
def recommend_team(
    req: TeamFormationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Hybrid AI Matching Engine:
    Integrates registered internal users and authorized external professionals.
    Evaluates skills (35%), experience (20%), availability (20%), previous projects (15%), and collaboration (10%).
    Returns an optimized squad, candidate lists, missing skills analysis, and explainability.
    """
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # 1. Gather Internal Candidates (strictly isolated for sandbox vs production)
    if project.is_sandbox or project.is_practice:
        internal_users = db.query(User).filter(
            User.is_active == True,
            (
                (User.id == current_user.id) |
                ((User.is_sandbox == True) & (User.sandbox_owner_id == current_user.id))
            )
        ).all()
    else:
        internal_users = db.query(User).filter(
            User.is_active == True,
            User.is_sandbox == False
        ).all()
    internal_candidates = []

    for u in internal_users:
        skills = db.query(UserSkill).filter(UserSkill.user_id == u.id).all()
        skills_dicts = [
            {
                "skill_name": s.skill_name,
                "proficiency": s.proficiency,
                "years_experience": s.years_experience
            }
            for s in skills
        ]

        workload = 40
        avail_hours = 20
        pref_role = u.headline or "Software Engineer"
        if skills:
            workload = skills[0].current_workload
            avail_hours = skills[0].availability_hours_per_week
            if skills[0].preferred_roles:
                pref_role = skills[0].preferred_roles

        # Count completed projects / tasks for project relevance
        completed_tasks_count = db.query(ProjectMember).filter(ProjectMember.user_id == u.id).count()

        internal_candidates.append({
            "id": u.id,
            "name": u.full_name,
            "email": u.email,
            "headline": u.headline or pref_role,
            "avatar_url": u.avatar_url,
            "github_username": u.github_profile.split('/')[-1] if u.github_profile else None,
            "skills": skills_dicts,
            "years_experience": max([s.years_experience for s in skills], default=2.5),
            "education": u.education or "Engineering / CS Background",
            "previous_projects": f"{u.bio or ''} {u.previous_projects or ''}",
            "completed_projects_count": completed_tasks_count,
            "availability_hours_per_week": avail_hours,
            "current_workload": workload,
            "preferred_roles": pref_role,
            "collaboration_preferences": u.collaboration_preferences or "Remote, Agile sprints",
            "consent_given": True,
            "user_data": {
                "id": u.id,
                "email": u.email,
                "username": u.username,
                "full_name": u.full_name,
                "role": u.role,
                "department": u.department,
                "bio": u.bio,
                "avatar_url": u.avatar_url,
                "headline": u.headline,
                "github_profile": u.github_profile,
                "linkedin_profile": u.linkedin_profile,
                "education": u.education,
                "previous_projects": u.previous_projects,
                "resume_url": u.resume_url,
                "collaboration_preferences": u.collaboration_preferences,
                "is_active": u.is_active,
                "created_at": u.created_at,
                "updated_at": u.updated_at,
            }
        })

    # 2. Gather External Candidates (filtered by workspace if applicable)
    ext_query = db.query(ExternalCandidate).filter(ExternalCandidate.consent_given == True)
    if project.workspace_id:
        ext_query = ext_query.filter(
            (ExternalCandidate.workspace_id == project.workspace_id) | (ExternalCandidate.workspace_id == None)
        )
    external_records = ext_query.all()

    external_candidates = []
    for ext in external_records:
        parsed_skills = []
        try:
            parsed_skills = json.loads(ext.skills) if ext.skills else []
        except Exception:
            parsed_skills = []

        external_candidates.append({
            "id": ext.id,
            "name": ext.full_name,
            "email": ext.email,
            "headline": ext.headline or ext.preferred_roles,
            "source": ext.source,
            "github_username": ext.github_username,
            "skills": parsed_skills,
            "years_experience": ext.years_experience,
            "education": ext.education or "External Professional Background",
            "previous_projects": ext.previous_projects or "",
            "availability_hours_per_week": ext.availability_hours_per_week,
            "current_workload": 30,  # External contractors assumed to have standard capacity
            "preferred_roles": ext.preferred_roles,
            "collaboration_preferences": ext.collaboration_preferences or "Remote, Agile",
            "consent_given": ext.consent_given,
            "avatar_url": f"https://api.dicebear.com/7.x/initials/svg?seed={ext.full_name}"
        })

    # 3. Run Hybrid Matching Algorithm
    result = run_hybrid_team_matching(
        required_skills=req.required_skills,
        internal_candidates=internal_candidates,
        external_candidates=external_candidates,
        target_team_size=req.target_team_size,
        preferred_experience_level=req.preferred_experience_level or "MID",
        weekly_time_commitment=req.weekly_time_commitment or 20,
        candidate_source_filter=req.candidate_source or "ALL",
        project_description=f"{project.name} {project.description or ''}",
        weights=req.weights,
        min_proficiency=req.min_proficiency,
        max_workload_threshold=req.max_workload_threshold
    )

    result["project_id"] = project.id
    return result


# --- 3. External Professionals & Integrations ---

@router.post("/external", response_model=ExternalCandidateOut)
def create_external_candidate(
    candidate_in: ExternalCandidateCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Manually creates an external professional profile with consent tracking.
    """
    if not candidate_in.consent_given:
        raise HTTPException(status_code=400, detail="External candidate consent must be provided.")

    existing = db.query(ExternalCandidate).filter(ExternalCandidate.email == candidate_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="An external candidate with this email already exists.")

    new_cand = ExternalCandidate(
        workspace_id=candidate_in.workspace_id,
        full_name=candidate_in.full_name,
        email=candidate_in.email,
        headline=candidate_in.headline,
        source=candidate_in.source or "MANUAL",
        github_username=candidate_in.github_username,
        linkedin_url=candidate_in.linkedin_url,
        skills=json.dumps(candidate_in.skills),
        years_experience=candidate_in.years_experience,
        education=candidate_in.education,
        previous_projects=candidate_in.previous_projects,
        availability_hours_per_week=candidate_in.availability_hours_per_week,
        preferred_roles=candidate_in.preferred_roles,
        collaboration_preferences=candidate_in.collaboration_preferences,
        resume_text=candidate_in.resume_text,
        consent_given=candidate_in.consent_given,
        consent_date=datetime.utcnow(),
        notes=candidate_in.notes
    )
    db.add(new_cand)
    db.commit()
    db.refresh(new_cand)

    return {
        **candidate_in.dict(),
        "id": new_cand.id,
        "consent_date": new_cand.consent_date,
        "created_at": new_cand.created_at,
        "updated_at": new_cand.updated_at
    }


@router.post("/external/import-github", response_model=ExternalCandidateOut)
async def import_github_candidate(
    github_username: str = Form(...),
    email: Optional[str] = Form(None),
    workspace_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Imports public profile, repositories, and technical competencies via authorized GitHub API.
    """
    try:
        parsed = await fetch_github_profile(github_username, email)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    # Check if exists
    existing = db.query(ExternalCandidate).filter(
        (ExternalCandidate.github_username == parsed["github_username"]) |
        (ExternalCandidate.email == parsed["email"])
    ).first()

    if existing:
        existing.full_name = parsed["full_name"]
        existing.headline = parsed["headline"]
        existing.skills = json.dumps(parsed["skills"])
        existing.years_experience = parsed["years_experience"]
        existing.previous_projects = parsed["previous_projects"]
        existing.source = "GITHUB"
        existing.consent_given = True
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "workspace_id": existing.workspace_id,
            "full_name": existing.full_name,
            "email": existing.email,
            "headline": existing.headline,
            "source": existing.source,
            "github_username": existing.github_username,
            "linkedin_url": existing.linkedin_url,
            "skills": json.loads(existing.skills),
            "years_experience": existing.years_experience,
            "education": existing.education,
            "previous_projects": existing.previous_projects,
            "availability_hours_per_week": existing.availability_hours_per_week,
            "preferred_roles": existing.preferred_roles,
            "collaboration_preferences": existing.collaboration_preferences,
            "resume_text": existing.resume_text,
            "consent_given": existing.consent_given,
            "consent_date": existing.consent_date,
            "notes": existing.notes,
            "created_at": existing.created_at,
            "updated_at": existing.updated_at
        }

    new_cand = ExternalCandidate(
        workspace_id=workspace_id,
        full_name=parsed["full_name"],
        email=parsed["email"],
        headline=parsed["headline"],
        source="GITHUB",
        github_username=parsed["github_username"],
        linkedin_url=None,
        skills=json.dumps(parsed["skills"]),
        years_experience=parsed["years_experience"],
        education=parsed["education"],
        previous_projects=parsed["previous_projects"],
        availability_hours_per_week=parsed["availability_hours_per_week"],
        preferred_roles=parsed["preferred_roles"],
        collaboration_preferences=parsed["collaboration_preferences"],
        resume_text=None,
        consent_given=True,
        consent_date=datetime.utcnow(),
        notes=parsed["notes"]
    )
    db.add(new_cand)
    db.commit()
    db.refresh(new_cand)

    return {
        "id": new_cand.id,
        "workspace_id": new_cand.workspace_id,
        "full_name": new_cand.full_name,
        "email": new_cand.email,
        "headline": new_cand.headline,
        "source": new_cand.source,
        "github_username": new_cand.github_username,
        "linkedin_url": new_cand.linkedin_url,
        "skills": parsed["skills"],
        "years_experience": new_cand.years_experience,
        "education": new_cand.education,
        "previous_projects": new_cand.previous_projects,
        "availability_hours_per_week": new_cand.availability_hours_per_week,
        "preferred_roles": new_cand.preferred_roles,
        "collaboration_preferences": new_cand.collaboration_preferences,
        "resume_text": new_cand.resume_text,
        "consent_given": new_cand.consent_given,
        "consent_date": new_cand.consent_date,
        "notes": new_cand.notes,
        "created_at": new_cand.created_at,
        "updated_at": new_cand.updated_at
    }


@router.post("/external/upload-resume", response_model=ExternalCandidateOut)
async def upload_resume_candidate(
    file: UploadFile = File(...),
    workspace_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Uploads and parses a PDF or text resume into an authorized ExternalCandidate record.
    """
    filename = (file.filename or "").lower()
    allowed_exts = (".pdf", ".txt", ".md")
    if not any(filename.endswith(ext) for ext in allowed_exts):
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload a .pdf, .txt, or .md resume.")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Resume file size must be less than 10MB.")
    if filename.endswith(".pdf") and not content.lstrip().startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file header.")

    parsed = parse_resume_content(file.filename, content)

    # Check for existing by email
    existing = db.query(ExternalCandidate).filter(ExternalCandidate.email == parsed["email"]).first()
    if existing:
        existing.full_name = parsed["full_name"]
        existing.headline = parsed["headline"]
        existing.skills = json.dumps(parsed["skills"])
        existing.years_experience = parsed["years_experience"]
        existing.education = parsed["education"]
        existing.previous_projects = parsed["previous_projects"]
        existing.source = "RESUME"
        existing.resume_text = parsed["resume_text"]
        existing.consent_given = True
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "workspace_id": existing.workspace_id,
            "full_name": existing.full_name,
            "email": existing.email,
            "headline": existing.headline,
            "source": existing.source,
            "github_username": existing.github_username,
            "linkedin_url": existing.linkedin_url,
            "skills": json.loads(existing.skills),
            "years_experience": existing.years_experience,
            "education": existing.education,
            "previous_projects": existing.previous_projects,
            "availability_hours_per_week": existing.availability_hours_per_week,
            "preferred_roles": existing.preferred_roles,
            "collaboration_preferences": existing.collaboration_preferences,
            "resume_text": existing.resume_text,
            "consent_given": existing.consent_given,
            "consent_date": existing.consent_date,
            "notes": existing.notes,
            "created_at": existing.created_at,
            "updated_at": existing.updated_at
        }

    new_cand = ExternalCandidate(
        workspace_id=workspace_id,
        full_name=parsed["full_name"],
        email=parsed["email"],
        headline=parsed["headline"],
        source="RESUME",
        github_username=parsed["github_username"],
        linkedin_url=parsed["linkedin_url"],
        skills=json.dumps(parsed["skills"]),
        years_experience=parsed["years_experience"],
        education=parsed["education"],
        previous_projects=parsed["previous_projects"],
        availability_hours_per_week=parsed["availability_hours_per_week"],
        preferred_roles=parsed["preferred_roles"],
        collaboration_preferences=parsed["collaboration_preferences"],
        resume_text=parsed["resume_text"],
        consent_given=True,
        consent_date=datetime.utcnow(),
        notes=parsed["notes"]
    )
    db.add(new_cand)
    db.commit()
    db.refresh(new_cand)

    return {
        "id": new_cand.id,
        "workspace_id": new_cand.workspace_id,
        "full_name": new_cand.full_name,
        "email": new_cand.email,
        "headline": new_cand.headline,
        "source": new_cand.source,
        "github_username": new_cand.github_username,
        "linkedin_url": new_cand.linkedin_url,
        "skills": parsed["skills"],
        "years_experience": new_cand.years_experience,
        "education": new_cand.education,
        "previous_projects": new_cand.previous_projects,
        "availability_hours_per_week": new_cand.availability_hours_per_week,
        "preferred_roles": new_cand.preferred_roles,
        "collaboration_preferences": new_cand.collaboration_preferences,
        "resume_text": new_cand.resume_text,
        "consent_given": new_cand.consent_given,
        "consent_date": new_cand.consent_date,
        "notes": new_cand.notes,
        "created_at": new_cand.created_at,
        "updated_at": new_cand.updated_at
    }


@router.get("/external", response_model=List[ExternalCandidateOut])
def get_external_candidates(
    search: Optional[str] = None,
    source: Optional[str] = None,
    workspace_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists external candidate records with optional search and filtering.
    """
    query = db.query(ExternalCandidate).filter(ExternalCandidate.consent_given == True)
    if workspace_id:
        query = query.filter((ExternalCandidate.workspace_id == workspace_id) | (ExternalCandidate.workspace_id == None))
    if source:
        query = query.filter(ExternalCandidate.source == source)
    if search:
        query = query.filter(
            (ExternalCandidate.full_name.ilike(f"%{search}%")) |
            (ExternalCandidate.email.ilike(f"%{search}%")) |
            (ExternalCandidate.headline.ilike(f"%{search}%")) |
            (ExternalCandidate.skills.ilike(f"%{search}%"))
        )

    records = query.order_by(ExternalCandidate.created_at.desc()).all()
    results = []
    for r in records:
        parsed_skills = []
        try:
            parsed_skills = json.loads(r.skills) if r.skills else []
        except Exception:
            parsed_skills = []

        results.append({
            "id": r.id,
            "workspace_id": r.workspace_id,
            "full_name": r.full_name,
            "email": r.email,
            "headline": r.headline,
            "source": r.source,
            "github_username": r.github_username,
            "linkedin_url": r.linkedin_url,
            "skills": parsed_skills,
            "years_experience": r.years_experience,
            "education": r.education,
            "previous_projects": r.previous_projects,
            "availability_hours_per_week": r.availability_hours_per_week,
            "preferred_roles": r.preferred_roles,
            "collaboration_preferences": r.collaboration_preferences,
            "resume_text": r.resume_text,
            "consent_given": r.consent_given,
            "consent_date": r.consent_date,
            "notes": r.notes,
            "created_at": r.created_at,
            "updated_at": r.updated_at
        })
    return results


@router.delete("/external/{candidate_id}")
def delete_external_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Deletes an external candidate and disconnects all records.
    """
    cand = db.query(ExternalCandidate).filter(ExternalCandidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="External candidate not found")

    db.delete(cand)
    db.commit()
    return {"message": "External candidate successfully removed"}


# --- 4. Approval and Invitation Workflow ---

@router.post("/invitations/send", response_model=List[TeamInvitationOut])
async def send_team_invitations(
    req: SendInvitationsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Approval & Invitation Workflow:
    Project owner approves candidate squad and sends official invitations.
    Internal operatives receive platform notifications; external professionals receive token-backed invitations.
    """
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    created_invitations = []

    for item in req.invitations:
        # Determine candidate details
        cand_email = item.candidate_email or ""
        cand_name = item.candidate_name or "Operative"
        cand_user_id = item.user_id
        cand_ext_id = item.external_candidate_id

        if item.candidate_type == "INTERNAL" and cand_user_id:
            u = db.query(User).filter(User.id == cand_user_id).first()
            if u:
                cand_email = u.email
                cand_name = u.full_name
        elif item.candidate_type == "EXTERNAL" and cand_ext_id:
            ext = db.query(ExternalCandidate).filter(ExternalCandidate.id == cand_ext_id).first()
            if ext:
                cand_email = ext.email
                cand_name = ext.full_name

        # Check if already invited or already on project
        if cand_user_id:
            is_member = db.query(ProjectMember).filter(
                ProjectMember.project_id == project.id,
                ProjectMember.user_id == cand_user_id
            ).first()
            if is_member:
                continue

        existing_inv = db.query(TeamInvitation).filter(
            TeamInvitation.project_id == project.id,
            TeamInvitation.candidate_email == cand_email,
            TeamInvitation.status == "PENDING"
        ).first()

        if existing_inv:
            created_invitations.append(existing_inv)
            continue

        token = str(uuid.uuid4())
        inv = TeamInvitation(
            project_id=project.id,
            invitation_type=item.candidate_type,
            user_id=cand_user_id,
            external_candidate_id=cand_ext_id,
            candidate_email=cand_email,
            candidate_name=cand_name,
            role_offered=item.role_offered or "Contributor",
            status="PENDING",
            invitation_token=token,
            sent_by_id=current_user.id,
            notes=item.notes
        )
        db.add(inv)
        db.flush()

        # Send internal notification & WebSocket alert ONLY for real production projects (never from sandbox)
        if cand_user_id and not (project.is_sandbox or project.is_practice):
            notif = Notification(
                user_id=cand_user_id,
                project_id=project.id,
                title="Squad Invitation",
                message=f"You have been invited to join project '{project.name}' as {item.role_offered}.",
                type="MEMBER_ADDED",
                link_url=f"/team-formation?invitation_id={inv.id}"
            )
            db.add(notif)
            await ws_manager.send_personal_message({
                "type": "NOTIFICATION",
                "notification": {
                    "title": "Squad Invitation",
                    "message": f"Invited to {project.name}",
                    "link_url": f"/team-formation"
                }
            }, cand_user_id)

        created_invitations.append(inv)

    db.commit()
    for inv in created_invitations:
        db.refresh(inv)

    return created_invitations


@router.get("/invitations/{project_id}", response_model=List[TeamInvitationOut])
def get_project_invitations(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists all sent team invitations for a project.
    """
    return db.query(TeamInvitation).filter(TeamInvitation.project_id == project_id).order_by(TeamInvitation.sent_at.desc()).all()


@router.get("/my-invitations", response_model=List[TeamInvitationOut])
def get_my_invitations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists invitations sent to current authenticated user.
    """
    return db.query(TeamInvitation).filter(
        (TeamInvitation.user_id == current_user.id) |
        (TeamInvitation.candidate_email == current_user.email)
    ).order_by(TeamInvitation.sent_at.desc()).all()


@router.post("/invitations/{invitation_id}/respond")
def respond_to_invitation(
    invitation_id: int,
    body: TeamInvitationRespond,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Candidate accepts or rejects squad invitation.
    If ACCEPTED for internal candidate, automatically adds user to ProjectMember.
    """
    inv = db.query(TeamInvitation).filter(TeamInvitation.id == invitation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invitation not found")

    action = body.action.upper()
    if action not in ("ACCEPT", "REJECT"):
        raise HTTPException(status_code=400, detail="Action must be ACCEPT or REJECT")

    inv.status = "ACCEPTED" if action == "ACCEPT" else "REJECTED"
    inv.responded_at = datetime.utcnow()
    if body.notes:
        inv.notes = f"{inv.notes or ''} [Response note: {body.notes}]".strip()

    # If accepted and internal user, add to ProjectMember
    if action == "ACCEPT" and inv.user_id:
        existing = db.query(ProjectMember).filter(
            ProjectMember.project_id == inv.project_id,
            ProjectMember.user_id == inv.user_id
        ).first()
        if not existing:
            new_member = ProjectMember(
                project_id=inv.project_id,
                user_id=inv.user_id,
                project_role=inv.role_offered or "CONTRIBUTOR"
            )
            db.add(new_member)

    # Notify project manager
    project = db.query(Project).filter(Project.id == inv.project_id).first()
    if project and project.manager_id:
        notif = Notification(
            user_id=project.manager_id,
            project_id=project.id,
            title=f"Invitation {action.capitalize()}ed",
            message=f"{inv.candidate_name} ({inv.candidate_email}) has {action.lower()}ed the team invitation for project '{project.name}'.",
            type="MEMBER_ADDED",
            link_url=f"/projects/{project.id}"
        )
        db.add(notif)

    db.commit()
    return {"message": f"Invitation successfully {action.lower()}ed.", "status": inv.status}


# --- 5. Backwards Compatibility: Direct Team Assignment ---

@router.post("/assign-team")
async def assign_team_members(
    project_id: int,
    user_ids: List[int],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Direct assignment action for backward compatibility.
    """
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    added_members = []
    for uid in user_ids:
        existing = db.query(ProjectMember).filter(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == uid
        ).first()
        if not existing:
            new_m = ProjectMember(
                project_id=project_id,
                user_id=uid,
                project_role="CONTRIBUTOR"
            )
            db.add(new_m)
            added_members.append(uid)

            notif = Notification(
                user_id=uid,
                project_id=project_id,
                title="Added to Project Team",
                message=f"You have been added to team for project '{project.name}' via Smart Team Formation.",
                type="MEMBER_ADDED",
                link_url=f"/projects/{project_id}"
            )
            db.add(notif)

    if added_members:
        log = ActivityLog(
            project_id=project_id,
            user_id=current_user.id,
            action="assigned_team_members",
            entity_type="project",
            entity_id=project_id,
            details=f"Assigned {len(added_members)} members to project via Smart Team Formation"
        )
        db.add(log)
        db.commit()

        for uid in added_members:
            await ws_manager.send_personal_message({
                "type": "NOTIFICATION",
                "notification": {
                    "title": "Team Assignment",
                    "message": f"Added to {project.name}",
                    "link_url": f"/projects/{project_id}"
                }
            }, uid)

    return {"message": f"Successfully assigned {len(added_members)} members to project."}
