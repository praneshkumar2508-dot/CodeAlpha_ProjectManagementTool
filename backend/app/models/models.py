import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Float, Table, Enum
)
from sqlalchemy.orm import relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="TEAM_MEMBER", nullable=False) # ADMIN, PROJECT_MANAGER, TEAM_MEMBER
    avatar_url = Column(String(500), nullable=True)
    bio = Column(Text, nullable=True)
    department = Column(String(100), nullable=True)
    headline = Column(String(255), nullable=True)
    github_profile = Column(String(255), nullable=True)
    linkedin_profile = Column(String(255), nullable=True)
    education = Column(Text, nullable=True)
    previous_projects = Column(Text, nullable=True)
    resume_url = Column(String(500), nullable=True)
    collaboration_preferences = Column(String(255), default="Remote, Agile sprints")
    has_seen_onboarding = Column(Boolean, default=False)
    is_sandbox = Column(Boolean, default=False)
    sandbox_owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    auth_provider = Column(String(50), default="LOCAL", nullable=False) # LOCAL, GOOGLE, HYBRID
    google_sub = Column(String(255), unique=True, index=True, nullable=True)
    email_verified = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    owned_workspaces = relationship("Workspace", back_populates="owner", cascade="all, delete-orphan")
    workspace_memberships = relationship("WorkspaceMember", back_populates="user", cascade="all, delete-orphan")
    managed_projects = relationship("Project", back_populates="manager", foreign_keys="Project.manager_id")
    project_memberships = relationship("ProjectMember", back_populates="user", cascade="all, delete-orphan")
    assigned_tasks = relationship("Task", back_populates="assignee", foreign_keys="Task.assignee_id")
    created_tasks = relationship("Task", back_populates="creator", foreign_keys="Task.creator_id")
    comments = relationship("TaskComment", back_populates="author", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    skills = relationship("UserSkill", back_populates="user", cascade="all, delete-orphan")
    knowledge_records = relationship("KnowledgeRecord", back_populates="author")
    decisions = relationship("ProjectDecision", back_populates="author", foreign_keys="ProjectDecision.author_id")
    sent_invitations = relationship("TeamInvitation", back_populates="sent_by", foreign_keys="TeamInvitation.sent_by_id")
    received_invitations = relationship("TeamInvitation", back_populates="user", foreign_keys="TeamInvitation.user_id")
    onboarding_progress = relationship("OnboardingProgress", back_populates="user", uselist=False, cascade="all, delete-orphan")
    decision_votes = relationship("DecisionVote", back_populates="user", cascade="all, delete-orphan")


class Workspace(Base):
    __tablename__ = "workspaces"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    is_practice = Column(Boolean, default=False)
    is_sandbox = Column(Boolean, default=False)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    owner = relationship("User", back_populates="owned_workspaces")
    members = relationship("WorkspaceMember", back_populates="workspace", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="workspace", cascade="all, delete-orphan")
    external_candidates = relationship("ExternalCandidate", back_populates="workspace", cascade="all, delete-orphan")


class WorkspaceMember(Base):
    __tablename__ = "workspace_members"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    role = Column(String(50), default="TEAM_MEMBER") # ADMIN, PROJECT_MANAGER, TEAM_MEMBER
    joined_at = Column(DateTime, default=datetime.datetime.utcnow)

    workspace = relationship("Workspace", back_populates="members")
    user = relationship("User", back_populates="workspace_memberships")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False)
    name = Column(String(255), nullable=False, index=True)
    key = Column(String(20), nullable=False) # e.g. "CCAI"
    description = Column(Text, nullable=True)
    problem_statement = Column(Text, nullable=True)
    objectives = Column(Text, nullable=True)
    tech_stack = Column(Text, nullable=True)
    expected_outcomes = Column(Text, nullable=True)
    budget_resources = Column(Text, nullable=True)
    status = Column(String(50), default="ACTIVE") # PLANNING, ACTIVE, ON_HOLD, COMPLETED, ARCHIVED
    priority = Column(String(50), default="MEDIUM") # LOW, MEDIUM, HIGH, URGENT
    is_practice = Column(Boolean, default=False)
    is_sandbox = Column(Boolean, default=False)
    start_date = Column(DateTime, nullable=True)
    target_end_date = Column(DateTime, nullable=True)
    manager_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    workspace = relationship("Workspace", back_populates="projects")
    manager = relationship("User", foreign_keys=[manager_id], back_populates="managed_projects")
    creator = relationship("User", foreign_keys=[created_by_id])
    members = relationship("ProjectMember", back_populates="project", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
    knowledge_records = relationship("KnowledgeRecord", back_populates="project", cascade="all, delete-orphan")
    decisions = relationship("ProjectDecision", back_populates="project", cascade="all, delete-orphan")
    decision_conflicts = relationship("DecisionConflict", back_populates="project", cascade="all, delete-orphan")
    simulations = relationship("Simulation", back_populates="project", cascade="all, delete-orphan")
    reports = relationship("GeneratedReport", back_populates="project", cascade="all, delete-orphan")
    activities = relationship("ActivityLog", back_populates="project", cascade="all, delete-orphan")
    requirements = relationship("ProjectRequirement", back_populates="project", uselist=False, cascade="all, delete-orphan")
    invitations = relationship("TeamInvitation", back_populates="project", cascade="all, delete-orphan")
    transitions = relationship("MemberTransition", back_populates="project", cascade="all, delete-orphan")
    documents = relationship("ProjectDocument", back_populates="project", cascade="all, delete-orphan")


class ProjectMember(Base):
    __tablename__ = "project_members"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    project_role = Column(String(50), default="CONTRIBUTOR") # MANAGER, LEADER, LEAD, CONTRIBUTOR, VIEWER
    responsibilities = Column(Text, nullable=True)
    assigned_skills = Column(Text, nullable=True) # JSON list or comma string
    joined_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="members")
    user = relationship("User", back_populates="project_memberships")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(50), default="TODO") # TODO, IN_PROGRESS, IN_REVIEW, COMPLETED, BLOCKED
    priority = Column(String(50), default="MEDIUM") # LOW, MEDIUM, HIGH, URGENT
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    due_date = Column(DateTime, nullable=True)
    estimated_hours = Column(Float, default=4.0)
    actual_hours = Column(Float, default=0.0)
    labels = Column(String(500), default="[]") # JSON string array of labels
    order_index = Column(Integer, default=0)
    evidence_notes = Column(Text, nullable=True)
    evidence_link = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="tasks")
    assignee = relationship("User", foreign_keys=[assignee_id], back_populates="assigned_tasks")
    creator = relationship("User", foreign_keys=[creator_id], back_populates="created_tasks")
    comments = relationship("TaskComment", back_populates="task", cascade="all, delete-orphan")
    handovers = relationship("TaskHandover", back_populates="task", cascade="all, delete-orphan")
    
    # Dependencies: tasks that depend on this task
    dependencies = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.task_id",
        back_populates="task",
        cascade="all, delete-orphan"
    )
    # Tasks this task depends upon
    prerequisites = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.depends_on_task_id",
        back_populates="prerequisite_task",
        cascade="all, delete-orphan"
    )


class TaskDependency(Base):
    __tablename__ = "task_dependencies"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False) # Dependent task
    depends_on_task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False) # Required prerequisite
    dependency_type = Column(String(50), default="FINISH_TO_START")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    task = relationship("Task", foreign_keys=[task_id], back_populates="dependencies")
    prerequisite_task = relationship("Task", foreign_keys=[depends_on_task_id], back_populates="prerequisites")


class TaskComment(Base):
    __tablename__ = "task_comments"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    is_edited = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    task = relationship("Task", back_populates="comments")
    author = relationship("User", back_populates="comments")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), nullable=False) # TASK_ASSIGNED, STATUS_CHANGED, NEW_COMMENT, MEMBER_ADDED, HANDOVER, CONFLICT, DEADLINE
    is_read = Column(Boolean, default=False)
    link_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="notifications")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(50), nullable=False) # task, project, comment, decision, memory, handover
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, nullable=True) # JSON or descriptive string
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="activities")
    user = relationship("User")


# Innovation 3: Smart Team Formation
class UserSkill(Base):
    __tablename__ = "user_skills"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    skill_name = Column(String(100), nullable=False)
    proficiency = Column(Integer, default=3) # 1 (Beginner) to 5 (Expert)
    years_experience = Column(Float, default=1.0)
    availability_hours_per_week = Column(Integer, default=20)
    current_workload = Column(Integer, default=40) # 0 - 100 percentage
    preferred_roles = Column(String(255), default="Full Stack Developer")
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="skills")


# Innovation 1: Project Memory Vault
class KnowledgeRecord(Base):
    __tablename__ = "knowledge_records"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    category = Column(String(50), default="TECHNICAL_DECISION") # TECHNICAL_DECISION, PROBLEM_SOLUTION, ARCHITECTURE_NOTE, DISCUSSION_SUMMARY, MILESTONE
    content = Column(Text, nullable=False)
    tags = Column(String(255), default="[]") # JSON string array
    document_link = Column(String(500), nullable=True)
    github_ref = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="knowledge_records")
    task = relationship("Task")
    author = relationship("User", back_populates="knowledge_records")


# Innovation 1: One-Click Task Handover
class TaskHandover(Base):
    __tablename__ = "task_handovers"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    from_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    to_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(50), default="PENDING") # PENDING, ACCEPTED, REJECTED, COMPLETED
    handover_summary = Column(Text, nullable=False) # Auto-generated and refined
    blockers_and_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    task = relationship("Task", back_populates="handovers")
    from_user = relationship("User", foreign_keys=[from_user_id])
    to_user = relationship("User", foreign_keys=[to_user_id])


# Innovation 4: Decision Conflict Detector
class ProjectDecision(Base):
    __tablename__ = "project_decisions"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), default="ARCHITECTURE") # BACKEND, FRONTEND, DATABASE, ARCHITECTURE, INFRASTRUCTURE, SECURITY, PROCESS
    status = Column(String(50), default="PROPOSED") # PROPOSED, UNDER_REVIEW, ACCEPTED, REJECTED, SUPERSEDED
    impact_area = Column(String(255), nullable=True)
    rationale = Column(Text, nullable=True)
    alternatives_json = Column(Text, default="[]") # JSON array of evaluated alternatives
    selected_alternative = Column(String(255), nullable=True)
    ai_recommendation = Column(Text, nullable=True)
    risk_analysis = Column(Text, nullable=True)
    reviewed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="decisions")
    author = relationship("User", foreign_keys=[author_id], back_populates="decisions")
    reviewer = relationship("User", foreign_keys=[reviewed_by_id])
    votes = relationship("DecisionVote", back_populates="decision", cascade="all, delete-orphan")


class DecisionVote(Base):
    __tablename__ = "decision_votes"

    id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(Integer, ForeignKey("project_decisions.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    selected_alternative = Column(String(255), nullable=True)
    vote = Column(String(50), default="APPROVE") # APPROVE, REJECT, ABSTAIN
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    decision = relationship("ProjectDecision", back_populates="votes")
    user = relationship("User", back_populates="decision_votes")


class DecisionConflict(Base):
    __tablename__ = "decision_conflicts"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    decision_a_id = Column(Integer, ForeignKey("project_decisions.id"), nullable=False)
    decision_b_id = Column(Integer, ForeignKey("project_decisions.id"), nullable=False)
    conflict_reason = Column(Text, nullable=False)
    severity = Column(String(50), default="MEDIUM") # LOW, MEDIUM, HIGH
    status = Column(String(50), default="DETECTED") # DETECTED, REVIEWING, RESOLVED, DISMISSED
    resolution_note = Column(Text, nullable=True)
    resolved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="decision_conflicts")
    decision_a = relationship("ProjectDecision", foreign_keys=[decision_a_id])
    decision_b = relationship("ProjectDecision", foreign_keys=[decision_b_id])
    resolver = relationship("User", foreign_keys=[resolved_by_id])


# Innovation 2: What-If Project Simulator
class Simulation(Base):
    __tablename__ = "simulations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(255), nullable=False)
    scenario_type = Column(String(50), nullable=False) # DEADLINE_CHANGE, MEMBER_UNAVAILABLE, TASK_DELAY, ADD_TASKS, DEPENDENCY_DELAY, OWNERSHIP_CHANGE
    parameters = Column(Text, nullable=False) # JSON string
    baseline_metrics = Column(Text, nullable=False) # JSON string
    simulated_metrics = Column(Text, nullable=False) # JSON string
    affected_tasks = Column(Text, default="[]") # JSON string
    assumptions = Column(Text, nullable=True)
    risk_summary = Column(Text, nullable=True)
    recommendations_json = Column(Text, default="{}")
    is_applied = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="simulations")
    creator = relationship("User", foreign_keys=[created_by_id])


# Innovation 5: Project Demo Generator
class GeneratedReport(Base):
    __tablename__ = "generated_reports"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    report_type = Column(String(50), nullable=False) # PROGRESS_SUMMARY, COMPLETED_TASKS, PENDING_TASKS, MEMBER_CONTRIBUTIONS, MILESTONES, EXECUTIVE_OVERVIEW
    date_range_start = Column(DateTime, nullable=True)
    date_range_end = Column(DateTime, nullable=True)
    content_markdown = Column(Text, nullable=False)
    metrics_snapshot = Column(Text, default="{}") # JSON string
    export_formats = Column(String(100), default="markdown,html")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="reports")
    author = relationship("User", foreign_keys=[author_id])


# Hybrid AI Team Formation System
class ProjectRequirement(Base):
    __tablename__ = "project_requirements"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), unique=True, nullable=False)
    required_skills = Column(Text, default="[]")  # JSON list of skill strings
    preferred_experience_level = Column(String(50), default="MID")  # JUNIOR, MID, SENIOR, LEAD
    required_team_size = Column(Integer, default=3)
    project_duration_weeks = Column(Integer, default=8)
    required_roles = Column(Text, default="[]")  # JSON list of strings
    weekly_time_commitment = Column(Integer, default=20)
    weights = Column(Text, default='{"technical_skills": 0.35, "experience": 0.20, "availability": 0.20, "previous_projects": 0.15, "collaboration": 0.10}')
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="requirements")


class ExternalCandidate(Base):
    __tablename__ = "external_candidates"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=True)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=False, index=True)
    headline = Column(String(255), nullable=True)
    source = Column(String(50), default="MANUAL")  # MANUAL, GITHUB, LINKEDIN, RESUME
    github_username = Column(String(100), nullable=True)
    linkedin_url = Column(String(500), nullable=True)
    skills = Column(Text, default="[]")  # JSON list of dicts: [{"skill_name": "...", "proficiency": 4, "years_experience": 2}]
    years_experience = Column(Float, default=2.0)
    education = Column(Text, nullable=True)
    previous_projects = Column(Text, nullable=True)
    availability_hours_per_week = Column(Integer, default=20)
    preferred_roles = Column(String(255), default="Software Engineer")
    collaboration_preferences = Column(String(255), default="Remote, Agile")
    resume_text = Column(Text, nullable=True)
    consent_given = Column(Boolean, default=True)  # Candidate consent tracking
    consent_date = Column(DateTime, default=datetime.datetime.utcnow)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    workspace = relationship("Workspace", back_populates="external_candidates")
    invitations = relationship("TeamInvitation", back_populates="external_candidate", cascade="all, delete-orphan")


class TeamInvitation(Base):
    __tablename__ = "team_invitations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    invitation_type = Column(String(50), default="INTERNAL")  # INTERNAL, EXTERNAL
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # For internal candidates
    external_candidate_id = Column(Integer, ForeignKey("external_candidates.id"), nullable=True)  # For external candidates
    candidate_email = Column(String(255), nullable=False)
    candidate_name = Column(String(255), nullable=False)
    role_offered = Column(String(100), default="Contributor")
    status = Column(String(50), default="PENDING")  # PENDING, ACCEPTED, REJECTED
    invitation_token = Column(String(100), unique=True, index=True, nullable=False)
    sent_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    notes = Column(Text, nullable=True)
    sent_at = Column(DateTime, default=datetime.datetime.utcnow)
    responded_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="invitations")
    user = relationship("User", foreign_keys=[user_id], back_populates="received_invitations")
    external_candidate = relationship("ExternalCandidate", back_populates="invitations")
    sent_by = relationship("User", foreign_keys=[sent_by_id], back_populates="sent_invitations")


class OnboardingProgress(Base):
    __tablename__ = "onboarding_progress"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    status = Column(String(50), default="NOT_STARTED") # NOT_STARTED, IN_PROGRESS, COMPLETED, SKIPPED
    current_stage = Column(Integer, default=1) # 1..5
    completed_stages = Column(Text, default="[]") # JSON array of completed stage numbers [1, 2...]
    last_visited_step = Column(String(100), default="welcome")
    sandbox_workspace_id = Column(Integer, nullable=True)
    sandbox_project_id = Column(Integer, nullable=True)
    is_skipped = Column(Boolean, default=False)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="onboarding_progress")


class MemberTransition(Base):
    __tablename__ = "member_transitions"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    outgoing_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    incoming_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reason = Column(Text, nullable=True)
    transition_report_id = Column(Integer, ForeignKey("generated_reports.id"), nullable=True)
    onboarding_report_id = Column(Integer, ForeignKey("generated_reports.id"), nullable=True)
    status = Column(String(50), default="INITIATED") # INITIATED, IN_PROGRESS, COMPLETED
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="transitions")
    outgoing_user = relationship("User", foreign_keys=[outgoing_user_id])
    incoming_user = relationship("User", foreign_keys=[incoming_user_id])
    creator = relationship("User", foreign_keys=[created_by_id])
    transition_report = relationship("GeneratedReport", foreign_keys=[transition_report_id])
    onboarding_report = relationship("GeneratedReport", foreign_keys=[onboarding_report_id])


class ProjectDocument(Base):
    __tablename__ = "project_documents"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    file_url = Column(String(500), nullable=False)
    file_type = Column(String(50), default="DOCUMENT")
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="documents")
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(128), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    is_used = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")


class OAuthState(Base):
    __tablename__ = "oauth_states"

    id = Column(Integer, primary_key=True, index=True)
    provider = Column(String(50), default="google", nullable=False)
    state_hash = Column(String(128), unique=True, index=True, nullable=False)
    nonce = Column(String(128), nullable=False)
    code_verifier = Column(String(255), nullable=False)
    redirect_to = Column(String(255), default="/dashboard")
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class OAuthExchangeToken(Base):
    __tablename__ = "oauth_exchange_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    code_hash = Column(String(128), unique=True, index=True, nullable=False)
    redirect_to = Column(String(255), default="/dashboard")
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")



