import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Clock, ArrowUpRight } from 'lucide-react';
import { taskService } from '../services/tasks';
import { Task } from '../types';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';

export const MyTasks: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadMyTasks();
  }, [statusFilter]);

  const loadMyTasks = async () => {
    try {
      const data = await taskService.getMyTasks(statusFilter || undefined);
      setTasks(data);
    } catch (err) {
      console.error('Failed to load my tasks:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickStatusChange = async (taskId: number, newStatus: string) => {
    try {
      await taskService.updateTask(taskId, { status: newStatus });
      loadMyTasks();
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">My Tasks</h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Deliverables assigned to you across all workspace projects.
          </p>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {['', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED', 'BLOCKED'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${statusFilter === st
              ? 'bg-zinc-900 text-white shadow-sm'
              : 'bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 border border-zinc-200'
              }`}
          >
            {st ? st.replace('_', ' ') : 'All Tasks'}
          </button>
        ))}
      </div>

      {/* Task List Table */}
      {isLoading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
          <CheckSquare className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-zinc-900">No tasks assigned</h4>
          <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
            You are all caught up! Once a manager assigns tasks to your profile, they will appear in this list.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200/80 shadow-sm overflow-hidden">
          <div className="divide-y divide-zinc-100">
            {tasks.map((task) => {
              const isOverdue =
                task.due_date &&
                new Date(task.due_date) < new Date() &&
                task.status !== 'COMPLETED';

              return (
                <div
                  key={task.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 pr-4">
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                      {task.project && (
                        <span className="text-[10px] font-mono font-medium text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                          {task.project.name} [{task.project.key}]
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/projects/${task.project_id}?taskId=${task.id}`}
                      className="text-sm font-semibold text-zinc-900 hover:text-[#0070F3] transition-colors block truncate"
                    >
                      {task.title}
                    </Link>
                    <p className="text-xs text-zinc-500 line-clamp-1">
                      {task.description || 'No detailed requirements provided.'}
                    </p>
                  </div>

                  {/* Actions & Dates */}
                  <div className="flex items-center gap-3 self-end sm:self-auto flex-shrink-0">
                    <div
                      className={`flex items-center gap-1.5 text-xs ${isOverdue ? 'text-red-600 font-medium' : 'text-zinc-500'
                        }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {task.due_date
                          ? new Date(task.due_date).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })
                          : 'No due date'}
                      </span>
                    </div>

                    {/* Quick status dropdown */}
                    <select
                      value={task.status}
                      onChange={(e) => handleQuickStatusChange(task.id, e.target.value)}
                      className="text-xs bg-white border border-zinc-200 rounded-lg p-1.5 text-zinc-800 focus:outline-none focus:border-[#0070F3] cursor-pointer"
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="BLOCKED">Blocked</option>
                    </select>

                    <Link
                      to={`/projects/${task.project_id}?taskId=${task.id}`}
                      className="p-1.5 text-zinc-400 hover:text-[#0070F3] rounded-lg hover:bg-zinc-100 transition-colors"
                      title="Open Task on Board"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyTasks;
