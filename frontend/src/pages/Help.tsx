import React, { useState } from 'react';
import {
  HelpCircle,
  Sparkles,
  Play,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Clock,
  FolderKanban,
  Users2,
  Scale,
  SlidersHorizontal,
  BookOpen,
  FileBarChart,
} from 'lucide-react';
import { useWalkthrough } from '../context/WalkthroughContext';
import { WALKTHROUGH_STAGES } from '../data/walkthroughSteps';

export const Help: React.FC = () => {
  const {
    progress,
    startWalkthrough,
    resumeWalkthrough,
    restartWalkthrough,
    resetSandbox,
  } = useWalkthrough();

  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const completedStages = progress?.completed_stages || [];
  const pct = Math.round((completedStages.length / 5) * 100);

  const handleAction = async (fn: () => Promise<void>, successText?: string) => {
    setIsBusy(true);
    try {
      await fn();
      if (successText) {
        setActionNotice(successText);
        setTimeout(() => setActionNotice(null), 5000);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6 font-inter text-zinc-900 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <HelpCircle className="w-4 h-4 text-[#0070F3]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Platform Help & Guided Walkthrough
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            TeamFlow AI Help Center
          </h1>
          <p className="text-xs text-zinc-500 mt-1 max-w-2xl">
            Revisit or restart the Campus Connect AI Interactive Practical Walkthrough anytime, or reset your isolated onboarding sandbox without affecting production projects.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-zinc-50 px-4 py-3 rounded-xl border border-zinc-200 shrink-0">
          <div className="w-10 h-10 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs font-bold">
            {pct}%
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-900">Walkthrough Progress</p>
            <p className="text-[11px] text-zinc-500">
              {completedStages.length}/5 Stages • Status: <span className="font-semibold">{progress?.status || 'NOT_STARTED'}</span>
            </p>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Campus Connect AI Practical Walkthrough Control Card */}
      <div className="bg-white rounded-xl border border-zinc-200/80 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-[#0070F3] border border-blue-200 uppercase">
                Hands-On Onboarding
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Isolated Per-User Sandbox
              </span>
            </div>
            <h2 className="text-lg font-bold text-zinc-900">
              Campus Connect AI – Interactive Practical Walkthrough
            </h2>
            <p className="text-xs text-zinc-500 max-w-2xl leading-relaxed">
              Practice building a full AI-powered software project across Project Creation, Team Formation, Decision Center, What-If Simulator, and Project Memory Transition Reports using real platform tools.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {progress?.status === 'IN_PROGRESS' ? (
              <button
                onClick={() => handleAction(resumeWalkthrough)}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume Stage {progress.current_stage}</span>
              </button>
            ) : (
              <button
                onClick={() => handleAction(progress?.status === 'COMPLETED' ? restartWalkthrough : startWalkthrough)}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0070F3]" />
                <span>
                  {progress?.status === 'COMPLETED'
                    ? 'Restart Practical Walkthrough'
                    : 'Start Practical Walkthrough'}
                </span>
              </button>
            )}

            <button
              onClick={() => {
                if (confirm('Reset your isolated Campus Connect AI sandbox? All sandbox data will be cleared while real projects stay intact.')) {
                  handleAction(resetSandbox, 'Isolated sandbox workspace reset cleanly.');
                }
              }}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 text-xs font-medium transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sandbox</span>
            </button>
          </div>
        </div>

        {/* Stage Checklist */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2 border-t border-zinc-100">
          {WALKTHROUGH_STAGES.map((st) => {
            const done = completedStages.includes(st.stage);
            const isCurrent = progress?.current_stage === st.stage && progress?.status === 'IN_PROGRESS';
            return (
              <div
                key={st.stage}
                className={`p-3.5 rounded-xl border ${
                  done
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : isCurrent
                    ? 'bg-blue-50/40 border-[#0070F3]/40'
                    : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono font-bold text-zinc-500">
                    STAGE {st.stage}
                  </span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : isCurrent ? (
                    <Clock className="w-4 h-4 text-[#0070F3]" />
                  ) : null}
                </div>
                <p className="text-xs font-bold text-zinc-900">{st.title}</p>
                <p className="text-[11px] text-zinc-500 mt-1 leading-snug">{st.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Platform Modules Reference */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            icon: FolderKanban,
            title: 'Projects & Kanban Execution',
            desc: 'Define structured project objectives, problem statements, tech stacks, Kanban task boards, dependencies, and evidence links.',
          },
          {
            icon: Users2,
            title: 'Hybrid AI Team Formation',
            desc: 'Extract required skills from descriptions, match internal & external candidates with explainable scoring, and allocate responsibilities.',
          },
          {
            icon: Scale,
            title: 'AI Decision Center & Voting',
            desc: 'Compare architectural alternatives with pros/cons/risk ratings, run the Conflict Detector, collect team votes, and commit rationale to Memory.',
          },
          {
            icon: SlidersHorizontal,
            title: 'What-If Schedule Simulator',
            desc: 'Model member departures, new hires, compressed deadlines, task delays, or stack changes deterministically before touching live plans.',
          },
          {
            icon: BookOpen,
            title: 'Project Memory & Transitions',
            desc: 'Preserve institutional knowledge, project documents, historical authorship, Member Transition Reports, and 11-section Onboarding Reports.',
          },
          {
            icon: FileBarChart,
            title: 'Reports & Demo Generator',
            desc: 'Generate presentation-ready Project Demo, Workload, Performance, and Formation reports with 1-click PDF and CSV exports.',
          },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <div key={i} className="bg-white p-5 rounded-xl border border-zinc-200/80 shadow-sm space-y-2">
              <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[#0070F3]">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-zinc-900">{item.title}</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Help;
