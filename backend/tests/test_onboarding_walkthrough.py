import uuid
from datetime import datetime, timedelta
import pytest
from fastapi import HTTPException

from app.models.models import (
    User, Workspace, Project, Task, ProjectDecision, KnowledgeRecord,
    OnboardingProgress, MemberTransition, Notification
)
from app.schemas.schemas import (
    UserCreate, UserLogin, ProjectCreate, TaskCreate,
    OnboardingStepUpdate, SandboxLeaderAssign, SandboxMemberCreate,
    DecisionAnalyzeRequest, DecisionAlternative, ProjectDecisionCreate,
    DecisionVoteCreate, DecisionApproveRequest,
    SimulationCreate, MemberTransitionCreate, NewMemberOnboardingCreate,
    ReportGenerateRequest, KnowledgeRecordCreate
)
from app.routers.auth import register, login_json
from app.routers.workspaces import get_user_workspaces
from app.routers.users import get_users
from app.routers.onboarding import (
    get_onboarding_status, start_or_resume_onboarding, skip_onboarding,
    restart_walkthrough, update_last_visited_step, validate_stage,
    assign_sandbox_leader, add_sandbox_sample_member
)
from app.routers.projects import create_project, get_project
from app.routers.tasks import create_task, get_task
from app.routers.decisions import (
    analyze_alternatives_endpoint, create_decision,
    vote_on_decision, approve_decision
)
from app.routers.simulator import simulate_scenario
from app.routers.memory import (
    get_knowledge_records, create_knowledge_record,
    generate_transition_report_endpoint,
    generate_onboarding_report_endpoint
)
from app.routers.reports import save_generated_report, download_report


def _run_coro(coro):
    """Run coroutine cleanly without opening asyncio loopback self-pipes."""
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    raise RuntimeError("Unexpected pending awaitable inside synchronous test runner")


def _register_user(db_session, prefix: str = "onb"):
    uid = uuid.uuid4().hex[:6]
    email = f"{prefix}_{uid}@teamflow.ai"
    username = f"{prefix}_{uid}"
    password = "password123"
    res = register(
        user_in=UserCreate(
            email=email,
            username=username,
            full_name=f"User {uid}",
            password=password,
            role="TEAM_MEMBER",
            department="Engineering",
        ),
        db=db_session,
    )
    return res["user"], email, password


def test_complete_20_scenario_onboarding_and_isolation_lifecycle(db_session):
    """
    Comprehensive End-to-End Integration Test covering all 20 scenarios from Part 12:
    1. New user registers
    2. First login opens onboarding state (has_seen_onboarding=False, status=NOT_STARTED)
    3. User starts practical walkthrough & receives isolated sandbox
    4. User creates Campus Connect AI (Stage 1 validation refused until complete, then passes)
    5. User forms team (assigns leader + adds sample members)
    6. User assigns responsibilities and tasks (Stage 2 validation)
    7. User makes a decision (FastAPI, Django, Node.js analyzed via AI Decision Center)
    8. User votes and approves decision + saves to Project Memory (Stage 3 validation)
    9. User executes What-If simulations (All 5 scenarios, zero auto-mutation) (Stage 4 validation)
    10. User generates Member Transition Report
    11. User introduces replacement & generates 11-section New Member Onboarding Report
    12. User previews and exports PDF + CSV + Project Demo Generator Report (Stage 5 completion)
    13. Mid-browser close & resume preserves stage and last_visited_step
    14. Second new user skips onboarding -> has_seen_onboarding=True, status=SKIPPED
    15. First user onboarding status=COMPLETED & has_seen_onboarding=True
    16. Existing user logs in normally with has_seen_onboarding=True
    17. User revisits walkthrough via Help/restart endpoint
    18. User resets sandbox cleanly
    19. Sandbox data remains completely isolated from real production projects & users
    20. Newly created production projects use all TeamFlow AI modules independently
    """

    # --- Scenario 1 & 2: New user registers + First login onboarding gate ---
    user1, email1, pwd1 = _register_user(db_session, "alpha")
    assert user1.has_seen_onboarding is False

    login_res = login_json(creds=UserLogin(email=email1, password=pwd1), db=db_session)
    assert login_res["user"].has_seen_onboarding is False

    status_res = get_onboarding_status(db=db_session, current_user=user1)
    assert status_res["status"] == "NOT_STARTED"
    assert status_res["current_stage"] == 1

    # Also create a real production project BEFORE walkthrough to test isolation (Scenario 19 & 20)
    ws_list = get_user_workspaces(db=db_session, current_user=user1)
    prod_ws = next(w for w in ws_list if not w.is_sandbox)
    prod_proj = _run_coro(
        create_project(
            project_in=ProjectCreate(
                workspace_id=prod_ws.id,
                name="Real Production Core",
                key="RPC",
                description="Real live production software system",
                problem_statement="Needs strict sandbox isolation",
                objectives="Keep production stable",
                tech_stack="React, FastAPI",
                expected_outcomes="Zero sandbox pollution",
                target_end_date=datetime.utcnow() + timedelta(days=30),
            ),
            db=db_session,
            current_user=user1,
        )
    )
    assert prod_proj.is_sandbox is False

    # --- Scenario 3: Start practical walkthrough ---
    prog = start_or_resume_onboarding(db=db_session, current_user=user1)
    assert prog["status"] == "IN_PROGRESS"
    sandbox_ws_id = prog["sandbox_workspace_id"]
    assert sandbox_ws_id is not None
    assert sandbox_ws_id != prod_ws.id

    # Validate Stage 1 BEFORE project creation => MUST REFUSE (action-gated validation)
    fail_s1 = validate_stage(stage_num=1, db=db_session, current_user=user1)
    assert fail_s1["validated"] is False
    assert len(fail_s1["missing_requirements"]) > 0

    # --- Scenario 4: User creates Campus Connect AI in sandbox ---
    sbx_proj = _run_coro(
        create_project(
            project_in=ProjectCreate(
                workspace_id=sandbox_ws_id,
                name="Campus Connect AI",
                key="CCAI",
                description="Intelligent student peer tutoring, navigation, and project coordination platform.",
                problem_statement="Students lack unified tools to match with study partners and manage academic squads.",
                objectives="Launch AI peer matching, real-time collaborative workspaces, and shared notes vault.",
                tech_stack="React, TypeScript, FastAPI, PostgreSQL",
                expected_outcomes="Increase student study group completion by 40%.",
                budget_resources="$500 Cloud Credits",
                priority="HIGH",
                start_date=datetime.utcnow(),
                target_end_date=datetime.utcnow() + timedelta(days=45),
            ),
            db=db_session,
            current_user=user1,
        )
    )
    assert sbx_proj.is_sandbox is True
    assert sbx_proj.name == "Campus Connect AI"

    val_s1 = validate_stage(stage_num=1, db=db_session, current_user=user1)
    assert val_s1["validated"] is True
    assert 1 in val_s1["progress"]["completed_stages"]
    assert val_s1["progress"]["current_stage"] == 2

    # --- Scenario 13: Mid-browser close & resume check ---
    update_last_visited_step(
        body=OnboardingStepUpdate(current_stage=2, last_visited_step="stage2-add-members"),
        db=db_session,
        current_user=user1,
    )
    resumed = get_onboarding_status(db=db_session, current_user=user1)
    assert resumed["current_stage"] == 2
    assert resumed["last_visited_step"] == "stage2-add-members"
    assert resumed["sandbox_project_id"] == sbx_proj.id

    # --- Scenario 5 & 6: Stage 2 Team Formation + Responsibilities + Tasks ---
    lead_pm = assign_sandbox_leader(
        project_id=sbx_proj.id,
        body=SandboxLeaderAssign(
            responsibilities="Coordinate sprints and review PRs.",
            skills=["Leadership", "FastAPI", "React"],
        ),
        db=db_session,
        current_user=user1,
    )
    assert lead_pm.project_role == "TEAM_LEADER"

    fe_pm = add_sandbox_sample_member(
        project_id=sbx_proj.id,
        body=SandboxMemberCreate(
            full_name="Alex Rivera",
            role="Frontend Developer",
            skills=["React", "TypeScript", "Tailwind CSS"],
            responsibilities="Build Campus Connect AI frontend workspace.",
        ),
        db=db_session,
        current_user=user1,
    )
    fe_uid = fe_pm.user_id

    be_pm = add_sandbox_sample_member(
        project_id=sbx_proj.id,
        body=SandboxMemberCreate(
            full_name="Maya Patel",
            role="Backend Developer",
            skills=["Python", "FastAPI", "PostgreSQL"],
            responsibilities="Architect backend matching APIs and database persistence.",
        ),
        db=db_session,
        current_user=user1,
    )
    be_uid = be_pm.user_id

    # Ensure sandbox sample users do NOT leak into production GET /users
    prod_users = get_users(project_id=None, db=db_session, current_user=user1)
    assert not any(u.id in (fe_uid, be_uid) for u in prod_users)

    # Create & assign 2 tasks with priorities and deadlines
    _run_coro(
        create_task(
            task_in=TaskCreate(
                project_id=sbx_proj.id,
                title="Build Student Matching UI",
                description="Responsive matching dashboard",
                priority="HIGH",
                assignee_id=fe_uid,
                estimated_hours=10.0,
                due_date=datetime.utcnow() + timedelta(days=7),
            ),
            db=db_session,
            current_user=user1,
        )
    )

    t2 = _run_coro(
        create_task(
            task_in=TaskCreate(
                project_id=sbx_proj.id,
                title="Develop FastAPI Peer Matching API",
                description="Core recommendation service",
                priority="URGENT",
                assignee_id=be_uid,
                estimated_hours=16.0,
                due_date=datetime.utcnow() + timedelta(days=10),
            ),
            db=db_session,
            current_user=user1,
        )
    )
    be_task_id = t2.id

    # Check sandbox never created notifications for real external users
    assert db_session.query(Notification).filter(Notification.project_id == sbx_proj.id).count() == 0

    val_s2 = validate_stage(stage_num=2, db=db_session, current_user=user1)
    assert val_s2["validated"] is True
    assert 2 in val_s2["progress"]["completed_stages"]

    # --- Scenario 7 & 8: Stage 3 AI Decision Center + Voting + Explicit Approval + Memory ---
    analysis = analyze_alternatives_endpoint(
        req=DecisionAnalyzeRequest(
            project_id=sbx_proj.id,
            title="Which backend technology should Campus Connect AI use?",
            description="Evaluating Python vs Node runtime for AI matching endpoints.",
            alternatives=["FastAPI", "Django", "Node.js"],
        ),
        db=db_session,
        current_user=user1,
    )
    assert analysis["requires_human_approval"] is True
    assert len(analysis["alternatives"]) == 3

    dec = _run_coro(
        create_decision(
            decision_in=ProjectDecisionCreate(
                project_id=sbx_proj.id,
                title="Which backend technology should Campus Connect AI use?",
                category="ARCHITECTURAL",
                impact_area="BACKEND",
                description="Determine core API backend framework for Campus Connect AI.",
                rationale="FastAPI supports async ASGI and native Python ML integration.",
                alternatives=[DecisionAlternative(**a) for a in analysis["alternatives"]],
                selected_alternative=analysis["recommended_alternative"],
                ai_recommendation=analysis["ai_recommendation"],
                risk_analysis=analysis["risk_analysis"],
                status="PROPOSED",
            ),
            db=db_session,
            current_user=user1,
        )
    )
    assert dec.status == "PROPOSED"  # AI never auto-approves

    # Cast team vote
    vote_obj = vote_on_decision(
        decision_id=dec.id,
        vote_in=DecisionVoteCreate(
            selected_alternative="FastAPI",
            vote="APPROVE",
            comment="Best Python ML synergy",
        ),
        db=db_session,
        current_user=user1,
    )
    assert vote_obj.vote == "APPROVE"

    # Explicit human approval + save to Project Memory
    approved_dec = approve_decision(
        decision_id=dec.id,
        body=DecisionApproveRequest(
            selected_alternative="FastAPI",
            rationale="Team consensus reached on FastAPI after comparing cost, risk, and AI integration.",
            save_to_memory=True,
        ),
        db=db_session,
        current_user=user1,
    )
    assert approved_dec.status == "ACCEPTED"

    val_s3 = validate_stage(stage_num=3, db=db_session, current_user=user1)
    assert val_s3["validated"] is True
    assert 3 in val_s3["progress"]["completed_stages"]

    # Verify Memory Vault automatically received the decision
    krs = get_knowledge_records(project_id=sbx_proj.id, db=db_session, current_user=user1)
    assert len(krs) >= 1

    # --- Scenario 9: Stage 4 What-If Simulator (All 5 scenarios, zero mutation) ---
    scenarios_to_test = [
        ("MEMBER_UNAVAILABLE", {"user_id": be_uid, "productivity_factor": 0}),
        ("MEMBER_JOINS", {"role": "Backend Developer", "availability_hours": 32}),
        ("DEADLINE_CHANGE", {"days_reduced": 10}),
        ("TASK_DELAY", {"task_id": be_task_id, "additional_hours": 16}),
        ("TECH_STACK_CHANGE", {"from_tech": "FastAPI", "to_tech": "Node.js", "migration_hours": 20}),
    ]
    for stype, sparams in scenarios_to_test:
        sdata = simulate_scenario(
            sim_in=SimulationCreate(
                project_id=sbx_proj.id,
                name=f"Test {stype}",
                scenario_type=stype,
                parameters=sparams,
            ),
            db=db_session,
            current_user=user1,
        )
        assert "scenario_description" in sdata
        assert "affected_members" in sdata
        assert "affected_tasks_details" in sdata
        assert "timeline_impact" in sdata
        assert "workload_impact" in sdata
        assert len(sdata["potential_risks"]) > 0
        assert len(sdata["recommended_actions"]) > 0
        assert len(sdata["alternative_solutions"]) > 0

    # Confirm real task hours were NOT mutated automatically by simulations
    t2_check = get_task(task_id=be_task_id, db=db_session, current_user=user1)
    assert t2_check.estimated_hours == 16.0

    val_s4 = validate_stage(stage_num=4, db=db_session, current_user=user1)
    assert val_s4["validated"] is True
    assert 4 in val_s4["progress"]["completed_stages"]

    # --- Scenario 10, 11, 12, 15: Stage 5 Transition + Onboarding Reports + PDF Export ---
    trans_data = generate_transition_report_endpoint(
        body=MemberTransitionCreate(
            project_id=sbx_proj.id,
            outgoing_user_id=be_uid,
            reason="Backend Developer departing team",
        ),
        db=db_session,
        current_user=user1,
    )
    assert "Member Transition Report" in trans_data["title"]
    assert "Unresolved Issues" in trans_data["content_markdown"]
    assert "Unavailable /" in trans_data["content_markdown"]  # Never invents missing items

    onb_data = generate_onboarding_report_endpoint(
        body=NewMemberOnboardingCreate(
            transition_id=trans_data["transition_id"],
            project_id=sbx_proj.id,
            outgoing_user_id=be_uid,
            incoming_name="Elena Rostova",
            incoming_role="Backend Developer",
            incoming_skills=["FastAPI", "Python", "PostgreSQL"],
            incoming_responsibilities="Assume Backend API & database migration ownership.",
            transfer_tasks=True,
        ),
        db=db_session,
        current_user=user1,
    )
    md = onb_data["content_markdown"]
    for heading in [
        "1. Project Overview", "2. Project Objectives", "3. Previous Member Contributions",
        "4. Completed Work", "5. Pending Work", "6. Current Project Status",
        "7. Important Technical Decisions", "8. Decision Reasoning", "9. Important Discussions",
        "10. Assigned Responsibilities", "11. Recommended Next Actions"
    ]:
        assert heading in md

    # Scenario 12: PDF + CSV + Project Demo Generator export
    pdf_dl = download_report(
        report_id=onb_data["report_id"],
        format="pdf",
        db=db_session,
        current_user=user1,
    )
    assert "@media print" in pdf_dl.body.decode("utf-8")

    demo_rep = save_generated_report(
        req=ReportGenerateRequest(
            project_id=sbx_proj.id,
            title="Campus Connect AI Demo Summary",
            report_type="PROJECT_DEMO",
        ),
        db=db_session,
        current_user=user1,
    )
    assert "Presentation-Ready" in demo_rep["title"] or "Demo" in demo_rep["title"]

    csv_dl = download_report(
        report_id=demo_rep["id"],
        format="csv",
        db=db_session,
        current_user=user1,
    )
    assert "SECTION 1: KEY PERFORMANCE INDICATORS" in csv_dl.body.decode("utf-8")

    # Validate Stage 5 -> marks walkthrough COMPLETED & user.has_seen_onboarding = True
    val_s5 = validate_stage(stage_num=5, db=db_session, current_user=user1)
    assert val_s5["validated"] is True
    assert val_s5["progress"]["status"] == "COMPLETED"
    assert val_s5["progress"]["has_seen_onboarding"] is True

    # --- Scenario 16: Completed user logs in normally ---
    login_after = login_json(creds=UserLogin(email=email1, password=pwd1), db=db_session)
    assert login_after["user"].has_seen_onboarding is True

    # --- Scenario 14: New user skips onboarding ---
    user2, email2, pwd2 = _register_user(db_session, "skipper")
    assert user2.has_seen_onboarding is False
    skip_res = skip_onboarding(db=db_session, current_user=user2)
    assert skip_res["status"] == "SKIPPED"
    assert skip_res["has_seen_onboarding"] is True

    # Cross-user sandbox authorization barrier (Scenario 19)
    with pytest.raises(HTTPException) as exc_info:
        get_project(project_id=sbx_proj.id, db=db_session, current_user=user2)
    assert exc_info.value.status_code == 403

    # --- Scenario 17 & 18: User revisits via Help & resets sandbox cleanly ---
    restart_res = restart_walkthrough(db=db_session, current_user=user1)
    assert restart_res["status"] == "IN_PROGRESS"
    assert restart_res["current_stage"] == 1
    assert restart_res["sandbox_project_id"] is None

    # Verify Real Production Project remained 100% untouched after sandbox reset!
    prod_check = get_project(project_id=prod_proj.id, db=db_session, current_user=user1)
    assert prod_check.name == "Real Production Core"

    # --- Scenario 20: Other production projects can independently use Decision, Simulator, Memory & Reports ---
    prod_dec = _run_coro(
        create_decision(
            decision_in=ProjectDecisionCreate(
                project_id=prod_proj.id,
                title="Use PostgreSQL for Production",
                category="DATABASE",
                description="Production SQL DB decision",
                status="PROPOSED",
            ),
            db=db_session,
            current_user=user1,
        )
    )
    assert prod_dec.project_id == prod_proj.id

    prod_sim = simulate_scenario(
        sim_in=SimulationCreate(
            project_id=prod_proj.id,
            name="Production Schedule Test",
            scenario_type="DEADLINE_CHANGE",
            parameters={"days_reduced": 5},
        ),
        db=db_session,
        current_user=user1,
    )
    assert "timeline_impact" in prod_sim

    prod_kr = create_knowledge_record(
        rec_in=KnowledgeRecordCreate(
            project_id=prod_proj.id,
            title="Production Runbook",
            content="Isolated memory check",
        ),
        db=db_session,
        current_user=user1,
    )
    assert prod_kr.project_id == prod_proj.id
