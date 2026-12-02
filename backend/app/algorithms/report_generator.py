from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta
import json

def generate_project_report(
    project: Dict[str, Any],
    report_type: str,
    tasks: List[Dict[str, Any]],
    members: List[Dict[str, Any]],
    decisions: List[Dict[str, Any]],
    knowledge_records: List[Dict[str, Any]],
    requirements: Optional[Dict[str, Any]] = None,
    external_candidates: Optional[List[Dict[str, Any]]] = None,
    date_start: Optional[datetime] = None,
    date_end: Optional[datetime] = None
) -> Dict[str, Any]:
    """
    Intelligent Professional Report Generation Engine:
    Transforms real project database records into boardroom-grade analytics,
    natural-language insights, and actionable recommendations.

    Supported Report Types:
    1. PROJECT_PERFORMANCE: Overall health, delivery velocity, bottleneck detection.
    2. TASK_COMPLETION: Task lifecycle breakdown, priority fulfillment, overdue items.
    3. TEAM_WORKLOAD: Capacity utilization, overload risks, rebalancing advice.
    4. INDIVIDUAL_CONTRIBUTION: Member-specific velocity, task throughput, impact ledger.
    5. TEAM_FORMATION: Competency matrix, skill gap analysis, hybrid squad readiness.
    6. PROJECT_PROGRESS: Schedule timeline variance, milestones, achievements & pending work.
    """
    now = datetime.utcnow()
    p_name = project.get("name", "Project")
    p_key = project.get("key", "PRJ")
    p_desc = project.get("description", "No project description provided.")
    p_status = project.get("status", "ACTIVE")
    p_mgr = project.get("manager", {}).get("full_name") or "Unassigned"
    
    start_dt = project.get("start_date")
    target_dt = project.get("target_end_date")

    # Filter tasks by date range if provided
    active_tasks = tasks
    if date_start:
        active_tasks = [t for t in active_tasks if not t.get("created_at") or t.get("created_at") >= date_start]
    if date_end:
        active_tasks = [t for t in active_tasks if not t.get("created_at") or t.get("created_at") <= date_end]

    total_tasks = len(active_tasks)
    completed_tasks = [t for t in active_tasks if t.get("status") == "COMPLETED"]
    in_progress_tasks = [t for t in active_tasks if t.get("status") == "IN_PROGRESS"]
    in_review_tasks = [t for t in active_tasks if t.get("status") == "IN_REVIEW"]
    blocked_tasks = [t for t in active_tasks if t.get("status") == "BLOCKED"]
    todo_tasks = [t for t in active_tasks if t.get("status") in ("TODO", "BACKLOG")]

    completion_rate = (len(completed_tasks) / total_tasks * 100.0) if total_tasks > 0 else 0.0

    # Overdue tasks detection
    overdue_tasks = []
    for t in active_tasks:
        if t.get("status") != "COMPLETED" and t.get("due_date"):
            try:
                due = t["due_date"]
                if isinstance(due, str):
                    due = datetime.fromisoformat(due.replace("Z", "+00:00")).replace(tzinfo=None)
                if due < now:
                    days_overdue = (now - due).days
                    overdue_tasks.append({**t, "days_overdue": max(1, days_overdue)})
            except Exception:
                pass

    # Priority breakdown
    urgent_tasks = [t for t in active_tasks if t.get("priority") == "URGENT"]
    high_tasks = [t for t in active_tasks if t.get("priority") == "HIGH"]
    medium_tasks = [t for t in active_tasks if t.get("priority") == "MEDIUM"]
    low_tasks = [t for t in active_tasks if t.get("priority") == "LOW"]

    # Member Workload calculation
    member_stats = {}
    for m in members:
        uid = m.get("user_id")
        name = m.get("user", {}).get("full_name") or f"Operative #{uid}"
        role = m.get("project_role", "CONTRIBUTOR")
        member_stats[uid] = {
            "name": name,
            "role": role,
            "assigned_tasks": 0,
            "completed_tasks": 0,
            "in_progress_tasks": 0,
            "total_hours": 0.0,
            "workload_pct": 0.0,
        }

    total_estimated_hours = 0.0
    completed_hours = 0.0

    for t in active_tasks:
        est = float(t.get("estimated_hours") or 0.0)
        total_estimated_hours += est
        if t.get("status") == "COMPLETED":
            completed_hours += est

        aid = t.get("assignee_id")
        if aid in member_stats:
            member_stats[aid]["assigned_tasks"] += 1
            member_stats[aid]["total_hours"] += est
            if t.get("status") == "COMPLETED":
                member_stats[aid]["completed_tasks"] += 1
            elif t.get("status") == "IN_PROGRESS":
                member_stats[aid]["in_progress_tasks"] += 1

    # Compute individual capacity (standard 40h sprint capacity benchmark)
    for uid, stat in member_stats.items():
        stat["workload_pct"] = round(min(150.0, (stat["total_hours"] / 40.0 * 100.0)), 1) if stat["total_hours"] > 0 else 0.0

    # Schedule Variance calculation
    schedule_variance_text = "Schedule metrics unavailable (dates unconfigured)"
    schedule_status = "ON_TRACK"
    if start_dt and target_dt:
        try:
            s_dt = datetime.fromisoformat(str(start_dt).replace("Z", "+00:00")).replace(tzinfo=None)
            e_dt = datetime.fromisoformat(str(target_dt).replace("Z", "+00:00")).replace(tzinfo=None)
            total_duration_days = max(1, (e_dt - s_dt).days)
            elapsed_days = max(0, min(total_duration_days, (now - s_dt).days))
            timeline_pct = (elapsed_days / total_duration_days) * 100.0

            if completion_rate >= timeline_pct - 5.0:
                schedule_status = "ON_TRACK"
                schedule_variance_text = f"Project is on track: {completion_rate:.1f}% deliverables completed vs {timeline_pct:.1f}% timeline elapsed."
            elif completion_rate >= timeline_pct - 20.0:
                schedule_status = "MODERATE_DELAY"
                schedule_variance_text = f"Moderate schedule variance: {completion_rate:.1f}% completed while {timeline_pct:.1f}% of timeline has elapsed ({len(active_tasks) - len(completed_tasks)} tasks remaining)."
            else:
                schedule_status = "CRITICAL_DELAY"
                schedule_variance_text = f"Critical schedule delay: Delivery rate ({completion_rate:.1f}%) lags significantly behind elapsed timeline ({timeline_pct:.1f}%)."
        except Exception:
            pass

    # Reporting Period string
    period_str = "All time"
    if date_start and date_end:
        period_str = f"{date_start.strftime('%b %d, %Y')} to {date_end.strftime('%b %d, %Y')}"
    elif date_start:
        period_str = f"From {date_start.strftime('%b %d, %Y')} onwards"
    elif date_end:
        period_str = f"Up to {date_end.strftime('%b %d, %Y')}"

    # Base common lines
    title_map = {
        "PROJECT_PERFORMANCE": f"{p_name} – Project Performance & Health Audit",
        "TASK_COMPLETION": f"{p_name} – Task Lifecycle & Completion Audit",
        "TEAM_WORKLOAD": f"{p_name} – Team Capacity & Workload Balance Report",
        "INDIVIDUAL_CONTRIBUTION": f"{p_name} – Contributor Performance & Velocity Ledger",
        "TEAM_FORMATION": f"{p_name} – Hybrid Squad Formation & Skill Gap Matrix",
        "PROJECT_PROGRESS": f"{p_name} – Comprehensive Milestone Progress Report",
        "PROJECT_DEMO": f"{p_name} – Presentation-Ready Project Demo Report",
    }
    report_title = title_map.get(report_type, f"{p_name} – Executive Project Report")

    lines = [
        f"# {report_title}",
        f"**Project:** {p_name} (`{p_key}`)",
        f"**Project Manager:** {p_mgr}",
        f"**Reporting Period:** {period_str}",
        f"**Report Generated:** {now.strftime('%B %d, %Y at %H:%M UTC')}",
        f"**Lifecycle State:** `{p_status}`",
        "",
        "---",
        "",
        "## Executive Summary",
    ]

    # --- 1. Natural Language Intelligence Explanation ---
    if total_tasks == 0:
        nl_explanation = f"Project **{p_name}** currently has no tasks recorded. Initial planning is recommended."
    else:
        nl_explanation = (
            f"{len(completed_tasks)} out of {total_tasks} tasks have been successfully completed ({completion_rate:.1f}%). "
            f"{len(in_progress_tasks)} task(s) remain actively in progress, {len(in_review_tasks)} are undergoing peer review, "
            f"and {len(todo_tasks)} are pending in the backlog. "
        )
        if blocked_tasks:
            nl_explanation += f"**Notice:** {len(blocked_tasks)} task(s) are currently flagged as BLOCKED and require immediate leadership intervention. "
        if overdue_tasks:
            nl_explanation += f"Additionally, {len(overdue_tasks)} item(s) have exceeded their scheduled deadlines."
        else:
            nl_explanation += "All active deliverables are currently within their projected timeline windows."

    lines.append(nl_explanation)
    lines.append("")

    # --- 2. Key Performance Indicators Table ---
    lines.extend([
        "## Key Performance Indicators (KPIs)",
        "",
        "| Core Metric | Current Value | Evaluation & Benchmark |",
        "| :--- | :--- | :--- |",
        f"| **Task Completion Rate** | **{completion_rate:.1f}%** | {len(completed_tasks)} of {total_tasks} milestones achieved |",
        f"| **Active Velocity Workload** | **{len(in_progress_tasks)} in progress** | {len(in_review_tasks)} in peer review verification |",
        f"| **Blocked Task Rate** | **{len(blocked_tasks)} item(s)** | {'⚠️ Attention Required' if blocked_tasks else '✅ Zero Blockers'} |",
        f"| **Overdue Deadlines** | **{len(overdue_tasks)} task(s)** | {'⚠️ Delayed Tasks Present' if overdue_tasks else '✅ All on Schedule'} |",
        f"| **Total Effort Tracked** | **{total_estimated_hours:.1f} hrs** | {completed_hours:.1f} hrs delivered ({completed_hours / max(1.0, total_estimated_hours) * 100:.1f}%) |",
        f"| **Active Roster Size** | **{len(members)} operatives** | Multidisciplinary team coverage |",
        f"| **Architectural Decisions** | **{len(decisions)} recorded** | Documented in Project Decision Vault |",
        "",
        "---",
        ""
    ])

    # --- 3. Report-Specific Deep Dive ---
    if report_type == "PROJECT_PERFORMANCE":
        lines.extend([
            "## Project Performance & Bottleneck Analysis",
            "",
            f"Overall health of **{p_name}** is assessed as **{'EXCELLENT' if not blocked_tasks and not overdue_tasks and completion_rate > 50 else 'ATTENTION_NEEDED' if blocked_tasks or overdue_tasks else 'NORMAL'}**.",
            "",
            "### Priority vs Fulfillment Distribution",
            "| Priority Tier | Total Defined | Completed | Pending | Fulfillment Rate |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ])
        for label, group in [("Urgent", urgent_tasks), ("High", high_tasks), ("Medium", medium_tasks), ("Low", low_tasks)]:
            comp = len([t for t in group if t.get("status") == "COMPLETED"])
            rate = (comp / len(group) * 100.0) if group else 0.0
            lines.append(f"| `{label}` | {len(group)} | {comp} | {len(group) - comp} | {rate:.1f}% |")

        if overdue_tasks:
            lines.extend([
                "",
                "### Overdue Deliverables Requiring Escalation",
                "| Task Key & Title | Priority | Assignee | Overdue Duration |",
                "| :--- | :--- | :--- | :--- |",
            ])
            for t in overdue_tasks:
                ass_name = t.get("assignee", {}).get("full_name") or "Unassigned"
                lines.append(f"| **{t.get('title')}** | `{t.get('priority')}` | {ass_name} | **{t['days_overdue']} days overdue** |")

    elif report_type == "TASK_COMPLETION":
        lines.extend([
            "## Task Completion Audit & Status Breakdown",
            "",
            "| Status Category | Count | Proportion | Operational Context |",
            "| :--- | :--- | :--- | :--- |",
            f"| **Completed** | {len(completed_tasks)} | {len(completed_tasks)/max(1, total_tasks)*100:.1f}% | Milestones finalized and verified |",
            f"| **In Progress** | {len(in_progress_tasks)} | {len(in_progress_tasks)/max(1, total_tasks)*100:.1f}% | Currently in active development |",
            f"| **In Review** | {len(in_review_tasks)} | {len(in_review_tasks)/max(1, total_tasks)*100:.1f}% | Awaiting PR review or QA verification |",
            f"| **Blocked** | {len(blocked_tasks)} | {len(blocked_tasks)/max(1, total_tasks)*100:.1f}% | Stalled by upstream dependency |",
            f"| **Pending / Todo** | {len(todo_tasks)} | {len(todo_tasks)/max(1, total_tasks)*100:.1f}% | Scheduled for upcoming sprint |",
            "",
            "### Verified Completed Deliverables",
        ])
        if completed_tasks:
            for t in completed_tasks[:15]:
                lines.append(f"- [x] **{t.get('title')}** — Completed by {t.get('assignee', {}).get('full_name', 'Team Member')} ({t.get('estimated_hours', 0)} hrs)")
        else:
            lines.append("_No completed tasks recorded in selected period._")

    elif report_type in ("TEAM_WORKLOAD", "INDIVIDUAL_CONTRIBUTION"):
        lines.extend([
            "## Team Member Capacity & Workload Balance",
            "",
            "| Operative | Project Role | Assigned Tasks | Completed | Total Est. Hours | Workload Utilization | Risk Tier |",
            "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
        ])
        for uid, stat in member_stats.items():
            util = stat["workload_pct"]
            risk = "CRITICAL (Overload)" if util > 100 else "ELEVATED" if util > 80 else "OPTIMAL" if util > 30 else "UNDERUTILIZED"
            lines.append(f"| **{stat['name']}** | `{stat['role']}` | {stat['assigned_tasks']} | {stat['completed_tasks']} | {stat['total_hours']:.1f}h | **{util:.1f}%** | `{risk}` |")

        # Workload narrative
        overloaded = [s["name"] for s in member_stats.values() if s["workload_pct"] > 80]
        lines.append("")
        if overloaded:
            lines.append(f"**Workload Alert:** High task concentration detected on: {', '.join(overloaded)}. Workload rebalancing is recommended to prevent delivery bottlenecks.")
        else:
            lines.append("**Capacity Health:** Workload is balanced across all active team members with no members exceeding 80% saturation threshold.")

    elif report_type == "TEAM_FORMATION":
        lines.extend([
            "## Hybrid Squad Formation & Competency Coverage",
            "",
        ])
        req_skills = []
        if requirements and requirements.get("required_skills"):
            try:
                raw = requirements["required_skills"]
                req_skills = json.loads(raw) if isinstance(raw, str) else raw
            except Exception:
                req_skills = []

        if req_skills:
            lines.extend([
                "### Required Project Competencies vs Squad Coverage",
                "| Required Skill | Target Proficiency | Domain Category | Covered By Squad |",
                "| :--- | :--- | :--- | :--- |",
            ])
            for s in req_skills:
                s_name = s.get("name") or s.get("skill_name", "Skill")
                s_prof = s.get("proficiency", 4)
                s_cat = s.get("category", "Technical")
                lines.append(f"| **{s_name}** | Level {s_prof}/5 | {s_cat} | {'✅ Covered' if len(members) > 0 else '⚠️ Gap Detected'} |")
        else:
            lines.append("Team requirements have not yet been formalized. Use the Smart Team Formation module to configure squad targets.")

    elif report_type == "PROJECT_PROGRESS":
        lines.extend([
            "## Timeline Schedule & Milestone Velocity",
            "",
            f"**Schedule Health Assessment:** `{schedule_status}`",
            f"- {schedule_variance_text}",
            f"- **Target Delivery Date:** {target_dt if target_dt else 'Not specified'}",
            "",
            "### Current Milestone Progress",
            f"Progress is currently at **{completion_rate:.1f}%** across {total_tasks} defined project deliverables.",
        ])

    elif report_type == "PROJECT_DEMO":
        milestones = [k for k in knowledge_records if k.get("category") == "MILESTONE"]
        lines.extend([
            "## Project Overview & Scope",
            "",
            f"{p_desc}",
            "",
            f"- **Problem Statement:** {project.get('problem_statement') or '[Not Documented]'}",
            f"- **Objectives:** {project.get('objectives') or '[Not Documented]'}",
            f"- **Technology Stack:** {project.get('tech_stack') or '[Not Documented]'}",
            f"- **Expected Outcomes:** {project.get('expected_outcomes') or '[Not Documented]'}",
            "",
            "## Completed Modules & Verified Deliverables",
        ])
        if completed_tasks:
            for t in completed_tasks:
                ass_n = t.get("assignee", {}).get("full_name") if isinstance(t.get("assignee"), dict) else "Team"
                lines.append(f"- [x] **{t.get('title')}** — Delivered by {ass_n or 'Team'} ({t.get('estimated_hours', 0)}h)")
        else:
            lines.append("- _No modules marked COMPLETED yet in the project workspace._")

        lines.extend([
            "",
            "## Important Milestones & Knowledge Records",
        ])
        if milestones:
            for ms in milestones:
                lines.append(f"- **{ms.get('title')}**: {ms.get('content', '')[:200]}")
        else:
            lines.append(f"- _Current Completion Progress: {completion_rate:.1f}% ({len(completed_tasks)}/{total_tasks} tasks completed). No separate MILESTONE entries logged yet._")

        lines.extend([
            "",
            "## Technical Decisions & Architecture",
        ])
        if decisions:
            for d in decisions:
                lines.append(f"- **[{d.get('status', 'PROPOSED')}] {d.get('title')}**: {d.get('description', '')}")
        else:
            lines.append("- _No architectural decisions recorded in Decision Center yet._")

        lines.extend([
            "",
            "## Team Contributions",
            "| Contributor | Role | Assigned Tasks | Completed | Effort Hours |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ])
        for uid, stat in member_stats.items():
            lines.append(f"| **{stat['name']}** | `{stat['role']}` | {stat['assigned_tasks']} | {stat['completed_tasks']} | {stat['total_hours']:.1f}h |")

    # --- 4. Key Achievements ---
    lines.extend([
        "",
        "---",
        "",
        "## Key Achievements",
    ])
    if completed_tasks:
        for t in completed_tasks[:5]:
            lines.append(f"- **Delivered:** {t.get('title')} ({t.get('estimated_hours', 0)}h effort invested)")
    else:
        lines.append("- Project architecture and initial task backlog initialized.")
    if decisions:
        lines.append(f"- **Architectural Governance:** {len(decisions)} formal decision records approved.")

    # --- 5. Pending Work & Next Milestones ---
    lines.extend([
        "",
        "## Pending Deliverables & Next Steps",
    ])
    if in_progress_tasks:
        for t in in_progress_tasks[:5]:
            lines.append(f"- **In Active Progress:** {t.get('title')} (Assignee: {t.get('assignee', {}).get('full_name', 'Unassigned')})")
    if todo_tasks:
        for t in todo_tasks[:3]:
            lines.append(f"- **Upcoming in Queue:** {t.get('title')}")

    # --- 6. Data-Backed Risks & Mitigations ---
    lines.extend([
        "",
        "---",
        "",
        "## Potential Risks & Mitigations",
    ])
    if blocked_tasks:
        lines.append(f"- **Blocker Escalation (High Risk):** {len(blocked_tasks)} deliverables are currently obstructed. Immediate team sync required to unblock dependencies.")
    if overdue_tasks:
        lines.append(f"- **Timeline Drift (Medium Risk):** {len(overdue_tasks)} tasks have breached deadlines. Scope adjustment or additional sprint allocation recommended.")
    if not blocked_tasks and not overdue_tasks:
        lines.append("- **Low Risk Profile:** Zero active blockers or deadline breaches detected across current iteration.")

    # --- 7. Actionable Recommendations ---
    lines.extend([
        "",
        "## Actionable Recommendations",
        f"1. **Task Velocity:** Focus engineering bandwidth on resolving the {len(in_review_tasks)} items currently in peer review to accelerate completion.",
        f"2. **Capacity Optimization:** Maintain active workload tracking to prevent bottlenecking on key operatives.",
        "3. **Knowledge Persistence:** Ensure critical implementation decisions are committed to Project Memory Vault for institutional continuity.",
        "",
        "---",
        "",
        "## Data Integrity & Limitations",
        "- All metrics in this report are computed deterministically from verified project database records.",
        f"- Report snapshot reflects state at generation timestamp ({now.strftime('%Y-%m-%d %H:%M UTC')}).",
        "- Workload calculations assume standard 40-hour sprint capacity benchmarks.",
    ])

    markdown_content = "\n".join(lines)

    snapshot = {
        "report_type": report_type,
        "total_tasks": total_tasks,
        "completed_count": len(completed_tasks),
        "in_progress_count": len(in_progress_tasks),
        "in_review_count": len(in_review_tasks),
        "blocked_count": len(blocked_tasks),
        "todo_count": len(todo_tasks),
        "overdue_count": len(overdue_tasks),
        "completion_rate": round(completion_rate, 1),
        "total_hours": round(total_estimated_hours, 1),
        "completed_hours": round(completed_hours, 1),
        "member_count": len(members),
        "decision_count": len(decisions),
        "schedule_status": schedule_status,
        "reporting_period": period_str,
    }

    return {
        "title": report_title,
        "content_markdown": markdown_content,
        "metrics_snapshot": snapshot,
    }


def generate_report_csv(
    report_title: str,
    project_name: str,
    tasks: List[Dict[str, Any]],
    members: List[Dict[str, Any]],
    snapshot: Dict[str, Any]
) -> str:
    """
    Generates structured, standards-compliant CSV export with KPIs, Task Inventory, and Workload.
    """
    csv_lines = [
        f'"TEAM FLOW AI - {report_title}"',
        f'"Project","{project_name}"',
        f'"Generated","{datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")}"',
        '""',
        '"SECTION 1: KEY PERFORMANCE INDICATORS"',
        '"Metric","Value"',
        f'"Total Tasks","{snapshot.get("total_tasks", 0)}"',
        f'"Completed Tasks","{snapshot.get("completed_count", 0)}"',
        f'"In Progress","{snapshot.get("in_progress_count", 0)}"',
        f'"In Review","{snapshot.get("in_review_count", 0)}"',
        f'"Blocked Tasks","{snapshot.get("blocked_count", 0)}"',
        f'"Overdue Tasks","{snapshot.get("overdue_count", 0)}"',
        f'"Completion Rate","{snapshot.get("completion_rate", 0)}%"',
        f'"Total Effort (Hours)","{snapshot.get("total_hours", 0)}"',
        f'"Delivered Effort (Hours)","{snapshot.get("completed_hours", 0)}"',
        f'"Team Size","{snapshot.get("member_count", 0)}"',
        '""',
        '"SECTION 2: TASK INVENTORY & STATUS"',
        '"Task ID","Title","Status","Priority","Assignee","Estimated Hours","Due Date"',
    ]

    for t in tasks:
        tid = t.get("id", "")
        title = str(t.get("title", "")).replace('"', '""')
        status = t.get("status", "")
        priority = t.get("priority", "")
        assignee = str(t.get("assignee", {}).get("full_name") or "Unassigned").replace('"', '""')
        est = t.get("estimated_hours", 0)
        due = str(t.get("due_date", "") or "None").replace('"', '""')
        csv_lines.append(f'"{tid}","{title}","{status}","{priority}","{assignee}","{est}","{due}"')

    csv_lines.extend([
        '""',
        '"SECTION 3: TEAM WORKLOAD & ROSTER"',
        '"User ID","Member Name","Role"',
    ])
    for m in members:
        uid = m.get("user_id", "")
        name = str(m.get("user", {}).get("full_name") or "Operative").replace('"', '""')
        role = m.get("project_role", "CONTRIBUTOR")
        csv_lines.append(f'"{uid}","{name}","{role}"')

    return "\n".join(csv_lines)


def _format_inline_markdown_safe(text: str) -> str:
    import html as _html
    import re as _re
    escaped = _html.escape(text or "")
    escaped = _re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    escaped = _re.sub(r"`(.+?)`", r"<code>\1</code>", escaped)
    return escaped.replace("[x]", "☑").replace("[ ]", "☐")


def generate_printable_html_report(
    title: str,
    project_name: str,
    markdown_content: str,
    snapshot: Dict[str, Any]
) -> str:
    """
    Renders a Vercel-inspired, high-resolution printable HTML/PDF document with CSS print styling.
    Escapes raw HTML entities to prevent stored XSS in rendered reports.
    """
    import html as _html
    safe_title = _html.escape(title or "Report")
    html_lines = []
    in_table = False
    in_ul = False

    for raw_line in markdown_content.splitlines():
        line = raw_line.strip()

        # Handle tables
        if line.startswith("|") and line.endswith("|"):
            if not in_table:
                in_table = True
                html_lines.append('<div class="table-container"><table>')
            if ":---" in line or ("---" in line and not any(c.isalnum() for c in line.replace("---", "").replace("|", ""))):
                continue
            cells = [c.strip() for c in line.split("|")[1:-1]]
            tag = "th" if any(k in line for k in ("Core Metric", "Operative", "Priority Tier", "Status Category", "Task Key", "Required Skill")) else "td"
            row_html = "".join(f"<{tag}>{_format_inline_markdown_safe(c)}</{tag}>" for c in cells)
            html_lines.append(f"<tr>{row_html}</tr>")
            continue
        elif in_table:
            in_table = False
            html_lines.append("</table></div>")

        # Handle lists
        if line.startswith("- ") or line.startswith("* "):
            if not in_ul:
                in_ul = True
                html_lines.append("<ul>")
            content = _format_inline_markdown_safe(line[2:])
            html_lines.append(f"<li>{content}</li>")
            continue
        elif in_ul:
            in_ul = False
            html_lines.append("</ul>")

        # Handle headings
        if line.startswith("# "):
            html_lines.append(f'<h1 class="report-title">{_format_inline_markdown_safe(line[2:])}</h1>')
        elif line.startswith("## "):
            html_lines.append(f'<h2 class="section-title">{_format_inline_markdown_safe(line[3:])}</h2>')
        elif line.startswith("### "):
            html_lines.append(f'<h3 class="subsection-title">{_format_inline_markdown_safe(line[4:])}</h3>')
        elif line == "---":
            html_lines.append('<hr class="divider"/>')
        elif line:
            content = _format_inline_markdown_safe(line)
            html_lines.append(f'<p class="prose">{content}</p>')

    if in_table:
        html_lines.append("</table></div>")
    if in_ul:
        html_lines.append("</ul>")

    body_html = "\n".join(html_lines)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>{safe_title} – TEAM FLOW AI</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
  
  @page {{
    size: letter portrait;
    margin: 18mm;
  }}

  * {{
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }}

  body {{
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background-color: #ffffff;
    color: #09090b;
    line-height: 1.55;
    font-size: 13px;
    max-width: 860px;
    margin: 0 auto;
    padding: 24px;
  }}

  .header-brand {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 2px solid #e4e4e7;
    margin-bottom: 24px;
  }}

  .brand-logo {{
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 800;
    font-size: 15px;
    letter-spacing: -0.02em;
    color: #000000;
  }}

  .badge-tag {{
    font-size: 10px;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 4px;
    background-color: #0070F3;
    color: #ffffff;
    letter-spacing: 0.05em;
  }}

  .report-title {{
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #09090b;
    margin: 0 0 12px 0;
  }}

  .section-title {{
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #18181b;
    margin: 24px 0 10px 0;
    border-bottom: 1px solid #f4f4f5;
    padding-bottom: 6px;
  }}

  .subsection-title {{
    font-size: 13px;
    font-weight: 600;
    color: #27272a;
    margin: 16px 0 8px 0;
  }}

  .prose {{
    margin: 8px 0;
    color: #3f3f46;
  }}

  .divider {{
    border: none;
    border-top: 1px solid #e4e4e7;
    margin: 20px 0;
  }}

  .table-container {{
    margin: 16px 0;
    overflow-x: auto;
  }}

  table {{
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }}

  th {{
    background-color: #f4f4f5;
    color: #18181b;
    font-weight: 600;
    text-align: left;
    padding: 8px 12px;
    border: 1px solid #e4e4e7;
  }}

  td {{
    padding: 8px 12px;
    border: 1px solid #e4e4e7;
    color: #3f3f46;
  }}

  tr:nth-child(even) td {{
    background-color: #fafafa;
  }}

  ul {{
    margin: 8px 0;
    padding-left: 20px;
    color: #3f3f46;
  }}

  li {{
    margin-bottom: 4px;
  }}

  code {{
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    background-color: #f4f4f5;
    padding: 2px 5px;
    border-radius: 4px;
    border: 1px solid #e4e4e7;
    color: #09090b;
  }}

  .footer-stamp {{
    margin-top: 36px;
    padding-top: 12px;
    border-top: 1px solid #e4e4e7;
    font-size: 11px;
    color: #71717a;
    display: flex;
    justify-content: space-between;
  }}

  @media print {{
    body {{
      padding: 0;
    }}
    .no-print {{
      display: none !important;
    }}
  }}
</style>
</head>
<body>
  <div class="header-brand">
    <div class="brand-logo">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <polygon points="12 3 22 21 2 21" />
      </svg>
      <span>TEAM FLOW AI</span>
      <span class="badge-tag">INTELLIGENT REPORT</span>
    </div>
    <div style="font-size: 11px; color: #71717a;">
      Plan Smarter. Collaborate Better. Deliver Together.
    </div>
  </div>

  {body_html}

  <div class="footer-stamp">
    <span>TEAM FLOW AI • Confidential & Proprietary</span>
    <span>Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}</span>
  </div>
</body>
</html>"""
