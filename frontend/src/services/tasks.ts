import { api } from './api';
import { Task, TaskComment, TaskDependency } from '../types';

export const taskService = {
  async getTasks(params?: { project_id?: number; status?: string; priority?: string; assignee_id?: number; search?: string }): Promise<Task[]> {
    const res = await api.get('/tasks', { params });
    return res.data;
  },

  async getMyTasks(status?: string): Promise<Task[]> {
    const res = await api.get('/tasks/my-tasks', { params: { status } });
    return res.data;
  },

  async getTask(id: number): Promise<Task> {
    const res = await api.get(`/tasks/${id}`);
    return res.data;
  },

  async createTask(data: any): Promise<Task> {
    const res = await api.post('/tasks', data);
    return res.data;
  },

  async updateTask(id: number, data: any): Promise<Task> {
    const res = await api.put(`/tasks/${id}`, data);
    return res.data;
  },

  async moveTask(id: number, status: string, orderIndex: number): Promise<Task> {
    const res = await api.put(`/tasks/${id}/move`, null, {
      params: { status, order_index: orderIndex }
    });
    return res.data;
  },

  async deleteTask(id: number): Promise<any> {
    const res = await api.delete(`/tasks/${id}`);
    return res.data;
  },

  async getComments(taskId: number): Promise<TaskComment[]> {
    const res = await api.get(`/comments/task/${taskId}`);
    return res.data;
  },

  async addComment(taskId: number, content: string): Promise<TaskComment> {
    const res = await api.post('/comments', { task_id: taskId, content });
    return res.data;
  },

  async deleteComment(commentId: number): Promise<any> {
    const res = await api.delete(`/comments/${commentId}`);
    return res.data;
  },

  async addDependency(taskId: number, dependsOnTaskId: number): Promise<TaskDependency> {
    const res = await api.post('/tasks/dependencies', {
      task_id: taskId,
      depends_on_task_id: dependsOnTaskId,
      dependency_type: 'FINISH_TO_START'
    });
    return res.data;
  },

  async deleteDependency(depId: number): Promise<any> {
    const res = await api.delete(`/tasks/dependencies/${depId}`);
    return res.data;
  }
};

