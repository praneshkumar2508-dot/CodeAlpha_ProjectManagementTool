import { api } from './api';
import {
  KnowledgeRecord,
  TaskHandover,
  ProjectDocument,
  MemberTransition,
} from '../types';

export const memoryService = {
  async getKnowledgeRecords(params?: {
    project_id?: number;
    category?: string;
    search?: string;
  }): Promise<KnowledgeRecord[]> {
    const res = await api.get('/memory/knowledge', { params });
    return res.data;
  },

  async createKnowledgeRecord(data: any): Promise<KnowledgeRecord> {
    const res = await api.post('/memory/knowledge', data);
    return res.data;
  },

  async getProjectDocuments(projectId: number): Promise<ProjectDocument[]> {
    const res = await api.get(`/memory/documents/${projectId}`);
    return res.data;
  },

  async addProjectDocument(data: {
    project_id: number;
    title: string;
    file_url: string;
    file_type?: string;
    description?: string;
  }): Promise<ProjectDocument> {
    const res = await api.post('/memory/documents', data);
    return res.data;
  },

  async getProjectTimeline(projectId: number): Promise<any[]> {
    const res = await api.get(`/memory/timeline/${projectId}`);
    return res.data;
  },

  async createHandover(
    taskId: number,
    toUserId: number,
    blockersAndNotes?: string
  ): Promise<TaskHandover> {
    const res = await api.post('/memory/handover', {
      task_id: taskId,
      to_user_id: toUserId,
      blockers_and_notes: blockersAndNotes,
    });
    return res.data;
  },

  async getHandovers(projectId?: number): Promise<TaskHandover[]> {
    const res = await api.get('/memory/handovers', {
      params: { project_id: projectId },
    });
    return res.data;
  },

  async updateHandoverStatus(
    handoverId: number,
    status: string,
    blockersAndNotes?: string
  ): Promise<TaskHandover> {
    const res = await api.put(`/memory/handover/${handoverId}`, {
      status,
      blockers_and_notes: blockersAndNotes,
    });
    return res.data;
  },

  async getTransitions(projectId: number): Promise<MemberTransition[]> {
    const res = await api.get(`/memory/transitions/${projectId}`);
    return res.data;
  },

  async generateTransitionReport(data: {
    project_id: number;
    outgoing_user_id: number;
    reason?: string;
  }): Promise<{
    transition_id: number;
    report_id: number;
    title: string;
    content_markdown: string;
    metrics_snapshot: any;
    outgoing_user: { id: number; full_name: string };
  }> {
    const res = await api.post('/memory/transitions/member-report', data);
    return res.data;
  },

  async generateOnboardingReport(data: {
    transition_id?: number;
    project_id: number;
    outgoing_user_id: number;
    incoming_user_id?: number;
    incoming_name?: string;
    incoming_role?: string;
    incoming_skills?: string[];
    incoming_responsibilities?: string;
    transfer_tasks?: boolean;
  }): Promise<{
    transition_id: number;
    report_id: number;
    title: string;
    content_markdown: string;
    metrics_snapshot: any;
    incoming_user: { id: number; full_name: string; role: string };
  }> {
    const res = await api.post('/memory/transitions/onboarding-report', data);
    return res.data;
  },
};
