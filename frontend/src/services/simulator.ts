import { api } from './api';
import { SimulationResult } from '../types';

export const simulatorService = {
  async simulate(data: {
    project_id: number;
    name: string;
    scenario_type: string;
    parameters: any;
  }): Promise<SimulationResult> {
    const res = await api.post('/simulator/simulate', data);
    return res.data;
  },

  async saveSimulation(data: {
    project_id: number;
    name: string;
    scenario_type: string;
    parameters: any;
  }): Promise<any> {
    const res = await api.post('/simulator/save', data);
    return res.data;
  },

  async getHistory(projectId: number): Promise<any[]> {
    const res = await api.get(`/simulator/history/${projectId}`);
    return res.data;
  },

  async applySimulation(simulationId: number): Promise<any> {
    const res = await api.post(`/simulator/${simulationId}/apply`);
    return res.data;
  }
};

