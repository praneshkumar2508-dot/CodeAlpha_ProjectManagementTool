from typing import List, Dict, Set, Tuple, Optional
from datetime import datetime, timedelta

def detect_cycle(nodes: List[int], edges: List[Tuple[int, int]]) -> bool:
    """
    Detects if there is a cycle in the task dependency directed graph.
    edges is a list of (task_id, depends_on_task_id), meaning depends_on_task_id -> task_id.
    """
    adj = {node: [] for node in nodes}
    for dependent, prerequisite in edges:
        if prerequisite in adj:
            adj[prerequisite].append(dependent)
    
    visited = {} # 0: unvisited, 1: visiting, 2: visited
    for node in nodes:
        visited[node] = 0

    def dfs(u: int) -> bool:
        visited[u] = 1 # visiting
        for v in adj.get(u, []):
            if visited.get(v, 0) == 1:
                return True # cycle detected
            if visited.get(v, 0) == 0:
                if dfs(v):
                    return True
        visited[u] = 2 # visited
        return False

    for node in nodes:
        if visited[node] == 0:
            if dfs(node):
                return True
    return False

def calculate_schedule(
    tasks: List[dict],
    dependencies: List[dict],
    start_date: datetime,
    work_hours_per_day: float = 8.0
) -> dict:
    """
    Deterministic Critical Path Method (CPM) calculation.
    tasks: list of dicts with id, estimated_hours, status, assignee_id, etc.
    dependencies: list of dicts with task_id (dependent), depends_on_task_id (prereq)
    """
    task_map = {t["id"]: t for t in tasks}
    node_ids = list(task_map.keys())
    
    # Predecessors and Successors
    preds: Dict[int, List[int]] = {tid: [] for tid in node_ids}
    succs: Dict[int, List[int]] = {tid: [] for tid in node_ids}
    
    for dep in dependencies:
        tid = dep["task_id"]
        prereq = dep["depends_on_task_id"]
        if tid in task_map and prereq in task_map:
            preds[tid].append(prereq)
            succs[prereq].append(tid)

    # Topological sort (Kahn's algorithm)
    in_degree = {tid: len(preds[tid]) for tid in node_ids}
    queue = [tid for tid in node_ids if in_degree[tid] == 0]
    topo_order = []

    while queue:
        u = queue.pop(0)
        topo_order.append(u)
        for v in succs[u]:
            in_degree[v] -= 1
            if in_degree[v] == 0:
                queue.append(v)

    # Durations in days
    durations = {}
    for tid in node_ids:
        hours = task_map[tid].get("estimated_hours", 4.0) or 4.0
        durations[tid] = max(0.5, hours / work_hours_per_day)

    # Forward pass: Early Start (ES) and Early Finish (EF)
    es = {tid: 0.0 for tid in node_ids}
    ef = {tid: durations[tid] for tid in node_ids}

    for u in topo_order:
        if preds[u]:
            es[u] = max(ef[p] for p in preds[u])
            ef[u] = es[u] + durations[u]
        else:
            es[u] = 0.0
            ef[u] = durations[u]

    project_duration_days = max(ef.values()) if ef else 0.0
    projected_end_date = start_date + timedelta(days=int(project_duration_days + 0.99))

    # Backward pass: Late Start (LS) and Late Finish (LF)
    lf = {tid: project_duration_days for tid in node_ids}
    ls = {tid: project_duration_days - durations[tid] for tid in node_ids}

    for u in reversed(topo_order):
        if succs[u]:
            lf[u] = min(ls[s] for s in succs[u])
            ls[u] = lf[u] - durations[u]
        else:
            lf[u] = project_duration_days
            ls[u] = lf[u] - durations[u]

    # Slack and Critical Path identification
    critical_path = []
    task_schedule_details = {}

    for tid in node_ids:
        slack = round(ls[tid] - es[tid], 2)
        is_critical = abs(slack) < 0.01
        if is_critical:
            critical_path.append(tid)

        task_start = start_date + timedelta(days=int(es[tid]))
        task_end = start_date + timedelta(days=int(ef[tid] + 0.99))

        task_schedule_details[tid] = {
            "early_start_day": round(es[tid], 1),
            "early_finish_day": round(ef[tid], 1),
            "late_start_day": round(ls[tid], 1),
            "late_finish_day": round(lf[tid], 1),
            "slack_days": max(0.0, slack),
            "is_critical": is_critical,
            "projected_start": task_start.isoformat(),
            "projected_end": task_end.isoformat(),
        }

    return {
        "project_duration_days": round(project_duration_days, 1),
        "start_date": start_date.isoformat(),
        "projected_end_date": projected_end_date.isoformat(),
        "critical_path_task_ids": critical_path,
        "tasks_schedule": task_schedule_details,
    }

def run_what_if_simulation(
    original_tasks: List[dict],
    original_dependencies: List[dict],
    project_start_date: datetime,
    project_target_end_date: Optional[datetime],
    scenario_type: str,
    parameters: dict,
    members: Optional[List[dict]] = None,
    project_context: Optional[dict] = None
) -> dict:
    """
    Simulates hypothetical scenarios deterministically without mutating original database state.
    Supported Scenarios:
    - A. MEMBER_UNAVAILABLE: Backend developer or specific member leaves / becomes unavailable
    - B. MEMBER_JOINS: New developer joins the project
    - C. DEADLINE_CHANGE: Project deadline is reduced or modified
    - D. TASK_DELAY: Important task experiences scope/hours delay
    - E. TECH_STACK_CHANGE: Core technology stack shifts (e.g. FastAPI -> Node.js or PostgreSQL -> MongoDB)
    - DEPENDENCY_DELAY / ADD_TASKS: Legacy compatible scenarios
    """
    members = members or []
    project_context = project_context or {}
    member_map = {m.get("user_id"): m for m in members if m.get("user_id") is not None}

    # 1. Baseline calculation
    baseline = calculate_schedule(original_tasks, original_dependencies, project_start_date)

    # 2. Clone tasks and dependencies for simulation
    sim_tasks = [dict(t) for t in original_tasks]
    sim_dependencies = [dict(d) for d in original_dependencies]

    affected_task_ids: List[int] = []
    affected_members: List[dict] = []
    assumptions: List[str] = []
    scenario_description = ""
    potential_risks: List[str] = []
    recommended_actions: List[str] = []
    alternative_solutions: List[str] = []
    workload_impact_summary = ""

    if scenario_type == "TASK_DELAY":
        target_tid = parameters.get("task_id")
        if not target_tid and sim_tasks:
            target_tid = sim_tasks[0]["id"]
        add_hours = float(parameters.get("additional_hours", 16.0))
        target_task = next((t for t in sim_tasks if t["id"] == target_tid), None)
        t_title = target_task.get("title", f"Task #{target_tid}") if target_task else f"Task #{target_tid}"
        scenario_description = f"Important task '{t_title}' is delayed by +{add_hours} estimated hours due to technical blockers or scope expansion."

        for t in sim_tasks:
            if t["id"] == target_tid:
                t["estimated_hours"] = (t.get("estimated_hours", 4.0) or 4.0) + add_hours
                affected_task_ids.append(target_tid)
                assumptions.append(f"Task '{t.get('title')}' takes {add_hours} hours longer than initially estimated.")
                aid = t.get("assignee_id")
                if aid and aid in member_map:
                    m = member_map[aid]
                    affected_members.append({
                        "user_id": aid,
                        "full_name": m.get("full_name", "Member"),
                        "role": m.get("project_role", "Contributor"),
                        "impact_note": f"Primary owner absorbs +{add_hours}h effort overrun on critical path.",
                        "workload_delta": f"+{round(add_hours / 40 * 100)}%"
                    })
                break

        workload_impact_summary = f"Assignee workload on '{t_title}' rises by +{add_hours}h ({round(add_hours/40*100)}% weekly sprint capacity)."
        potential_risks = [
            f"Cascading schedule slippage on downstream tasks depending on '{t_title}'.",
            "Overtime burnout risk for assigned owner if scope is not split."
        ]
        recommended_actions = [
            f"Pair-program or split '{t_title}' into smaller parallel subtasks.",
            "Re-prioritize non-critical TODO items out of the active sprint."
        ]
        alternative_solutions = [
            "Descoping optional edge features into Phase 2 release.",
            "Shifting 1 auxiliary member temporarily to clear blockers."
        ]

    elif scenario_type == "MEMBER_UNAVAILABLE":
        user_id = parameters.get("user_id")
        # If no user_id specified, look for a backend developer or first contributor
        if not user_id and members:
            backend_m = next((m for m in members if "backend" in (m.get("project_role") or "").lower()), None)
            chosen_m = backend_m or members[-1]
            user_id = chosen_m.get("user_id")
        factor = float(parameters.get("productivity_factor", 0.0))  # 0.0 => leaves completely
        leaving = factor <= 0.15
        m_info = member_map.get(user_id, {"full_name": f"Member #{user_id}", "project_role": "Backend Developer"})
        m_name = m_info.get("full_name", f"Member #{user_id}")
        m_role = m_info.get("project_role", "Developer")

        if leaving:
            scenario_description = f"{m_name} ({m_role}) leaves the Campus Connect AI project mid-sprint."
            assumptions.append(f"{m_name} ({m_role}) departs; uncompleted tasks require handover (+40% knowledge transfer overhead).")
            eff_multiplier = 1.45
        else:
            scenario_description = f"{m_name} ({m_role}) drops to {int(factor*100)}% availability."
            assumptions.append(f"Team member #{user_id} has reduced availability (productivity factor: {factor}x).")
            eff_multiplier = 1.0 / max(0.1, factor)

        reassigned_hours = 0.0
        for t in sim_tasks:
            if t.get("assignee_id") == user_id and t.get("status") != "COMPLETED":
                old_h = t.get("estimated_hours", 4.0) or 4.0
                t["estimated_hours"] = round(old_h * eff_multiplier, 1)
                reassigned_hours += old_h
                affected_task_ids.append(t["id"])

        affected_members.append({
            "user_id": user_id,
            "full_name": m_name,
            "role": m_role,
            "impact_note": "Departing owner — immediate knowledge handover and task reassignment required." if leaving else f"Reduced to {int(factor*100)}% capacity.",
            "workload_delta": "-100% capacity" if leaving else f"{int((factor-1)*100)}% capacity"
        })

        remaining = [m for m in members if m.get("user_id") != user_id]
        if remaining:
            share_h = round(reassigned_hours / len(remaining), 1)
            for rm in remaining[:2]:
                affected_members.append({
                    "user_id": rm.get("user_id"),
                    "full_name": rm.get("full_name", "Team Member"),
                    "role": rm.get("project_role", "Contributor"),
                    "impact_note": f"Must absorb ~{share_h}h of reassigned {m_role} work.",
                    "workload_delta": f"+{round(share_h / 40 * 100)}%"
                })

        workload_impact_summary = f"{len(affected_task_ids)} active task(s) ({reassigned_hours:.1f}h total) left unowned and redistributed across {max(1, len(remaining))} remaining member(s)."
        potential_risks = [
            f"Loss of tacit architectural context owned by {m_name} ({m_role}).",
            "Overloading remaining team members beyond 85% capacity threshold.",
            "Unresolved dependency delays on downstream integration tasks."
        ]
        recommended_actions = [
            f"Generate a Member Transition Report immediately for {m_name} in Project Memory Vault.",
            "Run Hybrid Team Formation to source a replacement engineer with matching skills.",
            "Rebalance pending tasks across remaining contributors."
        ]
        alternative_solutions = [
            "Onboard a short-term contractor from Team Formation External Candidates pool.",
            "Temporarily freeze non-critical backlog items during replacement ramp-up."
        ]

    elif scenario_type == "MEMBER_JOINS":
        new_role = parameters.get("role", "Backend Developer")
        hours_per_week = float(parameters.get("availability_hours", 32.0))
        ramp_days = float(parameters.get("onboarding_days", 2.0))
        scenario_description = f"A new {new_role} ({hours_per_week}h/week) joins Campus Connect AI to accelerate delivery."
        assumptions.append(f"Added 1 new {new_role} contributing {hours_per_week}h/wk after a {ramp_days}-day onboarding ramp-up.")

        pending = [t for t in sim_tasks if t.get("status") in ("TODO", "IN_PROGRESS", "BLOCKED")]
        # Speedup up to 3 largest pending tasks via parallelization
        pending_sorted = sorted(pending, key=lambda x: x.get("estimated_hours", 4.0) or 4.0, reverse=True)
        saved_hours = 0.0
        for t in pending_sorted[:3]:
            old_h = t.get("estimated_hours", 4.0) or 4.0
            new_h = max(2.0, round(old_h * 0.68, 1))
            saved_hours += (old_h - new_h)
            t["estimated_hours"] = new_h
            affected_task_ids.append(t["id"])

        affected_members.append({
            "user_id": None,
            "full_name": f"Incoming {new_role}",
            "role": new_role,
            "impact_note": f"Takes over {len(affected_task_ids)} high-effort task(s) after initial {ramp_days}-day onboarding.",
            "workload_delta": f"+{int(hours_per_week)}h/wk capacity"
        })
        for m in members[:2]:
            affected_members.append({
                "user_id": m.get("user_id"),
                "full_name": m.get("full_name", "Team Member"),
                "role": m.get("project_role", "Lead"),
                "impact_note": f"Mentors new {new_role} briefly (~4h) then sees workload relief.",
                "workload_delta": "-20% overload pressure"
            })

        workload_impact_summary = f"Net team capacity increases by +{hours_per_week:.0f}h/week, saving ~{saved_hours:.1f}h across top bottleneck tasks."
        potential_risks = [
            f"Initial {ramp_days}-day onboarding tax on Team Leader for architecture walkthrough.",
            "Potential merge conflicts or style divergence without Decision Center guardrails."
        ]
        recommended_actions = [
            "Generate a New Member Onboarding Report from Project Memory Vault.",
            "Assign clear module ownership and isolated feature tasks in Kanban."
        ]
        alternative_solutions = [
            "Start the new developer on well-scoped TODO tasks to eliminate onboarding lag.",
            "Pair the newcomer with an existing contributor for initial PR reviews."
        ]

    elif scenario_type == "DEADLINE_CHANGE":
        days_reduced = int(parameters.get("days_reduced", 10))
        new_deadline_str = parameters.get("new_deadline")
        if new_deadline_str:
            assumptions.append(f"Target project deadline is tightened to {new_deadline_str[:10]}.")
            try:
                custom_target = datetime.fromisoformat(new_deadline_str.replace("Z", "+00:00")).replace(tzinfo=None)
            except Exception:
                custom_target = (project_target_end_date or project_start_date + timedelta(days=30)) - timedelta(days=days_reduced)
        else:
            base_target = project_target_end_date or (project_start_date + timedelta(days=30))
            custom_target = base_target - timedelta(days=days_reduced)
            assumptions.append(f"Project target deadline reduced by {days_reduced} days (new target: {custom_target.strftime('%Y-%m-%d')}).")

        project_target_end_date = custom_target
        scenario_description = f"Project delivery deadline is compressed to {custom_target.strftime('%Y-%m-%d')} (accelerated schedule target)."

        # Flag all incomplete tasks as affected by tightened buffer
        for t in sim_tasks:
            if t.get("status") != "COMPLETED":
                affected_task_ids.append(t["id"])
        for m in members:
            affected_members.append({
                "user_id": m.get("user_id"),
                "full_name": m.get("full_name", "Team Member"),
                "role": m.get("project_role", "Contributor"),
                "impact_note": "Required sprint velocity increases to meet tighter deadline.",
                "workload_delta": "+25% velocity demand"
            })

        workload_impact_summary = f"{len(affected_task_ids)} pending task(s) must fit within compressed timeline, demanding ~25% higher parallel throughput."
        potential_risks = [
            "Elevated defect rate and skipped QA reviews under schedule compression.",
            "Critical path slack drops near zero, leaving zero buffer for blockers."
        ]
        recommended_actions = [
            "Defer LOW-priority tasks to a post-launch maintenance sprint.",
            "Run critical path tasks concurrently by adding support from Team Formation."
        ]
        alternative_solutions = [
            "Deliver an MVP Core Milestone by the reduced deadline and ship secondary polish in v1.1.",
            "Add an additional contributor via Hybrid Team Formation."
        ]

    elif scenario_type == "TECH_STACK_CHANGE":
        from_tech = parameters.get("from_tech", "FastAPI")
        to_tech = parameters.get("to_tech", "Node.js / Express")
        migration_hours = float(parameters.get("migration_hours", 20.0))
        scenario_description = f"Technology stack pivots mid-project from '{from_tech}' to '{to_tech}'."
        assumptions.append(f"Migrating existing modules from {from_tech} to {to_tech} adds ~{migration_hours}h refactoring & QA effort.")

        # Apply migration effort across backend/architecture/in-progress tasks
        candidates_to_hit = [t for t in sim_tasks if t.get("status") != "COMPLETED"]
        if not candidates_to_hit:
            candidates_to_hit = sim_tasks
        per_task_add = round(migration_hours / max(1, min(3, len(candidates_to_hit))), 1)
        for t in candidates_to_hit[:3]:
            t["estimated_hours"] = (t.get("estimated_hours", 4.0) or 4.0) + per_task_add
            affected_task_ids.append(t["id"])

        for m in members:
            affected_members.append({
                "user_id": m.get("user_id"),
                "full_name": m.get("full_name", "Team Member"),
                "role": m.get("project_role", "Contributor"),
                "impact_note": f"Requires tooling migration, refactoring, and re-verification for {to_tech}.",
                "workload_delta": "+30% rework"
            })

        workload_impact_summary = f"Adds +{migration_hours:.0f}h of cross-cutting migration, test rewrites, and CI/CD reconfiguration."
        potential_risks = [
            f"Decision Conflict risk against previously accepted {from_tech} architectural decisions.",
            "Team skill gap if existing members lack production depth in the target stack.",
            "Loss of already-completed API contract alignment."
        ]
        recommended_actions = [
            "Log a formal Decision Request in Decision Center and run Conflict Detector.",
            "Re-run Hybrid Team Formation to verify squad skill compatibility with new stack."
        ]
        alternative_solutions = [
            f"Keep {from_tech} for MVP launch and evaluate {to_tech} only for isolated microservices.",
            "Use an API gateway adapter layer instead of a full rewrite."
        ]

    elif scenario_type == "DEPENDENCY_DELAY":
        prereq = parameters.get("prereq_task_id")
        dep_id = parameters.get("dependent_task_id")
        lag_days = float(parameters.get("lag_days", 3.0))
        scenario_description = f"Prerequisite handoff between Task #{prereq} and Task #{dep_id} lags by {lag_days} days."
        assumptions.append(f"Handoff between Task #{prereq} and Task #{dep_id} experiences a {lag_days}-day lag.")
        for t in sim_tasks:
            if t["id"] == prereq:
                t["estimated_hours"] = (t.get("estimated_hours", 4.0) or 4.0) + (lag_days * 8.0)
                affected_task_ids.append(prereq)
                break
        workload_impact_summary = f"Downstream dependent tasks wait +{lag_days} days before unblocking."
        potential_risks = ["Idle downstream assignees waiting on upstream completion."]
        recommended_actions = ["Mock upstream interfaces so dependent dev work proceeds in parallel."]
        alternative_solutions = ["Decouple tasks via contract-first API mocks."]

    elif scenario_type == "ADD_TASKS":
        new_tasks = parameters.get("new_tasks", [])
        scenario_description = f"Adds {len(new_tasks)} new scope expansion task(s) to current sprint."
        next_id = max([t["id"] for t in sim_tasks], default=1000) + 1
        for nt in new_tasks:
            fake_id = next_id
            next_id += 1
            sim_tasks.append({
                "id": fake_id,
                "title": nt.get("title", "Simulated Task"),
                "estimated_hours": float(nt.get("estimated_hours", 8.0)),
                "status": "TODO",
                "assignee_id": nt.get("assignee_id"),
            })
            affected_task_ids.append(fake_id)
            if nt.get("depends_on_id"):
                sim_dependencies.append({
                    "task_id": fake_id,
                    "depends_on_task_id": nt.get("depends_on_id"),
                    "dependency_type": "FINISH_TO_START"
                })
        assumptions.append(f"Added {len(new_tasks)} hypothetical scope expansion tasks.")
        workload_impact_summary = f"Increases backlog by {len(new_tasks)} task(s)."
        potential_risks = ["Scope creep threatens target milestone date."]
        recommended_actions = ["Re-evaluate deadline or drop equal effort from backlog."]
        alternative_solutions = ["Defer new tasks to subsequent milestone."]

    # 3. Simulated calculation
    simulated = calculate_schedule(sim_tasks, sim_dependencies, project_start_date)

    # 4. Compare and detect secondary affected tasks
    base_sched = baseline.get("tasks_schedule", {})
    sim_sched = simulated.get("tasks_schedule", {})

    for tid, s_details in sim_sched.items():
        if tid in base_sched:
            b_details = base_sched[tid]
            if s_details["early_finish_day"] > b_details["early_finish_day"]:
                if tid not in affected_task_ids:
                    affected_task_ids.append(tid)

    delta_days = round(simulated["project_duration_days"] - baseline["project_duration_days"], 1)

    deadline_risk = "SAFE"
    if project_target_end_date:
        proj_end = datetime.fromisoformat(simulated["projected_end_date"])
        target_naive = project_target_end_date.replace(tzinfo=None) if getattr(project_target_end_date, "tzinfo", None) else project_target_end_date
        if proj_end > target_naive:
            overdue_by = (proj_end - target_naive).days
            deadline_risk = f"CRITICAL_OVERDUE (By {overdue_by} days)"
        elif (target_naive - proj_end).days < 3:
            deadline_risk = "WARNING_TIGHT_BUFFER"

    # Build detailed affected tasks list from real tasks
    orig_map = {t["id"]: t for t in original_tasks}
    sim_map = {t["id"]: t for t in sim_tasks}
    affected_tasks_details = []
    for tid in affected_task_ids:
        ot = orig_map.get(tid, {})
        st = sim_map.get(tid, ot)
        aid = st.get("assignee_id")
        assignee_name = member_map.get(aid, {}).get("full_name", "Unassigned") if aid else "Unassigned"
        affected_tasks_details.append({
            "id": tid,
            "title": st.get("title", f"Task #{tid}"),
            "status": st.get("status", "TODO"),
            "priority": st.get("priority", "MEDIUM"),
            "assignee_name": assignee_name,
            "hours_before": ot.get("estimated_hours", 0.0),
            "hours_after": st.get("estimated_hours", 0.0),
        })

    return {
        "scenario_type": scenario_type,
        "scenario_description": scenario_description or f"Simulated scenario: {scenario_type}",
        "parameters": parameters,
        "assumptions": "; ".join(assumptions),
        "baseline_duration_days": baseline["project_duration_days"],
        "simulated_duration_days": simulated["project_duration_days"],
        "delta_days": delta_days,
        "baseline_end_date": baseline["projected_end_date"],
        "simulated_end_date": simulated["projected_end_date"],
        "deadline_risk": deadline_risk,
        "critical_path_baseline": baseline["critical_path_task_ids"],
        "critical_path_simulated": simulated["critical_path_task_ids"],
        "affected_task_ids": affected_task_ids,
        "affected_tasks_details": affected_tasks_details,
        "affected_members": affected_members,
        "timeline_impact": {
            "baseline_days": baseline["project_duration_days"],
            "simulated_days": simulated["project_duration_days"],
            "delta_days": delta_days,
            "baseline_end_date": baseline["projected_end_date"],
            "simulated_end_date": simulated["projected_end_date"],
            "deadline_risk": deadline_risk,
        },
        "workload_impact": workload_impact_summary or "Standard sprint capacity equilibrium maintained.",
        "potential_risks": potential_risks or ["Monitor critical path buffer weekly."],
        "recommended_actions": recommended_actions or ["Review updated timeline with project stakeholders."],
        "alternative_solutions": alternative_solutions or ["Adjust sprint scope or add temporary engineering bandwidth."],
        "tasks_schedule": simulated["tasks_schedule"],
    }

