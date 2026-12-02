import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Plus,
  Search,
  Archive,
  Trash2,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { projectService } from '../services/projects';
import { teamService } from '../services/team';
import { Project, User } from '../types';
import { Modal } from '../components/common/Modal';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useWalkthrough } from '../context/WalkthroughContext';

export const Projects: React.FC = () => {
  const { activeWorkspace, setActiveProject } = useWorkspace();
  const { user } = useAuth();
  const {
    isWalkthroughActive,
    currentStep,
    markStepActionDone,
    validateAndAdvanceStage,
  } = useWalkthrough();

  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Create Project state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [objectives, setObjectives] = useState('');
  const [techStack, setTechStack] = useState('');
  const [expectedOutcomes, setExpectedOutcomes] = useState('');
  const [budgetResources, setBudgetResources] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [targetDeadline, setTargetDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().split('T')[0];
  });
  const [managerId, setManagerId] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
    loadUsers();
  }, [activeWorkspace, statusFilter]);

  const loadProjects = async () => {
    try {
      const data = await projectService.getProjects({
        workspace_id: activeWorkspace?.id,
        status: statusFilter || undefined,
      });
      setProjects(data);
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const data = await teamService.getUsers();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  };

  const isSandboxContext = Boolean(
    activeWorkspace?.is_sandbox || activeWorkspace?.is_practice || (isWalkthroughActive && currentStep.stage === 1)
  );

  // Progress walkthrough micro-steps inside form dynamically as user fills real fields
  useEffect(() => {
    if (!isWalkthroughActive || currentStep.stage !== 1 || !isModalOpen) return;
    if (name.trim().length >= 3 && key.trim().length >= 2) {
      markStepActionDone('stage1-name');
    }
    if (
      description.trim().length >= 10 &&
      problemStatement.trim().length >= 5 &&
      objectives.trim().length >= 5
    ) {
      markStepActionDone('stage1-description');
    }
    if (
      techStack.trim().length >= 3 &&
      expectedOutcomes.trim().length >= 5 &&
      targetDeadline
    ) {
      markStepActionDone('stage1-techstack');
    }
  }, [
    isWalkthroughActive,
    currentStep.stage,
    isModalOpen,
    name,
    key,
    description,
    problemStatement,
    objectives,
    techStack,
    expectedOutcomes,
    targetDeadline,
    markStepActionDone,
  ]);

  const handleOpenCreateModal = () => {
    setFormError(null);
    setIsModalOpen(true);
    if (isWalkthroughActive && currentStep.id === 'stage1-open-modal') {
      markStepActionDone('stage1-open-modal');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !key.trim() || !activeWorkspace) {
      setFormError('Project Name and Key are required.');
      return;
    }

    if (isSandboxContext) {
      if (description.trim().length < 10) {
        setFormError('Please provide a meaningful Project Description (at least 10 characters).');
        return;
      }
      if (!problemStatement.trim() || !objectives.trim() || !techStack.trim() || !expectedOutcomes.trim() || !targetDeadline) {
        setFormError('Please complete Problem Statement, Objectives, Technology Stack, Timeline Deadline, and Expected Outcomes.');
        return;
      }
    }

    setIsCreating(true);
    try {
      const created = await projectService.createProject({
        workspace_id: activeWorkspace.id,
        name: name.trim(),
        key: key.trim().toUpperCase(),
        description: description.trim(),
        problem_statement: problemStatement.trim() || undefined,
        objectives: objectives.trim() || undefined,
        tech_stack: techStack.trim() || undefined,
        expected_outcomes: expectedOutcomes.trim() || undefined,
        budget_resources: budgetResources.trim() || undefined,
        priority,
        start_date: startDate ? new Date(startDate).toISOString() : undefined,
        target_end_date: targetDeadline ? new Date(targetDeadline).toISOString() : undefined,
        manager_id: managerId ? parseInt(managerId) : user?.id,
      });

      setActiveProject(created);
      setName('');
      setKey('');
      setDescription('');
      setProblemStatement('');
      setObjectives('');
      setTechStack('');
      setExpectedOutcomes('');
      setBudgetResources('');
      setPriority('MEDIUM');
      setManagerId('');
      setIsModalOpen(false);
      await loadProjects();

      if (isWalkthroughActive && currentStep.stage === 1) {
        markStepActionDone('stage1-submit');
        await validateAndAdvanceStage(1);
      }
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to create project');
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveProject = async (id: number) => {
    if (!confirm('Are you sure you want to archive this project?')) return;
    try {
      await projectService.archiveProject(id);
      loadProjects();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteProject = async (id: number) => {
    if (!confirm('Permanent deletion! Are you sure you want to delete this project?')) return;
    try {
      await projectService.deleteProject(id);
      loadProjects();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.key.toLowerCase().includes(search.toLowerCase()) ||
      (p.description && p.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Projects</h2>
            {isSandboxContext && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                <ShieldCheck className="w-3 h-3" />
                Sandbox Workspace
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-500 mt-0.5">
            Manage your workspace projects, objectives, milestones, assignments, and Kanban boards.
          </p>
        </div>

        <button
          data-walkthrough="stage1-open-modal"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-white bg-zinc-900 hover:bg-black transition-all shadow-sm self-start sm:self-auto active:scale-[0.99]"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-zinc-200/80 shadow-sm">
        <div className="flex flex-1 items-center gap-2 max-w-md bg-zinc-50 px-3 py-1.5 rounded-lg border border-zinc-200">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by name, key, or details..."
            className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-zinc-700 focus:outline-none"
          >
            <option value="">All Statuses (Active)</option>
            <option value="ACTIVE">Active</option>
            <option value="PLANNING">Planning</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
          <FolderKanban className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-zinc-900">
            {isSandboxContext ? 'Create Campus Connect AI to Begin' : 'No projects found'}
          </h4>
          <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
            {isSandboxContext
              ? 'Your isolated sandbox workspace is clean. Click "New Project" above to create Campus Connect AI yourself.'
              : 'Get started by initializing a group project workspace or modifying your search filter parameters.'}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-zinc-900 hover:bg-black transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((proj) => {
            const total = proj.task_count || 0;
            const completed = proj.completed_task_count || 0;
            const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

            return (
              <div
                key={proj.id}
                className="bg-white rounded-xl p-5 border border-zinc-200/80 hover:border-zinc-300 shadow-sm hover:shadow transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-100 text-zinc-800 border border-zinc-200">
                      {proj.key}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(proj.is_sandbox || proj.is_practice) && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          SANDBOX
                        </span>
                      )}
                      <StatusBadge status={proj.status} />
                      <PriorityBadge priority={proj.priority} />
                    </div>
                  </div>

                  <Link
                    to={`/projects/${proj.id}`}
                    onClick={() => setActiveProject(proj)}
                    className="block group-hover:text-[#0070F3] transition-colors"
                  >
                    <h3 className="text-base font-semibold text-zinc-900 leading-snug group-hover:text-[#0070F3] transition-colors">
                      {proj.name}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                      {proj.description || 'Collaborative group project workspace.'}
                    </p>
                  </Link>

                  {proj.tech_stack && (
                    <p className="text-[11px] font-mono text-zinc-500 mt-2 truncate">
                      Stack: {proj.tech_stack}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-zinc-100">
                    <div className="flex justify-between text-xs text-zinc-500 mb-1.5">
                      <span>Tasks Progress</span>
                      <span className="font-semibold text-zinc-900">
                        {completed}/{total} ({progress}%)
                      </span>
                    </div>
                    <div className="w-full bg-zinc-100 rounded-full h-1.5 overflow-hidden border border-zinc-200">
                      <div
                        className="h-1.5 rounded-full bg-[#0070F3] transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                  <div className="flex items-center gap-2">
                    {proj.manager && (
                      <img
                        src={
                          proj.manager.avatar_url ||
                          `https://api.dicebear.com/7.x/initials/svg?seed=${proj.manager.full_name}`
                        }
                        alt={proj.manager.full_name}
                        title={`Manager: ${proj.manager.full_name}`}
                        className="w-5 h-5 rounded-full border border-zinc-200 object-cover"
                      />
                    )}
                    <span className="text-xs text-zinc-600 font-medium truncate max-w-[100px]">
                      {proj.manager?.full_name || 'Unassigned'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleArchiveProject(proj.id)}
                      title="Archive Project"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-amber-600 hover:bg-zinc-100 transition-colors"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteProject(proj.id)}
                      title="Delete Project"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-zinc-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      to={`/projects/${proj.id}`}
                      onClick={() => setActiveProject(proj)}
                      className="px-2.5 py-1 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-lg transition-colors shadow-sm"
                    >
                      Open Board
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={isSandboxContext ? 'Create Campus Connect AI (Stage 1)' : 'Create Group Project'}
        description="Define the problem statement, objectives, tech stack, timeline, and expected outcomes."
      >
        <form onSubmit={handleCreateProject} className="space-y-4 font-inter max-h-[75vh] overflow-y-auto pr-1">
          {isSandboxContext && (
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-blue-900 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#0070F3]" />
                <span>Campus Connect AI Walkthrough Guidance</span>
              </div>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                Enter your own values for <strong>Campus Connect AI</strong> (e.g., an AI campus navigation, peer tutoring & academic squad collaboration app). Required fields are validated when you click Create Project.
              </p>
            </div>
          )}

          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div data-walkthrough="stage1-name" className="space-y-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Project Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!key) {
                    setKey(e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase());
                  }
                }}
                placeholder="e.g. Campus Connect AI"
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Key * (2-5 letters)</label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={key}
                  onChange={(e) => setKey(e.target.value.toUpperCase())}
                  placeholder="CCAI"
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3] font-mono font-semibold uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
          </div>

          <div data-walkthrough="stage1-description" className="space-y-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Project Description {isSandboxContext ? '*' : ''}
              </label>
              <textarea
                rows={2}
                required={isSandboxContext}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. An intelligent campus collaboration, peer tutoring, and smart navigation platform."
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Problem Statement {isSandboxContext ? '*' : ''}
              </label>
              <textarea
                rows={2}
                required={isSandboxContext}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="e.g. University students struggle to discover study peers, locate campus resources, and coordinate project squads efficiently."
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Project Objectives {isSandboxContext ? '*' : ''}
              </label>
              <textarea
                rows={2}
                required={isSandboxContext}
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                placeholder="e.g. 1) Build AI peer tutor matching; 2) Launch real-time collaborative workspaces; 3) Preserve institutional study notes."
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div data-walkthrough="stage1-techstack" className="space-y-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Technology Stack {isSandboxContext ? '*' : ''}
              </label>
              <input
                type="text"
                required={isSandboxContext}
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                placeholder="e.g. React, TypeScript, Tailwind CSS, Python FastAPI, PostgreSQL"
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">
                  Target Timeline End {isSandboxContext ? '*' : ''}
                </label>
                <input
                  type="date"
                  required={isSandboxContext}
                  value={targetDeadline}
                  onChange={(e) => setTargetDeadline(e.target.value)}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Expected Outcomes {isSandboxContext ? '*' : ''}
              </label>
              <input
                type="text"
                required={isSandboxContext}
                value={expectedOutcomes}
                onChange={(e) => setExpectedOutcomes(e.target.value)}
                placeholder="e.g. 40% faster peer study matching and unified project collaboration hub."
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Budget / Resources (Optional)</label>
                <input
                  type="text"
                  value={budgetResources}
                  onChange={(e) => setBudgetResources(e.target.value)}
                  placeholder="e.g. $500 Cloud credits / 4 Engineers"
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Project Manager</label>
                <select
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                >
                  <option value="">Assign me ({user?.full_name})</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="text-xs px-3.5 py-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              data-walkthrough="stage1-submit"
              type="submit"
              disabled={isCreating}
              className="text-xs font-medium bg-zinc-900 hover:bg-black text-white px-4 py-2 rounded-lg transition-colors shadow-sm disabled:opacity-50"
            >
              {isCreating ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Projects;
