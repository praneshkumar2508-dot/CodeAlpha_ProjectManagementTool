import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { authService } from '../services/auth';
import { wsClient } from '../services/websocket';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  loginWithGoogleCode: (code: string) => Promise<User>;
  logout: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('teamflow_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('teamflow_token');
      if (storedToken) {
        try {
          const userData = await authService.getMe();
          setUser(userData);
          setToken(storedToken);
          wsClient.connect(userData.id);
        } catch (err) {
          console.error('Session expired:', err);
          authService.logout();
          setUser(null);
          setToken(null);
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  const persistSession = (accessToken: string, userData: User) => {
    localStorage.setItem('teamflow_token', accessToken);
    localStorage.setItem('teamflow_user', JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
    wsClient.connect(userData.id);
  };

  const login = async (email: string, password: string) => {
    const res = await authService.login(email, password);
    persistSession(res.access_token, res.user);
  };

  const register = async (data: any) => {
    const res = await authService.register(data);
    persistSession(res.access_token, res.user);
  };

  const loginWithGoogleCode = async (code: string): Promise<User> => {
    const res = await authService.exchangeGoogleCode(code);
    persistSession(res.access_token, res.user);
    return res.user;
  };

  const logout = () => {
    authService.logout();
    wsClient.disconnect();
    setUser(null);
    setToken(null);
  };

  const updateUser = (updated: User) => {
    setUser(updated);
    localStorage.setItem('teamflow_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, register, loginWithGoogleCode, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
