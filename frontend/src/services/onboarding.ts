import { api } from './api';
import {
  OnboardingProgress,
  StageValidationResponse,
  ProjectMember,
} from '../types';

export const onboardingService = {
  async getStatus(): Promise<OnboardingProgress> {
    const res = await api.get('/onboarding/status');
    return res.data;
  },

  async start(): Promise<OnboardingProgress> {
    const res = await api.post('/onboarding/start');
    return res.data;
  },

  async skip(): Promise<OnboardingProgress> {
    const res = await api.post('/onboarding/skip');
    return res.data;
  },

  async restart(): Promise<OnboardingProgress> {
    const res = await api.post('/onboarding/restart');
    return res.data;
  },

  async resetSandbox(): Promise<OnboardingProgress> {
    const res = await api.post('/onboarding/reset-sandbox');
    return res.data;
  },

  async updateStep(currentStage: number, lastVisitedStep: string): Promise<OnboardingProgress> {
    const res = await api.post('/onboarding/step', {
      current_stage: currentStage,
      last_visited_step: lastVisitedStep,
    });
    return res.data;
  },

  async validateStage(stageNum: number): Promise<StageValidationResponse> {
    const res = await api.post(`/onboarding/validate-stage/${stageNum}`);
    return res.data;
  },

  async assignLeader(
    projectId: number,
    responsibilities: string,
    skills: string[]
  ): Promise<ProjectMember> {
    const res = await api.post(
      `/onboarding/sandbox/assign-leader?project_id=${projectId}`,
      { responsibilities, skills }
    );
    return res.data;
  },

  async addSandboxMember(
    projectId: number,
    data: {
      full_name: string;
      role: string;
      skills: string[];
      responsibilities: string;
      availability_hours_per_week?: number;
      years_experience?: number;
    }
  ): Promise<ProjectMember> {
    const res = await api.post(
      `/onboarding/sandbox/members?project_id=${projectId}`,
      data
    );
    return res.data;
  },
};
