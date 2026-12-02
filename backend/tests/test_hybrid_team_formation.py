import pytest
import asyncio
import uuid
from datetime import datetime
from fastapi import HTTPException
from app.main import app
from app.models.models import User, Project, Workspace, ExternalCandidate, TeamInvitation, ProjectMember
from app.algorithms.hybrid_matching import run_hybrid_team_matching
from app.services.skill_extractor import extract_skills_from_text
from app.services.resume_parser import parse_resume_content
from app.routers.team_formation import (
    respond_to_invitation, get_project_invitations,
    create_external_candidate, extract_project_skills
)
from app.schemas.schemas import (
    SendInvitationsRequest, TeamInvitationCreateItem,
    TeamInvitationRespond, ExternalCandidateCreate, SkillExtractionRequest
)

# --- Scenario 1: Internal-Only Team Formation ---
def test_scenario_1_internal_only_team_formation():
    internal_candidates = [
        {
            "id": 101,
            "name": "Alice Backend",
            "email": "alice@teamflow.internal",
            "skills": [
                {"skill_name": "FastAPI", "proficiency": 5, "years_experience": 4.0},
                {"skill_name": "PostgreSQL", "proficiency": 4, "years_experience": 3.0}
            ],
            "years_experience": 4.0,
            "availability_hours_per_week": 30,
            "current_workload": 30,
            "preferred_roles": "Backend Engineer",
            "collaboration_preferences": "Remote, Agile"
        },
        {
            "id": 102,
            "name": "Bob Frontend",
            "email": "bob@teamflow.internal",
            "skills": [
                {"skill_name": "React", "proficiency": 5, "years_experience": 4.0},
                {"skill_name": "TypeScript", "proficiency": 4, "years_experience": 3.0}
            ],
            "years_experience": 4.0,
            "availability_hours_per_week": 25,
            "current_workload": 40,
            "preferred_roles": "Frontend Engineer",
            "collaboration_preferences": "Remote, Agile"
        }
    ]

    external_candidates = [
        {
            "id": 201,
            "name": "Charlie External",
            "email": "charlie@external.pro",
            "skills": [{"skill_name": "Docker", "proficiency": 4, "years_experience": 3.0}],
            "years_experience": 3.0,
            "availability_hours_per_week": 20,
            "current_workload": 20,
            "consent_given": True
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["FastAPI", "React", "PostgreSQL"],
        internal_candidates=internal_candidates,
        external_candidates=external_candidates,
        target_team_size=2,
        candidate_source_filter="INTERNAL"
    )

    # Every suggested member must be internal
    assert len(result["suggested_members"]) == 2
    for m in result["suggested_members"]:
        assert m["candidate_type"] == "INTERNAL"
        assert m["source_detail"] == "INTERNAL"

    assert result["skill_coverage_analysis"]["is_fully_covered"] is True

# --- Scenario 2: External-Only Candidate Discovery ---
def test_scenario_2_external_only_candidate_discovery():
    internal_candidates = [
        {
            "id": 101,
            "name": "Internal Dev",
            "email": "internal@teamflow.internal",
            "skills": [{"skill_name": "Python", "proficiency": 3}],
            "years_experience": 2.0,
            "availability_hours_per_week": 20,
            "current_workload": 40
        }
    ]

    external_candidates = [
        {
            "id": 301,
            "name": "Elena Rostova",
            "email": "elena@external.pro",
            "source": "GITHUB",
            "skills": [
                {"skill_name": "React", "proficiency": 5, "years_experience": 5.0},
                {"skill_name": "TypeScript", "proficiency": 5, "years_experience": 4.0}
            ],
            "years_experience": 5.0,
            "availability_hours_per_week": 25,
            "current_workload": 20,
            "consent_given": True
        },
        {
            "id": 302,
            "name": "Marcus Chen",
            "email": "marcus@external.pro",
            "source": "RESUME",
            "skills": [
                {"skill_name": "Kubernetes", "proficiency": 5, "years_experience": 6.0},
                {"skill_name": "Docker", "proficiency": 5, "years_experience": 6.0}
            ],
            "years_experience": 6.0,
            "availability_hours_per_week": 20,
            "current_workload": 30,
            "consent_given": True
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["React", "Kubernetes"],
        internal_candidates=internal_candidates,
        external_candidates=external_candidates,
        target_team_size=2,
        candidate_source_filter="EXTERNAL"
    )

    assert len(result["suggested_members"]) == 2
    for m in result["suggested_members"]:
        assert m["candidate_type"] == "EXTERNAL"
        assert m["source_detail"] in ("GITHUB", "RESUME")

# --- Scenario 3: Hybrid Team Formation ---
def test_scenario_3_hybrid_team_formation():
    internal = [
        {
            "id": 1,
            "name": "Internal Lead",
            "email": "lead@teamflow.internal",
            "skills": [{"skill_name": "FastAPI", "proficiency": 5}],
            "years_experience": 4.0,
            "availability_hours_per_week": 30,
            "current_workload": 30,
            "preferred_roles": "Tech Lead"
        }
    ]

    external = [
        {
            "id": 2,
            "name": "External Specialist",
            "email": "specialist@external.pro",
            "source": "GITHUB",
            "skills": [{"skill_name": "Docker", "proficiency": 5}],
            "years_experience": 5.0,
            "availability_hours_per_week": 25,
            "current_workload": 20,
            "consent_given": True
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["FastAPI", "Docker"],
        internal_candidates=internal,
        external_candidates=external,
        target_team_size=2,
        candidate_source_filter="ALL"
    )

    # Hybrid squad must contain both internal and external members
    candidate_types = [m["candidate_type"] for m in result["suggested_members"]]
    assert "INTERNAL" in candidate_types
    assert "EXTERNAL" in candidate_types
    assert result["composition_balance"]["internal_count"] == 1
    assert result["composition_balance"]["external_count"] == 1

# --- Scenario 4: Missing Required Skills Detection ---
def test_scenario_4_missing_required_skills():
    internal = [
        {
            "id": 1,
            "name": "Web Dev",
            "email": "web@teamflow.internal",
            "skills": [{"skill_name": "React", "proficiency": 4}],
            "years_experience": 3.0,
            "availability_hours_per_week": 25,
            "current_workload": 30
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["React", "Rust", "Solidity"],
        internal_candidates=internal,
        external_candidates=[],
        target_team_size=2
    )

    # Uncovered skills should detect Rust and Solidity
    analysis = result["skill_coverage_analysis"]
    assert analysis["is_fully_covered"] is False
    assert "Rust" in analysis["uncovered_skills"]
    assert "Solidity" in analysis["uncovered_skills"]

    # Missing skills analysis should report actionable advice
    missing = result["missing_skills_analysis"]
    assert len(missing["uncovered_by_squad"]) == 2
    assert "Rust" in missing["critically_missing_from_all_sources"]

# --- Scenario 5: Duplicate Candidates Handling ---
def test_scenario_5_duplicate_candidates():
    internal = [
        {
            "id": 10,
            "name": "David Dev",
            "email": "david.dev@company.com",
            "github_username": "david-github",
            "skills": [{"skill_name": "Go", "proficiency": 5}],
            "years_experience": 5.0,
            "availability_hours_per_week": 30,
            "current_workload": 30
        }
    ]

    # External record with identical email and github username
    external = [
        {
            "id": 99,
            "name": "David External Copy",
            "email": "david.dev@company.com",
            "github_username": "david-github",
            "source": "GITHUB",
            "skills": [{"skill_name": "Go", "proficiency": 5}],
            "years_experience": 5.0,
            "availability_hours_per_week": 30,
            "current_workload": 30,
            "consent_given": True
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["Go"],
        internal_candidates=internal,
        external_candidates=external,
        target_team_size=2,
        candidate_source_filter="ALL"
    )

    # The external copy must be flagged as duplicate
    ext_results = result["external_candidates"]
    assert len(ext_results) == 1
    assert ext_results[0]["is_duplicate"] is True
    assert ext_results[0]["duplicate_of_id"] == 10

    # The final squad should NOT contain the duplicate external entry
    squad_ids = [m["candidate_id"] for m in result["suggested_members"]]
    assert 99 not in squad_ids

# --- Scenario 6: Insufficient Candidate Availability ---
def test_scenario_6_insufficient_candidate_availability():
    overloaded_candidate = [
        {
            "id": 1,
            "name": "Overloaded Engineer",
            "email": "busy@teamflow.internal",
            "skills": [{"skill_name": "FastAPI", "proficiency": 5}],
            "years_experience": 4.0,
            "availability_hours_per_week": 5,  # Needs 30 hrs
            "current_workload": 95,            # Exceeds max workload
            "preferred_roles": "Backend"
        }
    ]

    available_candidate = [
        {
            "id": 2,
            "name": "Free Engineer",
            "email": "free@teamflow.internal",
            "skills": [{"skill_name": "FastAPI", "proficiency": 4}],
            "years_experience": 3.5,
            "availability_hours_per_week": 35,
            "current_workload": 20,
            "preferred_roles": "Backend"
        }
    ]

    result = run_hybrid_team_matching(
        required_skills=["FastAPI"],
        internal_candidates=overloaded_candidate + available_candidate,
        external_candidates=[],
        target_team_size=1,
        weekly_time_commitment=30,
        max_workload_threshold=85
    )

    # Free engineer should score substantially higher in availability and overall rank
    ranked = result["internal_candidates"]
    assert ranked[0]["candidate_id"] == 2
    assert ranked[0]["availability_score"] > ranked[1]["availability_score"]
    assert "Elevated workload (95%)" in ranked[1]["explanation"]

# --- Scenario 7: External Candidate Invitation Creation ---
def test_scenario_7_external_candidate_invitation(db_session):
    project = db_session.query(Project).first()
    user = db_session.query(User).first()

    ext_email = f"invited_{uuid.uuid4().hex[:6]}@external.test"
    ext_cand = ExternalCandidate(
        full_name="Invited External Dev",
        email=ext_email,
        headline="Senior Go Specialist",
        skills="[]",
        years_experience=4.0,
        consent_given=True
    )
    db_session.add(ext_cand)
    db_session.commit()
    db_session.refresh(ext_cand)

    # Create token-backed external invitation
    inv_token = str(uuid.uuid4())
    inv = TeamInvitation(
        project_id=project.id,
        invitation_type="EXTERNAL",
        external_candidate_id=ext_cand.id,
        candidate_email=ext_email,
        candidate_name="Invited External Dev",
        role_offered="Cloud Engineer",
        status="PENDING",
        invitation_token=inv_token,
        sent_by_id=user.id,
        notes="Looking forward to working together."
    )
    db_session.add(inv)
    db_session.commit()
    db_session.refresh(inv)

    # Retrieve and verify via project invitations query
    invitations = get_project_invitations(project_id=project.id, db=db_session, current_user=user)
    matching = [i for i in invitations if i.candidate_email == ext_email]
    assert len(matching) == 1
    found = matching[0]
    assert found.status == "PENDING"
    assert found.invitation_type == "EXTERNAL"
    assert found.invitation_token == inv_token
    assert found.external_candidate_id == ext_cand.id

# --- Scenario 8: Invitation Acceptance and Rejection ---
def test_scenario_8_invitation_acceptance_and_rejection(db_session):
    project = db_session.query(Project).first()
    user = db_session.query(User).first()

    # 1. Test Accept
    inv_accept = TeamInvitation(
        project_id=project.id,
        invitation_type="INTERNAL",
        user_id=user.id,
        candidate_email=user.email,
        candidate_name=user.full_name,
        role_offered="Lead Architect",
        status="PENDING",
        invitation_token=str(uuid.uuid4()),
        sent_by_id=user.id
    )
    db_session.add(inv_accept)
    db_session.commit()
    db_session.refresh(inv_accept)

    res_accept = respond_to_invitation(
        invitation_id=inv_accept.id,
        body=TeamInvitationRespond(action="ACCEPT", notes="Excited to join!"),
        db=db_session,
        current_user=user
    )
    assert res_accept["status"] == "ACCEPTED"

    # Verify user added to project members
    membership = db_session.query(ProjectMember).filter(
        ProjectMember.project_id == project.id,
        ProjectMember.user_id == user.id
    ).first()
    assert membership is not None

    # 2. Test Reject
    inv_reject = TeamInvitation(
        project_id=project.id,
        invitation_type="EXTERNAL",
        candidate_email="reject@external.test",
        candidate_name="Declining Candidate",
        role_offered="Advisor",
        status="PENDING",
        invitation_token=str(uuid.uuid4()),
        sent_by_id=user.id
    )
    db_session.add(inv_reject)
    db_session.commit()
    db_session.refresh(inv_reject)

    res_reject = respond_to_invitation(
        invitation_id=inv_reject.id,
        body=TeamInvitationRespond(action="REJECT", notes="Bandwidth full"),
        db=db_session,
        current_user=user
    )
    assert res_reject["status"] == "REJECTED"

# --- Scenario 9: Unauthorized API Access ---
def test_scenario_9_unauthorized_api_access(db_session):
    from app.dependencies import get_current_user, require_admin
    
    # 1. Invalid or missing token must raise 401 Unauthorized
    with pytest.raises(HTTPException) as exc_info:
        get_current_user(token="", db=db_session)
    assert exc_info.value.status_code == 401
    assert "Could not validate credentials" in exc_info.value.detail

    with pytest.raises(HTTPException) as exc_info2:
        get_current_user(token="invalid.token.signature", db=db_session)
    assert exc_info2.value.status_code == 401

    # 2. Non-admin accessing protected administrative operation raises 403 Forbidden
    non_admin = db_session.query(User).filter(User.role != "ADMIN").first()
    if non_admin:
        with pytest.raises(HTTPException) as exc_info3:
            require_admin(current_user=non_admin)
        assert exc_info3.value.status_code == 403

# --- Scenario 10: Invalid Profile / Consent Validation ---
def test_scenario_10_invalid_profile_information(db_session):
    user = db_session.query(User).first()

    # 1. Missing candidate consent must raise HTTPException with 400 status
    invalid_candidate = ExternalCandidateCreate(
        full_name="No Consent Candidate",
        email="noconsent@example.com",
        headline="Software Engineer",
        skills=[],
        years_experience=2.0,
        availability_hours_per_week=20,
        preferred_roles="Engineer",
        collaboration_preferences="Remote",
        consent_given=False  # VIOLATION
    )

    with pytest.raises(HTTPException) as exc_info:
        create_external_candidate(candidate_in=invalid_candidate, db=db_session, current_user=user)
    assert exc_info.value.status_code == 400
    assert "consent" in exc_info.value.detail.lower()

    # 2. Skill Extraction from text test
    extracted = extract_skills_from_text(
        "Build a distributed backend with Python, FastAPI, and PostgreSQL with Docker deployments."
    )
    extracted_names = [s["name"] for s in extracted["extracted_skills"]]
    assert "Python" in extracted_names
    assert "FastAPI" in extracted_names
    assert "PostgreSQL" in extracted_names
    assert "Docker" in extracted_names
