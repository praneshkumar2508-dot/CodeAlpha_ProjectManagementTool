import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  BookOpen,
  Users2,
  Scale,
  SlidersHorizontal,
  FileBarChart,
  Settings,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';

export const Sidebar: React.FC = () => {
  const { user } = useAuth();
  const { activeProject } = useWorkspace();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const navItems = [
    { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
    { name: 'My Projects', to: '/projects', icon: FolderKanban },
    { name: 'My Tasks', to: '/my-tasks', icon: CheckSquare },
    { header: 'AI & COLLABORATION' },
    { name: 'Team Formation', to: '/team-formation', icon: Users2, tag: 'Smart' },
    { name: 'Decision Center', to: '/decisions', icon: Scale, tag: 'AI' },
    { name: 'What-If Simulator', to: '/simulator', icon: SlidersHorizontal, tag: 'Sim' },
    { name: 'Project Memory', to: '/memory', icon: BookOpen, tag: 'Vault' },
    { name: 'Reports', to: '/reports', icon: FileBarChart, tag: 'Export' },
    { header: 'SUPPORT' },
    { name: 'Help', to: '/help', icon: HelpCircle },
    { name: 'Settings', to: '/settings', icon: Settings },
  ];

  return (
    <aside
      className={`bg-white border-r border-zinc-200/80 min-h-screen flex flex-col justify-between transition-all duration-200 relative z-40 select-none font-inter ${isCollapsed ? 'w-16 py-5 px-2' : 'w-60 py-5 px-3'
        }`}
    >
      {/* Collapse Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-white border border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50 flex items-center justify-center shadow-sm transition-all z-50"
      >
        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      <div>
        {/* Vercel-inspired Minimalist Logo */}
        <Link
          to="/dashboard"
          className={`flex items-center gap-2.5 mb-6 px-2 group ${isCollapsed ? 'justify-center' : ''}`}
        >
          <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform duration-150">
            <svg
              className="w-4 h-4 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <polygon points="12 3 22 21 2 21" />
            </svg>
          </div>

          {!isCollapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-zinc-900">TEAM FLOW</span>
                <span className="text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200 uppercase">
                  AI
                </span>
              </div>
            </div>
          )}
        </Link>

        {/* Active Project Pill */}
        {activeProject && !isCollapsed && (
          <div className="px-3 py-2 mb-4 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Active Project</p>
              <p className="text-xs font-semibold text-zinc-900 truncate mt-0.5">{activeProject.name}</p>
            </div>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white text-zinc-700 rounded border border-zinc-200">
              {activeProject.key}
            </span>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="space-y-0.5">
          {navItems.map((item, index) => {
            if (item.header) {
              if (isCollapsed) {
                return <div key={index} className="my-2 border-t border-zinc-200" />;
              }
              return (
                <div
                  key={index}
                  className="pt-4 pb-1.5 px-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase"
                >
                  {item.header}
                </div>
              );
            }

            const Icon = item.icon!;
            return (
              <NavLink
                key={item.to}
                to={item.to!}
                title={isCollapsed ? item.name : undefined}
                className={({ isActive }) =>
                  `flex items-center ${isCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-2'
                  } rounded-lg text-xs transition-colors group relative ${isActive
                    ? 'bg-zinc-100 text-zinc-900 font-semibold border-l-2 border-[#0070F3]'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 font-normal'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? 'text-[#0070F3]' : 'text-zinc-400 group-hover:text-zinc-600'
                          }`}
                      />
                      {!isCollapsed && <span>{item.name}</span>}
                    </div>

                    {!isCollapsed && item.tag && (
                      <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                        {item.tag}
                      </span>
                    )}

                    {/* Active Bar for Collapsed View */}
                    {isCollapsed && isActive && (
                      <span className="absolute right-0 top-1.5 bottom-1.5 w-1 bg-[#0070F3] rounded-l" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer System Status & Help Walkthrough Trigger */}
      <div className={`pt-3 border-t border-zinc-200 space-y-2.5 ${isCollapsed ? 'text-center' : 'px-1'}`}>
        {!isCollapsed && (
          <Link
            to="/help"
            className="w-full flex items-center justify-between p-2 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-left transition-colors group"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 text-[#0070F3]" />
              <span className="text-xs font-medium text-zinc-800">
                Practical Walkthrough
              </span>
            </div>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white text-zinc-700 border border-zinc-200">
              HELP
            </span>
          </Link>
        )}

        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {!isCollapsed && (
              <span className="text-[11px] text-zinc-500 font-medium">
                Systems Normal
              </span>
            )}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] text-zinc-400 font-mono">v2.4</span>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

