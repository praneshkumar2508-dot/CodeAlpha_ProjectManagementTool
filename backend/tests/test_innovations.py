from app.algorithms.scheduling import calculate_schedule, run_what_if_simulation, detect_cycle
from app.algorithms.matching import match_team_members
from app.algorithms.conflict_detector import analyze_decision_conflicts
from app.algorithms.handover_summarizer import generate_handover_summary
from datetime import datetime

def test_cycle_detection():
    # A -> B -> C -> A (cycle)
    edges_with_cycle = [(2, 1), (3, 2), (1, 3)]
    assert detect_cycle([1, 2, 3], edges_with_cycle) is True

    # A -> B -> C (DAG, no cycle)
    edges_dag = [(2, 1), (3, 2)]
    assert detect_cycle([1, 2, 3], edges_dag) is False

def test_smart_team_formation_matching():
    candidates = [
        {
            "id": 1,
            "user_data": {"id": 1, "full_name": "Full Stack Dev"},
            "skills": [
                {"skill_name": "React", "proficiency": 5},
                {"skill_name": "FastAPI", "proficiency": 5},
                {"skill_name": "PostgreSQL", "proficiency": 4},
            ],
            "current_workload": 30,
            "availability_hours_per_week": 30,
            "preferred_roles": "Tech Lead"
        },
        {
            "id": 2,
            "user_data": {"id": 2, "full_name": "Beginner Dev"},
            "skills": [
                {"skill_name": "React", "proficiency": 2},
            ],
            "current_workload": 90,
            "availability_hours_per_week": 10,
            "preferred_roles": "Junior Developer"
        }
    ]

    result = match_team_members(
        required_skills=["React", "FastAPI", "PostgreSQL"],
        candidates=candidates,
        target_team_size=2
    )

    members = result["suggested_members"]
    assert len(members) == 2
    # Candidate 1 should rank higher due to 100% skill match and low workload
    assert members[0]["user_id"] == 1
    assert members[0]["overall_match_percentage"] > members[1]["overall_match_percentage"]
    assert "React" in members[0]["matching_skills"]
    assert "FastAPI" in members[0]["matching_skills"]

def test_decision_conflict_detector():
    decisions = [
        {"id": 1, "title": "Use Python FastAPI", "description": "High performance REST API", "category": "BACKEND", "status": "ACCEPTED"},
        {"id": 2, "title": "Use Node.js Express", "description": "Node backend service", "category": "BACKEND", "status": "PROPOSED"},
    ]
    conflicts = analyze_decision_conflicts(decisions)
    assert len(conflicts) == 1
    assert conflicts[0]["severity"] == "HIGH"
    assert "Python vs Node.js" in conflicts[0]["conflict_reason"]

def test_what_if_simulator_deterministic():
    tasks = [
        {"id": 1, "title": "Task A", "estimated_hours": 8.0, "status": "TODO"},
        {"id": 2, "title": "Task B", "estimated_hours": 8.0, "status": "TODO"},
    ]
    deps = [
        {"task_id": 2, "depends_on_task_id": 1, "dependency_type": "FINISH_TO_START"}
    ]
    start = datetime(2026, 11, 1)
    target = datetime(2026, 11, 10)

    # Simulate 16 hours delay on Task A
    res = run_what_if_simulation(
        original_tasks=tasks,
        original_dependencies=deps,
        project_start_date=start,
        project_target_end_date=target,
        scenario_type="TASK_DELAY",
        parameters={"task_id": 1, "additional_hours": 16.0}
    )

    assert res["delta_days"] == 2.0 # 16h / 8h/day = 2 days
    assert res["simulated_duration_days"] > res["baseline_duration_days"]
    assert 1 in res["affected_task_ids"]

def test_handover_summary_synthesis():
    task = {
        "title": "API Gateway",
        "description": "Build proxy routes",
        "status": "IN_PROGRESS",
        "priority": "HIGH",
        "estimated_hours": 8.0,
        "evidence_notes": "Routes mapped in memory",
        "evidence_link": "https://github.com/..."
    }
    from_u = {"full_name": "Dev Alice", "role": "TEAM_MEMBER"}
    to_u = {"full_name": "Dev Bob", "role": "TEAM_MEMBER"}
    comments = [{"author_name": "Alice", "content": "Initial endpoints routed"}]
    decisions = [{"title": "FastAPI", "description": "Used FastAPI", "status": "ACCEPTED"}]

    summary = generate_handover_summary(
        task=task,
        from_user=from_u,
        to_user=to_u,
        comments=comments,
        decisions=decisions,
        custom_blockers="Awaiting secret keys"
    )
    assert "# Task Handover: API Gateway" in summary
    assert "Dev Alice" in summary
    assert "Dev Bob" in summary
    assert "Awaiting secret keys" in summary

