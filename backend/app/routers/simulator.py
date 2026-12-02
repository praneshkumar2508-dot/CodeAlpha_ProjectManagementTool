from typing import List, Optional
import json
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import (
    Simulation, Project, ProjectMember, Task, TaskDependency, User, ActivityLog
)
from app.schemas.schemas import SimulationCreate, SimulationOut
from app.dependencies import get_current_user
from app.algorithms.scheduling import run_what_if_simulation

router = APIRouter(prefix="/simulator", tags=["What-If Project Simulator"])


def _load_project_simulation_inputs(project: Project, db: Session):
    tasks = db.query(Task).filter(Task.project_id == project.id).all()
    dependencies = db.query(TaskDependency).join(Task, TaskDependency.task_id == Task.id).filter(
        Task.project_id == project.id
    ).all()
    members = db.query(ProjectMember).filter(ProjectMember.project_id == project.id).all()

    tasks_data = [
        {
            "id": t.id,
            "title": t.title,
            "estimated_hours": t.estimated_hours,
            "status": t.status,
            "priority": t.priority,
            "assignee_id": t.assignee_id,
        }
        for t in tasks
    ]

    deps_data = [
        {
            "task_id": d.task_id,
            "depends_on_task_id": d.depends_on_task_id,
            "dependency_type": d.dependency_type
        }
        for d in dependencies
    ]

    members_data = [
        {
            "user_id": m.user_id,
            "full_name": m.user.full_name if m.user else "Team Member",
            "project_role": m.project_role,
            "responsibilities": m.responsibilities
        }
        for m in members
    ]

    return tasks_data, deps_data, members_data


@router.post("/simulate")
def simulate_scenario(
    sim_in: SimulationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Innovation 2: Evaluates hypothetical scenarios deterministically WITHOUT altering real project data.
    Logs simulation execution activity and returns comprehensive member, task, timeline, workload, and risk insights.
    """
    project = db.query(Project).filter(Project.id == sim_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox access")

    tasks_data, deps_data, members_data = _load_project_simulation_inputs(project, db)

    start_date = project.start_date or datetime.utcnow()
    target_end = project.target_end_date

    results = run_what_if_simulation(
        original_tasks=tasks_data,
        original_dependencies=deps_data,
        project_start_date=start_date,
        project_target_end_date=target_end,
        scenario_type=sim_in.scenario_type,
        parameters=sim_in.parameters,
        members=members_data,
        project_context={"tech_stack": project.tech_stack or ""}
    )

    # Log simulation run without modifying tasks or project data
    db.add(ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="ran_simulation",
        entity_type="simulation",
        entity_id=project.id,
        details=f"Executed What-If simulation '{sim_in.name}' ({sim_in.scenario_type})"
    ))
    db.commit()

    return results


@router.post("/save", response_model=SimulationOut)
def save_simulation(
    sim_in: SimulationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == sim_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox access")

    tasks_data, deps_data, members_data = _load_project_simulation_inputs(project, db)

    results = run_what_if_simulation(
        original_tasks=tasks_data,
        original_dependencies=deps_data,
        project_start_date=project.start_date or datetime.utcnow(),
        project_target_end_date=project.target_end_date,
        scenario_type=sim_in.scenario_type,
        parameters=sim_in.parameters,
        members=members_data,
        project_context={"tech_stack": project.tech_stack or ""}
    )

    recommendations_payload = {
        "scenario_description": results.get("scenario_description"),
        "affected_members": results.get("affected_members", []),
        "affected_tasks_details": results.get("affected_tasks_details", []),
        "workload_impact": results.get("workload_impact"),
        "potential_risks": results.get("potential_risks", []),
        "recommended_actions": results.get("recommended_actions", []),
        "alternative_solutions": results.get("alternative_solutions", []),
    }

    new_sim = Simulation(
        project_id=project.id,
        created_by_id=current_user.id,
        name=sim_in.name,
        scenario_type=sim_in.scenario_type,
        parameters=json.dumps(sim_in.parameters),
        baseline_metrics=json.dumps({
            "duration_days": results["baseline_duration_days"],
            "end_date": results["baseline_end_date"],
            "critical_path": results["critical_path_baseline"]
        }),
        simulated_metrics=json.dumps({
            "duration_days": results["simulated_duration_days"],
            "end_date": results["simulated_end_date"],
            "delta_days": results["delta_days"],
            "deadline_risk": results["deadline_risk"],
            "critical_path": results["critical_path_simulated"]
        }),
        affected_tasks=json.dumps(results["affected_task_ids"]),
        assumptions=results["assumptions"],
        risk_summary=results.get("workload_impact"),
        recommendations_json=json.dumps(recommendations_payload),
        is_applied=False,
    )
    db.add(new_sim)
    db.flush()

    log = ActivityLog(
        project_id=project.id,
        user_id=current_user.id,
        action="saved_simulation",
        entity_type="simulation",
        entity_id=new_sim.id,
        details=f"Saved what-if simulation scenario '{new_sim.name}'"
    )
    db.add(log)
    db.commit()
    db.refresh(new_sim)

    return {
        "id": new_sim.id,
        "project_id": new_sim.project_id,
        "created_by_id": new_sim.created_by_id,
        "name": new_sim.name,
        "scenario_type": new_sim.scenario_type,
        "parameters": json.loads(new_sim.parameters),
        "baseline_metrics": json.loads(new_sim.baseline_metrics),
        "simulated_metrics": json.loads(new_sim.simulated_metrics),
        "affected_tasks": json.loads(new_sim.affected_tasks),
        "assumptions": new_sim.assumptions,
        "risk_summary": new_sim.risk_summary,
        "recommendations_json": recommendations_payload,
        "is_applied": new_sim.is_applied,
        "created_at": new_sim.created_at,
        "creator": current_user,
    }


@router.get("/history/{project_id}")
def get_simulation_history(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if project and (project.is_sandbox or project.is_practice) and project.created_by_id != current_user.id and project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox access")

    sims = db.query(Simulation).filter(
        Simulation.project_id == project_id
    ).order_by(Simulation.created_at.desc()).all()

    out = []
    for s in sims:
        rec_json = {}
        try:
            rec_json = json.loads(s.recommendations_json) if s.recommendations_json else {}
        except Exception:
            rec_json = {}
        out.append({
            "id": s.id,
            "project_id": s.project_id,
            "created_by_id": s.created_by_id,
            "name": s.name,
            "scenario_type": s.scenario_type,
            "parameters": json.loads(s.parameters),
            "baseline_metrics": json.loads(s.baseline_metrics),
            "simulated_metrics": json.loads(s.simulated_metrics),
            "affected_tasks": json.loads(s.affected_tasks),
            "assumptions": s.assumptions,
            "risk_summary": s.risk_summary,
            "recommendations_json": rec_json,
            "is_applied": s.is_applied,
            "created_at": s.created_at,
            "creator": s.creator,
        })
    return out


@router.post("/{simulation_id}/apply")
def apply_simulation(
    simulation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Only applies real changes AFTER explicit user/manager confirmation.
    """
    sim = db.query(Simulation).filter(Simulation.id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    if (sim.project.is_sandbox or sim.project.is_practice) and sim.project.created_by_id != current_user.id and sim.project.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized sandbox modification")

    params = json.loads(sim.parameters)

    if sim.scenario_type == "TASK_DELAY":
        tid = params.get("task_id")
        add_h = float(params.get("additional_hours", 0.0))
        task = db.query(Task).filter(Task.id == tid).first()
        if task:
            task.estimated_hours = (task.estimated_hours or 4.0) + add_h
            task.updated_at = datetime.utcnow()

    elif sim.scenario_type == "DEADLINE_CHANGE":
        new_dl = params.get("new_deadline")
        if new_dl:
            sim.project.target_end_date = datetime.fromisoformat(new_dl.replace("Z", "+00:00"))
        elif params.get("days_reduced"):
            base_end = sim.project.target_end_date or (datetime.utcnow() + timedelta(days=30))
            sim.project.target_end_date = base_end - timedelta(days=int(params.get("days_reduced", 7)))

    elif sim.scenario_type == "TECH_STACK_CHANGE":
        to_tech = params.get("to_tech")
        if to_tech:
            existing_stack = sim.project.tech_stack or ""
            sim.project.tech_stack = f"{existing_stack} -> Migrating to {to_tech}".strip()

    sim.is_applied = True
    log = ActivityLog(
        project_id=sim.project_id,
        user_id=current_user.id,
        action="applied_simulation",
        entity_type="simulation",
        entity_id=sim.id,
        details=f"Applied approved hypothetical scenario '{sim.name}' to project."
    )
    db.add(log)
    db.commit()
    return {"message": "Approved simulation changes applied cleanly."}
