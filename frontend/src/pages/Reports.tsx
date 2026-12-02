import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Download,
  Save,
  Calendar,
  Sparkles,
  BarChart3,
  Clock,
  CheckCircle,
  Layers,
  History,
  Copy,
  Check,
  Printer,
  FileSpreadsheet,
  AlertCircle,
  Users,
  Activity,
  TrendingUp,
  Target,
  Scale
} from 'lucide-react';
import { reportService } from '../services/reports';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';

const REPORT_ARCHETYPES = [
  {
    type: 'PROJECT_PERFORMANCE',
    title: 'Project Performance Report',
    icon: Activity,
    badge: 'HEALTH & VELOCITY',
    description: 'Holistic health score, bottleneck identification, delivery velocity, and overdue item escalation.',
  },
  {
    type: 'TASK_COMPLETION',
    title: 'Task Completion Report',
    icon: CheckCircle,
    badge: 'DELIVERABLES AUDIT',
    description: 'Detailed lifecycle breakdown across Completed, In-Review, In-Progress, Blocked, and Backlog items.',
  },
  {
    type: 'TEAM_WORKLOAD',
    title: 'Team Workload Report',
    icon: Users,
    badge: 'CAPACITY & BURNOUT',
    description: 'Member-wise task allocations, sprint hour utilization, overload risk detection, and rebalancing advice.',
  },
  {
    type: 'INDIVIDUAL_CONTRIBUTION',
    title: 'Individual Contribution Report',
    icon: Target,
    badge: 'VELOCITY LEDGER',
    description: 'Individual operative output, verified delivered hours, completed tasks, and domain impact.',
  },
  {
    type: 'TEAM_FORMATION',
    title: 'Team Formation Report',
    icon: Scale,
    badge: 'SKILL GAP MATRIX',
    description: 'Project competency requirements vs active squad coverage, missing skill gaps, and hybrid composition.',
  },
  {
    type: 'PROJECT_PROGRESS',
    title: 'Project Progress Report',
    icon: TrendingUp,
    badge: 'MILESTONE TIMELINE',
    description: 'Schedule variance comparison, elapsed time vs completed deliverables, key achievements, and risks.',
  },
  {
    type: 'PROJECT_DEMO',
    title: 'Project Demo Presentation Report',
    icon: Sparkles,
    badge: 'DEMO GENERATOR',
    description: 'Presentation-ready summary of verified overview, completed modules, milestones, technical decisions, and contributions.',
  },
];

export const Reports: React.FC = () => {
  const { activeProject } = useWorkspace();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState('PROJECT_PROGRESS');
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');
  const [activePreview, setActivePreview] = useState<any>(null);
  const [viewFormat, setViewFormat] = useState<'rendered' | 'markdown'>('rendered');
  const [copied, setCopied] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [savedReportId, setSavedReportId] = useState<number | null>(null);

  // Set default title based on project and report type
  React.useEffect(() => {
    if (activeProject) {
      const match = REPORT_ARCHETYPES.find((a) => a.type === reportType);
      const archetypeName = match ? match.title : 'Progress Report';
      setReportTitle(`${activeProject.name} – ${archetypeName}`);
    }
  }, [activeProject, reportType]);

  // Fetch report history
  const { data: history = [], isLoading: isLoadingHistory } = useQuery({
    queryKey: ['report-history', activeProject?.id],
    queryFn: () => (activeProject ? reportService.getHistory(activeProject.id) : Promise.resolve([])),
    enabled: !!activeProject,
  });

  // Preview mutation
  const previewMutation = useMutation({
    mutationFn: (data: any) => reportService.previewReport(data),
    onSuccess: (data) => {
      setActivePreview(data);
    },
  });

  // Save report mutation
  const saveMutation = useMutation({
    mutationFn: (data: any) => reportService.saveReport(data),
    onSuccess: (savedReport) => {
      queryClient.invalidateQueries({ queryKey: ['report-history', activeProject?.id] });
      setSavedReportId(savedReport.id);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 5000);
    },
  });

  const handleGeneratePreview = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeProject) return;

    previewMutation.mutate({
      project_id: activeProject.id,
      title: reportTitle.trim() || `${activeProject.name} – Executive Report`,
      report_type: reportType,
      date_range_start: dateRangeStart || undefined,
      date_range_end: dateRangeEnd || undefined,
    });
  };

  const handleSaveReport = () => {
    if (!activeProject || !activePreview) return;

    saveMutation.mutate({
      project_id: activeProject.id,
      title: reportTitle.trim() || activePreview.title,
      report_type: reportType,
      date_range_start: dateRangeStart || undefined,
      date_range_end: dateRangeEnd || undefined,
    });
  };

  const handleDownloadDirect = async (format: 'markdown' | 'html' | 'pdf' | 'csv') => {
    if (savedReportId) {
      await reportService.downloadReport(savedReportId, format, reportTitle);
    } else if (activePreview) {
      // Auto-save and then download
      try {
        const saved = await reportService.saveReport({
          project_id: activeProject!.id,
          title: reportTitle.trim() || activePreview.title,
          report_type: reportType,
          date_range_start: dateRangeStart || undefined,
          date_range_end: dateRangeEnd || undefined,
        });
        setSavedReportId(saved.id);
        queryClient.invalidateQueries({ queryKey: ['report-history', activeProject?.id] });
        await reportService.downloadReport(saved.id, format, reportTitle);
      } catch (err) {
        console.error('Download error:', err);
      }
    }
  };

  const handleCopyMarkdown = () => {
    if (!activePreview) return;
    navigator.clipboard.writeText(activePreview.content_markdown || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    if (savedReportId) {
      reportService.downloadReport(savedReportId, 'pdf', reportTitle);
    } else {
      window.print();
    }
  };

  if (!activeProject) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-white rounded-xl border border-zinc-200/80 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 mb-4">
          <FileText className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-zinc-900 mb-2">No Project Selected</h2>
        <p className="text-zinc-500 max-w-md text-sm">
          Please select an active project from the top navigation to generate project intelligence reports, analytics, and exports.
        </p>
      </div>
    );
  }

  const snapshot = activePreview?.metrics_snapshot || {};

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-[#0070F3] border border-blue-200">
              EXECUTIVE INTELLIGENCE
            </span>
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              {activeProject.key} • {activeProject.name}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Project Analytics & Intelligence Reports</h1>
          <p className="text-sm text-zinc-500 mt-1 max-w-2xl leading-relaxed">
            Generate 6 boardroom-grade reports computed deterministically from verified project records with natural-language insights, KPIs, and one-click PDF/CSV export.
          </p>
        </div>

        {activePreview && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleDownloadDirect('pdf')}
              className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
              title="Export Print-Ready PDF Report"
            >
              <Printer className="w-3.5 h-3.5 text-red-500" />
              <span>Export PDF</span>
            </button>
            <button
              onClick={() => handleDownloadDirect('csv')}
              className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
              title="Export Tabular CSV Data"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => handleDownloadDirect('markdown')}
              className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
              title="Download Markdown Document"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              <span>.MD</span>
            </button>
            <button
              onClick={handleSaveReport}
              disabled={saveMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-black rounded-lg flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saveMutation.isPending ? 'Saving...' : 'Save to History'}</span>
            </button>
          </div>
        )}
      </div>

      {savedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 rounded-xl flex items-center justify-between text-sm shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-xs">Report Successfully Archived!</p>
              <p className="text-xs text-emerald-700 mt-0.5">Snapshot committed to project audit history. Available for instantaneous PDF and CSV export.</p>
            </div>
          </div>
          {savedReportId && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleDownloadDirect('pdf')}
                className="px-2.5 py-1 text-xs font-medium bg-white text-emerald-800 border border-emerald-300 rounded-md shadow-2xs hover:bg-emerald-50"
              >
                Open PDF
              </button>
              <button
                onClick={() => handleDownloadDirect('csv')}
                className="px-2.5 py-1 text-xs font-medium bg-white text-emerald-800 border border-emerald-300 rounded-md shadow-2xs hover:bg-emerald-50"
              >
                Download CSV
              </button>
            </div>
          )}
        </div>
      )}

      {/* 6 Report Archetype Selectors */}
      <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#0070F3]" />
            Select Required Report Archetype (6 Verified Models)
          </h2>
          <span className="text-[11px] font-medium text-zinc-400">1-Click Synthesis</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {REPORT_ARCHETYPES.map((arch) => {
            const Icon = arch.icon;
            const isSelected = reportType === arch.type;
            return (
              <div
                key={arch.type}
                onClick={() => {
                  setReportType(arch.type);
                  if (activeProject) {
                    setReportTitle(`${activeProject.name} – ${arch.title}`);
                  }
                }}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${isSelected
                  ? 'border-[#0070F3] bg-blue-50/40 ring-1 ring-[#0070F3]/30 shadow-xs'
                  : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/60'
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isSelected ? 'bg-[#0070F3] text-white' : 'bg-zinc-100 text-zinc-600'}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${isSelected ? 'bg-blue-100 text-[#0070F3]' : 'bg-zinc-100 text-zinc-500'}`}>
                    {arch.badge}
                  </span>
                </div>
                <h3 className="text-xs font-semibold text-zinc-900 line-clamp-1">{arch.title}</h3>
                <p className="text-[11px] text-zinc-500 line-clamp-2 mt-1 leading-snug">{arch.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grid: Configuration Form & Output Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form & History */}
        <div className="lg:col-span-4 space-y-5">
          {/* Filter & Generation Config */}
          <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-4">
            <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-zinc-400" />
              Scope & Date Range Filter
            </h3>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">REPORT TITLE</label>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3] focus:bg-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">DATE START</label>
                <input
                  type="date"
                  value={dateRangeStart}
                  onChange={(e) => setDateRangeStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">DATE END</label>
                <input
                  type="date"
                  value={dateRangeEnd}
                  onChange={(e) => setDateRangeEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3] focus:bg-white"
                />
              </div>
            </div>

            <button
              onClick={() => handleGeneratePreview()}
              disabled={previewMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0070F3] hover:bg-[#0060DF] text-white font-medium text-xs rounded-lg disabled:opacity-50 transition-colors shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{previewMutation.isPending ? 'Computing Analytics...' : 'Synthesize Report'}</span>
            </button>
          </div>

          {/* Historical Saved Reports */}
          <div className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                <History className="w-4 h-4 text-zinc-400" />
                Saved Reports History ({history.length})
              </h3>
            </div>

            {isLoadingHistory ? (
              <p className="text-xs text-zinc-400">Loading audit history...</p>
            ) : history.length === 0 ? (
              <p className="text-xs text-zinc-400 italic">No saved reports in this project yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {history.map((h: any) => (
                  <div
                    key={h.id}
                    className="p-3 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200/80 cursor-pointer transition-colors"
                    onClick={() => {
                      setActivePreview({
                        title: h.title,
                        content_markdown: h.content_markdown,
                        metrics_snapshot: h.metrics_snapshot,
                      });
                      setReportTitle(h.title);
                      setReportType(h.report_type);
                      setSavedReportId(h.id);
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-zinc-900 line-clamp-1">{h.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 bg-white text-zinc-700 border border-zinc-200 rounded">
                        {h.report_type.split('_')[0]}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>By {h.author?.full_name || 'Member'}</span>
                      <span>{new Date(h.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Preview Pane & Metrics */}
        <div className="lg:col-span-8 space-y-4">
          {!activePreview ? (
            <div className="bg-white border border-dashed border-zinc-200 rounded-xl p-12 text-center h-full flex flex-col items-center justify-center min-h-[460px] shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0070F3] mb-4">
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 mb-1">Executive Report Generator Ready</h3>
              <p className="text-sm text-zinc-500 max-w-md mb-5 leading-relaxed">
                Select any of the 6 report archetypes above and click "Synthesize Report" to analyze live database records, compute natural-language metrics, and review boardroom summaries.
              </p>
              <button
                onClick={() => handleGeneratePreview()}
                disabled={previewMutation.isPending}
                className="px-4 py-2 bg-[#0070F3] hover:bg-[#0060DF] text-white text-xs font-medium rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate {REPORT_ARCHETYPES.find(a => a.type === reportType)?.title}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-zinc-200/80 shadow-sm p-6 space-y-6">
              {/* Telemetry Snapshot Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Completion Rate</span>
                  <p className="text-lg font-bold text-zinc-900 mt-0.5">{snapshot.completion_rate ?? 0}%</p>
                  <span className="text-[11px] text-zinc-500">{snapshot.completed_count ?? 0} of {snapshot.total_tasks ?? 0} tasks</span>
                </div>
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Active Velocity</span>
                  <p className="text-lg font-bold text-zinc-900 mt-0.5">{snapshot.in_progress_count ?? 0} active</p>
                  <span className="text-[11px] text-zinc-500">{snapshot.in_review_count ?? 0} in review</span>
                </div>
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Blocked / Overdue</span>
                  <p className={`text-lg font-bold mt-0.5 ${(snapshot.blocked_count ?? 0) > 0 || (snapshot.overdue_count ?? 0) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {(snapshot.blocked_count ?? 0) + (snapshot.overdue_count ?? 0)} items
                  </p>
                  <span className="text-[11px] text-zinc-500">{snapshot.blocked_count ?? 0} blocked, {snapshot.overdue_count ?? 0} overdue</span>
                </div>
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Effort Delivered</span>
                  <p className="text-lg font-bold text-zinc-900 mt-0.5">{snapshot.completed_hours ?? 0}h</p>
                  <span className="text-[11px] text-zinc-500">of {snapshot.total_hours ?? 0}h total est.</span>
                </div>
              </div>

              {/* View Switcher and Actions */}
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-1.5 bg-zinc-100 p-0.5 rounded-lg text-xs">
                  <button
                    onClick={() => setViewFormat('rendered')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${viewFormat === 'rendered' ? 'bg-white text-zinc-900 shadow-2xs font-semibold' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                  >
                    Formatted Document
                  </button>
                  <button
                    onClick={() => setViewFormat('markdown')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${viewFormat === 'markdown' ? 'bg-white text-zinc-900 shadow-2xs font-semibold' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                  >
                    Raw Markdown
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyMarkdown}
                    className="p-1.5 text-xs text-zinc-600 hover:text-zinc-900 rounded hover:bg-zinc-100 flex items-center gap-1 transition-colors"
                    title="Copy Markdown"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Rendered Preview or Raw Markdown */}
              {viewFormat === 'markdown' ? (
                <pre className="p-4 bg-zinc-900 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[600px]">
                  {activePreview.content_markdown}
                </pre>
              ) : (
                <div className="prose prose-sm max-w-none text-zinc-800 space-y-4">
                  {/* Natural Language Summary Highlight */}
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 text-blue-950">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Sparkles className="w-4 h-4 text-[#0070F3]" />
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0070F3]">Executive Natural-Language Synthesis</span>
                    </div>
                    <p className="text-xs text-blue-900 leading-relaxed font-normal">
                      {activePreview.content_markdown.split('## Executive Summary')[1]?.split('## Key Performance Indicators')[0]?.trim()}
                    </p>
                  </div>

                  {/* Rendered Document Body */}
                  <div className="p-6 bg-zinc-50/50 rounded-xl border border-zinc-200 text-xs leading-relaxed space-y-4 font-sans text-zinc-800">
                    {activePreview.content_markdown.split('\n\n').map((paragraph: string, idx: number) => {
                      const trimmed = paragraph.trim();
                      if (trimmed.startsWith('# ')) {
                        return <h1 key={idx} className="text-xl font-extrabold text-zinc-900 tracking-tight pb-2 border-b border-zinc-200">{trimmed.replace('# ', '')}</h1>;
                      }
                      if (trimmed.startsWith('## ')) {
                        return <h2 key={idx} className="text-sm font-bold text-zinc-900 uppercase tracking-wide pt-3 border-b border-zinc-200/60 pb-1">{trimmed.replace('## ', '')}</h2>;
                      }
                      if (trimmed.startsWith('### ')) {
                        return <h3 key={idx} className="text-xs font-semibold text-zinc-800 pt-1">{trimmed.replace('### ', '')}</h3>;
                      }
                      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
                        const rows = trimmed.split('\n').filter(r => !r.includes(':---') && !r.replace(/[-|\s]/g, '') === false);
                        return (
                          <div key={idx} className="overflow-x-auto my-2">
                            <table className="w-full border-collapse border border-zinc-200 text-xs">
                              <tbody>
                                {rows.map((row, rIdx) => {
                                  const cells = row.split('|').filter((_, cIdx, arr) => cIdx > 0 && cIdx < arr.length - 1);
                                  const isHeader = rIdx === 0;
                                  return (
                                    <tr key={rIdx} className={isHeader ? 'bg-zinc-100 font-semibold' : 'even:bg-white odd:bg-zinc-50/40'}>
                                      {cells.map((cell, cIdx) => (
                                        <td key={cIdx} className="border border-zinc-200 px-3 py-1.5 text-left text-zinc-700">
                                          {cell.trim().replace(/\*\*/g, '')}
                                        </td>
                                      ))}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      }
                      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                        const items = trimmed.split('\n');
                        return (
                          <ul key={idx} className="list-disc pl-5 space-y-1 text-zinc-700">
                            {items.map((item, iIdx) => (
                              <li key={iIdx}>{item.replace(/^[-*]\s*/, '').replace(/\*\*/g, '')}</li>
                            ))}
                          </ul>
                        );
                      }
                      if (trimmed === '---') {
                        return <hr key={idx} className="border-zinc-200 my-3" />;
                      }
                      return <p key={idx} className="text-zinc-700 leading-normal">{trimmed.replace(/\*\*/g, '')}</p>;
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;
