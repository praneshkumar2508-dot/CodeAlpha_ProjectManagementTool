import { api } from './api';
import { DashboardMetrics, NotificationItem, ActivityLog } from '../types';

export const dashboardService = {
  async getMetrics(): Promise<DashboardMetrics> {
    const res = await api.get('/dashboard/metrics');
    return res.data;
  },

  async getNotifications(): Promise<NotificationItem[]> {
    const res = await api.get('/notifications');
    return res.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await api.get('/notifications/unread-count');
    return res.data.unread_count;
  },

  async markNotificationRead(id: number): Promise<any> {
    const res = await api.put(`/notifications/${id}/read`);
    return res.data;
  },

  async markAllRead(): Promise<any> {
    const res = await api.post('/notifications/mark-all-read');
    return res.data;
  },

  async getActivities(projectId?: number): Promise<ActivityLog[]> {
    const res = await api.get('/activities', { params: { project_id: projectId } });
    return res.data;
  }
};

