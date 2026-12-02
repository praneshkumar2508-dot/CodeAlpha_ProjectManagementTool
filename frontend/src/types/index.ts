export type SystemRole = 'ADMIN' | 'PROJECT_MANAGER' | 'TEAM_MEMBER';
export type ProjectRole = 'MANAGER' | 'LEAD' | 'CONTRIBUTOR' | 'VIEWER';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED' | 'BLOCKED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  role: SystemRole;
  department?: string;
  bio?: string;
  avatar_url?: string;
  headline?: string;
  github_profile?: string;
  linkedin_profile?: string;
  education?: string;
  previous_projects?: string;
  resume_url?: string;
  collaboration_preferences?: string;
  has_seen_onboarding?: boolean;
  is_sandbox?: boolean;
  auth_provider?: string;
  email_verified?: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: number;
  name: string;
  slug: string;
  description?: string;
  is_practice?: boolean;
  is_sandbox?: boolean;
  owner_id: number;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: number;
  workspace_id: number;
  user_id: number;
  role: string;
  joined_at: string;
  user: User;
}

export interface ProjectMember {
  id: number;
  project_id: number;
  user_id: number;
  project_role: ProjectRole | string;
  responsibilities?: string;
  assigned_skills?: string;
  joined_at: string;
  user: User;
}

export interface Project {
  id: number;
  workspace_id: number;
  name: string;
  key: string;
  description?: string;
  problem_statement?: string;
  objectives?: string;
  tech_stack?: string;
  expected_outcomes?: string;
  budget_resources?: string;
  status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
  priority: Priority;
  is_practice?: boolean;
  is_sandbox?: boolean;
  start_date?: string;
  target_end_date?: string;
  manager_id?: number;
  created_by_id: number;
  created_at: string;
  updated_at: string;
  manager?: User;
  creator?: User;
  members?: ProjectMember[];
  task_count?: number;
  completed_task_count?: number;
}

export interface TaskDependency {
  id: number;
  task_id: number;
  depends_on_task_id: number;
  dependency_type: string;
  created_at: string;
}

export interface TaskComment {
  id: number;
  task_id: number;
  user_id: number;
  content: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  author?: User;
}

export interface Task {
  id: number;
  project_id: number;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  assignee_id?: number;
  creator_id: number;
  due_date?: string;
  estimated_hours?: number;
  actual_hours?: number;
  labels: string; // JSON array string
  order_index: number;
  evidence_notes?: string;
  evidence_link?: string;
  created_at: string;
  updated_at: string;
  assignee?: User;
  creator?: User;
  comments?: TaskComment[];
  dependencies?: TaskDependency[];
  prerequisites?: TaskDependency[];
  project?: Project;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  project_id?: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link_url?: string;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  project_id: number;
  user_id: number;
  action: string;
  entity_type: string;
  entity_id?: number;
  details?: string;
  created_at: string;
  user?: User;
}

export interface UserSkill {
  id: number;
  user_id: number;
  skill_name: string;
  proficiency: number;
  years_experience: number;
  availability_hours_per_week: number;
  current_workload: number;
  preferred_roles: string;
  updated_at: string;
}

export interface KnowledgeRecord {
  id: number;
  project_id: number;
  task_id?: number;
  author_id: number;
  title: string;
  category: 'TECHNICAL_DECISION' | 'PROBLEM_SOLUTION' | 'ARCHITECTURE_NOTE' | 'DISCUSSION_SUMMARY' | 'MILESTONE';
  content: string;
  tags: string;
  document_link?: string;
  github_ref?: string;
  created_at: string;
  updated_at: string;
  author?: User;
}

export interface TaskHandover {
  id: number;
  task_id: number;
  from_user_id: number;
  to_user_id: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED';
  handover_summary: string;
  blockers_and_notes?: string;
  created_at: string;
  updated_at: string;
  task?: Task;
  from_user?: User;
  to_user?: User;
}

export interface DecisionAlternative {
  name: string;
  pros: string[];
  cons: string[];
  cost_rating: string;
  complexity_rating: string;
  risk_level: string;
  ai_score: number;
  summary?: string;
}

export interface DecisionVote {
  id: number;
  decision_id: number;
  user_id: number;
  selected_alternative?: string;
  vote: 'APPROVE' | 'REJECT' | 'ABSTAIN';
  comment?: string;
  created_at: string;
  user?: User;
}

export interface ProjectDecision {
  id: number;
  project_id: number;
  author_id: number;
  title: string;
  description: string;
  category: string;
  status: 'PROPOSED' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED' | 'SUPERSEDED';
  impact_area?: string;
  rationale?: string;
  alternatives_json?: string;
  selected_alternative?: string;
  ai_recommendation?: string;
  risk_analysis?: string;
  reviewed_by_id?: number;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
  author?: User;
  reviewer?: User;
  votes?: DecisionVote[];
}

export interface DecisionConflict {
  id: number;
  project_id: number;
  decision_a_id: number;
  decision_b_id: number;
  conflict_reason: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'DETECTED' | 'REVIEWING' | 'RESOLVED' | 'DISMISSED';
  resolution_note?: string;
  resolved_by_id?: number;
  resolved_at?: string;
  created_at: string;
  decision_a?: ProjectDecision;
  decision_b?: ProjectDecision;
  resolver?: User;
}

export interface SimulationResult {
  scenario_type: string;
  scenario_description?: string;
  parameters: any;
  assumptions: string;
  baseline_duration_days: number;
  simulated_duration_days: number;
  delta_days: number;
  baseline_end_date: string;
  simulated_end_date: string;
  deadline_risk: string;
  critical_path_baseline: number[];
  critical_path_simulated: number[];
  affected_task_ids: number[];
  affected_tasks_details?: Array<{
    id: number;
    title: string;
    status: string;
    priority: string;
    assignee_name: string;
    hours_before: number;
    hours_after: number;
  }>;
  affected_members?: Array<{
    user_id?: number | null;
    full_name: string;
    role: string;
    impact_note: string;
    workload_delta: string;
  }>;
  timeline_impact?: {
    baseline_days: number;
    simulated_days: number;
    delta_days: number;
    baseline_end_date: string;
    simulated_end_date: string;
    deadline_risk: string;
  };
  workload_impact?: string;
  potential_risks?: string[];
  recommended_actions?: string[];
  alternative_solutions?: string[];
  tasks_schedule: Record<string, any>;
}

export interface OnboardingProgress {
  id: number;
  user_id: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';
  current_stage: number;
  completed_stages: number[];
  last_visited_step: string;
  sandbox_workspace_id?: number | null;
  sandbox_project_id?: number | null;
  is_skipped: boolean;
  has_seen_onboarding: boolean;
  started_at?: string;
  completed_at?: string;
  updated_at?: string;
}

export interface StageValidationResponse {
  stage: number;
  validated: boolean;
  message: string;
  missing_requirements: string[];
  progress: OnboardingProgress;
}

export interface ProjectDocument {
  id: number;
  project_id: number;
  uploaded_by_id: number;
  title: string;
  file_url: string;
  file_type: string;
  description?: string;
  created_at: string;
  uploaded_by?: User;
}

export interface MemberTransition {
  id: number;
  project_id: number;
  outgoing_user_id: number;
  incoming_user_id?: number;
  reason?: string;
  transition_report_id?: number;
  onboarding_report_id?: number;
  status: string;
  created_by_id: number;
  created_at: string;
  outgoing_user?: User;
  incoming_user?: User;
}

export interface MemberMatchScore {
  candidate_id: number;
  candidate_type: 'INTERNAL' | 'EXTERNAL';
  source_detail: string;
  name: string;
  email: string;
  headline?: string;
  avatar_url?: string;
  user_id?: number;
  external_candidate_id?: number;
  user?: User;
  overall_match_percentage: number;
  skill_match_percentage: number;
  experience_score: number;
  availability_score: number;
  project_relevance_score: number;
  collaboration_score: number;
  workload_score: number;
  matching_skills: string[];
  missing_skills: string[];
  explanation: string;
  recommended_role: string;
  years_experience: number;
  availability_hours: number;
  current_workload: number;
  consent_given: boolean;
  is_duplicate?: boolean;
  duplicate_of_id?: number;
}

export interface TeamFormationResult {
  project_id: number;
  required_skills: string[];
  target_team_size: number;
  suggested_members: MemberMatchScore[];
  internal_candidates?: MemberMatchScore[];
  external_candidates?: MemberMatchScore[];
  skill_coverage_analysis: {
    required_skills_count: number;
    covered_skills_count: number;
    uncovered_skills: string[];
    is_fully_covered: boolean;
  };
  missing_skills_analysis?: {
    uncovered_by_squad: string[];
    critically_missing_from_all_sources: string[];
    recommended_action: string;
  };
  composition_balance?: {
    total_selected: number;
    internal_count: number;
    external_count: number;
    hybrid_ratio: string;
    average_team_experience_years: number;
    role_distribution: string[];
  };
  explanation_summary: string;
}

export interface ProjectRequirement {
  id: number;
  project_id: number;
  required_skills: string[];
  preferred_experience_level?: string;
  required_team_size: number;
  project_duration_weeks: number;
  required_roles: string[];
  weekly_time_commitment: number;
  weights?: Record<string, number>;
  created_at: string;
  updated_at: string;
}

export interface ExternalCandidate {
  id: number;
  workspace_id?: number;
  full_name: string;
  email: string;
  headline?: string;
  source: 'MANUAL' | 'GITHUB' | 'LINKEDIN' | 'RESUME';
  github_username?: string;
  linkedin_url?: string;
  skills: Array<{ skill_name: string; proficiency: number; years_experience?: number }>;
  years_experience: number;
  education?: string;
  previous_projects?: string;
  availability_hours_per_week: number;
  preferred_roles: string;
  collaboration_preferences: string;
  resume_text?: string;
  consent_given: boolean;
  consent_date: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface TeamInvitation {
  id: number;
  project_id: number;
  invitation_type: 'INTERNAL' | 'EXTERNAL';
  user_id?: number;
  external_candidate_id?: number;
  candidate_email: string;
  candidate_name: string;
  role_offered: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  invitation_token: string;
  sent_by_id: number;
  notes?: string;
  sent_at: string;
  responded_at?: string;
}

export interface DashboardMetrics {
  total_projects: number;
  active_projects: number;
  completed_projects: number;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  overdue_tasks: number;
  status_breakdown: Record<string, number>;
  my_assignments: Array<{
    id: number;
    title: string;
    status: string;
    priority: string;
    due_date?: string;
    project_id: number;
    project_name: string;
  }>;
  team_workload: Array<{
    name: string;
    workload: number;
    active_tasks: number;
  }>;
  upcoming_deadlines: Array<{
    id: number;
    title: string;
    project_name: string;
    due_date?: string;
    priority: string;
    assignee_name: string;
  }>;
  recent_activities: Array<{
    id: number;
    user_name: string;
    action: string;
    details: string;
    created_at: string;
  }>;
}

