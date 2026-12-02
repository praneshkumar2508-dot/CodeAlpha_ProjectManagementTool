import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Kanban,
  Clock,
  Users,
  Plus,
  Trash2,
} from 'lucide-react';
import { projectService } from '../services/projects';
import { taskService } from '../services/tasks';
import { memoryService } from '../services/memory';
import { teamService } from '../services/team';
import { Project, Task, ProjectMember, User } from '../types';
import { KanbanBoard } from '../components/kanban/KanbanBoard';
import { Modal } from '../components/common/Modal';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';
import { useWorkspace } from '../context/WorkspaceContext';

export const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id || '0');
  const navigate = useNavigate();
  const { setActiveProject } = useWorkspace();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<'board' | 'timeline' | 'members' | 'settings'>('board');
  const [isLoading, setIsLoading] = useState(true);

  // Add Member Modal
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState('CONTRIBUTOR');
  const [isAddingMember, setIsAddingMember] = useState(false);

  useEffect(() => {
    if (projectId) {
      loadProjectData();
    }
  }, [projectId]);

  const loadProjectData = async () => {
    try {
      const [projData, tasksData, membersData, timelineData, usersData] = await Promise.all([
        projectService.getProject(projectId),
        taskService.getTasks({ project_id: projectId }),
        projectService.getMembers(projectId),
        memoryService.getProjectTimeline(projectId),
        teamService.getUsers(),
      ]);
      setProject(projData);
      setTasks(tasksData);
      setMembers(membersData);
      setTimeline(timelineData);
      setAllUsers(usersData);
      setActiveProject(projData);
    } catch (err) {
      console.error('Failed to load project details:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    setIsAddingMember(true);
    try {
      await projectService.addMember(projectId, parseInt(selectedUserId), selectedRole);
      setSelectedUserId('');
      setIsAddMemberOpen(false);
      loadProjectData();
    } catch (err) {
      console.error('Failed to add member:', err);
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (userId: number) => {
    if (!confirm('Remove member from project?')) return;
    try {
      await projectService.removeMember(projectId, userId);
      loadProjectData();
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
        <p className="text-sm font-semibold text-zinc-900">Project not found or access unauthorized.</p>
        <button
          onClick={() => navigate('/projects')}
          className="mt-4 px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-medium"
        >
          Return to Projects
        </button>
      </div>
    );
  }

  const existingMemberIds = members.map((m) => m.user?.id || m.user_id);
  const eligibleUsers = allUsers.filter((u) => !existingMemberIds.includes(u.id));

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Project Banner & Meta Header */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-100 text-zinc-800 border border-zinc-200">
              {project.key}
            </span>
            <StatusBadge status={project.status} />
            <PriorityBadge priority={project.priority} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{project.name}</h1>
          <p className="text-xs text-zinc-500 mt-1 max-w-2xl leading-relaxed">{project.description}</p>
        </div>

        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">Project Manager</p>
            <p className="text-xs font-semibold text-zinc-900">{project.manager?.full_name || 'Unassigned'}</p>
          </div>
          {project.manager && (
            <img
              src={
                project.manager.avatar_url ||
                `https://api.dicebear.com/7.x/initials/svg?seed=${project.manager.full_name}`
              }
              alt={project.manager.full_name}
              className="w-10 h-10 rounded-full border border-zinc-200 object-cover"
            />
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-zinc-200 gap-2">
        <button
          onClick={() => setActiveTab('board')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'board'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <Kanban className="w-4 h-4 text-[#0070F3]" />
          <span>Kanban Board</span>
          <span className="text-[10px] font-medium bg-zinc-100 px-2 py-0.5 rounded-full text-zinc-600 border border-zinc-200">
            {tasks.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('timeline')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'timeline'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <Clock className="w-4 h-4 text-zinc-500" />
          <span>Project Timeline</span>
        </button>

        <button
          onClick={() => setActiveTab('members')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'members'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <Users className="w-4 h-4 text-zinc-500" />
          <span>Team Roster</span>
          <span className="text-[10px] font-medium bg-zinc-100 px-2 py-0.5 rounded-full text-zinc-600 border border-zinc-200">
            {members.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Visual Kanban Board */}
      {activeTab === 'board' && (
        <KanbanBoard
          tasks={tasks}
          projectId={projectId}
          projectMembers={members}
          onTasksChanged={loadProjectData}
        />
      )}

      {/* Tab 2: Chronological Project Timeline */}
      {activeTab === 'timeline' && (
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Milestone Timeline
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Verifiable event progression recorded in the Project Memory Vault.
              </p>
            </div>
          </div>

          <div className="relative border-l-2 border-zinc-200 ml-4 pl-6 space-y-6">
            {timeline.length === 0 ? (
              <p className="text-xs text-zinc-400 italic">No events recorded in timeline yet.</p>
            ) : (
              timeline.map((evt) => (
                <div key={evt.id} className="relative group">
                  {/* Dot */}
                  <span className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full bg-[#0070F3] border-2 border-white" />
                  <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200 hover:border-zinc-300 transition-colors">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-zinc-900">{evt.title}</span>
                      <span className="text-[10px] font-medium text-[#0070F3] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        {evt.badge}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 mt-1">{evt.description}</p>
                    <div className="mt-2 text-[10px] text-zinc-400 flex items-center gap-2">
                      <span>By {evt.actor}</span>
                      <span>•</span>
                      <span>{new Date(evt.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Team Members Roster */}
      {activeTab === 'members' && (
        <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Project Roster & Roles</h3>
              <p className="text-xs text-zinc-500 mt-0.5">Collaborators assigned to project tasks and delivery.</p>
            </div>

            <button
              onClick={() => setIsAddMemberOpen(true)}
              className="flex items-center gap-1.5 text-xs font-medium bg-zinc-900 hover:bg-black text-white px-3.5 py-2 rounded-lg transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Member</span>
            </button>
          </div>

          <div className="divide-y divide-zinc-100">
            {members.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      m.user?.avatar_url ||
                      `https://api.dicebear.com/7.x/initials/svg?seed=${m.user?.full_name || 'User'}`
                    }
                    alt={m.user?.full_name || 'Member'}
                    className="w-8 h-8 rounded-full border border-zinc-200 object-cover"
                  />
                  <div>
                    <h5 className="text-xs font-semibold text-zinc-900">{m.user?.full_name || `Member #${m.user_id}`}</h5>
                    <p className="text-xs text-zinc-500">{m.user?.email || 'Active Team Member'} • {m.user?.department || 'Engineering'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-medium text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-full border border-zinc-200">
                    {m.project_role}
                  </span>
                  <button
                    onClick={() => handleRemoveMember(m.user?.id || m.user_id)}
                    className="text-zinc-400 hover:text-red-600 p-1 rounded-md transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      <Modal
        isOpen={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
        title="Add Project Member"
        description="Invite or assign team members from your workspace to this project."
      >
        <form onSubmit={handleAddMember} className="space-y-4 font-inter">
          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Select User *</label>
            <select
              required
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="">Select a user...</option>
              {eligibleUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email} - {u.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Project Role</label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="CONTRIBUTOR">Contributor</option>
              <option value="LEAD">Team Lead</option>
              <option value="MANAGER">Project Manager</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsAddMemberOpen(false)}
              className="text-xs px-3.5 py-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAddingMember || !selectedUserId}
              className="text-xs font-medium bg-zinc-900 hover:bg-black text-white px-4 py-2 rounded-lg transition-colors shadow-sm disabled:opacity-50"
            >
              {isAddingMember ? 'Adding...' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ProjectDetail;
