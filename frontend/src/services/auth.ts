import { api } from './api';
import { User } from '../types';

export const authService = {
  async register(data: any): Promise<{ access_token: string; user: User }> {
    const res = await api.post('/auth/register', data);
    return res.data;
  },

  async login(email: string, password: string): Promise<{ access_token: string; user: User }> {
    const res = await api.post('/auth/login/json', { email, password });
    return res.data;
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  },

  async validateResetToken(token: string): Promise<{ valid: boolean; message: string }> {
    const res = await api.get('/auth/reset-password/validate', {
      params: { token },
    });
    return res.data;
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const res = await api.post('/auth/reset-password', {
      token,
      new_password: newPassword,
    });
    return res.data;
  },

  async startGoogleOAuth(): Promise<{ authorization_url: string }> {
    const res = await api.get('/auth/google/start');
    return res.data;
  },

  async exchangeGoogleCode(code: string): Promise<{ access_token: string; user: User }> {
    const res = await api.post('/auth/google/exchange', { code });
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await api.get('/auth/me');
    return res.data;
  },

  async updateMe(data: Partial<User>): Promise<User> {
    const res = await api.put('/auth/me', data);
    return res.data;
  },

  logout() {
    localStorage.removeItem('teamflow_token');
    localStorage.removeItem('teamflow_user');
  },
};
