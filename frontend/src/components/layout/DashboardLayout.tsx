import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useNotifications } from '../../context/NotificationContext';
import { WalkthroughHUD } from '../onboarding/WalkthroughHUD';
import { X, Sparkles } from 'lucide-react';

export const DashboardLayout: React.FC = () => {
  const { toast, dismissToast } = useNotifications();

  return (
    <div className="min-h-screen flex bg-[#FAFAFA] text-zinc-900 font-inter antialiased">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />

        <main className="flex-1 p-5 sm:p-7 overflow-y-auto">
          {/* Toast Notification Banner if real-time event received */}
          {toast && (
            <div className="mb-6 p-4 rounded-xl bg-white border border-zinc-200 text-zinc-900 shadow-sm flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#0070F3]/10 border border-[#0070F3]/20 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#0070F3]" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0070F3]" />
                    {toast.title}
                  </h4>
                  <p className="text-xs text-zinc-500 mt-0.5">{toast.message}</p>
                </div>
              </div>
              <button
                onClick={dismissToast}
                className="text-zinc-400 hover:text-zinc-600 p-1 rounded-md hover:bg-zinc-100 transition-colors"
                aria-label="Dismiss toast"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>
      <WalkthroughHUD />
    </div>
  );
};

export default DashboardLayout;
