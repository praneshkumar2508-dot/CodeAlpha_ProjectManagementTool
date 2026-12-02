import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckCircle2,
  AlertCircle,
  Users,
  Calendar,
  Activity,
  ArrowRight,
  Sparkles,
  Zap,
  Layers,
  ArrowUpRight,
  Plus,
  Loader2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { dashboardService } from '../services/dashboard';
import { DashboardMetrics } from '../types';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';

const STATUS_LIGHT_COLORS: Record<string, string> = {
  TODO: '#A1A1AA',
  IN_PROGRESS: '#0070F3',
  IN_REVIEW: '#7C3AED',
  COMPLETED: '#059669',
  BLOCKED: '#DC2626',
};

export const Dashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadMetrics();
  }, []);

  const loadMetrics = async () => {
    try {
      const data = await dashboardService.getMetrics();
      setMetrics(data);
    } catch (err) {
      console.error('Failed to load metrics:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#0070F3]" />
        <span className="text-xs text-zinc-500 font-medium">Loading workspace metrics...</span>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-zinc-900">Unable to establish connection to the backend API.</p>
        <button
          onClick={loadMetrics}
          className="mt-4 px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-medium hover:bg-black transition-colors"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const chartData = Object.entries(metrics.status_breakdown || {}).map(([key, count]) => ({
    name: key.replace('_', ' '),
    count,
    color: STATUS_LIGHT_COLORS[key] || '#0070F3',
  }));

  const completionPct =
    metrics.total_tasks > 0
      ? Math.round((metrics.completed_tasks / metrics.total_tasks) * 100)
      : 0;

  // Real data-driven AI Insights Engine
  const aiInsights = [];
  if (metrics.overdue_tasks > 0) {
    aiInsights.push({
      type: 'warning',
      title: 'Overdue Milestones Detected',
      message: `${metrics.overdue_tasks} deliverable${metrics.overdue_tasks > 1 ? 's are' : ' is'} past target deadline. Run What-If Simulator to assess schedule impact.`,
      link: '/simulator',
      action: 'Run Simulator',
    });
  }
  if (metrics.status_breakdown?.BLOCKED && metrics.status_breakdown.BLOCKED > 0) {
    aiInsights.push({
      type: 'error',
      title: 'Active Dependency Blockers',
      message: `${metrics.status_breakdown.BLOCKED} task(s) marked blocked by pending prerequisites. Review Decision Center to resolve conflicts.`,
      link: '/decisions',
      action: 'Review Conflicts',
    });
  }
  if (metrics.team_workload && metrics.team_workload.some((m) => m.workload > 80)) {
    const highLoadMember = metrics.team_workload.find((m) => m.workload > 80);
    aiInsights.push({
      type: 'info',
      title: 'Workload Concentration Alert',
      message: `${highLoadMember?.name} has reached ${highLoadMember?.workload}% utilization. Smart Team Formation can redistribute tasks.`,
      link: '/team-formation',
      action: 'Rebalance Team',
    });
  }
  if (aiInsights.length === 0) {
    aiInsights.push({
      type: 'success',
      title: 'Optimal Delivery Velocity',
      message: `Delivery velocity is steady. ${metrics.completed_tasks} tasks delivered (${completionPct}% overall progress) across ${metrics.active_projects} active project(s).`,
      link: '/reports',
      action: 'Generate Report',
    });
  }

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Vercel-inspired Hero Section */}
      <div className="bg-white rounded-xl border border-zinc-200/80 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0070F3] border border-blue-200 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0070F3]" />
              <span>Workspace Intelligence</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              Overview & Analytics
            </h1>
            <p className="text-sm text-zinc-500 font-normal max-w-xl leading-relaxed">
              Your projects, tasks, and intelligence in one unified workspace. Real-time project telemetry and automated delivery insights.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-black text-white font-medium text-xs shadow-sm transition-all active:scale-[0.99]"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project</span>
            </Link>
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 font-medium text-xs shadow-sm transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#0070F3]" />
              <span>AI Insights</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Analytics Cards Grid (Real Backend Data) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5 sm:gap-4">
        {/* Total Projects */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Projects</span>
            <FolderKanban className="w-4 h-4 text-zinc-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{metrics.total_projects}</p>
          <div className="flex items-center gap-1.5 mt-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0070F3]" />
            <span className="text-xs text-zinc-500">
              {metrics.active_projects} active / {metrics.completed_projects} done
            </span>
          </div>
        </div>

        {/* Active Projects */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Active</span>
            <Zap className="w-4 h-4 text-[#0070F3]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#0070F3] tracking-tight">{metrics.active_projects}</p>
          <p className="text-xs text-zinc-500 mt-2">Live workstreams</p>
        </div>

        {/* Total Tasks */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Total Tasks</span>
            <Layers className="w-4 h-4 text-zinc-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{metrics.total_tasks}</p>
          <div className="flex items-center gap-1.5 mt-2">
            <span className="text-xs font-semibold text-zinc-900">{completionPct}%</span>
            <span className="text-xs text-zinc-500">completed</span>
          </div>
        </div>

        {/* Completed Tasks */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-emerald-600 tracking-tight">{metrics.completed_tasks}</p>
          <p className="text-xs text-zinc-500 mt-2">Delivered items</p>
        </div>

        {/* Overdue Tasks */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Overdue</span>
            <AlertCircle className={`w-4 h-4 ${metrics.overdue_tasks > 0 ? 'text-red-500' : 'text-zinc-400'}`} />
          </div>
          <p className={`text-2xl sm:text-3xl font-bold tracking-tight ${metrics.overdue_tasks > 0 ? 'text-red-600' : 'text-zinc-900'}`}>
            {metrics.overdue_tasks}
          </p>
          <p className={`text-xs mt-2 ${metrics.overdue_tasks > 0 ? 'text-red-600 font-medium' : 'text-zinc-500'}`}>
            {metrics.overdue_tasks > 0 ? 'Requires attention' : 'On track'}
          </p>
        </div>

        {/* Team Members Count */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-zinc-200/80 shadow-sm transition-all hover:border-zinc-300 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">Team Size</span>
            <Users className="w-4 h-4 text-zinc-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{metrics.team_workload?.length || 0}</p>
          <p className="text-xs text-zinc-500 mt-2">Active members</p>
        </div>
      </div>

      {/* AI Real-Time Insights Panel */}
      <div className="bg-white rounded-xl border border-zinc-200/80 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[#0070F3]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              AI Insights & Diagnostics
            </h3>
            <p className="text-xs text-zinc-500">Automated synthesis based on real-time task constraints and team capacity.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {aiInsights.map((insight, idx) => (
            <div
              key={idx}
              className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 flex flex-col justify-between hover:border-zinc-300 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-zinc-900">{insight.title}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${insight.type === 'warning'
                      ? 'bg-amber-500'
                      : insight.type === 'error'
                        ? 'bg-red-500'
                        : 'bg-[#0070F3]'
                      }`}
                  />
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">{insight.message}</p>
              </div>

              <Link
                to={insight.link}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0070F3] hover:underline"
              >
                <span>{insight.action}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Analytics Charts & Team Workload */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task Lifecycle Distribution Chart */}
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Task Status Distribution
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">Real-time breakdown across Kanban board columns</p>
            </div>
            <span className="text-xs font-medium text-zinc-600 px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200">
              {metrics.total_tasks} Total Tasks
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px',
                    borderColor: '#E4E4E7',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                    color: '#18181B',
                    fontSize: '12px',
                  }}
                  cursor={{ fill: 'rgba(0, 0, 0, 0.03)' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Team Workload Capacity */}
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Team Workload Balance</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Active allocation and capacity utilization</p>
              </div>
              <Users className="w-4 h-4 text-zinc-400" />
            </div>

            <div className="space-y-3.5">
              {metrics.team_workload.map((m, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-zinc-800">{m.name}</span>
                    <span className="text-zinc-500 font-medium">
                      {m.workload}% ({m.active_tasks} tasks)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden border border-zinc-200">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${m.workload > 80
                        ? 'bg-red-500'
                        : m.workload > 50
                          ? 'bg-amber-500'
                          : 'bg-[#0070F3]'
                        }`}
                      style={{ width: `${Math.min(100, m.workload)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/team-formation"
            className="mt-6 w-full text-center py-2 rounded-lg text-xs font-medium text-[#0070F3] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors block"
          >
            Launch Smart Team Formation →
          </Link>
        </div>
      </div>

      {/* Two Column Section: My Assignments & Upcoming Deadlines / Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* My Assignments */}
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">My Assigned Tasks</h3>
              <p className="text-xs text-zinc-500 mt-0.5">Tasks currently assigned to your account</p>
            </div>
            <Link to="/my-tasks" className="text-xs font-medium text-[#0070F3] hover:underline flex items-center gap-1">
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-zinc-100">
            {metrics.my_assignments.length === 0 ? (
              <p className="text-xs text-zinc-400 py-6 text-center italic">
                No active tasks assigned to your profile.
              </p>
            ) : (
              metrics.my_assignments.map((task) => (
                <Link
                  key={task.id}
                  to={`/projects/${task.project_id}?taskId=${task.id}`}
                  className="py-3 flex items-center justify-between hover:bg-zinc-50 rounded-lg px-2 transition-colors block group"
                >
                  <div className="min-w-0 pr-3">
                    <h5 className="text-xs font-medium text-zinc-900 group-hover:text-[#0070F3] transition-colors truncate">
                      {task.title}
                    </h5>
                    <p className="text-[10px] text-zinc-400 mt-0.5">{task.project_name}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Deadlines & Recent Activities */}
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-6">
          {/* Upcoming Deadlines */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-zinc-400" />
                Upcoming Deadlines
              </h3>
            </div>
            <div className="space-y-2">
              {metrics.upcoming_deadlines.length === 0 ? (
                <p className="text-xs text-zinc-400 py-2 italic">No imminent deadlines on project calendar.</p>
              ) : (
                metrics.upcoming_deadlines.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 truncate">{item.title}</p>
                      <p className="text-[10px] text-zinc-500">{item.assignee_name} • {item.project_name}</p>
                    </div>
                    <span className="text-[10px] font-medium text-[#0070F3] bg-blue-50 px-2.5 py-1 rounded border border-blue-200 flex-shrink-0">
                      {new Date(item.due_date!).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Activity Log */}
          <div className="pt-4 border-t border-zinc-100">
            <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-zinc-400" />
              Recent Activity
            </h3>
            <div className="space-y-2.5">
              {metrics.recent_activities.map((act) => (
                <div key={act.id} className="text-xs text-zinc-600 flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0070F3] mt-1.5 flex-shrink-0" />
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-900">{act.user_name}</span>{' '}
                    <span className="text-zinc-600">{act.details || act.action}</span>
                    <span className="text-[10px] text-zinc-400 ml-2">
                      {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
