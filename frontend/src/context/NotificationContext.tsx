import React, { createContext, useContext, useState, useEffect } from 'react';
import { NotificationItem } from '../types';
import { dashboardService } from '../services/dashboard';
import { wsClient } from '../services/websocket';
import { useAuth } from './AuthContext';

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  toast: { title: string; message: string } | null;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissToast: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  const refreshNotifications = async () => {
    if (!user) return;
    try {
      const [list, count] = await Promise.all([
        dashboardService.getNotifications(),
        dashboardService.getUnreadCount()
      ]);
      setNotifications(list);
      setUnreadCount(count);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  useEffect(() => {
    if (user) {
      refreshNotifications();

      const unsubscribe = wsClient.addListener((data) => {
        if (data.type === 'NOTIFICATION' && data.notification) {
          setToast({
            title: data.notification.title,
            message: data.notification.message,
          });
          refreshNotifications();

          // Auto dismiss toast after 6 seconds
          setTimeout(() => {
            setToast(null);
          }, 6000);
        }
      });

      return () => {
        unsubscribe();
      };
    }
  }, [user]);

  const markAsRead = async (id: number) => {
    await dashboardService.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllAsRead = async () => {
    await dashboardService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const dismissToast = () => setToast(null);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        toast,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        dismissToast,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

