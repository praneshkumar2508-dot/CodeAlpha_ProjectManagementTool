import { api } from './api';
import {
  ProjectDecision,
  DecisionConflict,
  DecisionAlternative,
  DecisionVote,
} from '../types';

export const decisionService = {
  async getDecisions(
    projectId: number,
    params?: { status?: string; category?: string }
  ): Promise<ProjectDecision[]> {
    const res = await api.get('/decisions', {
      params: { project_id: projectId, ...params },
    });
    return res.data;
  },

  async analyzeAlternatives(data: {
    project_id: number;
    title: string;
    description?: string;
    alternatives: string[];
  }): Promise<{
    alternatives: DecisionAlternative[];
    recommended_alternative: string;
    ai_recommendation: string;
    risk_analysis: string;
    requires_human_approval: boolean;
  }> {
    const res = await api.post('/decisions/analyze-alternatives', data);
    return res.data;
  },

  async createDecision(data: any): Promise<ProjectDecision> {
    const res = await api.post('/decisions', data);
    return res.data;
  },

  async updateDecision(decisionId: number, data: any): Promise<ProjectDecision> {
    const res = await api.put(`/decisions/${decisionId}`, data);
    return res.data;
  },

  async voteOnDecision(
    decisionId: number,
    data: { selected_alternative?: string; vote: 'APPROVE' | 'REJECT' | 'ABSTAIN'; comment?: string }
  ): Promise<DecisionVote> {
    const res = await api.post(`/decisions/${decisionId}/vote`, data);
    return res.data;
  },

  async approveDecision(
    decisionId: number,
    data: { selected_alternative?: string; rationale?: string; save_to_memory?: boolean }
  ): Promise<ProjectDecision> {
    const res = await api.post(`/decisions/${decisionId}/approve`, data);
    return res.data;
  },

  async getConflicts(projectId: number): Promise<DecisionConflict[]> {
    const res = await api.get(`/decisions/conflicts/${projectId}`);
    return res.data;
  },

  async resolveConflict(
    conflictId: number,
    status: string,
    resolutionNote: string
  ): Promise<DecisionConflict> {
    const res = await api.put(`/decisions/conflicts/${conflictId}/resolve`, {
      status,
      resolution_note: resolutionNote,
    });
    return res.data;
  },
};
