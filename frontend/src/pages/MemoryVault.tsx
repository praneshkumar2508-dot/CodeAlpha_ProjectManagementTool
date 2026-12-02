import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  ArrowRightLeft,
  FileCode,
  Sparkles,
  Link as LinkIcon,
  UserMinus,
  UserPlus,
  FileText,
  Printer,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { memoryService } from '../services/memory';
import { projectService } from '../services/projects';
import { reportService } from '../services/reports';
import {
  KnowledgeRecord,
  TaskHandover,
  ProjectMember,
  ProjectDocument,
  MemberTransition,
} from '../types';
import { Modal } from '../components/common/Modal';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWalkthrough } from '../context/WalkthroughContext';

const CATEGORIES = [
  { id: '', title: 'All Knowledge' },
  { id: 'TECHNICAL_DECISION', title: 'Technical Decisions' },
  { id: 'PROBLEM_SOLUTION', title: 'Problems & Solutions' },
  { id: 'ARCHITECTURE_NOTE', title: 'Architecture Notes' },
  { id: 'DISCUSSION_SUMMARY', title: 'Discussions' },
  { id: 'MILESTONE', title: 'Milestones' },
];

export const MemoryVault: React.FC = () => {
  const { activeProject } = useWorkspace();
  const { isWalkthroughActive, currentStep, markStepActionDone } = useWalkthrough();

  const [activeTab, setActiveTab] = useState<'vault' | 'handovers' | 'transitions' | 'documents'>('vault');
  const [records, setRecords] = useState<KnowledgeRecord[]>([]);
  const [handovers, setHandovers] = useState<TaskHandover[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [transitions, setTransitions] = useState<MemberTransition[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Add Record Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('TECHNICAL_DECISION');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [documentLink, setDocumentLink] = useState('');
  const [githubRef, setGithubRef] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Add Project Document Modal
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docType, setDocType] = useState('ARCHITECTURE_SPEC');
  const [docDesc, setDocDesc] = useState('');
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  // Stage 5: Member Transition & New Member Onboarding Reports
  const [outgoingUserId, setOutgoingUserId] = useState<string>('');
  const [transitionReason, setTransitionReason] = useState('End of sprint rotation / backend role transition');
  const [incomingName, setIncomingName] = useState('');
  const [incomingRole, setIncomingRole] = useState('Backend Developer');
  const [incomingSkills, setIncomingSkills] = useState('Python, FastAPI, PostgreSQL');
  const [incomingResp, setIncomingResp] = useState(
    'Assume API ownership, complete pending backend tasks, and maintain test coverage.'
  );
  const [transferTasks, setTransferTasks] = useState(true);
  const [currentTransitionId, setCurrentTransitionId] = useState<number | undefined>(undefined);
  const [transitionReportPreview, setTransitionReportPreview] = useState<{
    report_id: number;
    title: string;
    content_markdown: string;
  } | null>(null);
  const [onboardingReportPreview, setOnboardingReportPreview] = useState<{
    report_id: number;
    title: string;
    content_markdown: string;
  } | null>(null);
  const [isGenTransition, setIsGenTransition] = useState(false);
  const [isGenOnboarding, setIsGenOnboarding] = useState(false);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeProject) {
      loadData();
    }
  }, [activeProject, categoryFilter]);

  const loadData = async () => {
    if (!activeProject) return;
    try {
      const [recData, handData, memData, docData, transData] = await Promise.all([
        memoryService.getKnowledgeRecords({
          project_id: activeProject.id,
          category: categoryFilter || undefined,
        }),
        memoryService.getHandovers(activeProject.id),
        projectService.getMembers(activeProject.id),
        memoryService.getProjectDocuments(activeProject.id),
        memoryService.getTransitions(activeProject.id),
      ]);
      setRecords(recData);
      setHandovers(handData);
      setMembers(memData);
      setDocuments(docData);
      setTransitions(transData);

      if (memData.length > 0 && !outgoingUserId) {
        const preferred =
          memData.find((m) => m.project_role.toLowerCase().includes('backend')) ||
          memData.find((m) => m.project_role !== 'TEAM_LEADER') ||
          memData[0];
        if (preferred) setOutgoingUserId(String(preferred.user_id));
      }
    } catch (err) {
      console.error('Failed to load memory vault:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenTransitionTab = () => {
    setActiveTab('transitions');
    if (isWalkthroughActive && currentStep.id === 'stage5-transition-tab') {
      markStepActionDone('stage5-transition-tab');
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !activeProject) return;

    setIsSaving(true);
    try {
      const parsedTags = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await memoryService.createKnowledgeRecord({
        project_id: activeProject.id,
        title: title.trim(),
        category,
        content: content.trim(),
        tags: JSON.stringify(parsedTags),
        document_link: documentLink.trim() || undefined,
        github_ref: githubRef.trim() || undefined,
      });

      setTitle('');
      setContent('');
      setTags('');
      setDocumentLink('');
      setGithubRef('');
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error('Failed to create knowledge record:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !docTitle.trim() || !docUrl.trim()) return;
    setIsSavingDoc(true);
    try {
      await memoryService.addProjectDocument({
        project_id: activeProject.id,
        title: docTitle.trim(),
        file_url: docUrl.trim(),
        file_type: docType,
        description: docDesc.trim() || undefined,
      });
      setDocTitle('');
      setDocUrl('');
      setDocDesc('');
      setIsDocModalOpen(false);
      loadData();
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleUpdateHandover = async (handoverId: number, status: string) => {
    try {
      await memoryService.updateHandoverStatus(handoverId, status);
      loadData();
    } catch (err) {
      console.error('Failed to update handover:', err);
    }
  };

  const handleGenerateTransitionReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !outgoingUserId) return;
    setIsGenTransition(true);
    try {
      const res = await memoryService.generateTransitionReport({
        project_id: activeProject.id,
        outgoing_user_id: parseInt(outgoingUserId),
        reason: transitionReason.trim(),
      });
      setCurrentTransitionId(res.transition_id);
      setTransitionReportPreview({
        report_id: res.report_id,
        title: res.title,
        content_markdown: res.content_markdown,
      });
      setStageNotice('Member Transition Report compiled from real project history.');
      await loadData();
      if (isWalkthroughActive && currentStep.stage === 5) {
        markStepActionDone('stage5-transition-tab');
        markStepActionDone('stage5-generate-transition');
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to generate transition report');
    } finally {
      setIsGenTransition(false);
    }
  };

  const handleGenerateOnboardingReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !outgoingUserId || !incomingName.trim()) {
      alert('Select the departing member and enter the replacement member name.');
      return;
    }
    setIsGenOnboarding(true);
    try {
      const res = await memoryService.generateOnboardingReport({
        transition_id: currentTransitionId,
        project_id: activeProject.id,
        outgoing_user_id: parseInt(outgoingUserId),
        incoming_name: incomingName.trim(),
        incoming_role: incomingRole.trim(),
        incoming_skills: incomingSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        incoming_responsibilities: incomingResp.trim(),
        transfer_tasks: transferTasks,
      });
      setOnboardingReportPreview({
        report_id: res.report_id,
        title: res.title,
        content_markdown: res.content_markdown,
      });
      setStageNotice(`Onboarded ${incomingName} with 11-section report (historical authorship preserved).`);
      await loadData();
      if (isWalkthroughActive && currentStep.stage === 5) {
        markStepActionDone('stage5-generate-onboarding');
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to generate onboarding report');
    } finally {
      setIsGenOnboarding(false);
    }
  };

  const handleExportPdf = async (reportId: number, reportTitle: string) => {
    await reportService.downloadReport(reportId, 'pdf', reportTitle);
    if (isWalkthroughActive && currentStep.stage === 5) {
      markStepActionDone('stage5-preview-pdf');
    }
  };

  const filteredRecords = records.filter(
    (r) =>
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.content.toLowerCase().includes(search.toLowerCase()) ||
      r.tags.toLowerCase().includes(search.toLowerCase())
  );

  if (!activeProject) {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 p-12 text-center shadow-sm font-inter">
        <BookOpen className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-zinc-900">No Active Project</h3>
        <p className="text-xs text-zinc-500 mt-1">Select a project from the top bar to view its isolated Project Memory.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-[#0070F3] border border-blue-200 uppercase">
              Innovation 1
            </span>
            <span className="text-xs font-semibold text-zinc-500">
              Isolated Project Memory &amp; Member Transitions
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Project Memory Vault</h2>
          <p className="text-xs text-zinc-500 mt-1 max-w-xl leading-relaxed">
            Immutable institutional memory for <strong>{activeProject.name}</strong> — preserving decisions, knowledge files, task handovers, and departing/incoming member transition reports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsDocModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 transition-colors shadow-sm"
          >
            <FolderOpen className="w-4 h-4 text-[#0070F3]" />
            <span>Add File</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-white bg-zinc-900 hover:bg-black transition-colors shadow-sm active:scale-[0.99]"
          >
            <Plus className="w-4 h-4" />
            <span>Document Knowledge</span>
          </button>
        </div>
      </div>

      {stageNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{stageNotice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-zinc-200 gap-2">
        <button
          onClick={() => setActiveTab('vault')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'vault'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <BookOpen className="w-4 h-4 text-[#0070F3]" />
          <span>Knowledge Records</span>
          <span className="text-[10px] font-medium bg-zinc-100 px-2 py-0.5 rounded-full text-zinc-600 border border-zinc-200">
            {records.length}
          </span>
        </button>

        <button
          data-walkthrough="stage5-transition-tab"
          onClick={handleOpenTransitionTab}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'transitions'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <UserMinus className="w-4 h-4 text-[#0070F3]" />
          <span>Member Transitions &amp; Onboarding</span>
          <span className="text-[10px] font-medium bg-blue-50 px-2 py-0.5 rounded-full text-[#0070F3] border border-blue-200">
            {transitions.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('handovers')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'handovers'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <ArrowRightLeft className="w-4 h-4 text-zinc-500" />
          <span>Task Handovers</span>
          <span className="text-[10px] font-medium bg-zinc-100 px-2 py-0.5 rounded-full text-zinc-600 border border-zinc-200">
            {handovers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('documents')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 text-xs font-medium transition-colors ${activeTab === 'documents'
            ? 'border-zinc-900 text-zinc-900 font-semibold'
            : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
        >
          <FolderOpen className="w-4 h-4 text-zinc-500" />
          <span>Project Documents</span>
          <span className="text-[10px] font-medium bg-zinc-100 px-2 py-0.5 rounded-full text-zinc-600 border border-zinc-200">
            {documents.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Knowledge Records Vault */}
      {activeTab === 'vault' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-zinc-200/80 shadow-sm">
            <div className="flex flex-1 items-center gap-2 max-w-md bg-zinc-50 px-3 py-1.5 rounded-lg border border-zinc-200">
              <Search className="w-4 h-4 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search knowledge records, decisions, or tags..."
                className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${categoryFilter === cat.id
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 border border-zinc-200'
                    }`}
                >
                  {cat.title}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center min-h-[250px]">
              <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
              <BookOpen className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
              <h4 className="text-sm font-semibold text-zinc-900">No knowledge records yet</h4>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
                Approved decisions, technical notes, and architectural lessons appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredRecords.map((r) => {
                let parsedTags: string[] = [];
                try {
                  parsedTags = JSON.parse(r.tags || '[]');
                } catch {
                  parsedTags = [];
                }

                return (
                  <div
                    key={r.id}
                    className="bg-white rounded-xl p-5 border border-zinc-200/80 hover:border-zinc-300 shadow-sm transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-medium uppercase text-zinc-600 bg-zinc-100 px-2.5 py-0.5 rounded border border-zinc-200">
                          {r.category.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {new Date(r.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </span>
                      </div>

                      <h4 className="text-sm font-semibold text-zinc-900 leading-snug group-hover:text-[#0070F3] transition-colors">
                        {r.title}
                      </h4>
                      <p className="text-xs text-zinc-600 mt-2 whitespace-pre-wrap leading-relaxed line-clamp-5">
                        {r.content}
                      </p>

                      {parsedTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-3">
                          {parsedTags.map((t, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200 px-1.5 py-0.2 rounded"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                      <div className="flex items-center gap-2">
                        <img
                          src={
                            r.author?.avatar_url ||
                            `https://api.dicebear.com/7.x/initials/svg?seed=${r.author?.full_name || 'Author'}`
                          }
                          alt={r.author?.full_name}
                          className="w-5 h-5 rounded-full border border-zinc-200 object-cover"
                        />
                        <span className="text-xs text-zinc-600">{r.author?.full_name || 'Member'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.document_link && (
                          <a href={r.document_link} target="_blank" rel="noreferrer" className="p-1 text-zinc-400 hover:text-[#0070F3]">
                            <LinkIcon className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {r.github_ref && (
                          <a href={r.github_ref} target="_blank" rel="noreferrer" className="p-1 text-zinc-400 hover:text-purple-600">
                            <FileCode className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Member Transitions & New Member Onboarding Reports (Stage 5) */}
      {activeTab === 'transitions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Step A: Outgoing Member Transition Report */}
            <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                  <UserMinus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    1. Outgoing Member Transition Report
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Collects real completed, in-progress &amp; pending tasks, comments, decisions, files, and unresolved issues without inventing missing records.
                  </p>
                </div>
              </div>

              <form onSubmit={handleGenerateTransitionReport} className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-zinc-700 block mb-1">
                    Departing Team Member *
                  </label>
                  <select
                    required
                    value={outgoingUserId}
                    onChange={(e) => setOutgoingUserId(e.target.value)}
                    className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  >
                    <option value="">Select member leaving the project...</option>
                    {members.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.user?.full_name} ({m.project_role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-700 block mb-1">
                    Transition / Departure Reason
                  </label>
                  <input
                    type="text"
                    value={transitionReason}
                    onChange={(e) => setTransitionReason(e.target.value)}
                    className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  />
                </div>

                <button
                  data-walkthrough="stage5-transition-btn"
                  type="submit"
                  disabled={isGenTransition || !outgoingUserId}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  <FileText className="w-4 h-4" />
                  <span>
                    {isGenTransition ? 'Compiling Real History...' : 'Generate Member Transition Report'}
                  </span>
                </button>
              </form>

              {transitionReportPreview && (
                <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900 truncate">
                      {transitionReportPreview.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleExportPdf(transitionReportPreview.report_id, transitionReportPreview.title)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 text-white text-[11px] font-semibold shrink-0"
                    >
                      <Printer className="w-3 h-3" /> Export PDF
                    </button>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-[11px] font-mono text-zinc-700 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                    {transitionReportPreview.content_markdown}
                  </div>
                </div>
              )}
            </div>

            {/* Step B: Introduce Incoming Member & 11-Section Onboarding Report */}
            <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#0070F3] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    2. Introduce Replacement &amp; New Member Onboarding Report
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Adds the incoming member, preserves previous authorship, and generates an 11-section onboarding handover dossier with PDF export.
                  </p>
                </div>
              </div>

              <form onSubmit={handleGenerateOnboardingReport} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-zinc-700 block mb-1">
                      New Sample Member Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={incomingName}
                      onChange={(e) => setIncomingName(e.target.value)}
                      placeholder="e.g. Elena Rostova"
                      className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-700 block mb-1">
                      Assigned Role *
                    </label>
                    <input
                      type="text"
                      required
                      value={incomingRole}
                      onChange={(e) => setIncomingRole(e.target.value)}
                      className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-700 block mb-1">Skills</label>
                  <input
                    type="text"
                    value={incomingSkills}
                    onChange={(e) => setIncomingSkills(e.target.value)}
                    className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-700 block mb-1">
                    Assigned Responsibilities
                  </label>
                  <input
                    type="text"
                    value={incomingResp}
                    onChange={(e) => setIncomingResp(e.target.value)}
                    className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transferTasks}
                    onChange={(e) => setTransferTasks(e.target.checked)}
                    className="rounded accent-[#0070F3]"
                  />
                  <span>Transfer open tasks to incoming member (historical authorship preserved)</span>
                </label>

                <button
                  data-walkthrough="stage5-onboarding-btn"
                  type="submit"
                  disabled={isGenOnboarding || !outgoingUserId}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isGenOnboarding
                      ? 'Generating 11-Section Report...'
                      : 'Onboard New Member & Generate Report'}
                  </span>
                </button>
              </form>

              {onboardingReportPreview && (
                <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900 truncate">
                      {onboardingReportPreview.title}
                    </span>
                    <button
                      data-walkthrough="stage5-export-pdf"
                      type="button"
                      onClick={() =>
                        handleExportPdf(onboardingReportPreview.report_id, onboardingReportPreview.title)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-black text-white text-[11px] font-semibold shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" /> Preview &amp; Export PDF
                    </button>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-[11px] font-mono text-zinc-700 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                    {onboardingReportPreview.content_markdown}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Audit History of Member Transitions */}
          {transitions.length > 0 && (
            <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-zinc-700 uppercase tracking-wider">
                Recorded Transition &amp; Handover Audit Trail ({transitions.length})
              </h4>
              <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                {transitions.map((tr) => (
                  <div key={tr.id} className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-zinc-900">
                        {tr.outgoing_user?.full_name} → {tr.incoming_user?.full_name || 'Pending Replacement'}
                      </span>
                      <p className="text-[11px] text-zinc-500">{tr.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {tr.transition_report_id && (
                        <button
                          onClick={() => handleExportPdf(tr.transition_report_id!, `Transition_${tr.id}`)}
                          className="px-2.5 py-1 rounded border border-zinc-200 text-[11px] font-medium hover:bg-zinc-50"
                        >
                          Transition PDF
                        </button>
                      )}
                      {tr.onboarding_report_id && (
                        <button
                          onClick={() => handleExportPdf(tr.onboarding_report_id!, `Onboarding_${tr.id}`)}
                          className="px-2.5 py-1 rounded bg-zinc-900 text-white text-[11px] font-medium hover:bg-black"
                        >
                          Onboarding PDF
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Task Handovers List */}
      {activeTab === 'handovers' && (
        <div className="space-y-4">
          {handovers.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl border border-zinc-200 p-8 shadow-sm">
              <ArrowRightLeft className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
              <h4 className="text-sm font-semibold text-zinc-900">No task handovers requested</h4>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
                Team members can initiate one-click task handovers with auto-synthesized summaries from inside any task card.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {handovers.map((h) => (
                <div
                  key={h.id}
                  className="bg-white rounded-xl p-6 border border-zinc-200/80 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-zinc-500 uppercase">Task Handover:</span>
                        <span className="text-xs font-semibold text-zinc-900">{h.task?.title}</span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        From <span className="font-semibold text-zinc-900">{h.from_user?.full_name}</span> to{' '}
                        <span className="font-semibold text-zinc-900">{h.to_user?.full_name}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-medium border ${h.status === 'ACCEPTED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : h.status === 'REJECTED'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                      >
                        {h.status}
                      </span>
                      {h.status === 'PENDING' && (
                        <div className="flex gap-1.5 ml-2">
                          <button
                            onClick={() => handleUpdateHandover(h.id, 'ACCEPTED')}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium shadow-sm transition-colors"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleUpdateHandover(h.id, 'REJECTED')}
                            className="px-3 py-1 bg-white hover:bg-red-50 text-red-600 rounded-lg text-xs font-medium border border-red-200 transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-xs font-semibold text-zinc-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0070F3]" />
                      Synthesized Knowledge Summary
                    </h5>
                    <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200 text-xs text-zinc-700 whitespace-pre-wrap font-mono leading-relaxed max-h-64 overflow-y-auto">
                      {h.handover_summary}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Project Documents */}
      {activeTab === 'documents' && (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-900">Project Files &amp; Specification Links</h3>
            <button
              onClick={() => setIsDocModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-medium"
            >
              + Attach Document
            </button>
          </div>
          {documents.length === 0 ? (
            <p className="text-xs text-zinc-500">No project documents attached yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {documents.map((doc) => (
                <div key={doc.id} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start justify-between gap-2 text-xs">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-[#0070F3] uppercase">{doc.file_type}</span>
                    <h4 className="font-semibold text-zinc-900">{doc.title}</h4>
                    {doc.description && <p className="text-zinc-500 mt-0.5">{doc.description}</p>}
                    <p className="text-[10px] text-zinc-400 mt-1">
                      Uploaded by {doc.uploaded_by?.full_name || 'Member'} • {new Date(doc.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <a
                    href={doc.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded bg-white border border-zinc-200 text-[#0070F3] font-medium hover:bg-blue-50 shrink-0"
                  >
                    Open Link
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Knowledge Record Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Document Project Knowledge"
        description="Preserve technical decisions, lessons learned, or system architecture notes."
      >
        <form onSubmit={handleCreateRecord} className="space-y-4 font-inter">
          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Record Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solution: Resolving WebSocket Disconnection Cascades"
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="TECHNICAL_DECISION">Technical Decision</option>
                <option value="PROBLEM_SOLUTION">Problem &amp; Solution</option>
                <option value="ARCHITECTURE_NOTE">Architecture Note</option>
                <option value="DISCUSSION_SUMMARY">Discussion Summary</option>
                <option value="MILESTONE">Milestone</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Tags (Comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="fastapi, websocket, auth"
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Content &amp; Context *</label>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Documentation URL</label>
              <input
                type="text"
                value={documentLink}
                onChange={(e) => setDocumentLink(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-[#0070F3] focus:outline-none focus:border-[#0070F3]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">GitHub PR / Commit Ref</label>
              <input
                type="text"
                value={githubRef}
                onChange={(e) => setGithubRef(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-purple-600 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="text-xs px-3.5 py-2 text-zinc-600 hover:bg-zinc-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="text-xs font-medium bg-zinc-900 hover:bg-black text-white px-4 py-2 rounded-lg shadow-sm disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Knowledge Record'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Attach Project Document Modal */}
      <Modal isOpen={isDocModalOpen} onClose={() => setIsDocModalOpen(false)} title="Attach Project Document">
        <form onSubmit={handleAddDocument} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-zinc-700 mb-1">Document Title *</label>
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g. Campus Connect API Architecture Spec"
              className="w-full p-2.5 border border-zinc-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-zinc-700 mb-1">Document URL / Path *</label>
            <input
              type="text"
              required
              value={docUrl}
              onChange={(e) => setDocUrl(e.target.value)}
              placeholder="https://docs.teamflow.local/ccai-arch.pdf"
              className="w-full p-2.5 border border-zinc-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-zinc-700 mb-1">Type</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full p-2.5 border border-zinc-200 rounded-lg"
            >
              <option value="ARCHITECTURE_SPEC">Architecture Specification</option>
              <option value="API_CONTRACT">API Contract</option>
              <option value="RUNBOOK">Operations Runbook</option>
              <option value="DOCUMENT">General Document</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-zinc-700 mb-1">Summary</label>
            <textarea
              rows={2}
              value={docDesc}
              onChange={(e) => setDocDesc(e.target.value)}
              className="w-full p-2.5 border border-zinc-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <button type="button" onClick={() => setIsDocModalOpen(false)} className="px-3 py-1.5 text-zinc-600">
              Cancel
            </button>
            <button type="submit" disabled={isSavingDoc} className="px-4 py-1.5 bg-zinc-900 text-white rounded-lg font-medium">
              {isSavingDoc ? 'Uploading...' : 'Attach File'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MemoryVault;
