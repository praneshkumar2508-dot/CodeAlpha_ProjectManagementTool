import React, { useState, useEffect } from 'react';
import {
  Brain,
  Sliders,
  Users,
  UserPlus,
  FileText,
  Github,
  Linkedin,
  Upload,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Send,
  Check,
  X,
  Clock,
  ShieldCheck,
  RefreshCw,
  Filter,
  Trash2,
  UserCheck,
  ChevronDown,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { teamService } from '../services/team';
import { 
  TeamFormationResult, MemberMatchScore, 
  ExternalCandidate, TeamInvitation, ProjectRequirement 
} from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import { TeamAllocationWorkspace } from '../components/team/TeamAllocationWorkspace';
import { useWalkthrough } from '../context/WalkthroughContext';

export const TeamFormation: React.FC = () => {
  const { activeProject } = useWorkspace();
  const { user } = useAuth();
  const { isWalkthroughActive, currentStep } = useWalkthrough();

  // Workspace view mode: 'allocation' (Team Roster, Roles, Skills, Tasks) | 'matching' (Hybrid AI Candidate Matcher)
  const [workspaceMode, setWorkspaceMode] = useState<'allocation' | 'matching'>('allocation');

  useEffect(() => {
    if (isWalkthroughActive && currentStep.stage === 2) {
      setWorkspaceMode('allocation');
    }
  }, [isWalkthroughActive, currentStep.stage]);

  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'hybrid' | 'internal' | 'external' | 'invitations'>('hybrid');

  // Requirements & Parameters State
  const [skillsInput, setSkillsInput] = useState('React, FastAPI, PostgreSQL, Docker, UI/UX');
  const [projectDescription, setProjectDescription] = useState(
    'A scalable enterprise SaaS platform featuring an AI command center, real-time WebSockets, and distributed microservices.'
  );
  const [teamSize, setTeamSize] = useState(3);
  const [experienceLevel, setExperienceLevel] = useState('MID');
  const [weeklyCommitment, setWeeklyCommitment] = useState(20);
  const [candidateSource, setCandidateSource] = useState<'ALL' | 'INTERNAL' | 'EXTERNAL'>('ALL');
  const [minProficiency, setMinProficiency] = useState(2);
  const [maxWorkload, setMaxWorkload] = useState(85);
  const [showAdvancedWeights, setShowAdvancedWeights] = useState(false);
  const [weights, setWeights] = useState({
    technical_skills: 0.35,
    experience: 0.20,
    availability: 0.20,
    previous_projects: 0.15,
    collaboration: 0.10,
  });

  // Results & Selection State
  const [result, setResult] = useState<TeamFormationResult | null>(null);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExtractingSkills, setIsExtractingSkills] = useState(false);

  // External Candidates Pool
  const [externalList, setExternalList] = useState<ExternalCandidate[]>([]);
  const [isLoadingExternal, setIsLoadingExternal] = useState(false);
  const [externalSearch, setExternalSearch] = useState('');
  const [externalSourceFilter, setExternalSourceFilter] = useState('ALL');

  // Invitations State
  const [invitationsList, setInvitationsList] = useState<TeamInvitation[]>([]);
  const [isLoadingInvitations, setIsLoadingInvitations] = useState(false);
  const [isSendInvModalOpen, setIsSendInvModalOpen] = useState(false);
  const [invitationNotes, setInvitationNotes] = useState('');
  const [isSendingInvitations, setIsSendingInvitations] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Add External Candidate Modal
  const [isAddExternalModalOpen, setIsAddExternalModalOpen] = useState(false);
  const [externalAddMethod, setExternalAddMethod] = useState<'manual' | 'github' | 'resume'>('github');
  
  // Manual Form
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualHeadline, setManualHeadline] = useState('Senior Full-Stack Engineer');
  const [manualSkills, setManualSkills] = useState('React, Python, AWS');
  const [manualYearsExp, setManualYearsExp] = useState(4.0);
  const [manualAvailability, setManualAvailability] = useState(25);
  const [manualRole, setManualRole] = useState('Full Stack Developer');
  const [manualConsent, setManualConsent] = useState(true);

  // GitHub Form
  const [githubUsername, setGithubUsername] = useState('');
  const [githubEmail, setGithubEmail] = useState('');
  const [isImportingGithub, setIsImportingGithub] = useState(false);

  // Resume Upload Form
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isUploadingResume, setIsUploadingResume] = useState(false);

  // Load external candidates and invitations when activeProject changes
  useEffect(() => {
    if (activeProject) {
      loadExternalCandidates();
      loadProjectInvitations();
      // Auto-populate description if project has one
      if (activeProject.description) {
        setProjectDescription(activeProject.description);
      }
    }
  }, [activeProject]);

  const loadExternalCandidates = async () => {
    setIsLoadingExternal(true);
    try {
      const data = await teamService.getExternalCandidates({
        workspace_id: activeProject?.workspace_id,
        search: externalSearch || undefined,
        source: externalSourceFilter !== 'ALL' ? externalSourceFilter : undefined,
      });
      setExternalList(data);
    } catch (err) {
      console.error('Failed to load external candidates:', err);
    } finally {
      setIsLoadingExternal(false);
    }
  };

  const loadProjectInvitations = async () => {
    if (!activeProject) return;
    setIsLoadingInvitations(true);
    try {
      const data = await teamService.getProjectInvitations(activeProject.id);
      setInvitationsList(data);
    } catch (err) {
      console.error('Failed to load project invitations:', err);
    } finally {
      setIsLoadingInvitations(false);
    }
  };

  // AI Skill Extraction
  const handleExtractSkills = async () => {
    if (!projectDescription.trim()) return;
    setIsExtractingSkills(true);
    try {
      const data = await teamService.extractSkills({
        project_description: projectDescription,
        project_name: activeProject?.name || '',
      });
      const skillNames = data.extracted_skills.map((s) => s.name).join(', ');
      setSkillsInput(skillNames);
      setTeamSize(data.suggested_team_size);
      setExperienceLevel(data.suggested_experience_level);
      setActionMessage(`AI extracted ${data.extracted_skills.length} skills & recommended ${data.suggested_team_size} members (${data.suggested_experience_level} level)`);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err) {
      console.error('Skill extraction failed:', err);
    } finally {
      setIsExtractingSkills(false);
    }
  };

  // Run Hybrid Matching Engine
  const handleRunMatching = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeProject) return;

    const reqSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsLoading(true);
    setActionMessage(null);
    try {
      const data = await teamService.recommendTeam({
        project_id: activeProject.id,
        required_skills: reqSkills,
        target_team_size: teamSize,
        preferred_experience_level: experienceLevel,
        weekly_time_commitment: weeklyCommitment,
        candidate_source: candidateSource,
        weights: weights,
        min_proficiency: minProficiency,
        max_workload_threshold: maxWorkload,
      });

      setResult(data);
      const topIds = data.suggested_members.slice(0, teamSize).map((m) => m.candidate_id);
      setSelectedCandidateIds(topIds);
      setActiveTab('hybrid');
    } catch (err) {
      console.error('Hybrid matching failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Candidate Selection Toggle
  const handleToggleSelect = (candidateId: number) => {
    if (selectedCandidateIds.includes(candidateId)) {
      setSelectedCandidateIds(selectedCandidateIds.filter((id) => id !== candidateId));
    } else {
      setSelectedCandidateIds([...selectedCandidateIds, candidateId]);
    }
  };

  // Send Squad Invitations
  const handleSendInvitations = async () => {
    if (!activeProject || selectedCandidateIds.length === 0 || !result) return;
    setIsSendingInvitations(true);

    const candidatesToInvite = result.suggested_members.filter((m) =>
      selectedCandidateIds.includes(m.candidate_id)
    );

    const payload = candidatesToInvite.map((c) => ({
      candidate_type: c.candidate_type,
      user_id: c.candidate_type === 'INTERNAL' ? c.candidate_id : undefined,
      external_candidate_id: c.candidate_type === 'EXTERNAL' ? c.candidate_id : undefined,
      candidate_email: c.email,
      candidate_name: c.name,
      role_offered: c.recommended_role || 'Contributor',
      notes: invitationNotes || undefined,
    }));

    try {
      await teamService.sendInvitations(activeProject.id, payload);
      setIsSendInvModalOpen(false);
      setInvitationNotes('');
      setActionMessage(`Official invitations dispatched to ${payload.length} approved candidate(s)!`);
      loadProjectInvitations();
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err) {
      console.error('Failed to send invitations:', err);
    } finally {
      setIsSendingInvitations(false);
    }
  };

  // Respond to Invitation (PM simulation / test)
  const handleRespondInvitation = async (invId: number, action: 'ACCEPT' | 'REJECT') => {
    try {
      await teamService.respondToInvitation(invId, action);
      loadProjectInvitations();
    } catch (err) {
      console.error('Failed to update invitation status:', err);
    }
  };

  // Add Manual External Candidate
  const handleCreateManualCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualEmail.trim()) return;

    const parsedSkills = manualSkills.split(',').map((s) => ({
      skill_name: s.trim(),
      proficiency: 4,
      years_experience: manualYearsExp,
    })).filter((s) => Boolean(s.skill_name));

    try {
      await teamService.createExternalCandidate({
        full_name: manualName.trim(),
        email: manualEmail.trim(),
        headline: manualHeadline.trim(),
        skills: parsedSkills,
        years_experience: Number(manualYearsExp),
        availability_hours_per_week: Number(manualAvailability),
        preferred_roles: manualRole.trim(),
        collaboration_preferences: 'Remote, Agile',
        consent_given: manualConsent,
        workspace_id: activeProject?.workspace_id,
      });

      setIsAddExternalModalOpen(false);
      loadExternalCandidates();
      setActionMessage(`External professional ${manualName} registered with verified consent.`);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to create external candidate');
    }
  };

  // Import GitHub Candidate
  const handleImportGithub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!githubUsername.trim()) return;
    setIsImportingGithub(true);

    const formData = new FormData();
    formData.append('github_username', githubUsername.trim());
    if (githubEmail.trim()) formData.append('email', githubEmail.trim());
    if (activeProject?.workspace_id) formData.append('workspace_id', String(activeProject.workspace_id));

    try {
      const created = await teamService.importGithubCandidate(formData);
      setIsAddExternalModalOpen(false);
      setGithubUsername('');
      setGithubEmail('');
      loadExternalCandidates();
      setActionMessage(`Imported public GitHub profile @${created.github_username} (${created.skills.length} skills detected).`);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to import GitHub candidate');
    } finally {
      setIsImportingGithub(false);
    }
  };

  // Upload Resume Candidate
  const handleUploadResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeFile) return;
    setIsUploadingResume(true);

    const formData = new FormData();
    formData.append('file', resumeFile);
    if (activeProject?.workspace_id) formData.append('workspace_id', String(activeProject.workspace_id));

    try {
      const created = await teamService.uploadResumeCandidate(formData);
      setIsAddExternalModalOpen(false);
      setResumeFile(null);
      loadExternalCandidates();
      setActionMessage(`Successfully parsed resume for ${created.full_name} (${created.years_experience} yrs exp, ${created.skills.length} skills).`);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to parse resume document');
    } finally {
      setIsUploadingResume(false);
    }
  };

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-[#0070F3] border border-blue-200 uppercase">
              Innovation 3
            </span>
            <span className="text-xs font-semibold text-zinc-500">Hybrid AI Team Formation System</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
            Intelligent Squad Formation Engine
          </h2>
          <p className="text-xs text-zinc-500 mt-1 max-w-2xl leading-relaxed">
            Multidisciplinary matching engine analyzing registered internal operatives and authorized external professionals with transparent 5-factor scoring.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsAddExternalModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg shadow-sm transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#0070F3]" />
            <span>Add External Candidate</span>
          </button>

          <button
            onClick={() => setActiveTab('invitations')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg shadow-sm transition-colors relative"
          >
            <Send className="w-3.5 h-3.5 text-zinc-500" />
            <span>Invitations</span>
            {invitationsList.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-blue-100 text-[#0070F3] text-[10px] font-bold">
                {invitationsList.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0070F3] text-xs font-medium flex items-center gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Mode Switcher: Team Roster & Tasks Allocation vs Hybrid AI Candidate Matching */}
      <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-zinc-200 shadow-sm w-fit">
        <button
          type="button"
          onClick={() => setWorkspaceMode('allocation')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            workspaceMode === 'allocation'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Team Roster, Roles & Tasks
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceMode('matching')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            workspaceMode === 'matching'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Hybrid AI Candidate Matching
        </button>
      </div>

      {workspaceMode === 'allocation' && activeProject ? (
        <TeamAllocationWorkspace project={activeProject} />
      ) : (
        <>

      {/* Project Requirement Analysis & Parameters Panel */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#0070F3]" />
            <h3 className="text-sm font-semibold text-zinc-900">Project Requirements & Matching Criteria</h3>
          </div>
          <button
            type="button"
            onClick={handleExtractSkills}
            disabled={isExtractingSkills || !projectDescription}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#0070F3] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isExtractingSkills ? 'AI Analyzing Context...' : '✨ AI Extract Skills from Description'}</span>
          </button>
        </div>

        <form onSubmit={handleRunMatching} className="space-y-4 font-inter">
          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">
              Project Description & Architectural Scope
            </label>
            <textarea
              rows={2}
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              placeholder="Describe the system architecture, domain, goals, and technical challenges..."
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">
              Required Technical Competencies (Comma-separated) *
            </label>
            <input
              type="text"
              required
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="e.g. React, TypeScript, FastAPI, PostgreSQL, Docker, Kubernetes"
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
            />
          </div>

          {/* Configuration Sliders & Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200">
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Target Team Size: <span className="text-[#0070F3] font-semibold">{teamSize} members</span>
              </label>
              <input
                type="range"
                min="1"
                max="8"
                value={teamSize}
                onChange={(e) => setTeamSize(parseInt(e.target.value))}
                className="w-full accent-[#0070F3] cursor-pointer mt-1"
              />
            </div>

            <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200">
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-md p-1.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="JUNIOR">Junior (1-2 yrs)</option>
                <option value="MID">Mid-Level (3-5 yrs)</option>
                <option value="SENIOR">Senior (5-8 yrs)</option>
                <option value="LEAD">Staff / Lead (8+ yrs)</option>
              </select>
            </div>

            <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200">
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Candidate Source
              </label>
              <select
                value={candidateSource}
                onChange={(e) => setCandidateSource(e.target.value as any)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-md p-1.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="ALL">Hybrid (Internal + External)</option>
                <option value="INTERNAL">Internal Users Only</option>
                <option value="EXTERNAL">External Candidates Only</option>
              </select>
            </div>

            <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200">
              <label className="text-xs font-medium text-zinc-700 block mb-1">
                Weekly Time: <span className="text-emerald-600 font-semibold">{weeklyCommitment} hrs/wk</span>
              </label>
              <input
                type="range"
                min="10"
                max="40"
                step="5"
                value={weeklyCommitment}
                onChange={(e) => setWeeklyCommitment(parseInt(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer mt-1"
              />
            </div>
          </div>

          {/* Advanced Matching Weights Accordion */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdvancedWeights(!showAdvancedWeights)}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors"
            >
              <span>{showAdvancedWeights ? '▼ Hide' : '▶ Show'} Configurable AI Matching Weights</span>
              <span className="text-[10px] text-zinc-400">(Skills 35%, Exp 20%, Avail 20%, Projects 15%, Collab 10%)</span>
            </button>

            {showAdvancedWeights && (
              <div className="mt-3 p-4 bg-zinc-50/80 rounded-lg border border-zinc-200 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Technical Skills ({Math.round(weights.technical_skills * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={weights.technical_skills * 100}
                    onChange={(e) => setWeights({ ...weights, technical_skills: parseInt(e.target.value) / 100 })}
                    className="w-full accent-[#0070F3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Experience ({Math.round(weights.experience * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="40"
                    value={weights.experience * 100}
                    onChange={(e) => setWeights({ ...weights, experience: parseInt(e.target.value) / 100 })}
                    className="w-full accent-[#0070F3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Availability ({Math.round(weights.availability * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="40"
                    value={weights.availability * 100}
                    onChange={(e) => setWeights({ ...weights, availability: parseInt(e.target.value) / 100 })}
                    className="w-full accent-[#0070F3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Previous Projects ({Math.round(weights.previous_projects * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={weights.previous_projects * 100}
                    onChange={(e) => setWeights({ ...weights, previous_projects: parseInt(e.target.value) / 100 })}
                    className="w-full accent-[#0070F3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Collaboration ({Math.round(weights.collaboration * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="20"
                    value={weights.collaboration * 100}
                    onChange={(e) => setWeights({ ...weights, collaboration: parseInt(e.target.value) / 100 })}
                    className="w-full accent-[#0070F3]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isLoading || !activeProject}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-medium text-white bg-[#0070F3] hover:bg-[#0060DF] transition-colors shadow-sm disabled:opacity-50"
            >
              <Brain className="w-4 h-4" />
              <span>{isLoading ? 'Synthesizing Hybrid Matching...' : 'Run Hybrid AI Matching Engine'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-zinc-200">
        <button
          onClick={() => setActiveTab('hybrid')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-all ${
            activeTab === 'hybrid'
              ? 'border-[#0070F3] text-[#0070F3] font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Optimal Squad Recommendations</span>
          {result && (
            <span className="px-1.5 py-0.2 rounded bg-blue-50 text-[#0070F3] text-[10px] font-bold">
              {result.suggested_members.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('internal')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-all ${
            activeTab === 'internal'
              ? 'border-[#0070F3] text-[#0070F3] font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Internal Candidates</span>
          {result?.internal_candidates && (
            <span className="px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-600 text-[10px] font-bold">
              {result.internal_candidates.length}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            setActiveTab('external');
            loadExternalCandidates();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-all ${
            activeTab === 'external'
              ? 'border-[#0070F3] text-[#0070F3] font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Github className="w-3.5 h-3.5" />
          <span>External Professionals</span>
          <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 text-[10px] font-bold">
            {externalList.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('invitations');
            loadProjectInvitations();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-all ${
            activeTab === 'invitations'
              ? 'border-[#0070F3] text-[#0070F3] font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Invitations Tracking</span>
          {invitationsList.length > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
              {invitationsList.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: HYBRID SQUAD RECOMMENDATIONS */}
      {activeTab === 'hybrid' && (
        <div className="space-y-6">
          {!result ? (
            <div className="bg-white border border-dashed border-zinc-200 rounded-xl p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0070F3] mx-auto mb-3">
                <Brain className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-900 mb-1">Hybrid AI Matching Ready</h3>
              <p className="text-xs text-zinc-500 max-w-md mx-auto mb-4">
                Click "Run Hybrid AI Matching Engine" to evaluate internal operatives and external candidates against your project requirements.
              </p>
              <button
                onClick={() => handleRunMatching()}
                className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-[#0070F3] hover:bg-[#0060DF] shadow-sm transition-colors"
              >
                Compute Recommendations Now
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Executive Summary & Team Composition Balance */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 uppercase tracking-wider mb-1">
                      Hybrid Matching Synthesis Rationale
                    </h4>
                    <p className="text-xs text-zinc-600 leading-relaxed">{result.explanation_summary}</p>
                  </div>

                  {/* Coverage Pill */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-shrink-0 bg-zinc-50 px-3 py-1.5 rounded-lg border border-zinc-200">
                    <span className="text-xs font-medium text-zinc-700">
                      Coverage: {result.skill_coverage_analysis.covered_skills_count}/
                      {result.skill_coverage_analysis.required_skills_count} Skills
                    </span>
                    {result.skill_coverage_analysis.is_fully_covered ? (
                      <span className="p-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="p-0.5 rounded-full bg-amber-100 text-amber-700">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Composition Balance & Missing Skills Summary */}
                {result.composition_balance && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-zinc-100 text-xs">
                    <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                      <span className="text-[11px] text-zinc-500 uppercase font-medium">Hybrid Balance</span>
                      <p className="font-semibold text-zinc-900 mt-0.5">{result.composition_balance.hybrid_ratio}</p>
                    </div>
                    <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                      <span className="text-[11px] text-zinc-500 uppercase font-medium">Avg Experience</span>
                      <p className="font-semibold text-zinc-900 mt-0.5">
                        {result.composition_balance.average_team_experience_years} Years
                      </p>
                    </div>
                    <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                      <span className="text-[11px] text-zinc-500 uppercase font-medium">Target Size</span>
                      <p className="font-semibold text-[#0070F3] mt-0.5">{result.target_team_size} Members</p>
                    </div>
                    <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                      <span className="text-[11px] text-zinc-500 uppercase font-medium">Coverage Status</span>
                      <p className={`font-semibold mt-0.5 ${result.skill_coverage_analysis.is_fully_covered ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {result.skill_coverage_analysis.is_fully_covered ? '100% Fully Covered' : 'Partial Coverage'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Missing Skills Warning */}
                {result.missing_skills_analysis && result.missing_skills_analysis.uncovered_by_squad.length > 0 && (
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span>Competency Gaps Identified</span>
                    </div>
                    <p className="leading-relaxed">
                      {result.missing_skills_analysis.recommended_action}
                    </p>
                  </div>
                )}
              </div>

              {/* Candidate Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {result.suggested_members.map((cand) => (
                  <CandidateCard
                    key={`${cand.candidate_type}-${cand.candidate_id}`}
                    candidate={cand}
                    isSelected={selectedCandidateIds.includes(cand.candidate_id)}
                    onToggleSelect={() => handleToggleSelect(cand.candidate_id)}
                  />
                ))}
              </div>

              {/* Squad Action Bar */}
              <div className="p-5 rounded-xl bg-white border border-zinc-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-semibold text-zinc-900 uppercase">Squad Formation Actions</h4>
                  <p className="text-xs text-zinc-500">
                    {selectedCandidateIds.length} candidate(s) selected for squad approval and invitation.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsSendInvModalOpen(true)}
                    disabled={selectedCandidateIds.length === 0}
                    className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-medium text-white bg-[#0070F3] hover:bg-[#0060DF] transition-colors shadow-sm disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Official Squad Invitations</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INTERNAL CANDIDATES */}
      {activeTab === 'internal' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900">
              Internal Workspace Operatives ({result?.internal_candidates?.length || 0})
            </h3>
            <span className="text-xs text-zinc-500">Verified members registered in this workspace</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {result?.internal_candidates?.map((cand) => (
              <CandidateCard
                key={`internal-${cand.candidate_id}`}
                candidate={cand}
                isSelected={selectedCandidateIds.includes(cand.candidate_id)}
                onToggleSelect={() => handleToggleSelect(cand.candidate_id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EXTERNAL PROFESSIONALS */}
      {activeTab === 'external' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-zinc-200/80 shadow-sm">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <input
                type="text"
                placeholder="Search external candidates by name, skill, or role..."
                value={externalSearch}
                onChange={(e) => setExternalSearch(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
              <button
                onClick={loadExternalCandidates}
                className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs rounded-lg font-medium"
              >
                Search
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={externalSourceFilter}
                onChange={(e) => {
                  setExternalSourceFilter(e.target.value);
                  setTimeout(loadExternalCandidates, 50);
                }}
                className="text-xs bg-white border border-zinc-200 rounded-lg p-2 text-zinc-700 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="ALL">All Sources</option>
                <option value="GITHUB">GitHub Imports</option>
                <option value="RESUME">Resume Uploads</option>
                <option value="MANUAL">Manual Entries</option>
              </select>

              <button
                onClick={() => setIsAddExternalModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0070F3] hover:bg-[#0060DF] rounded-lg shadow-sm"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Candidate</span>
              </button>
            </div>
          </div>

          {isLoadingExternal ? (
            <div className="p-8 text-center text-xs text-zinc-400">Loading external professionals...</div>
          ) : externalList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-zinc-200 shadow-sm space-y-2">
              <Github className="w-8 h-8 text-zinc-400 mx-auto" />
              <h4 className="text-sm font-semibold text-zinc-900">No External Candidates Found</h4>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Import candidates from GitHub, upload PDF resumes, or enter external professional details.
              </p>
              <button
                onClick={() => setIsAddExternalModalOpen(true)}
                className="mt-2 px-4 py-2 bg-[#0070F3] text-white text-xs font-medium rounded-lg"
              >
                Add External Professional
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {externalList.map((ext) => (
                <div
                  key={ext.id}
                  className="bg-white rounded-xl p-5 border border-zinc-200/80 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700 text-xs font-bold">
                          {ext.full_name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-xs font-semibold text-zinc-900">{ext.full_name}</h4>
                          <span className="text-[11px] text-zinc-500 font-mono">{ext.email}</span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 uppercase">
                          {ext.source}
                        </span>
                        {ext.consent_given && (
                          <span className="flex items-center gap-1 text-[9px] text-emerald-600 font-medium">
                            <ShieldCheck className="w-3 h-3" /> Consent Verified
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#0070F3] font-medium mt-2">{ext.headline}</p>

                    <div className="flex items-center gap-3 text-xs text-zinc-500 my-2 pt-2 border-t border-zinc-100">
                      <span>{ext.years_experience} yrs exp</span>
                      <span>•</span>
                      <span>{ext.availability_hours_per_week} hrs/wk</span>
                      {ext.github_username && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-zinc-700">@{ext.github_username}</span>
                        </>
                      )}
                    </div>

                    {ext.previous_projects && (
                      <p className="text-[11px] text-zinc-600 line-clamp-2 bg-zinc-50 p-2 rounded border border-zinc-200/70">
                        {ext.previous_projects}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {ext.skills.map((s, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded border border-zinc-200"
                        >
                          {s.skill_name} ({s.proficiency}/5)
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-400">
                      Added {new Date(ext.created_at).toLocaleDateString()}
                    </span>
                    <button
                      onClick={async () => {
                        if (confirm(`Remove candidate ${ext.full_name}?`)) {
                          await teamService.deleteExternalCandidate(ext.id);
                          loadExternalCandidates();
                        }
                      }}
                      className="text-zinc-400 hover:text-rose-600 p-1"
                      title="Delete Candidate"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INVITATIONS TRACKING */}
      {activeTab === 'invitations' && (
        <div className="bg-white rounded-xl border border-zinc-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Project Squad Invitations</h3>
              <p className="text-xs text-zinc-500">
                Track formal invitations sent to internal operatives and external candidates.
              </p>
            </div>
            <button
              onClick={loadProjectInvitations}
              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-600 hover:text-zinc-900"
              title="Refresh Invitations"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {isLoadingInvitations ? (
            <div className="p-8 text-center text-xs text-zinc-400">Loading invitations...</div>
          ) : invitationsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 italic">
              No team invitations sent for this project yet. Select candidates from recommendations and click "Send Official Squad Invitations".
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {invitationsList.map((inv) => (
                <div key={inv.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900">{inv.candidate_name}</span>
                      <span className="text-xs text-zinc-500">({inv.candidate_email})</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        inv.invitation_type === 'INTERNAL'
                          ? 'bg-blue-50 text-[#0070F3] border border-blue-200'
                          : 'purple-50 text-purple-700 border border-purple-200'
                      }`}>
                        {inv.invitation_type}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span>Role: <strong className="text-zinc-800">{inv.role_offered}</strong></span>
                      <span>•</span>
                      <span>Sent {new Date(inv.sent_at).toLocaleDateString()}</span>
                      {inv.notes && <span>• Note: "{inv.notes}"</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <span
                      className={`px-2.5 py-1 rounded text-xs font-medium uppercase border ${
                        inv.status === 'ACCEPTED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : inv.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {inv.status}
                    </span>

                    {inv.status === 'PENDING' && (
                      <div className="flex items-center gap-1.5 ml-2">
                        <button
                          onClick={() => handleRespondInvitation(inv.id, 'ACCEPT')}
                          className="px-2.5 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-colors"
                          title="Simulate Accept"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => handleRespondInvitation(inv.id, 'REJECT')}
                          className="px-2.5 py-1 text-xs font-medium bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded transition-colors"
                          title="Simulate Reject"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* MODAL 1: ADD EXTERNAL CANDIDATE */}
      <Modal
        isOpen={isAddExternalModalOpen}
        onClose={() => setIsAddExternalModalOpen(false)}
        title="Add External Candidate to Portfolio"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-1 bg-zinc-100 rounded-lg text-xs">
            <button
              onClick={() => setExternalAddMethod('github')}
              className={`flex-1 py-1.5 rounded-md font-medium transition-all ${
                externalAddMethod === 'github' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              GitHub Import
            </button>
            <button
              onClick={() => setExternalAddMethod('resume')}
              className={`flex-1 py-1.5 rounded-md font-medium transition-all ${
                externalAddMethod === 'resume' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              Resume Upload (PDF/TXT)
            </button>
            <button
              onClick={() => setExternalAddMethod('manual')}
              className={`flex-1 py-1.5 rounded-md font-medium transition-all ${
                externalAddMethod === 'manual' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              Manual Entry
            </button>
          </div>

          {/* METHOD 1: GITHUB IMPORT */}
          {externalAddMethod === 'github' && (
            <form onSubmit={handleImportGithub} className="space-y-3.5">
              <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-xs text-zinc-600">
                Queries public repository statistics and languages via authorized GitHub API to extract technical skills and experience.
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">GitHub Username *</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-zinc-400 font-mono text-xs">@</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. torvalds or gaearon"
                    value={githubUsername}
                    onChange={(e) => setGithubUsername(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Contact Email (Optional)</label>
                <input
                  type="email"
                  placeholder="candidate@example.com"
                  value={githubEmail}
                  onChange={(e) => setGithubEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAddExternalModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isImportingGithub}
                  className="px-4 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg disabled:opacity-50"
                >
                  {isImportingGithub ? 'Querying GitHub...' : 'Import Profile'}
                </button>
              </div>
            </form>
          )}

          {/* METHOD 2: RESUME UPLOAD */}
          {externalAddMethod === 'resume' && (
            <form onSubmit={handleUploadResume} className="space-y-3.5">
              <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-xs text-zinc-600">
                Upload a candidate PDF or TXT resume. The engine parses contact info, skills, education, and years of experience automatically.
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Resume Document (PDF or TXT) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.txt,.md"
                  onChange={(e) => setResumeFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-blue-50 file:text-[#0070F3] hover:file:bg-blue-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAddExternalModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingResume || !resumeFile}
                  className="px-4 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg disabled:opacity-50"
                >
                  {isUploadingResume ? 'Parsing Document...' : 'Upload & Parse Resume'}
                </button>
              </div>
            </form>
          )}

          {/* METHOD 3: MANUAL ENTRY */}
          {externalAddMethod === 'manual' && (
            <form onSubmit={handleCreateManualCandidate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Work Email *</label>
                  <input
                    type="email"
                    required
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Professional Headline</label>
                <input
                  type="text"
                  value={manualHeadline}
                  onChange={(e) => setManualHeadline(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Skills (Comma-separated) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. React, Go, Docker, AWS"
                  value={manualSkills}
                  onChange={(e) => setManualSkills(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Years Experience</label>
                  <input
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={manualYearsExp}
                    onChange={(e) => setManualYearsExp(parseFloat(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Avail. (hrs/wk)</label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={manualAvailability}
                    onChange={(e) => setManualAvailability(parseInt(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Target Role</label>
                  <input
                    type="text"
                    value={manualRole}
                    onChange={(e) => setManualRole(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="consent"
                  checked={manualConsent}
                  onChange={(e) => setManualConsent(e.target.checked)}
                  className="rounded text-[#0070F3] accent-[#0070F3]"
                />
                <label htmlFor="consent" className="text-xs text-zinc-600">
                  Candidate has provided explicit consent to be considered for project formation
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAddExternalModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!manualConsent}
                  className="px-4 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg disabled:opacity-50"
                >
                  Save Candidate
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* MODAL 2: SEND INVITATIONS CONFIRMATION */}
      <Modal
        isOpen={isSendInvModalOpen}
        onClose={() => setIsSendInvModalOpen(false)}
        title="Approve & Dispatch Squad Invitations"
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-600">
            You are sending official project invitations to <strong>{selectedCandidateIds.length} candidate(s)</strong>.
            Internal members receive dashboard notifications; external candidates receive tokenized invitations.
          </p>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Project Onboarding Note (Optional)
            </label>
            <textarea
              rows={3}
              value={invitationNotes}
              onChange={(e) => setInvitationNotes(e.target.value)}
              placeholder="e.g. Welcome to the squad! We're kicking off Sprint 1 on Monday..."
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsSendInvModalOpen(false)}
              className="px-3.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSendInvitations}
              disabled={isSendingInvitations}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg disabled:opacity-50 shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingInvitations ? 'Dispatching...' : 'Confirm & Send Invitations'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// Sub-component: Clean Candidate Card
interface CandidateCardProps {
  candidate: MemberMatchScore;
  isSelected: boolean;
  onToggleSelect: () => void;
}

const CandidateCard: React.FC<CandidateCardProps> = ({
  candidate: cand,
  isSelected,
  onToggleSelect,
}) => {
  return (
    <div
      onClick={onToggleSelect}
      className={`bg-white rounded-xl p-5 border cursor-pointer transition-all flex flex-col justify-between ${
        isSelected
          ? 'border-[#0070F3] ring-2 ring-[#0070F3]/20 shadow-md'
          : 'border-zinc-200/80 hover:border-zinc-300 shadow-sm'
      }`}
    >
      <div>
        {/* Header with Source Badge & Fit Index */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <img
              src={
                cand.avatar_url ||
                `https://api.dicebear.com/7.x/initials/svg?seed=${cand.name}`
              }
              alt={cand.name}
              className="w-10 h-10 rounded-full border border-zinc-200 object-cover"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-semibold text-zinc-900">{cand.name}</h4>
                {cand.is_duplicate && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-50 text-amber-700 font-bold border border-amber-200" title="Also exists as internal member">
                    Duplicate
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-[#0070F3]">{cand.recommended_role}</p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-lg font-bold text-zinc-900 font-mono">
              {cand.overall_match_percentage}%
            </span>
            <span className="text-[10px] text-zinc-400 block uppercase">Fit Index</span>
          </div>
        </div>

        {/* Source & Consent Badges */}
        <div className="flex items-center gap-2 mb-2.5">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
              cand.candidate_type === 'INTERNAL'
                ? 'bg-blue-50 text-[#0070F3] border border-blue-200'
                : 'bg-purple-50 text-purple-700 border border-purple-200'
            }`}
          >
            {cand.source_detail}
          </span>
          <span className="text-[11px] text-zinc-500">
            {cand.years_experience} yrs exp • {cand.availability_hours}h/wk
          </span>
        </div>

        {/* Breakdown Progress Bars */}
        <div className="space-y-1.5 my-2.5 pt-2 border-t border-zinc-100 text-xs">
          <div className="flex justify-between text-zinc-600">
            <span>Skill Match</span>
            <span className="font-semibold text-zinc-900">{cand.skill_match_percentage}%</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Experience Fit</span>
            <span className="font-semibold text-zinc-900">{cand.experience_score}%</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Availability & Capacity</span>
            <span className="font-semibold text-emerald-600">{cand.availability_score}%</span>
          </div>
        </div>

        {/* Explainability Rationale */}
        <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/80 text-[11px] text-zinc-600 leading-relaxed my-2.5">
          {cand.explanation}
        </div>

        {/* Matching skills tags */}
        <div className="mt-2 flex flex-wrap gap-1">
          {cand.matching_skills.map((s, idx) => (
            <span
              key={idx}
              className="text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded"
            >
              ✓ {s}
            </span>
          ))}
          {cand.missing_skills.map((s, idx) => (
            <span
              key={idx}
              className="text-[10px] font-medium bg-zinc-100 text-zinc-500 px-1.5 py-0.5 rounded border border-zinc-200"
            >
              ✗ {s}
            </span>
          ))}
        </div>
      </div>

      {/* Selection Checkbox */}
      <div className="mt-3.5 pt-3 border-t border-zinc-100 flex items-center justify-between">
        <span className="text-xs text-zinc-500">
          {isSelected ? '✓ Selected for squad' : 'Click to select candidate'}
        </span>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => {}}
          className="w-4 h-4 rounded text-zinc-900 accent-[#0070F3] cursor-pointer"
        />
      </div>
    </div>
  );
};

export default TeamFormation;
