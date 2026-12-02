import React, { useEffect, useState } from 'react';
import {
  Crown,
  UserPlus,
  CheckSquare,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Calendar,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
import { Project, ProjectMember, Task, User } from '../../types';
import { projectService } from '../../services/projects';
import { taskService } from '../../services/tasks';
import { teamService } from '../../services/team';
import { onboardingService } from '../../services/onboarding';
import { useAuth } from '../../context/AuthContext';
import { useWalkthrough } from '../../context/WalkthroughContext';
import { PriorityBadge, StatusBadge } from '../common/Badge';

interface Props {
  project: Project;
}

const ROLE_GUIDANCE: Record<string, { skills: string; responsibilities: string; guide: string }> = {
  'Frontend Developer': {
    skills: 'React, TypeScript, Tailwind CSS',
    responsibilities: 'Build responsive Campus Connect AI student dashboard, study room UI, and interactive forms.',
    guide: 'Builds client-side UI, state management, and real-time collaborative views.',
  },
  'Backend Developer': {
    skills: 'Python, FastAPI, REST APIs, WebSockets',
    responsibilities: 'Architect FastAPI API endpoints, authentication guards, and matching microservices.',
    guide: 'Designs APIs, server performance, AI integrations, and data pipelines.',
  },
  'UI/UX Designer': {
    skills: 'Figma, UI/UX Design, Accessibility, Design Systems',
    responsibilities: 'Craft accessible campus user journeys, wireframes, and consistent visual design tokens.',
    guide: 'Shapes user workflows, usability, wireframes, and WCAG accessibility.',
  },
  'Database Engineer': {
    skills: 'PostgreSQL, SQLAlchemy, Indexing, Data Modeling',
    responsibilities: 'Design normalized relational schema, task dependency graphs, and query performance.',
    guide: 'Maintains data integrity, migrations, indexing, and query optimization.',
  },
};

export const TeamAllocationWorkspace: React.FC<Props> = ({ project }) => {
  const { user } = useAuth();
  const { isWalkthroughActive, markStepActionDone, currentStep } = useWalkthrough();

  const isSandbox = Boolean(project.is_sandbox || project.is_practice);

  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Leader assignment form
  const [leaderResponsibilities, setLeaderResponsibilities] = useState(
    'Lead Campus Connect AI architecture, unblock cross-functional sprints, and govern technical decisions.'
  );
  const [leaderSkills, setLeaderSkills] = useState('System Architecture, Agile Leadership, Full-Stack Review');
  const [isAssigningLeader, setIsAssigningLeader] = useState(false);

  // Add Member form
  const [memberName, setMemberName] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [memberRole, setMemberRole] = useState('Frontend Developer');
  const [memberSkills, setMemberSkills] = useState(ROLE_GUIDANCE['Frontend Developer'].skills);
  const [memberResp, setMemberResp] = useState(ROLE_GUIDANCE['Frontend Developer'].responsibilities);
  const [isAddingMember, setIsAddingMember] = useState(false);

  // Create Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssigneeId, setTaskAssigneeId] = useState<string>('');
  const [taskPriority, setTaskPriority] = useState('HIGH');
  const [taskEstHours, setTaskEstHours] = useState('8');
  const [taskDueDate, setTaskDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  const loadWorkspaceData = async () => {
    try {
      const [mData, tData, uData] = await Promise.all([
        projectService.getMembers(project.id),
        taskService.getTasks({ project_id: project.id }),
        teamService.getUsers(undefined, undefined, project.id),
      ]);
      setMembers(mData);
      setTasks(tData);
      setAllUsers(uData);

      // Update guided walkthrough verification flags based on live backend records
      if (isWalkthroughActive && currentStep.stage === 2) {
        const leaderEntry = mData.find(
          (m) =>
            m.user_id === user?.id &&
            ['TEAM_LEADER', 'MANAGER', 'LEAD'].includes(m.project_role) &&
            Boolean(m.responsibilities?.trim())
        );
        if (leaderEntry) markStepActionDone('stage2-assign-leader');

        const others = mData.filter(
          (m) => m.user_id !== user?.id && Boolean(m.responsibilities) && Boolean(m.assigned_skills)
        );
        if (others.length >= 2) markStepActionDone('stage2-add-members');

        const assignedTasks = tData.filter((t) => t.assignee_id && t.due_date);
        if (assignedTasks.length >= 2) markStepActionDone('stage2-create-tasks');
      }
    } catch (err) {
      console.error('Failed to load team roster & tasks:', err);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [project.id]);

  const handleRoleSelect = (roleName: string) => {
    setMemberRole(roleName);
    const preset = ROLE_GUIDANCE[roleName];
    if (preset) {
      setMemberSkills(preset.skills);
      setMemberResp(preset.responsibilities);
    }
  };

  const handleAssignSelfLeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !leaderResponsibilities.trim()) return;
    setIsAssigningLeader(true);
    setErrorMsg(null);
    try {
      const skillsArr = leaderSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (isSandbox) {
        await onboardingService.assignLeader(project.id, leaderResponsibilities.trim(), skillsArr);
      } else {
        const existing = members.find((m) => m.user_id === user.id);
        if (existing) {
          await projectService.updateMember(
            project.id,
            user.id,
            'TEAM_LEADER',
            leaderResponsibilities.trim(),
            JSON.stringify(skillsArr)
          );
        } else {
          await projectService.addMember(
            project.id,
            user.id,
            'TEAM_LEADER',
            leaderResponsibilities.trim(),
            JSON.stringify(skillsArr)
          );
        }
      }
      setStatusMsg('You are assigned as Team Leader with defined responsibilities.');
      markStepActionDone('stage2-assign-leader');
      await loadWorkspaceData();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to assign team leader.');
    } finally {
      setIsAssigningLeader(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsAddingMember(true);
    try {
      const skillsArr = memberSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (isSandbox) {
        if (!memberName.trim() || !memberResp.trim() || skillsArr.length === 0) {
          setErrorMsg('Enter member name, role skills, and responsibilities.');
          setIsAddingMember(false);
          return;
        }
        await onboardingService.addSandboxMember(project.id, {
          full_name: memberName.trim(),
          role: memberRole,
          skills: skillsArr,
          responsibilities: memberResp.trim(),
        });
        setMemberName('');
      } else {
        if (!selectedUserId) {
          setErrorMsg('Select a user to add to this project.');
          setIsAddingMember(false);
          return;
        }
        await projectService.addMember(
          project.id,
          parseInt(selectedUserId),
          memberRole,
          memberResp.trim(),
          JSON.stringify(skillsArr)
        );
        setSelectedUserId('');
      }

      setStatusMsg(`Added ${memberRole} to ${project.name}.`);
      await loadWorkspaceData();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to add member.');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!taskTitle.trim() || !taskAssigneeId || !taskDueDate) {
      setErrorMsg('Task title, assigned member, and deadline are required.');
      return;
    }

    setIsCreatingTask(true);
    try {
      await taskService.createTask({
        project_id: project.id,
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        assignee_id: parseInt(taskAssigneeId),
        priority: taskPriority,
        estimated_hours: parseFloat(taskEstHours) || 8.0,
        due_date: new Date(taskDueDate).toISOString(),
        status: 'TODO',
      });
      setTaskTitle('');
      setTaskDesc('');
      setStatusMsg('Task created and assigned with deadline.');
      await loadWorkspaceData();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to create task.');
    } finally {
      setIsCreatingTask(false);
    }
  };

  const leaderRecord = members.find(
    (m) =>
      m.user_id === user?.id &&
      ['TEAM_LEADER', 'MANAGER', 'LEAD'].includes(m.project_role) &&
      Boolean(m.responsibilities?.trim())
  );
  const existingIds = members.map((m) => m.user_id);
  const eligibleProdUsers = allUsers.filter((u) => !existingIds.includes(u.id));

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Team Leader Assignment */}
      <div
        data-walkthrough="stage2-assign-leader"
        className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900">1. Team Leadership Designation</h3>
              <p className="text-[11px] text-zinc-500">
                Assign yourself as Team Leader to coordinate squad execution and decision approvals.
              </p>
            </div>
          </div>
          {leaderRecord && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold self-start">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Leader Assigned: {user?.full_name}
            </span>
          )}
        </div>

        <form onSubmit={handleAssignSelfLeader} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="md:col-span-1">
            <label className="text-xs font-medium text-zinc-700 block mb-1">Leadership Skills</label>
            <input
              type="text"
              value={leaderSkills}
              onChange={(e) => setLeaderSkills(e.target.value)}
              className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>
          <div className="md:col-span-1">
            <label className="text-xs font-medium text-zinc-700 block mb-1">Team Leader Responsibilities *</label>
            <input
              type="text"
              required
              value={leaderResponsibilities}
              onChange={(e) => setLeaderResponsibilities(e.target.value)}
              className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={isAssigningLeader}
              className="w-full px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {isAssigningLeader ? 'Saving...' : leaderRecord ? 'Update Leader Role' : 'Assign Me as Team Leader'}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Add Team Members with Roles, Skills & Responsibilities */}
      <div
        data-walkthrough="stage2-add-members"
        className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#0070F3] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                2. Assemble Project Team & Roles ({members.length} Active)
              </h3>
              <p className="text-[11px] text-zinc-500">
                {isSandbox
                  ? 'Add realistic Campus Connect AI sandbox team members with defined skills and responsibilities (zero external emails sent).'
                  : 'Add workspace operatives to this project and define their core role, skills, and ownership.'}
              </p>
            </div>
          </div>
          {isSandbox && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3" /> Sandbox Roster
            </span>
          )}
        </div>

        {/* Role Contextual Presets */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {Object.entries(ROLE_GUIDANCE).map(([rName, info]) => (
            <button
              key={rName}
              type="button"
              onClick={() => handleRoleSelect(rName)}
              className={`p-2.5 rounded-lg border text-left transition-all ${
                memberRole === rName
                  ? 'bg-blue-50/70 border-[#0070F3] ring-1 ring-[#0070F3]/20'
                  : 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              <p className="text-xs font-bold text-zinc-900">{rName}</p>
              <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-2">{info.guide}</p>
            </button>
          ))}
        </div>

        <form onSubmit={handleAddMember} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          {isSandbox ? (
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Sample Member Name *</label>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder={
                  memberRole === 'Frontend Developer'
                    ? 'e.g. Alex Rivera'
                    : memberRole === 'Backend Developer'
                    ? 'e.g. Maya Patel'
                    : memberRole === 'UI/UX Designer'
                    ? 'e.g. Priya Sharma'
                    : 'e.g. Leo Chen'
                }
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          ) : (
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Select User *</label>
              <select
                required
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="">Choose team operative...</option>
                {eligibleProdUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.headline || u.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Project Role *</label>
            <input
              type="text"
              required
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Skills (Comma-separated) *</label>
            <input
              type="text"
              required
              value={memberSkills}
              onChange={(e) => setMemberSkills(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={isAddingMember}
              className="w-full px-4 py-2.5 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {isAddingMember ? 'Adding...' : 'Add Team Member'}
            </button>
          </div>

          <div className="md:col-span-4">
            <label className="text-xs font-medium text-zinc-700 block mb-1">Allocated Responsibilities *</label>
            <input
              type="text"
              required
              value={memberResp}
              onChange={(e) => setMemberResp(e.target.value)}
              placeholder="Specific subsystem ownership, APIs, UI modules, or milestones..."
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>
        </form>

        {/* Live Roster Table */}
        {members.length > 0 && (
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">
              Current Project Roster ({members.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {members.map((m) => {
                let skillsList: string[] = [];
                try {
                  skillsList = m.assigned_skills ? JSON.parse(m.assigned_skills) : [];
                } catch {
                  skillsList = m.assigned_skills ? m.assigned_skills.split(',') : [];
                }
                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-3"
                  >
                    <img
                      src={
                        m.user?.avatar_url ||
                        `https://api.dicebear.com/7.x/initials/svg?seed=${m.user?.full_name || 'M'}`
                      }
                      alt={m.user?.full_name}
                      className="w-9 h-9 rounded-full border border-zinc-200 object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900 truncate">{m.user?.full_name}</p>
                        <span className="px-2 py-0.5 rounded bg-white border border-zinc-200 text-[10px] font-mono font-semibold text-zinc-700">
                          {m.project_role}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 mt-1 leading-snug">
                        <Briefcase className="w-3 h-3 inline mr-1 text-zinc-400" />
                        {m.responsibilities || 'General contributor responsibilities.'}
                      </p>
                      {skillsList.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {skillsList.map((sk, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0070F3] border border-blue-200 text-[10px] font-medium"
                            >
                              {sk.trim()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Create & Assign Tasks with Priorities & Deadlines */}
      <div
        data-walkthrough="stage2-create-tasks"
        className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-zinc-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <CheckSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              3. Create & Assign Tasks ({tasks.length} Tasks)
            </h3>
            <p className="text-[11px] text-zinc-500">
              Break project work into deliverables, assign each task to a team member, and set priority and deadline.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateTask} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-zinc-700 block mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Build Peer Tutoring Matching REST API"
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Assign To *</label>
            <select
              required
              value={taskAssigneeId}
              onChange={(e) => setTaskAssigneeId(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="">Select member...</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.user?.full_name} ({m.project_role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Priority</label>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Deadline *</label>
            <input
              type="date"
              required
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={isCreatingTask || members.length === 0}
              className="w-full px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {isCreatingTask ? 'Creating...' : 'Create & Assign'}
            </button>
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Optional acceptance criteria or technical deliverables..."
              className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>
          <div className="md:col-span-2 flex items-center gap-2">
            <label className="text-xs text-zinc-500 whitespace-nowrap">Est. Hours:</label>
            <input
              type="number"
              min="1"
              max="100"
              value={taskEstHours}
              onChange={(e) => setTaskEstHours(e.target.value)}
              className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>
        </form>

        {/* Assigned Tasks List */}
        {tasks.length > 0 && (
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">
              Assigned Project Tasks ({tasks.length})
            </h4>
            <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
              {tasks.map((t) => (
                <div key={t.id} className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-zinc-900">{t.title}</span>
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                    </div>
                    {t.description && <p className="text-[11px] text-zinc-500 mt-0.5">{t.description}</p>}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-600 shrink-0">
                    <span>
                      Assignee: <strong className="text-zinc-900">{t.assignee?.full_name || 'Unassigned'}</strong>
                    </span>
                    {t.due_date && (
                      <span className="inline-flex items-center gap-1 text-zinc-500">
                        <Calendar className="w-3 h-3" />
                        {new Date(t.due_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamAllocationWorkspace;
