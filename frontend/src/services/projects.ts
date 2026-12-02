import { api } from './api';
import { Project, ProjectMember, Workspace } from '../types';

export const projectService = {
  async getWorkspaces(): Promise<Workspace[]> {
    const res = await api.get('/workspaces');
    return res.data;
  },

  async createWorkspace(data: { name: string; description?: string }): Promise<Workspace> {
    const res = await api.post('/workspaces', data);
    return res.data;
  },

  async getProjects(params?: { workspace_id?: number; status?: string; search?: string }): Promise<Project[]> {
    const res = await api.get('/projects', { params });
    return res.data;
  },

  async getProject(id: number): Promise<Project> {
    const res = await api.get(`/projects/${id}`);
    return res.data;
  },

  async createProject(data: any): Promise<Project> {
    const res = await api.post('/projects', data);
    return res.data;
  },

  async updateProject(id: number, data: any): Promise<Project> {
    const res = await api.put(`/projects/${id}`, data);
    return res.data;
  },

  async archiveProject(id: number): Promise<any> {
    const res = await api.post(`/projects/${id}/archive`);
    return res.data;
  },

  async deleteProject(id: number): Promise<any> {
    const res = await api.delete(`/projects/${id}`);
    return res.data;
  },

  async getMembers(projectId: number): Promise<ProjectMember[]> {
    const res = await api.get(`/projects/${projectId}/members`);
    return res.data;
  },

  async addMember(
    projectId: number,
    userId: number,
    projectRole: string = 'CONTRIBUTOR',
    responsibilities?: string,
    assignedSkills?: string
  ): Promise<ProjectMember> {
    const res = await api.post(`/projects/${projectId}/members`, {
      user_id: userId,
      project_role: projectRole,
      responsibilities,
      assigned_skills: assignedSkills,
    });
    return res.data;
  },

  async updateMember(
    projectId: number,
    userId: number,
    projectRole: string,
    responsibilities?: string,
    assignedSkills?: string
  ): Promise<ProjectMember> {
    const res = await api.put(`/projects/${projectId}/members/${userId}`, {
      user_id: userId,
      project_role: projectRole,
      responsibilities,
      assigned_skills: assignedSkills,
    });
    return res.data;
  },

  async removeMember(projectId: number, userId: number): Promise<any> {
    const res = await api.delete(`/projects/${projectId}/members/${userId}`);
    return res.data;
  }
};

