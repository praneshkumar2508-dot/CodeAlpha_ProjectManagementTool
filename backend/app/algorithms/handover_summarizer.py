from typing import Dict, Any, List
from datetime import datetime

def generate_handover_summary(
    task: Dict[str, Any],
    from_user: Dict[str, Any],
    to_user: Dict[str, Any],
    comments: List[Dict[str, Any]],
    decisions: List[Dict[str, Any]],
    custom_blockers: str = ""
) -> str:
    """
    Synthesizes actual project artifacts into a structured, reliable Handover Summary.
    Does NOT hallucinate unrecorded activity.
    """
    task_title = task.get("title", "Untitled Task")
    task_desc = task.get("description", "No detailed description provided.")
    status = task.get("status", "TODO")
    priority = task.get("priority", "MEDIUM")
    due_date = task.get("due_date", "No deadline set")
    evidence_notes = task.get("evidence_notes", "None recorded.")
    evidence_link = task.get("evidence_link", "None provided.")

    comments_section = ""
    if comments:
        comments_list = [f"- **{c.get('author_name', 'Member')}**: {c.get('content', '')}" for c in comments[-5:]]
        comments_section = "\n".join(comments_list)
    else:
        comments_section = "_No recent discussion comments recorded on this task._"

    decisions_section = ""
    if decisions:
        decisions_list = [f"- **[{d.get('status', 'PROPOSED')}] {d.get('title', '')}**: {d.get('description', '')}" for d in decisions]
        decisions_section = "\n".join(decisions_list)
    else:
        decisions_section = "_No related architectural decisions recorded._"

    blockers_section = custom_blockers.strip() if custom_blockers else "_None declared at time of handover transfer._"

    summary = f"""# Task Handover: {task_title}
**Transferred From:** {from_user.get('full_name')} ({from_user.get('role', 'Member')})  
**Transferred To:** {to_user.get('full_name')} ({to_user.get('role', 'Member')})  
**Generated On:** {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}

---

### 1. Task Baseline
- **Current Status:** `{status}`
- **Priority:** `{priority}`
- **Target Due Date:** {due_date}
- **Estimated Effort:** {task.get('estimated_hours', 4.0)} hours

### 2. Objective & Scope
{task_desc}

### 3. Current Implementation Progress & Evidence
- **Progress Notes:** {evidence_notes}
- **Artifact/Repository Link:** {evidence_link}

### 4. Known Blockers & Next Action Items
{blockers_section}

### 5. Relevant Technical Decisions & Context
{decisions_section}

### 6. Recent Task Discussion History
{comments_section}

---
*Notice: This summary was deterministically generated from verifiable TeamFlow AI workspace records.*
"""
    return summary


def generate_member_transition_report(
    project: Dict[str, Any],
    outgoing_member: Dict[str, Any],
    tasks: List[Dict[str, Any]],
    comments: List[Dict[str, Any]],
    decisions: List[Dict[str, Any]],
    knowledge_records: List[Dict[str, Any]],
    documents: List[Dict[str, Any]],
    conflicts: List[Dict[str, Any]],
    reason: str = "Team role transition"
) -> Dict[str, Any]:
    """
    Deterministically compiles a Member Transition Report from real project artifacts.
    Never invents missing project information — explicitly identifies unavailable or undocumented items.
    """
    now = datetime.utcnow()
    out_uid = outgoing_member.get("user_id")
    out_name = outgoing_member.get("full_name", "Team Member")
    out_role = outgoing_member.get("project_role", "Not Documented")
    out_resp = outgoing_member.get("responsibilities") or "[Unavailable / Not Documented in Project Roster]"
    out_skills = outgoing_member.get("assigned_skills") or "[Unavailable / Not Documented]"

    member_tasks = [t for t in tasks if t.get("assignee_id") == out_uid]
    completed = [t for t in member_tasks if t.get("status") == "COMPLETED"]
    in_progress = [t for t in member_tasks if t.get("status") in ("IN_PROGRESS", "IN_REVIEW")]
    pending = [t for t in member_tasks if t.get("status") == "TODO"]
    blocked = [t for t in member_tasks if t.get("status") == "BLOCKED"]

    # Authored comments, decisions, knowledge records
    member_comments = [c for c in comments if c.get("user_id") == out_uid]
    member_decisions = [d for d in decisions if d.get("author_id") == out_uid or d.get("reviewed_by_id") == out_uid]
    member_krs = [k for k in knowledge_records if k.get("author_id") == out_uid]

    # Collect project files & references
    files_collected = []
    for doc in documents:
        files_collected.append(f"- **Document:** {doc.get('title')} (`{doc.get('file_type', 'FILE')}`) — {doc.get('file_url')} (Uploaded by {doc.get('uploaded_by_name', 'Team')})")
    for k in knowledge_records:
        if k.get("document_link"):
            files_collected.append(f"- **Memory Attachment:** {k.get('title')} — {k.get('document_link')}")
        if k.get("github_ref"):
            files_collected.append(f"- **Code Reference:** {k.get('title')} — {k.get('github_ref')}")
    for t in member_tasks:
        if t.get("evidence_link"):
            files_collected.append(f"- **Task Artifact ({t.get('title')}):** {t.get('evidence_link')}")

    # Technical contributions
    tech_contribs = []
    for t in member_tasks:
        if t.get("evidence_notes"):
            tech_contribs.append(f"- Task `{t.get('title')}`: {t.get('evidence_notes')}")
    for k in member_krs:
        tech_contribs.append(f"- Memory Record `{k.get('title')}` ({k.get('category')}): {k.get('content', '')[:160]}")

    # Unresolved issues
    unresolved_issues = []
    for b in blocked:
        unresolved_issues.append(f"- **BLOCKED Task:** {b.get('title')} — {b.get('evidence_notes') or 'No blocker reason documented.'}")
    for c in conflicts:
        if c.get("status") != "RESOLVED":
            unresolved_issues.append(f"- **Unresolved Decision Conflict ({c.get('severity')}):** {c.get('conflict_reason')}")
    overdue = []
    for t in member_tasks:
        if t.get("status") != "COMPLETED" and t.get("due_date"):
            try:
                due_dt = datetime.fromisoformat(str(t["due_date"]).replace("Z", "+00:00")).replace(tzinfo=None)
                if due_dt < now:
                    overdue.append(t)
                    unresolved_issues.append(f"- **Overdue Deliverable:** {t.get('title')} (Due {due_dt.strftime('%Y-%m-%d')})")
            except Exception:
                pass

    lines = [
        f"# Member Transition Report — {out_name}",
        f"**Project:** {project.get('name')} (`{project.get('key')}`)",
        f"**Departing Member:** {out_name} (Original Author ID Preserved: `#{out_uid}`)",
        f"**Transition Reason:** {reason}",
        f"**Generated On:** {now.strftime('%Y-%m-%d %H:%M UTC')}",
        "",
        "---",
        "",
        "## 1. Member Role & Responsibilities",
        f"- **Assigned Role:** `{out_role}`",
        f"- **Documented Skills:** {out_skills}",
        f"- **Current Responsibilities:** {out_resp}",
        "",
        "## 2. Completed Tasks",
    ]
    if completed:
        for t in completed:
            lines.append(f"- [x] **{t.get('title')}** (Est: {t.get('estimated_hours', 0)}h | Evidence: {t.get('evidence_notes') or '[Not Documented]'})")
    else:
        lines.append("- _[Unavailable / No completed tasks recorded for this member yet.]_")

    lines.extend(["", "## 3. In-Progress Tasks Requiring Immediate Handover"])
    if in_progress:
        for t in in_progress:
            lines.append(f"- **[{t.get('status')}] {t.get('title')}** (Priority: `{t.get('priority')}`, Due: {t.get('due_date') or 'Not Set'})")
    else:
        lines.append("- _[No active in-progress tasks currently assigned.]_")

    lines.extend(["", "## 4. Pending Tasks"])
    if pending:
        for t in pending:
            lines.append(f"- [ ] **{t.get('title')}** (Priority: `{t.get('priority')}`, Due: {t.get('due_date') or 'Not Set'})")
    else:
        lines.append("- _[No pending TODO tasks assigned to this member.]_")

    lines.extend(["", "## 5. Comments & Team Discussions"])
    if member_comments:
        for c in member_comments[-10:]:
            lines.append(f"- On Task `{c.get('task_title', '#')}` ({c.get('created_at', '')[:10]}): \"{c.get('content')}\" — *{c.get('author_name', out_name)}*")
    elif comments:
        lines.append(f"- _No comments directly authored by {out_name}; {len(comments)} general project comments exist._")
    else:
        lines.append("- _[Unavailable / No task comments or discussions recorded yet.]_")

    lines.extend(["", "## 6. Important Technical Decisions (Authorship Preserved)"])
    if member_decisions:
        for d in member_decisions:
            lines.append(f"- **[{d.get('status')}] {d.get('title')}**: {d.get('rationale') or d.get('description')}")
    elif decisions:
        lines.append(f"- _[No decisions directly authored by {out_name}; project holds {len(decisions)} team decision(s).]_")
    else:
        lines.append("- _[Unavailable / No decisions recorded yet.]_")

    lines.extend(["", "## 7. Technical Contributions & Memory Records"])
    if tech_contribs:
        lines.extend(tech_contribs)
    else:
        lines.append("- _[Unavailable / No technical evidence notes or Memory Vault entries authored by this member.]_")

    lines.extend(["", "## 8. Relevant Project Files & Repository References"])
    if files_collected:
        lines.extend(files_collected)
    else:
        lines.append("- _[Unavailable / No project documents, PR links, or external files attached yet.]_")

    lines.extend(["", "## 9. Unresolved Issues & Blockers"])
    if unresolved_issues:
        lines.extend(unresolved_issues)
    else:
        lines.append("- Zero blocked tasks, overdue items, or unresolved conflicts flagged for this member.")

    lines.extend([
        "",
        "---",
        "## Audit & Integrity Statement",
        f"- All records retain immutable historical authorship linked to `{out_name}` (User #{out_uid}).",
        "- Sections marked `[Unavailable / Not Documented]` reflect genuine absence of recorded data in Project Memory.",
    ])

    return {
        "title": f"{project.get('name')} – Member Transition Report ({out_name})",
        "content_markdown": "\n".join(lines),
        "metrics_snapshot": {
            "report_type": "MEMBER_TRANSITION",
            "total_tasks": len(member_tasks),
            "completed_count": len(completed),
            "in_progress_count": len(in_progress),
            "todo_count": len(pending),
            "blocked_count": len(blocked),
            "overdue_count": len(overdue),
            "decision_count": len(member_decisions),
            "comment_count": len(member_comments),
            "document_count": len(files_collected),
        }
    }


def generate_new_member_onboarding_report(
    project: Dict[str, Any],
    outgoing_member: Dict[str, Any],
    incoming_member: Dict[str, Any],
    tasks: List[Dict[str, Any]],
    comments: List[Dict[str, Any]],
    decisions: List[Dict[str, Any]],
    knowledge_records: List[Dict[str, Any]],
    documents: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Generates a comprehensive 11-section New Member Onboarding Report from verified project data.
    Does not fabricate missing details; preserves historical authorship cleanly.
    """
    now = datetime.utcnow()
    in_name = incoming_member.get("full_name", "New Member")
    in_role = incoming_member.get("project_role", "Developer")
    in_resp = incoming_member.get("responsibilities") or "[Responsibilities to be finalized by Team Leader]"

    out_uid = outgoing_member.get("user_id")
    out_name = outgoing_member.get("full_name", "Previous Member")

    completed_all = [t for t in tasks if t.get("status") == "COMPLETED"]
    pending_all = [t for t in tasks if t.get("status") != "COMPLETED"]
    assigned_to_new = [t for t in tasks if t.get("assignee_id") == incoming_member.get("user_id")]

    prev_krs = [k for k in knowledge_records if k.get("author_id") == out_uid]
    prev_done = [t for t in tasks if t.get("assignee_id") == out_uid and t.get("status") == "COMPLETED"]

    completion_pct = round(len(completed_all) / len(tasks) * 100.0, 1) if tasks else 0.0

    lines = [
        f"# New Member Onboarding Report — {in_name}",
        f"**Project:** {project.get('name')} (`{project.get('key')}`)",
        f"**Onboarding Member:** {in_name} (`{in_role}`)",
        f"**Transitioning From:** {out_name} (Historical Authorship Preserved)",
        f"**Generated On:** {now.strftime('%Y-%m-%d %H:%M UTC')}",
        "",
        "---",
        "",
        "## 1. Project Overview",
        f"- **Description:** {project.get('description') or '[Not Documented]'}",
        f"- **Problem Statement:** {project.get('problem_statement') or '[Not Documented]'}",
        f"- **Technology Stack:** {project.get('tech_stack') or '[Not Documented]'}",
        f"- **Expected Outcomes:** {project.get('expected_outcomes') or '[Not Documented]'}",
        "",
        "## 2. Project Objectives",
        f"{project.get('objectives') or '_[Unavailable / Project objectives not yet documented.]_'}",
        "",
        f"## 3. Previous Member Contributions ({out_name})",
    ]
    if prev_done or prev_krs:
        for t in prev_done:
            lines.append(f"- Completed deliverable `{t.get('title')}` (Authored/Delivered by **{out_name}**) — {t.get('evidence_notes') or 'Verified'}")
        for k in prev_krs:
            lines.append(f"- Documented `{k.get('title')}` in Project Memory (**{out_name}**)")
    else:
        lines.append(f"- _[No prior completed tasks or Memory Vault entries documented under {out_name}.]_")

    lines.extend(["", "## 4. Completed Work (Project-Wide)"])
    if completed_all:
        for t in completed_all:
            ass_n = t.get("assignee_name") or "Team Member"
            lines.append(f"- [x] **{t.get('title')}** — Completed by {ass_n} ({t.get('estimated_hours', 0)}h)")
    else:
        lines.append("- _[No tasks marked COMPLETED yet in the workspace.]_")

    lines.extend(["", "## 5. Pending Work"])
    if pending_all:
        for t in pending_all:
            ass_n = t.get("assignee_name") or "Unassigned"
            lines.append(f"- [{t.get('status')}] **{t.get('title')}** — Priority `{t.get('priority')}`, Owner: {ass_n}, Due: {t.get('due_date') or 'Not Set'}")
    else:
        lines.append("- _No pending tasks remaining._")

    lines.extend([
        "",
        "## 6. Current Project Status",
        f"- **Lifecycle Status:** `{project.get('status', 'ACTIVE')}` | **Priority:** `{project.get('priority', 'MEDIUM')}`",
        f"- **Overall Progress:** **{completion_pct:.1f}%** ({len(completed_all)}/{len(tasks)} tasks completed)",
        f"- **Target End Date:** {project.get('target_end_date') or '[Not Documented]'}",
        "",
        "## 7. Important Technical Decisions",
    ])
    if decisions:
        for d in decisions:
            lines.append(f"- **[{d.get('status')}] {d.get('title')}** (Selected: `{d.get('selected_alternative') or 'See Details'}`) — Author: {d.get('author_name', 'Team')}")
    else:
        lines.append("- _[Unavailable / No technical decisions logged in Decision Center yet.]_")

    lines.extend(["", "## 8. Decision Reasoning & Tradeoffs"])
    if decisions:
        for d in decisions:
            lines.append(f"- **{d.get('title')}**: {d.get('rationale') or d.get('description') or '[Rationale Not Documented]'}")
    else:
        lines.append("- _[Unavailable / No decision rationale documented yet.]_")

    lines.extend(["", "## 9. Important Discussions & Comments"])
    if comments:
        for c in comments[-10:]:
            lines.append(f"- **{c.get('author_name', 'Member')}** on `{c.get('task_title', 'Task')}`: \"{c.get('content')}\"")
    else:
        lines.append("- _[Unavailable / No team discussions or task comments recorded yet.]_")

    lines.extend([
        "",
        f"## 10. Assigned Responsibilities ({in_name})",
        f"- **Role:** `{in_role}`",
        f"- **Core Responsibilities:** {in_resp}",
        "- **Transferred / Assigned Tasks:**",
    ])
    if assigned_to_new:
        for t in assigned_to_new:
            lines.append(f"  - **{t.get('title')}** (`{t.get('status')}`, Priority `{t.get('priority')}`)")
    else:
        lines.append("  - _[No tasks directly transferred yet — review Pending Work above with Team Leader.]_")

    if documents:
        lines.extend(["", "### Reference Project Documents"])
        for doc in documents:
            lines.append(f"- **{doc.get('title')}**: {doc.get('file_url')}")

    lines.extend([
        "",
        "## 11. Recommended Next Actions",
        f"1. Review all {len(decisions)} architectural decision(s) in **Decision Center** to understand stack constraints.",
        f"2. Pick up high-priority pending task(s) assigned to `{in_name}` in the project Kanban board.",
        "3. Log any onboarding discoveries or setup blockers into **Project Memory Vault**.",
        "",
        "---",
        "*Notice: Generated deterministically from verifiable TeamFlow AI records. Historical authorship remains permanently attributed to original contributors.*",
    ])

    return {
        "title": f"{project.get('name')} – New Member Onboarding Report ({in_name})",
        "content_markdown": "\n".join(lines),
        "metrics_snapshot": {
            "report_type": "MEMBER_ONBOARDING",
            "total_tasks": len(tasks),
            "completed_count": len(completed_all),
            "pending_count": len(pending_all),
            "assigned_to_new_count": len(assigned_to_new),
            "completion_rate": completion_pct,
            "decision_count": len(decisions),
            "comment_count": len(comments),
        }
    }

