from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

# --- Auth & User Schemas ---
class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: str
    role: Optional[str] = "TEAM_MEMBER"
    department: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    headline: Optional[str] = None
    github_profile: Optional[str] = None
    linkedin_profile: Optional[str] = None
    education: Optional[str] = None
    previous_projects: Optional[str] = None
    resume_url: Optional[str] = None
    collaboration_preferences: Optional[str] = "Remote, Agile sprints"
    has_seen_onboarding: Optional[bool] = False
    is_sandbox: Optional[bool] = False

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    bio: Optional[str] = None
    department: Optional[str] = None
    avatar_url: Optional[str] = None
    role: Optional[str] = None
    headline: Optional[str] = None
    github_profile: Optional[str] = None
    linkedin_profile: Optional[str] = None
    education: Optional[str] = None
    previous_projects: Optional[str] = None
    resume_url: Optional[str] = None
    collaboration_preferences: Optional[str] = None
    has_seen_onboarding: Optional[bool] = None

class UserOut(UserBase):
    id: int
    email: str
    auth_provider: Optional[str] = "LOCAL"
    email_verified: Optional[bool] = False
    is_active: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=512)
    new_password: str = Field(..., min_length=8, max_length=128)

class ResetTokenValidationOut(BaseModel):
    valid: bool
    message: str

class AuthMessageResponse(BaseModel):
    message: str

class GoogleOAuthStartOut(BaseModel):
    authorization_url: str

class GoogleOAuthExchangeRequest(BaseModel):
    code: str = Field(..., min_length=16, max_length=512)


# --- Onboarding & Interactive Sandbox Schemas ---
class OnboardingProgressOut(BaseModel):
    id: int
    user_id: int
    status: str  # NOT_STARTED, IN_PROGRESS, COMPLETED, SKIPPED
    current_stage: int
    completed_stages: List[int] = []
    last_visited_step: str
    sandbox_workspace_id: Optional[int] = None
    sandbox_project_id: Optional[int] = None
    is_skipped: bool = False
    has_seen_onboarding: bool = False
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class OnboardingStepUpdate(BaseModel):
    current_stage: Optional[int] = None
    last_visited_step: str

class StageValidationResponse(BaseModel):
    stage: int
    validated: bool
    message: str
    missing_requirements: List[str] = []
    progress: OnboardingProgressOut

class SandboxMemberCreate(BaseModel):
    full_name: str
    role: str  # Frontend Developer, Backend Developer, UI/UX Designer, Database Engineer
    skills: List[str]
    responsibilities: str
    availability_hours_per_week: int = 30
    years_experience: float = 3.0

class SandboxLeaderAssign(BaseModel):
    responsibilities: str
    skills: List[str] = ["Project Leadership", "Agile", "Architecture"]


# --- Workspace Schemas ---
class WorkspaceBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_practice: Optional[bool] = False
    is_sandbox: Optional[bool] = False

class WorkspaceCreate(WorkspaceBase):
    slug: Optional[str] = None

class WorkspaceMemberOut(BaseModel):
    id: int
    workspace_id: int
    user_id: int
    role: str
    joined_at: datetime
    user: UserOut

    class Config:
        from_attributes = True

class WorkspaceOut(WorkspaceBase):
    id: int
    slug: str
    owner_id: int
    created_at: datetime
    updated_at: datetime
    owner: Optional[UserOut] = None

    class Config:
        from_attributes = True


# --- Project Schemas ---
class ProjectBase(BaseModel):
    name: str
    key: str
    description: Optional[str] = None
    problem_statement: Optional[str] = None
    objectives: Optional[str] = None
    tech_stack: Optional[str] = None
    expected_outcomes: Optional[str] = None
    budget_resources: Optional[str] = None
    priority: Optional[str] = "MEDIUM"
    status: Optional[str] = "ACTIVE"
    is_practice: Optional[bool] = False
    is_sandbox: Optional[bool] = False
    start_date: Optional[datetime] = None
    target_end_date: Optional[datetime] = None
    manager_id: Optional[int] = None

class ProjectCreate(ProjectBase):
    workspace_id: int

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    problem_statement: Optional[str] = None
    objectives: Optional[str] = None
    tech_stack: Optional[str] = None
    expected_outcomes: Optional[str] = None
    budget_resources: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    start_date: Optional[datetime] = None
    target_end_date: Optional[datetime] = None
    manager_id: Optional[int] = None

class ProjectMemberAdd(BaseModel):
    user_id: int
    project_role: Optional[str] = "CONTRIBUTOR"
    responsibilities: Optional[str] = None
    assigned_skills: Optional[str] = None

class ProjectMemberOut(BaseModel):
    id: int
    project_id: int
    user_id: int
    project_role: str
    responsibilities: Optional[str] = None
    assigned_skills: Optional[str] = None
    joined_at: datetime
    user: UserOut

    class Config:
        from_attributes = True

class ProjectOut(ProjectBase):
    id: int
    workspace_id: int
    created_by_id: int
    created_at: datetime
    updated_at: datetime
    manager: Optional[UserOut] = None
    creator: Optional[UserOut] = None
    members: Optional[List[ProjectMemberOut]] = []
    task_count: Optional[int] = 0
    completed_task_count: Optional[int] = 0

    class Config:
        from_attributes = True


# --- Task Schemas ---
class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    status: Optional[str] = "TODO"
    priority: Optional[str] = "MEDIUM"
    assignee_id: Optional[int] = None
    due_date: Optional[datetime] = None
    estimated_hours: Optional[float] = 4.0
    actual_hours: Optional[float] = 0.0
    labels: Optional[str] = "[]"
    order_index: Optional[int] = 0
    evidence_notes: Optional[str] = None
    evidence_link: Optional[str] = None

class TaskCreate(TaskBase):
    project_id: int

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assignee_id: Optional[int] = None
    due_date: Optional[datetime] = None
    estimated_hours: Optional[float] = None
    actual_hours: Optional[float] = None
    labels: Optional[str] = None
    order_index: Optional[int] = None
    evidence_notes: Optional[str] = None
    evidence_link: Optional[str] = None

class TaskDependencyCreate(BaseModel):
    task_id: int
    depends_on_task_id: int
    dependency_type: Optional[str] = "FINISH_TO_START"

class TaskDependencyOut(BaseModel):
    id: int
    task_id: int
    depends_on_task_id: int
    dependency_type: str
    created_at: datetime

    class Config:
        from_attributes = True

class TaskCommentBase(BaseModel):
    content: str

class TaskCommentCreate(TaskCommentBase):
    task_id: int

class TaskCommentUpdate(TaskCommentBase):
    pass

class TaskCommentOut(TaskCommentBase):
    id: int
    task_id: int
    user_id: int
    is_edited: bool
    created_at: datetime
    updated_at: datetime
    author: Optional[UserOut] = None

    class Config:
        from_attributes = True

class TaskOut(TaskBase):
    id: int
    project_id: int
    creator_id: int
    created_at: datetime
    updated_at: datetime
    assignee: Optional[UserOut] = None
    creator: Optional[UserOut] = None
    comments: Optional[List[TaskCommentOut]] = []
    dependencies: Optional[List[TaskDependencyOut]] = []
    prerequisites: Optional[List[TaskDependencyOut]] = []

    class Config:
        from_attributes = True


# --- Notification Schemas ---
class NotificationOut(BaseModel):
    id: int
    user_id: int
    project_id: Optional[int] = None
    title: str
    message: str
    type: str
    is_read: bool
    link_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# --- Activity Log Schemas ---
class ActivityLogOut(BaseModel):
    id: int
    project_id: int
    user_id: int
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[str] = None
    created_at: datetime
    user: Optional[UserOut] = None

    class Config:
        from_attributes = True


# --- Innovation 1: Knowledge, Documents, Transition & Handover Schemas ---
class KnowledgeRecordBase(BaseModel):
    title: str
    category: Optional[str] = "TECHNICAL_DECISION"
    content: str
    tags: Optional[str] = "[]"
    document_link: Optional[str] = None
    github_ref: Optional[str] = None
    task_id: Optional[int] = None

class KnowledgeRecordCreate(KnowledgeRecordBase):
    project_id: int

class KnowledgeRecordOut(KnowledgeRecordBase):
    id: int
    project_id: int
    author_id: int
    created_at: datetime
    updated_at: datetime
    author: Optional[UserOut] = None

    class Config:
        from_attributes = True

class ProjectDocumentCreate(BaseModel):
    project_id: int
    title: str
    file_url: str
    file_type: Optional[str] = "DOCUMENT"
    description: Optional[str] = None

class ProjectDocumentOut(BaseModel):
    id: int
    project_id: int
    uploaded_by_id: int
    title: str
    file_url: str
    file_type: str
    description: Optional[str] = None
    created_at: datetime
    uploaded_by: Optional[UserOut] = None

    class Config:
        from_attributes = True

class TaskHandoverCreate(BaseModel):
    task_id: int
    to_user_id: int
    blockers_and_notes: Optional[str] = None

class TaskHandoverUpdate(BaseModel):
    status: str # ACCEPTED, REJECTED, COMPLETED
    blockers_and_notes: Optional[str] = None

class TaskHandoverOut(BaseModel):
    id: int
    task_id: int
    from_user_id: int
    to_user_id: int
    status: str
    handover_summary: str
    blockers_and_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    task: Optional[TaskOut] = None
    from_user: Optional[UserOut] = None
    to_user: Optional[UserOut] = None

    class Config:
        from_attributes = True

class MemberTransitionCreate(BaseModel):
    project_id: int
    outgoing_user_id: int
    reason: Optional[str] = "Team role transition"

class NewMemberOnboardingCreate(BaseModel):
    transition_id: Optional[int] = None
    project_id: int
    outgoing_user_id: int
    incoming_user_id: Optional[int] = None
    incoming_name: Optional[str] = None
    incoming_role: Optional[str] = "Backend Developer"
    incoming_skills: Optional[List[str]] = None
    incoming_responsibilities: Optional[str] = None
    transfer_tasks: bool = True

class MemberTransitionOut(BaseModel):
    id: int
    project_id: int
    outgoing_user_id: int
    incoming_user_id: Optional[int] = None
    reason: Optional[str] = None
    transition_report_id: Optional[int] = None
    onboarding_report_id: Optional[int] = None
    status: str
    created_by_id: int
    created_at: datetime
    outgoing_user: Optional[UserOut] = None
    incoming_user: Optional[UserOut] = None

    class Config:
        from_attributes = True


# --- Innovation 3: Team Formation & Skill Schemas ---
class UserSkillBase(BaseModel):
    skill_name: str
    proficiency: int = Field(ge=1, le=5)
    years_experience: float = 1.0
    availability_hours_per_week: int = 20
    current_workload: int = 40
    preferred_roles: Optional[str] = "Full Stack Developer"

class UserSkillCreate(UserSkillBase):
    pass

class UserSkillOut(UserSkillBase):
    id: int
    user_id: int
    updated_at: datetime

    class Config:
        from_attributes = True

class TeamFormationRequest(BaseModel):
    project_id: int
    required_skills: List[str]
    target_team_size: int = 3
    min_proficiency: int = 2
    max_workload_threshold: int = 85
    preferred_experience_level: Optional[str] = "MID"
    weekly_time_commitment: Optional[int] = 20
    candidate_source: Optional[str] = "ALL"  # ALL, INTERNAL, EXTERNAL
    weights: Optional[dict] = None
    required_roles: Optional[List[str]] = None

class MemberMatchScore(BaseModel):
    candidate_id: int
    candidate_type: str = "INTERNAL"
    source_detail: str = "INTERNAL"
    name: str
    email: str
    headline: Optional[str] = None
    avatar_url: Optional[str] = None
    user_id: Optional[int] = None
    external_candidate_id: Optional[int] = None
    user: Optional[UserOut] = None
    overall_match_percentage: float
    skill_match_percentage: float
    experience_score: float = 0.0
    availability_score: float = 0.0
    project_relevance_score: float = 0.0
    collaboration_score: float = 0.0
    workload_score: float = 0.0
    matching_skills: List[str] = []
    missing_skills: List[str] = []
    explanation: str
    recommended_role: str = "Developer"
    years_experience: float = 1.0
    availability_hours: int = 20
    current_workload: int = 40
    consent_given: bool = True
    is_duplicate: bool = False
    duplicate_of_id: Optional[int] = None

class TeamFormationResult(BaseModel):
    project_id: int
    required_skills: List[str]
    target_team_size: int = 3
    suggested_members: List[MemberMatchScore]
    internal_candidates: List[MemberMatchScore] = []
    external_candidates: List[MemberMatchScore] = []
    skill_coverage_analysis: dict
    explanation_summary: str
    missing_skills_analysis: Optional[dict] = None
    composition_balance: Optional[dict] = None

class ProjectRequirementBase(BaseModel):
    required_skills: List[str] = []
    preferred_experience_level: Optional[str] = "MID"
    required_team_size: int = 3
    project_duration_weeks: int = 8
    required_roles: List[str] = []
    weekly_time_commitment: int = 20
    weights: Optional[dict] = None

class ProjectRequirementCreate(ProjectRequirementBase):
    project_id: int

class ProjectRequirementOut(ProjectRequirementBase):
    id: int
    project_id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ExternalCandidateBase(BaseModel):
    full_name: str
    email: EmailStr
    headline: Optional[str] = None
    source: Optional[str] = "MANUAL"
    github_username: Optional[str] = None
    linkedin_url: Optional[str] = None
    skills: List[dict] = []
    years_experience: float = 2.0
    education: Optional[str] = None
    previous_projects: Optional[str] = None
    availability_hours_per_week: int = 20
    preferred_roles: Optional[str] = "Software Engineer"
    collaboration_preferences: Optional[str] = "Remote, Agile"
    resume_text: Optional[str] = None
    consent_given: bool = True
    notes: Optional[str] = None

class ExternalCandidateCreate(ExternalCandidateBase):
    workspace_id: Optional[int] = None

class ExternalCandidateOut(ExternalCandidateBase):
    id: int
    email: str
    workspace_id: Optional[int] = None
    consent_date: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class TeamInvitationCreateItem(BaseModel):
    candidate_type: str
    user_id: Optional[int] = None
    external_candidate_id: Optional[int] = None
    candidate_email: Optional[str] = None
    candidate_name: Optional[str] = None
    role_offered: str = "Contributor"
    notes: Optional[str] = None

class SendInvitationsRequest(BaseModel):
    project_id: int
    invitations: List[TeamInvitationCreateItem]

class TeamInvitationOut(BaseModel):
    id: int
    project_id: int
    invitation_type: str
    user_id: Optional[int] = None
    external_candidate_id: Optional[int] = None
    candidate_email: str
    candidate_name: str
    role_offered: str
    status: str
    invitation_token: str
    sent_by_id: int
    notes: Optional[str] = None
    sent_at: datetime
    responded_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class TeamInvitationRespond(BaseModel):
    action: str  # ACCEPT or REJECT
    notes: Optional[str] = None

class SkillExtractionRequest(BaseModel):
    project_description: str
    project_name: Optional[str] = None

class ExtractedSkill(BaseModel):
    name: str
    category: str
    confidence: float

class SkillExtractionResponse(BaseModel):
    extracted_skills: List[ExtractedSkill]
    suggested_roles: List[str]
    suggested_team_size: int
    suggested_experience_level: str


# --- Innovation 4: Decision Center & Voting Schemas ---
class DecisionAlternative(BaseModel):
    name: str
    pros: List[str] = []
    cons: List[str] = []
    cost_rating: str = "Medium"  # Low, Medium, High
    complexity_rating: str = "Medium"  # Low, Medium, High
    risk_level: str = "Low"  # Low, Medium, High
    ai_score: float = 75.0
    summary: Optional[str] = None

class DecisionAnalyzeRequest(BaseModel):
    project_id: int
    title: str
    description: Optional[str] = ""
    alternatives: List[str]

class DecisionVoteCreate(BaseModel):
    selected_alternative: Optional[str] = None
    vote: str = "APPROVE"  # APPROVE, REJECT, ABSTAIN
    comment: Optional[str] = None

class DecisionVoteOut(BaseModel):
    id: int
    decision_id: int
    user_id: int
    selected_alternative: Optional[str] = None
    vote: str
    comment: Optional[str] = None
    created_at: datetime
    user: Optional[UserOut] = None

    class Config:
        from_attributes = True

class DecisionApproveRequest(BaseModel):
    selected_alternative: Optional[str] = None
    rationale: Optional[str] = None
    save_to_memory: bool = True

class ProjectDecisionBase(BaseModel):
    title: str
    description: str
    category: Optional[str] = "ARCHITECTURE"
    status: Optional[str] = "PROPOSED"
    impact_area: Optional[str] = None
    rationale: Optional[str] = None
    selected_alternative: Optional[str] = None
    ai_recommendation: Optional[str] = None
    risk_analysis: Optional[str] = None

class ProjectDecisionCreate(ProjectDecisionBase):
    project_id: int
    alternatives: Optional[List[DecisionAlternative]] = None

class ProjectDecisionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None
    impact_area: Optional[str] = None
    rationale: Optional[str] = None
    selected_alternative: Optional[str] = None
    alternatives: Optional[List[DecisionAlternative]] = None

class ProjectDecisionOut(ProjectDecisionBase):
    id: int
    project_id: int
    author_id: int
    alternatives_json: Optional[str] = "[]"
    reviewed_by_id: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    author: Optional[UserOut] = None
    reviewer: Optional[UserOut] = None
    votes: Optional[List[DecisionVoteOut]] = []

    class Config:
        from_attributes = True

class DecisionConflictOut(BaseModel):
    id: int
    project_id: int
    decision_a_id: int
    decision_b_id: int
    conflict_reason: str
    severity: str
    status: str
    resolution_note: Optional[str] = None
    resolved_by_id: Optional[int] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    decision_a: Optional[ProjectDecisionOut] = None
    decision_b: Optional[ProjectDecisionOut] = None
    resolver: Optional[UserOut] = None

    class Config:
        from_attributes = True

class ConflictResolutionRequest(BaseModel):
    status: str # RESOLVED, DISMISSED
    resolution_note: str


# --- Innovation 2: Simulation Schemas ---
class SimulationCreate(BaseModel):
    project_id: int
    name: str
    scenario_type: str # DEADLINE_CHANGE, MEMBER_UNAVAILABLE, MEMBER_JOINS, TASK_DELAY, TECH_STACK_CHANGE, ADD_TASKS, DEPENDENCY_DELAY
    parameters: dict

class SimulationOut(BaseModel):
    id: int
    project_id: int
    created_by_id: int
    name: str
    scenario_type: str
    parameters: dict
    baseline_metrics: dict
    simulated_metrics: dict
    affected_tasks: list
    assumptions: Optional[str] = None
    risk_summary: Optional[str] = None
    recommendations_json: Optional[dict] = None
    is_applied: bool
    created_at: datetime
    creator: Optional[UserOut] = None


# --- Innovation 5: Report Schemas ---
class ReportGenerateRequest(BaseModel):
    project_id: int
    title: str
    report_type: str
    date_range_start: Optional[datetime] = None
    date_range_end: Optional[datetime] = None

class ReportOut(BaseModel):
    id: int
    project_id: int
    author_id: int
    title: str
    report_type: str
    date_range_start: Optional[datetime] = None
    date_range_end: Optional[datetime] = None
    content_markdown: str
    metrics_snapshot: dict
    export_formats: str
    created_at: datetime
    author: Optional[UserOut] = None

    class Config:
        from_attributes = True
