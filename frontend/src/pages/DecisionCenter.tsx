import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Plus,
  ShieldAlert,
  Search,
  Filter,
  Layers,
  RefreshCw,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Scale,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import { decisionService } from '../services/decisions';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { ProjectDecision, DecisionConflict, DecisionAlternative } from '../types';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';

export const DecisionCenter: React.FC = () => {
  const { activeProject } = useWorkspace();
  const { user } = useAuth();
  const { isWalkthroughActive, currentStep, markStepActionDone, validateAndAdvanceStage } = useWalkthrough();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [activeConflict, setActiveConflict] = useState<DecisionConflict | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  // New decision form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('ARCHITECTURAL');
  const [newImpactArea, setNewImpactArea] = useState('BACKEND');
  const [newDescription, setNewDescription] = useState('');
  const [newRationale, setNewRationale] = useState('');
  const [alternativesInput, setAlternativesInput] = useState('FastAPI, Django, Node.js');
  const [analyzedAlts, setAnalyzedAlts] = useState<DecisionAlternative[]>([]);
  const [aiRecommendation, setAiRecommendation] = useState('');
  const [riskAnalysis, setRiskAnalysis] = useState('');
  const [preferredAlt, setPreferredAlt] = useState('');
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);

  // Per-card voting / approval state
  const [voteSelectionMap, setVoteSelectionMap] = useState<Record<number, string>>({});
  const [voteCommentMap, setVoteCommentMap] = useState<Record<number, string>>({});
  const [saveToMemoryMap, setSaveToMemoryMap] = useState<Record<number, boolean>>({});
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const { data: decisions = [], isLoading: isLoadingDecisions } = useQuery<ProjectDecision[]>({
    queryKey: ['decisions', activeProject?.id],
    queryFn: () => (activeProject ? decisionService.getDecisions(activeProject.id) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  const { data: conflicts = [] } = useQuery<DecisionConflict[]>({
    queryKey: ['conflicts', activeProject?.id],
    queryFn: () => (activeProject ? decisionService.getConflicts(activeProject.id) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  const recordMutation = useMutation({
    mutationFn: (data: any) => decisionService.createDecision(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['decisions', activeProject?.id] });
      queryClient.invalidateQueries({ queryKey: ['conflicts', activeProject?.id] });
      setIsRecordModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setNewRationale('');
      setAnalyzedAlts([]);
      setAiRecommendation('');
      setRiskAnalysis('');
      setPreferredAlt('');
      setFeedbackBanner('Decision request submitted for team voting & human approval.');
      setTimeout(() => setFeedbackBanner(null), 5000);
      if (isWalkthroughActive && currentStep.stage === 3) {
        markStepActionDone('stage3-analyze-ai');
      }
    },
  });

  const voteMutation = useMutation({
    mutationFn: ({
      decisionId,
      selected_alternative,
      vote,
      comment,
    }: {
      decisionId: number;
      selected_alternative?: string;
      vote: 'APPROVE' | 'REJECT' | 'ABSTAIN';
      comment?: string;
    }) => decisionService.voteOnDecision(decisionId, { selected_alternative, vote, comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['decisions', activeProject?.id] });
      setFeedbackBanner('Your team vote has been recorded.');
      setTimeout(() => setFeedbackBanner(null), 4000);
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({
      decisionId,
      selected_alternative,
      rationale,
      save_to_memory,
    }: {
      decisionId: number;
      selected_alternative?: string;
      rationale?: string;
      save_to_memory: boolean;
    }) => decisionService.approveDecision(decisionId, { selected_alternative, rationale, save_to_memory }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['decisions', activeProject?.id] });
      queryClient.invalidateQueries({ queryKey: ['conflicts', activeProject?.id] });
      setFeedbackBanner('Decision explicitly approved and archived to Project Memory!');
      if (isWalkthroughActive && currentStep.stage === 3) {
        markStepActionDone('stage3-vote-approve');
        await validateAndAdvanceStage(3);
      }
    },
  });

  const resolveMutation = useMutation({
    mutationFn: ({ conflictId, resolution }: { conflictId: number; resolution: string }) =>
      decisionService.resolveConflict(conflictId, 'RESOLVED', resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conflicts', activeProject?.id] });
      setIsResolveModalOpen(false);
      setActiveConflict(null);
      setResolutionNote('');
    },
  });

  const handleOpenRecordModal = () => {
    setIsRecordModalOpen(true);
    if (isWalkthroughActive && currentStep.id === 'stage3-open-decision') {
      markStepActionDone('stage3-open-decision');
    }
  };

  const handleAnalyzeAlternatives = async () => {
    if (!activeProject || !newTitle.trim()) {
      alert('Enter a Decision Title/Question first (e.g. "Which backend technology should Campus Connect AI use?").');
      return;
    }
    const altsList = alternativesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (altsList.length < 2) {
      alert('Provide at least 2 alternatives separated by commas (e.g. FastAPI, Django, Node.js).');
      return;
    }

    setIsAnalyzingAI(true);
    try {
      const res = await decisionService.analyzeAlternatives({
        project_id: activeProject.id,
        title: newTitle.trim(),
        description: newDescription.trim(),
        alternatives: altsList,
      });
      setAnalyzedAlts(res.alternatives);
      setAiRecommendation(res.ai_recommendation);
      setRiskAnalysis(res.risk_analysis);
      setPreferredAlt(res.recommended_alternative);
      if (!newRationale.trim()) {
        setNewRationale(
          `Evaluated ${altsList.join(', ')}. Selected ${res.recommended_alternative} after reviewing performance, cost, complexity, and team skill alignment.`
        );
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'AI alternative analysis failed.');
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const handleRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newTitle.trim() || !newDescription.trim()) return;

    const altsPayload =
      analyzedAlts.length > 0
        ? analyzedAlts
        : alternativesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name) => ({
            name,
            pros: ['Evaluated as candidate option'],
            cons: ['Requires deeper risk assessment'],
            cost_rating: 'Medium',
            complexity_rating: 'Medium',
            risk_level: 'Medium',
            ai_score: 75,
          }));

    recordMutation.mutate({
      project_id: activeProject.id,
      title: newTitle.trim(),
      category: newCategory,
      impact_area: newImpactArea,
      description: newDescription.trim(),
      rationale: newRationale.trim() || undefined,
      alternatives: altsPayload,
      selected_alternative: preferredAlt || altsPayload[0]?.name,
      ai_recommendation: aiRecommendation || undefined,
      risk_analysis: riskAnalysis || undefined,
      status: 'PROPOSED',
    });
  };

  const handleOpenResolve = (conflict: DecisionConflict) => {
    setActiveConflict(conflict);
    setResolutionNote('Resolved after architectural review: Alignment reached between decisions.');
    setIsResolveModalOpen(true);
  };

  const handleResolveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConflict || !resolutionNote.trim()) return;

    resolveMutation.mutate({
      conflictId: activeConflict.id,
      resolution: resolutionNote.trim(),
    });
  };

  const filteredDecisions = decisions.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.impact_area || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'ALL' || d.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const unresolvedConflicts = conflicts.filter((c) => c.status !== 'RESOLVED');
  const resolvedConflicts = conflicts.filter((c) => c.status === 'RESOLVED');
  const isSandboxProject = Boolean(activeProject?.is_sandbox || activeProject?.is_practice);
  const canApproveDecision =
    user?.role === 'ADMIN' ||
    user?.role === 'PROJECT_MANAGER' ||
    isSandboxProject ||
    activeProject?.manager_id === user?.id ||
    activeProject?.created_by_id === user?.id;

  if (!activeProject) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-white rounded-xl border border-zinc-200 shadow-sm font-inter">
        <ShieldAlert className="w-16 h-16 text-zinc-400 mb-4" />
        <h2 className="text-xl font-bold text-zinc-900 mb-2">No Project Selected</h2>
        <p className="text-zinc-500 max-w-md text-xs">
          Please select an active project from the top navigation to access the AI Decision Center.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-[#0070F3] border border-blue-200 uppercase">
              Innovation 4
            </span>
            <span className="text-xs font-semibold text-zinc-500">AI Decision Center & Conflict Detector</span>
            {isSandboxProject && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                <ShieldCheck className="w-3 h-3" /> Sandbox Mode
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">AI Decision Center</h1>
          <p className="text-xs text-zinc-500 mt-1 max-w-xl leading-relaxed">
            Evaluate technical alternatives with AI trade-off analysis, run automated conflict detection, collect team votes, and commit human-approved decisions into Project Memory.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ['conflicts', activeProject.id] });
              queryClient.invalidateQueries({ queryKey: ['decisions', activeProject.id] });
            }}
            className="p-2 text-zinc-500 hover:text-zinc-900 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-200 transition-colors shadow-sm"
            title="Refresh Analysis"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            data-walkthrough="stage3-open-decision"
            onClick={handleOpenRecordModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-black text-white font-medium text-xs rounded-lg transition-colors shadow-sm active:scale-[0.99]"
          >
            <Plus className="w-4 h-4" />
            <span>Record Decision Request</span>
          </button>
        </div>
      </div>

      {feedbackBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Active Contradiction Alerts */}
      {unresolvedConflicts.length > 0 && (
        <div className="bg-red-50/80 border border-red-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <h2 className="text-sm font-semibold text-red-900 uppercase tracking-wide">
              Architectural Contradictions Detected ({unresolvedConflicts.length})
            </h2>
          </div>
          <div className="space-y-3 mt-3">
            {unresolvedConflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="bg-white border border-red-200 rounded-lg p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex items-center gap-2">
                    <Badge variant={conflict.severity === 'HIGH' ? 'error' : 'warning'} size="sm">
                      {conflict.severity} Severity
                    </Badge>
                    <span className="text-[10px] text-zinc-400">
                      Detected {new Date(conflict.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-zinc-900">{conflict.conflict_reason}</h4>
                </div>

                {canApproveDecision && (
                  <button
                    onClick={() => handleOpenResolve(conflict)}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors shadow-sm flex items-center gap-1.5 shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Resolve Conflict</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-zinc-200/80 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search decisions, alternatives, or rationale..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-zinc-400" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs border border-zinc-200 rounded-lg px-3 py-1.5 bg-zinc-50 text-zinc-700 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            <option value="ARCHITECTURAL">Architectural</option>
            <option value="TECHNICAL">Technical Stack</option>
            <option value="BACKEND">Backend</option>
            <option value="DATABASE">Database</option>
            <option value="DESIGN">UI/UX Design</option>
          </select>
        </div>
      </div>

      {/* Decision Cards */}
      {isLoadingDecisions ? (
        <div className="flex justify-center p-12">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin"></div>
        </div>
      ) : filteredDecisions.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center shadow-sm">
          <Layers className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-zinc-900 mb-1">No Decisions Recorded Yet</h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mb-4">
            Create a decision request (e.g., &ldquo;Which backend technology should Campus Connect AI use?&rdquo;) to compare FastAPI, Django, and Node.js with AI trade-off analysis and team voting.
          </p>
          <button
            onClick={handleOpenRecordModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Decision Request</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDecisions.map((decision) => {
            let alts: DecisionAlternative[] = [];
            try {
              alts = decision.alternatives_json ? JSON.parse(decision.alternatives_json) : [];
            } catch {
              alts = [];
            }

            const chosenOption =
              voteSelectionMap[decision.id] ||
              decision.selected_alternative ||
              (alts[0]?.name || '');
            const saveMem =
              saveToMemoryMap[decision.id] !== undefined ? saveToMemoryMap[decision.id] : true;
            const votes = decision.votes || [];

            return (
              <div
                key={decision.id}
                className="bg-white border border-zinc-200/80 rounded-xl p-6 shadow-sm space-y-4"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant="indigo" size="sm">{decision.category}</Badge>
                      {decision.impact_area && <Badge variant="default" size="sm">{decision.impact_area}</Badge>}
                      {decision.selected_alternative && (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0070F3] border border-blue-200 text-[10px] font-mono font-bold">
                          Selected: {decision.selected_alternative}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-zinc-900">{decision.title}</h3>
                  </div>

                  <Badge
                    variant={
                      decision.status === 'ACCEPTED'
                        ? 'success'
                        : decision.status === 'UNDER_REVIEW'
                          ? 'warning'
                          : 'default'
                    }
                    size="sm"
                  >
                    {decision.status}
                  </Badge>
                </div>

                <p className="text-xs text-zinc-600 leading-relaxed">{decision.description}</p>

                {/* Alternatives Matrix */}
                {alts.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {alts.map((alt, idx) => {
                      const isChosen = chosenOption === alt.name;
                      const altVotesCount = votes.filter((v) => v.selected_alternative === alt.name).length;
                      return (
                        <div
                          key={idx}
                          onClick={() =>
                            decision.status !== 'ACCEPTED' &&
                            setVoteSelectionMap((prev) => ({ ...prev, [decision.id]: alt.name }))
                          }
                          className={`p-3.5 rounded-xl border text-xs space-y-2 transition-all ${isChosen
                            ? 'border-[#0070F3] bg-blue-50/40 ring-1 ring-[#0070F3]/20'
                            : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300'
                            } ${decision.status !== 'ACCEPTED' ? 'cursor-pointer' : ''}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-zinc-900">{alt.name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 font-mono text-[10px] font-bold text-[#0070F3]">
                              AI Score: {alt.ai_score}/100
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-zinc-600">
                              Cost: {alt.cost_rating}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-zinc-600">
                              Complexity: {alt.complexity_rating}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-zinc-600">
                              Risk: {alt.risk_level}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                              {altVotesCount} vote(s)
                            </span>
                          </div>
                          {alt.pros?.length > 0 && (
                            <div>
                              <span className="text-[10px] font-semibold text-emerald-700 block">Pros:</span>
                              <ul className="list-disc pl-4 text-[11px] text-zinc-600 space-y-0.5">
                                {alt.pros.slice(0, 2).map((p, pi) => (
                                  <li key={pi}>{p}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {alt.cons?.length > 0 && (
                            <div>
                              <span className="text-[10px] font-semibold text-amber-700 block">Cons:</span>
                              <ul className="list-disc pl-4 text-[11px] text-zinc-600 space-y-0.5">
                                {alt.cons.slice(0, 2).map((c, ci) => (
                                  <li key={ci}>{c}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* AI Advisory & Risk Breakdown */}
                {(decision.ai_recommendation || decision.risk_analysis) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {decision.ai_recommendation && (
                      <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200 text-xs">
                        <span className="text-[10px] font-bold uppercase text-[#0070F3] flex items-center gap-1 mb-1">
                          <Sparkles className="w-3 h-3" /> AI Recommendation (Advisory Only)
                        </span>
                        <p className="text-zinc-700 leading-relaxed whitespace-pre-wrap">{decision.ai_recommendation}</p>
                      </div>
                    )}
                    {decision.risk_analysis && (
                      <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs">
                        <span className="text-[10px] font-bold uppercase text-zinc-600 block mb-1">
                          Cost, Complexity & Risk Assessment
                        </span>
                        <p className="text-zinc-600 leading-relaxed whitespace-pre-wrap">{decision.risk_analysis}</p>
                      </div>
                    )}
                  </div>
                )}

                {decision.rationale && (
                  <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
                    <span className="text-[10px] font-semibold text-[#0070F3] block mb-1">Decision Rationale:</span>
                    <p className="text-xs text-zinc-700 leading-relaxed">{decision.rationale}</p>
                  </div>
                )}

                {/* Team Voting & Human Approval Controls */}
                {decision.status !== 'ACCEPTED' && (
                  <div
                    data-walkthrough="stage3-approve-btn"
                    className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-bold text-zinc-900">Team Voting & Human Approval Gate</span>
                        <p className="text-[11px] text-zinc-500">
                          Click an alternative above (currently: <strong>{chosenOption || 'Default'}</strong>), cast your vote, and explicitly approve to save in Project Memory.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            voteMutation.mutate({
                              decisionId: decision.id,
                              selected_alternative: chosenOption,
                              vote: 'APPROVE',
                              comment: voteCommentMap[decision.id],
                            })
                          }
                          disabled={voteMutation.isPending}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>Vote Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            voteMutation.mutate({
                              decisionId: decision.id,
                              selected_alternative: chosenOption,
                              vote: 'REJECT',
                              comment: voteCommentMap[decision.id],
                            })
                          }
                          disabled={voteMutation.isPending}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold transition-colors"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span>Vote Reject</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-zinc-200/80">
                      <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveMem}
                          onChange={(e) =>
                            setSaveToMemoryMap((prev) => ({ ...prev, [decision.id]: e.target.checked }))
                          }
                          className="rounded accent-[#0070F3]"
                        />
                        <BookOpen className="w-3.5 h-3.5 text-[#0070F3]" />
                        <span>Save decision &amp; reasoning to Project Memory Vault</span>
                      </label>

                      {canApproveDecision && (
                        <button
                          type="button"
                          onClick={() =>
                            approveMutation.mutate({
                              decisionId: decision.id,
                              selected_alternative: chosenOption,
                              rationale: decision.rationale,
                              save_to_memory: saveMem,
                            })
                          }
                          disabled={approveMutation.isPending}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {approveMutation.isPending
                              ? 'Approving...'
                              : `Approve '${chosenOption || 'Decision'}'`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Decision History Footer */}
                <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>
                    Proposed by <strong className="text-zinc-800">{decision.author?.full_name || 'Member'}</strong> • {votes.length} team vote(s)
                    {decision.reviewer && (
                      <>
                        {' '}• Approved by <strong className="text-emerald-700">{decision.reviewer.full_name}</strong>
                      </>
                    )}
                  </span>
                  <span>{new Date(decision.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Resolved Conflicts History */}
      {resolvedConflicts.length > 0 && (
        <div className="bg-white border border-zinc-200/80 rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wide mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Resolved Contradictions ({resolvedConflicts.length})
          </h3>
          <div className="space-y-2.5">
            {resolvedConflicts.map((c) => (
              <div key={c.id} className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-zinc-900">{c.conflict_reason}</span>
                  <Badge variant="success" size="sm">Resolved</Badge>
                </div>
                {c.resolution_note && (
                  <p className="text-xs text-zinc-500 mt-1 italic">Resolution: {c.resolution_note}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Record Decision Request Modal */}
      <Modal
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        title="Create Decision Request & Compare Alternatives"
      >
        <form onSubmit={handleRecordSubmit} className="space-y-4 font-inter max-h-[75vh] overflow-y-auto pr-1">
          {isSandboxProject && (
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900">
              <strong>Stage 3 Scenario:</strong> Ask &ldquo;Which backend technology should Campus Connect AI use?&rdquo;, add alternatives <strong>FastAPI, Django, Node.js</strong>, run AI analysis, then submit for approval.
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Decision Question / Title *</label>
            <input
              type="text"
              required
              placeholder="e.g., Which backend technology should Campus Connect AI use?"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="ARCHITECTURAL">System Architecture</option>
                <option value="TECHNICAL">Technical Stack</option>
                <option value="BACKEND">Backend Runtime</option>
                <option value="DATABASE">Database & Storage</option>
                <option value="DESIGN">UI/UX Design</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Impact Area</label>
              <select
                value={newImpactArea}
                onChange={(e) => setNewImpactArea(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="BACKEND">Backend / API</option>
                <option value="DATABASE">Database & Storage</option>
                <option value="FRONTEND">Frontend Framework</option>
                <option value="SECURITY">Security & Auth</option>
                <option value="DEVOPS">DevOps & Cloud</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Context & Requirements *</label>
            <textarea
              required
              rows={2}
              placeholder="Describe performance needs, AI model integrations, team skills, and scalability requirements..."
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          {/* Alternatives & AI Comparison Trigger */}
          <div data-walkthrough="stage3-analyze-ai" className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-800">
                Candidate Alternatives (Comma-separated) *
              </label>
              <button
                type="button"
                onClick={handleAnalyzeAlternatives}
                disabled={isAnalyzingAI}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-[11px] font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAnalyzingAI ? 'Analyzing...' : 'AI Compare & Evaluate Risks'}</span>
              </button>
            </div>

            <input
              type="text"
              value={alternativesInput}
              onChange={(e) => setAlternativesInput(e.target.value)}
              placeholder="FastAPI, Django, Node.js"
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />

            {analyzedAlts.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
                  {aiRecommendation}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {analyzedAlts.map((a, idx) => (
                    <div
                      key={idx}
                      onClick={() => setPreferredAlt(a.name)}
                      className={`p-2.5 rounded-lg border cursor-pointer text-[11px] ${preferredAlt === a.name
                        ? 'bg-white border-[#0070F3] ring-1 ring-[#0070F3]/20'
                        : 'bg-white border-zinc-200'
                        }`}
                    >
                      <div className="flex justify-between font-bold text-zinc-900">
                        <span>{a.name}</span>
                        <span>Score {a.ai_score}/100 • Cost: {a.cost_rating} • Risk: {a.risk_level}</span>
                      </div>
                      <p className="text-zinc-600 mt-1">{a.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Proposed Rationale</label>
            <textarea
              rows={2}
              placeholder="Why the preferred alternative fits best and key trade-offs..."
              value={newRationale}
              onChange={(e) => setNewRationale(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsRecordModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recordMutation.isPending}
              className="px-4 py-2 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg disabled:opacity-50"
            >
              {recordMutation.isPending ? 'Submitting...' : 'Submit for Team Approval'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Conflict Modal */}
      <Modal isOpen={isResolveModalOpen} onClose={() => setIsResolveModalOpen(false)} title="Resolve Technical Conflict">
        <form onSubmit={handleResolveSubmit} className="space-y-4 font-inter">
          <div className="bg-amber-50 p-3.5 rounded-lg border border-amber-200">
            <span className="text-[10px] font-semibold text-amber-700 block mb-1">Conflict Summary:</span>
            <p className="text-xs text-amber-900">{activeConflict?.conflict_reason}</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Resolution Summary *</label>
            <textarea
              required
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsResolveModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resolveMutation.isPending}
              className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
            >
              {resolveMutation.isPending ? 'Resolving...' : 'Confirm Resolution'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DecisionCenter;
