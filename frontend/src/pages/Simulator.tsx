import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Play,
  Save,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle,
  History,
  TrendingDown,
  TrendingUp,
  Sliders,
  ShieldCheck,
  CheckCheck,
  UserMinus,
  UserPlus,
  Layers,
  Lightbulb,
} from 'lucide-react';
import { simulatorService } from '../services/simulator';
import { taskService } from '../services/tasks';
import { projectService } from '../services/projects';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { Task, SimulationResult, ProjectMember } from '../types';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';

const SCENARIO_PRESETS = [
  {
    id: 'MEMBER_UNAVAILABLE',
    code: 'A',
    title: 'Backend Developer Leaves',
    desc: 'What if a backend developer leaves mid-project?',
    defaultName: 'Scenario A: Backend Developer Leaves Mid-Sprint',
    icon: UserMinus,
  },
  {
    id: 'MEMBER_JOINS',
    code: 'B',
    title: 'New Developer Joins',
    desc: 'What if a new developer joins the squad?',
    defaultName: 'Scenario B: New Developer Joins Squad',
    icon: UserPlus,
  },
  {
    id: 'DEADLINE_CHANGE',
    code: 'C',
    title: 'Deadline Reduced',
    desc: 'What if the project deadline is reduced?',
    defaultName: 'Scenario C: Project Deadline Reduced by 10 Days',
    icon: Calendar,
  },
  {
    id: 'TASK_DELAY',
    code: 'D',
    title: 'Important Task Delayed',
    desc: 'What if an important task gets delayed?',
    defaultName: 'Scenario D: Critical Task +16h Scope Delay',
    icon: Clock,
  },
  {
    id: 'TECH_STACK_CHANGE',
    code: 'E',
    title: 'Tech Stack Changes',
    desc: 'What if the technology stack changes mid-build?',
    defaultName: 'Scenario E: Technology Stack Migration Impact',
    icon: Layers,
  },
];

export const Simulator: React.FC = () => {
  const { activeProject } = useWorkspace();
  const { user } = useAuth();
  const { isWalkthroughActive, currentStep, markStepActionDone } = useWalkthrough();
  const queryClient = useQueryClient();

  const [scenarioType, setScenarioType] = useState<string>('MEMBER_UNAVAILABLE');
  const [simulationName, setSimulationName] = useState<string>('Scenario A: Backend Developer Leaves Mid-Sprint');

  // Scenario-specific Parameters
  const [selectedTaskId, setSelectedTaskId] = useState<number | ''>('');
  const [additionalHours, setAdditionalHours] = useState<number>(16);
  const [selectedUserId, setSelectedUserId] = useState<number | ''>('');
  const [productivityFactor, setProductivityFactor] = useState<number>(0); // 0 => leaves
  const [newJoinRole, setNewJoinRole] = useState<string>('Backend Developer');
  const [newJoinHours, setNewJoinHours] = useState<number>(32);
  const [daysReduced, setDaysReduced] = useState<number>(10);
  const [newDeadline, setNewDeadline] = useState<string>('');
  const [fromTech, setFromTech] = useState<string>('FastAPI');
  const [toTech, setToTech] = useState<string>('Node.js / Express');
  const [migrationHours, setMigrationHours] = useState<number>(20);
  const [lagDays, setLagDays] = useState<number>(3);
  const [prereqTaskId, setPrereqTaskId] = useState<number | ''>('');
  const [dependentTaskId, setDependentTaskId] = useState<number | ''>('');

  // Results & Modals
  const [activeResult, setActiveResult] = useState<SimulationResult | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [appliedSuccess, setAppliedSuccess] = useState(false);

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ['tasks', activeProject?.id],
    queryFn: () => (activeProject ? taskService.getTasks({ project_id: activeProject.id }) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  const { data: members = [] } = useQuery<ProjectMember[]>({
    queryKey: ['project-members', activeProject?.id],
    queryFn: () => (activeProject ? projectService.getMembers(activeProject.id) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  const { data: history = [] } = useQuery({
    queryKey: ['simulations', activeProject?.id],
    queryFn: () => (activeProject ? simulatorService.getHistory(activeProject.id) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  useEffect(() => {
    if (members.length > 0 && !selectedUserId) {
      const backend = members.find((m) => m.project_role.toLowerCase().includes('backend'));
      setSelectedUserId((backend || members[members.length - 1]).user_id);
    }
    if (tasks.length > 0 && !selectedTaskId) {
      setSelectedTaskId(tasks[0].id);
    }
  }, [members, tasks]);

  const simulateMutation = useMutation({
    mutationFn: (data: any) => simulatorService.simulate(data),
    onSuccess: (data: SimulationResult) => {
      setActiveResult(data);
      if (isWalkthroughActive && currentStep.stage === 4) {
        markStepActionDone('stage4-select-scenario');
        markStepActionDone('stage4-run-simulation');
      }
    },
  });

  const saveMutation = useMutation({
    mutationFn: (data: any) => simulatorService.saveSimulation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['simulations', activeProject?.id] });
      setIsSaveModalOpen(false);
    },
  });

  const applyMutation = useMutation({
    mutationFn: (simulationId: number) => simulatorService.applySimulation(simulationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', activeProject?.id] });
      queryClient.invalidateQueries({ queryKey: ['simulations', activeProject?.id] });
      setIsApplyModalOpen(false);
      setAppliedSuccess(true);
      setTimeout(() => setAppliedSuccess(false), 5000);
    },
  });

  const buildParametersPayload = () => {
    if (scenarioType === 'TASK_DELAY') {
      return {
        task_id: selectedTaskId || (tasks[0] ? tasks[0].id : 1),
        additional_hours: Number(additionalHours),
      };
    }
    if (scenarioType === 'MEMBER_UNAVAILABLE') {
      return {
        user_id: selectedUserId || (members[0] ? members[0].user_id : user?.id),
        productivity_factor: Number(productivityFactor),
      };
    }
    if (scenarioType === 'MEMBER_JOINS') {
      return {
        role: newJoinRole,
        availability_hours: Number(newJoinHours),
        onboarding_days: 2,
      };
    }
    if (scenarioType === 'DEADLINE_CHANGE') {
      return {
        days_reduced: Number(daysReduced),
        new_deadline: newDeadline ? new Date(newDeadline).toISOString() : undefined,
      };
    }
    if (scenarioType === 'TECH_STACK_CHANGE') {
      return {
        from_tech: fromTech,
        to_tech: toTech,
        migration_hours: Number(migrationHours),
      };
    }
    return {
      prereq_task_id: prereqTaskId || (tasks[0] ? tasks[0].id : 1),
      dependent_task_id: dependentTaskId || (tasks[1] ? tasks[1].id : 2),
      lag_days: Number(lagDays),
    };
  };

  const handleSelectScenarioCard = (preset: (typeof SCENARIO_PRESETS)[number]) => {
    setScenarioType(preset.id);
    setSimulationName(preset.defaultName);
    if (isWalkthroughActive && currentStep.id === 'stage4-select-scenario') {
      markStepActionDone('stage4-select-scenario');
    }
  };

  const handleRunSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;

    simulateMutation.mutate({
      project_id: activeProject.id,
      name: simulationName,
      scenario_type: scenarioType,
      parameters: buildParametersPayload(),
    });
  };

  const handleSaveSubmit = () => {
    if (!activeProject || !activeResult) return;
    saveMutation.mutate({
      project_id: activeProject.id,
      name: simulationName,
      scenario_type: scenarioType,
      parameters: buildParametersPayload(),
    });
  };

  if (!activeProject) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-white rounded-xl border border-zinc-200 shadow-sm font-inter">
        <Sliders className="w-16 h-16 text-zinc-400 mb-4" />
        <h2 className="text-xl font-bold text-zinc-900 mb-2">No Project Selected</h2>
        <p className="text-zinc-500 max-w-md text-xs">
          Please select an active project from the top navigation to run What-If simulations.
        </p>
      </div>
    );
  }

  const isSandbox = Boolean(activeProject.is_sandbox || activeProject.is_practice);
  const canApply =
    user?.role === 'ADMIN' ||
    user?.role === 'PROJECT_MANAGER' ||
    isSandbox ||
    activeProject.manager_id === user?.id;

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-[#0070F3] border border-blue-200 uppercase">
              Innovation 2
            </span>
            <span className="text-xs font-semibold text-zinc-500">What-If Simulator</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">What-If Project Simulator</h1>
          <p className="text-xs text-zinc-500 mt-1 max-w-2xl leading-relaxed">
            Simulate team departures, new hires, reduced deadlines, task delays, or stack changes on <strong>{activeProject.name}</strong> without modifying real project records automatically.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200 text-xs font-semibold shrink-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Non-Destructive Simulation Engine</span>
        </div>
      </div>

      {appliedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl flex items-center gap-3 text-xs shadow-sm">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="font-medium">
            Approved scenario changes have been safely applied to {isSandbox ? 'your sandbox project' : 'the live project'}.
          </p>
        </div>
      )}

      {/* 5 Core Scenario Quick Selector Grid */}
      <div data-walkthrough="stage4-scenarios" className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {SCENARIO_PRESETS.map((preset) => {
          const Icon = preset.icon;
          const active = scenarioType === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectScenarioCard(preset)}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${active
                ? 'bg-blue-50/60 border-[#0070F3] ring-2 ring-[#0070F3]/15 shadow-sm'
                : 'bg-white border-zinc-200 hover:border-zinc-300'
                }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${active ? 'bg-[#0070F3] text-white' : 'bg-zinc-100 text-zinc-600'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-400">SCENARIO {preset.code}</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-zinc-900">{preset.title}</h3>
                <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">{preset.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Grid: Configuration on Left, Rich Impact Analysis on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-900 mb-4 flex items-center gap-2 uppercase tracking-wide">
              <Sliders className="w-4 h-4 text-[#0070F3]" />
              Scenario Configuration
            </h2>

            <form onSubmit={handleRunSimulation} className="space-y-4 font-inter">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Scenario Title</label>
                <input
                  type="text"
                  value={simulationName}
                  onChange={(e) => setSimulationName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Scenario Type</label>
                <select
                  value={scenarioType}
                  onChange={(e) => setScenarioType(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                >
                  <option value="MEMBER_UNAVAILABLE">A. What if a backend developer leaves?</option>
                  <option value="MEMBER_JOINS">B. What if a new developer joins?</option>
                  <option value="DEADLINE_CHANGE">C. What if the project deadline is reduced?</option>
                  <option value="TASK_DELAY">D. What if an important task gets delayed?</option>
                  <option value="TECH_STACK_CHANGE">E. What if the technology stack changes?</option>
                  <option value="DEPENDENCY_DELAY">F. Prerequisite Dependency Lag</option>
                </select>
              </div>

              {scenarioType === 'MEMBER_UNAVAILABLE' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Select Team Member</label>
                    <select
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    >
                      {members.map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {m.user?.full_name} ({m.project_role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-zinc-600 mb-1">
                      <span>Remaining Capacity:</span>
                      <span className="font-semibold text-[#0070F3]">
                        {productivityFactor === 0 ? 'Leaves Team (0%)' : `${Math.round(productivityFactor * 100)}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.9"
                      step="0.1"
                      value={productivityFactor}
                      onChange={(e) => setProductivityFactor(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'MEMBER_JOINS' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Incoming Member Role</label>
                    <input
                      type="text"
                      value={newJoinRole}
                      onChange={(e) => setNewJoinRole(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Weekly Bandwidth ({newJoinHours}h/wk)
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="45"
                      step="5"
                      value={newJoinHours}
                      onChange={(e) => setNewJoinHours(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'DEADLINE_CHANGE' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Days Reduced ({daysReduced} days earlier)
                    </label>
                    <input
                      type="range"
                      min="3"
                      max="30"
                      value={daysReduced}
                      onChange={(e) => setDaysReduced(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Or Explicit Target Date</label>
                    <input
                      type="date"
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'TASK_DELAY' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Target Task</label>
                    <select
                      value={selectedTaskId}
                      onChange={(e) => setSelectedTaskId(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    >
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          #{t.id} - {t.title} ({t.estimated_hours || 4}h)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Extra Hours Delay (+{additionalHours}h)
                    </label>
                    <input
                      type="range"
                      min="4"
                      max="60"
                      step="4"
                      value={additionalHours}
                      onChange={(e) => setAdditionalHours(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'TECH_STACK_CHANGE' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-700 mb-1">Current Tech</label>
                      <input
                        type="text"
                        value={fromTech}
                        onChange={(e) => setFromTech(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-700 mb-1">New Target Tech</label>
                      <input
                        type="text"
                        value={toTech}
                        onChange={(e) => setToTech(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Estimated Migration Effort (+{migrationHours}h)
                    </label>
                    <input
                      type="range"
                      min="8"
                      max="64"
                      step="4"
                      value={migrationHours}
                      onChange={(e) => setMigrationHours(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'DEPENDENCY_DELAY' && (
                <div className="space-y-3 p-3.5 bg-zinc-50 rounded-lg border border-zinc-200">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Prerequisite Task</label>
                    <select
                      value={prereqTaskId}
                      onChange={(e) => setPrereqTaskId(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    >
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>#{t.id} - {t.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Dependent Task</label>
                    <select
                      value={dependentTaskId}
                      onChange={(e) => setDependentTaskId(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    >
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>#{t.id} - {t.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Lag Days: {lagDays}d</label>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      value={lagDays}
                      onChange={(e) => setLagDays(Number(e.target.value))}
                      className="w-full accent-[#0070F3]"
                    />
                  </div>
                </div>
              )}

              <button
                data-walkthrough="stage4-run-btn"
                type="submit"
                disabled={simulateMutation.isPending}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0070F3] hover:bg-blue-600 text-white font-semibold text-xs rounded-lg transition-all shadow-sm disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>{simulateMutation.isPending ? 'Computing Critical Path...' : 'Run What-If Simulation'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Full Impact Display */}
        <div className="lg:col-span-8 space-y-4">
          {!activeResult ? (
            <div className="bg-white border border-zinc-200/80 rounded-xl p-12 text-center shadow-sm flex flex-col items-center justify-center min-h-[380px]">
              <Sliders className="w-12 h-12 text-zinc-300 mb-3" />
              <h3 className="text-base font-semibold text-zinc-900 mb-1">
                Ready to Evaluate What-If Impact
              </h3>
              <p className="text-xs text-zinc-500 max-w-md leading-relaxed">
                Select one of the 5 scenarios (A–E) and click <strong>Run What-If Simulation</strong> to compute real-time timeline shifts, affected team members, affected tasks, workload deltas, risks, and mitigation recommendations.
              </p>
            </div>
          ) : (
            <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-5">
              {/* Scenario Summary & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-[#0070F3]">
                    {activeResult.scenario_type} • SIMULATION REPORT
                  </span>
                  <h3 className="text-base font-bold text-zinc-900 mt-0.5">
                    {activeResult.scenario_description}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Scenario</span>
                </button>
              </div>

              {/* Timeline Impact KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-zinc-50 p-3.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400 block mb-1">Baseline Duration</span>
                  <div className="text-xl font-bold text-zinc-900">{activeResult.baseline_duration_days} Days</div>
                  <span className="text-[11px] text-zinc-500">
                    End: {new Date(activeResult.baseline_end_date).toLocaleDateString()}
                  </span>
                </div>

                <div className="bg-zinc-50 p-3.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400 block mb-1">Simulated Impact</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-zinc-900">{activeResult.simulated_duration_days} Days</span>
                    {activeResult.delta_days > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-red-600">
                        <TrendingUp className="w-3.5 h-3.5" />+{activeResult.delta_days}d
                      </span>
                    ) : activeResult.delta_days < 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600">
                        <TrendingDown className="w-3.5 h-3.5" />{activeResult.delta_days}d
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-500">±0d</span>
                    )}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    New End: {new Date(activeResult.simulated_end_date).toLocaleDateString()}
                  </span>
                </div>

                <div className="bg-zinc-50 p-3.5 rounded-xl border border-zinc-200 flex flex-col justify-between">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400 block mb-1">Deadline Risk</span>
                  <div>
                    <Badge
                      variant={
                        activeResult.deadline_risk.includes('CRITICAL')
                          ? 'error'
                          : activeResult.deadline_risk.includes('WARNING')
                            ? 'warning'
                            : 'success'
                      }
                      size="sm"
                    >
                      {activeResult.deadline_risk}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Workload Impact */}
              {activeResult.workload_impact && (
                <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200 text-xs">
                  <span className="text-[10px] font-bold uppercase text-[#0070F3] block mb-1">
                    Workload &amp; Capacity Impact
                  </span>
                  <p className="text-zinc-800 leading-relaxed">{activeResult.workload_impact}</p>
                </div>
              )}

              {/* Affected Team Members & Affected Tasks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                  <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                    Affected Team Members ({activeResult.affected_members?.length || 0})
                  </h4>
                  {activeResult.affected_members && activeResult.affected_members.length > 0 ? (
                    <div className="space-y-2">
                      {activeResult.affected_members.map((am, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-white border border-zinc-200 text-xs">
                          <div className="flex items-center justify-between font-semibold text-zinc-900">
                            <span>{am.full_name} ({am.role})</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                              {am.workload_delta}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-1">{am.impact_note}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">No specific member shifts calculated.</p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                  <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                    Affected Tasks ({activeResult.affected_tasks_details?.length || activeResult.affected_task_ids.length})
                  </h4>
                  {activeResult.affected_tasks_details && activeResult.affected_tasks_details.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {activeResult.affected_tasks_details.map((at, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-white border border-zinc-200 text-xs flex justify-between items-center gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-900 truncate">{at.title}</p>
                            <p className="text-[11px] text-zinc-500">Owner: {at.assignee_name} • {at.status}</p>
                          </div>
                          <span className="font-mono text-[11px] text-[#0070F3] shrink-0">
                            {at.hours_before}h → {at.hours_after}h
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">Zero tasks impacted directly.</p>
                  )}
                </div>
              </div>

              {/* Potential Risks, Recommended Actions & Alternative Solutions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-red-50/50 border border-red-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-red-900 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600" /> Potential Risks
                  </h4>
                  <ul className="list-disc pl-4 text-[11px] text-red-800 space-y-1">
                    {(activeResult.potential_risks || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> Recommended Actions
                  </h4>
                  <ul className="list-disc pl-4 text-[11px] text-emerald-800 space-y-1">
                    {(activeResult.recommended_actions || []).map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 text-[#0070F3]" /> Alternative Solutions
                  </h4>
                  <ul className="list-disc pl-4 text-[11px] text-zinc-700 space-y-1">
                    {(activeResult.alternative_solutions || []).map((alt, i) => (
                      <li key={i}>{alt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Saved Simulation History & Explicit Apply Control */}
          {history.length > 0 && (
            <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-3">
              <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2 uppercase tracking-wide">
                <History className="w-4 h-4 text-[#0070F3]" /> Saved Scenario History ({history.length})
              </h3>
              <div className="space-y-2.5">
                {history.map((s: any) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-900">{s.name}</span>
                        <Badge variant={s.is_applied ? 'success' : 'default'} size="sm">
                          {s.is_applied ? 'Applied' : 'Hypothetical'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{s.assumptions}</p>
                    </div>

                    {!s.is_applied && canApply && (
                      <button
                        onClick={() => {
                          setSelectedTaskId(s.id);
                          setIsApplyModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shrink-0"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Apply to {isSandbox ? 'Sandbox' : 'Project'}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Save Simulation Modal */}
      <Modal isOpen={isSaveModalOpen} onClose={() => setIsSaveModalOpen(false)} title="Save Hypothetical Simulation">
        <div className="space-y-4 text-xs">
          <p className="text-zinc-600">
            Save scenario <strong>{simulationName}</strong> into Project Memory / Simulation history? Existing project tasks remain untouched until you explicitly approve applying it.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(false)}
              className="px-3.5 py-2 text-zinc-600 hover:bg-zinc-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveSubmit}
              disabled={saveMutation.isPending}
              className="px-4 py-2 bg-zinc-900 text-white font-semibold rounded-lg"
            >
              {saveMutation.isPending ? 'Saving...' : 'Confirm Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Apply Approved Simulation Modal */}
      <Modal isOpen={isApplyModalOpen} onClose={() => setIsApplyModalOpen(false)} title="Apply Approved Simulation Changes">
        <div className="space-y-4 text-xs">
          <p className="text-zinc-600">
            Confirm applying this saved What-If scenario to {isSandbox ? 'your isolated sandbox project' : 'the live project'}?
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsApplyModalOpen(false)}
              className="px-3.5 py-2 text-zinc-600 hover:bg-zinc-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => selectedTaskId && applyMutation.mutate(Number(selectedTaskId))}
              disabled={applyMutation.isPending}
              className="px-4 py-2 bg-[#0070F3] text-white font-semibold rounded-lg"
            >
              {applyMutation.isPending ? 'Applying...' : 'Confirm & Apply'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Simulator;
