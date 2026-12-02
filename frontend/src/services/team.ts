import { api } from './api';
import {
  TeamFormationResult, User, UserSkill,
  ExternalCandidate, TeamInvitation, ProjectRequirement
} from '../types';

export const teamService = {
  // 1. Hybrid AI Team Recommendation
  async recommendTeam(data: {
    project_id: number;
    required_skills: string[];
    target_team_size?: number;
    min_proficiency?: number;
    max_workload_threshold?: number;
    preferred_experience_level?: string;
    weekly_time_commitment?: number;
    candidate_source?: 'ALL' | 'INTERNAL' | 'EXTERNAL';
    weights?: Record<string, number>;
    required_roles?: string[];
  }): Promise<TeamFormationResult> {
    const res = await api.post('/team-formation/recommend', data);
    return res.data;
  },

  // 2. AI Skill Extraction from Project Description
  async extractSkills(data: {
    project_description: string;
    project_name?: string;
  }): Promise<{
    extracted_skills: Array<{ name: string; category: string; confidence: number }>;
    suggested_roles: string[];
    suggested_team_size: number;
    suggested_experience_level: string;
  }> {
    const res = await api.post('/team-formation/extract-skills', data);
    return res.data;
  },

  // 3. Project Requirements
  async getRequirements(projectId: number): Promise<ProjectRequirement | null> {
    const res = await api.get(`/team-formation/requirements/${projectId}`);
    return res.data;
  },

  async saveRequirements(data: {
    project_id: number;
    required_skills: string[];
    preferred_experience_level?: string;
    required_team_size?: number;
    project_duration_weeks?: number;
    required_roles?: string[];
    weekly_time_commitment?: number;
    weights?: Record<string, number>;
  }): Promise<ProjectRequirement> {
    const res = await api.post('/team-formation/requirements', data);
    return res.data;
  },

  // 4. External Candidates
  async getExternalCandidates(params?: {
    search?: string;
    source?: string;
    workspace_id?: number;
  }): Promise<ExternalCandidate[]> {
    const res = await api.get('/team-formation/external', { params });
    return res.data;
  },

  async createExternalCandidate(data: {
    workspace_id?: number;
    full_name: string;
    email: string;
    headline?: string;
    source?: string;
    github_username?: string;
    linkedin_url?: string;
    skills: Array<{ skill_name: string; proficiency: number; years_experience?: number }>;
    years_experience: number;
    education?: string;
    previous_projects?: string;
    availability_hours_per_week: number;
    preferred_roles: string;
    collaboration_preferences: string;
    consent_given: boolean;
    notes?: string;
  }): Promise<ExternalCandidate> {
    const res = await api.post('/team-formation/external', data);
    return res.data;
  },

  async importGithubCandidate(formData: FormData): Promise<ExternalCandidate> {
    const res = await api.post('/team-formation/external/import-github', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  async uploadResumeCandidate(formData: FormData): Promise<ExternalCandidate> {
    const res = await api.post('/team-formation/external/upload-resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  async deleteExternalCandidate(candidateId: number): Promise<{ message: string }> {
    const res = await api.delete(`/team-formation/external/${candidateId}`);
    return res.data;
  },

  // 5. Invitations Workflow
  async sendInvitations(
    projectId: number,
    invitations: Array<{
      candidate_type: 'INTERNAL' | 'EXTERNAL';
      user_id?: number;
      external_candidate_id?: number;
      candidate_email?: string;
      candidate_name?: string;
      role_offered?: string;
      notes?: string;
    }>
  ): Promise<TeamInvitation[]> {
    const res = await api.post('/team-formation/invitations/send', {
      project_id: projectId,
      invitations
    });
    return res.data;
  },

  async getProjectInvitations(projectId: number): Promise<TeamInvitation[]> {
    const res = await api.get(`/team-formation/invitations/${projectId}`);
    return res.data;
  },

  async getMyInvitations(): Promise<TeamInvitation[]> {
    const res = await api.get('/team-formation/my-invitations');
    return res.data;
  },

  async respondToInvitation(
    invitationId: number,
    action: 'ACCEPT' | 'REJECT',
    notes?: string
  ): Promise<{ message: string; status: string }> {
    const res = await api.post(`/team-formation/invitations/${invitationId}/respond`, {
      action,
      notes
    });
    return res.data;
  },

  // 6. Existing Methods Preserved
  async assignTeam(projectId: number, userIds: number[]): Promise<any> {
    const res = await api.post(`/team-formation/assign-team?project_id=${projectId}`, userIds);
    return res.data;
  },

  async getUsers(search?: string, role?: string, projectId?: number): Promise<User[]> {
    const res = await api.get('/users', { params: { search, role, project_id: projectId } });
    return res.data;
  },

  async getUserSkills(userId: number): Promise<UserSkill[]> {
    const res = await api.get(`/users/${userId}/skills`);
    return res.data;
  },

  async addMySkill(data: {
    skill_name: string;
    proficiency: number;
    years_experience?: number;
    availability_hours_per_week?: number;
    current_workload?: number;
    preferred_roles?: string;
  }): Promise<UserSkill> {
    const res = await api.post('/users/me/skills', data);
    return res.data;
  },

  async deleteMySkill(skillId: number): Promise<any> {
    const res = await api.delete(`/users/me/skills/${skillId}`);
    return res.data;
  },

  async updateMyProfile(data: {
    full_name?: string;
    bio?: string;
    department?: string;
    avatar_url?: string;
    headline?: string;
    github_profile?: string;
    linkedin_profile?: string;
    education?: string;
    previous_projects?: string;
    resume_url?: string;
    collaboration_preferences?: string;
  }): Promise<User> {
    const res = await api.put('/users/me/profile', data);
    return res.data;
  }
};
