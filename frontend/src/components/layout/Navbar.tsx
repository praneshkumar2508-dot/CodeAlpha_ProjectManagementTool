import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  User as UserIcon,
  LogOut,
  ChevronDown,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotifications } from '../../context/NotificationContext';
import { useWalkthrough } from '../../context/WalkthroughContext';
import { Badge } from '../common/Badge';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { activeWorkspace, workspaces, setActiveWorkspace, activeProject, projects, setActiveProject } = useWorkspace();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const { isWalkthroughActive, progress, resumeWalkthrough } = useWalkthrough();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const navigate = useNavigate();

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate(`/projects?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  return (
    <header className="h-14 bg-white/80 backdrop-blur-md border-b border-zinc-200/80 sticky top-0 z-30 px-6 flex items-center justify-between font-inter text-zinc-900">
      {/* Left: Workspace & Project Navigation */}
      <div className="flex items-center gap-3">
        {/* Workspace selector */}
        <div className="relative flex items-center bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1 text-xs">
          <span className="w-2 h-2 rounded-full bg-[#0070F3] mr-2 flex-shrink-0" />
          <select
            value={activeWorkspace?.id || ''}
            onChange={(e) => {
              const ws = workspaces.find((w) => w.id === parseInt(e.target.value));
              if (ws) setActiveWorkspace(ws);
            }}
            className="text-xs font-medium text-zinc-900 bg-transparent border-none focus:outline-none cursor-pointer pr-1"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id} className="bg-white text-zinc-900">
                {ws.name}
              </option>
            ))}
          </select>
        </div>

        {/* Project selector breadcrumb */}
        {projects.length > 0 && (
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-zinc-300">/</span>
            <div className="relative flex items-center bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1 text-xs">
              <span className="text-[11px] font-medium text-zinc-400 mr-1.5 uppercase">Project:</span>
              <select
                value={activeProject?.id || ''}
                onChange={(e) => {
                  const p = projects.find((proj) => proj.id === parseInt(e.target.value));
                  if (p) {
                    setActiveProject(p);
                    navigate(`/projects/${p.id}`);
                  }
                }}
                className="text-xs font-medium text-zinc-900 bg-transparent border-none focus:outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white text-zinc-900">
                    {p.name} [{p.key}]
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Center: Global Search Bar */}
      <form
        onSubmit={handleGlobalSearch}
        className="hidden md:flex items-center flex-1 max-w-md mx-6"
      >
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search projects, tasks, memory..."
            className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg pl-8 pr-12 py-1.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
          />
          <div className="absolute right-2 top-1.5 flex items-center px-1.5 py-0.5 rounded bg-zinc-200/60 border border-zinc-300/60 text-[10px] font-medium text-zinc-500">
            <span>⌘K</span>
          </div>
        </div>
      </form>

      {/* Right: Actions, Notifications & Profile */}
      <div className="flex items-center gap-3">
        {/* Sandbox Indicator or Resume Walkthrough Trigger */}
        {isWalkthroughActive ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Sandbox Active</span>
          </div>
        ) : progress?.status === 'IN_PROGRESS' ? (
          <button
            onClick={resumeWalkthrough}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-medium shadow-sm transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0070F3]" />
            <span className="hidden sm:inline">Resume Walkthrough</span>
          </button>
        ) : (
          <Link
            to="/help"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 text-xs font-medium shadow-sm transition-all"
            title="Help & Campus Connect AI Walkthrough"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#0070F3]" />
            <span className="hidden sm:inline">Help</span>
          </Link>
        )}

        {/* AI System Badge */}
        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0070F3]/10 border border-[#0070F3]/20 text-[#0070F3] text-[11px] font-medium">
          <Sparkles className="w-3 h-3 text-[#0070F3]" />
          <span>AI Copilot Active</span>
        </div>

        {/* Real-time Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-lg text-zinc-500 hover:text-zinc-800 bg-white hover:bg-zinc-50 border border-zinc-200 shadow-sm transition-colors"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#0070F3] text-white text-[9px] font-bold rounded-full flex items-center justify-center shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-zinc-200 py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between px-4 pb-2.5 border-b border-zinc-100">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-zinc-900 text-xs">Notifications</h4>
                  {unreadCount > 0 && <Badge variant="cyan" size="sm">{unreadCount} new</Badge>}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs text-[#0070F3] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-400">
                    No new notifications. You are all caught up!
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        if (!notif.is_read) markAsRead(notif.id);
                        if (notif.link_url) {
                          navigate(notif.link_url);
                          setShowNotifications(false);
                        }
                      }}
                      className={`p-3.5 hover:bg-zinc-50 cursor-pointer transition-colors ${!notif.is_read ? 'bg-blue-50/40' : ''
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-zinc-900">{notif.title}</p>
                        {!notif.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#0070F3] mt-1 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{notif.message}</p>
                      <span className="text-[10px] text-zinc-400 mt-1.5 block">
                        {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 p-1 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 shadow-sm transition-colors"
          >
            <div className="relative">
              <img
                src={user?.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=User'}
                alt={user?.full_name}
                className="w-7 h-7 rounded-full border border-zinc-200 object-cover"
              />
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-white" />
            </div>
            <div className="text-left hidden md:block pr-1">
              <p className="text-xs font-semibold text-zinc-900 leading-none">{user?.full_name}</p>
              <p className="text-[10px] text-zinc-400 capitalize mt-0.5">
                {user?.role?.toLowerCase()?.replace('_', ' ')}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-zinc-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-2 border-b border-zinc-100">
                <p className="text-xs font-semibold text-zinc-900">{user?.full_name}</p>
                <p className="text-xs text-zinc-400 truncate">{user?.email}</p>
                <div className="mt-1.5">
                  <Badge variant="violet" size="sm">{user?.role}</Badge>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 px-4 py-2 text-xs text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                >
                  <UserIcon className="w-4 h-4 text-zinc-400" />
                  <span>Profile & Workspace</span>
                </Link>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                    navigate('/login');
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 text-left transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
