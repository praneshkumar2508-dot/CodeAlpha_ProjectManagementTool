import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  FolderPlus,
  Users2,
  Scale,
  SlidersHorizontal,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  SkipForward,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { WALKTHROUGH_STAGES } from '../data/walkthroughSteps';

export const OnboardingWelcome: React.FC = () => {
  const { user } = useAuth();
  const { progress, startWalkthrough, resumeWalkthrough, skipWalkthrough } = useWalkthrough();
  const [isLaunching, setIsLaunching] = useState(false);

  const stageIcons = [FolderPlus, Users2, Scale, SlidersHorizontal, BookOpen];
  const hasStartedBefore = progress?.status === 'IN_PROGRESS';

  const handleStart = async () => {
    setIsLaunching(true);
    try {
      if (hasStartedBefore) {
        await resumeWalkthrough();
      } else {
        await startWalkthrough();
      }
    } finally {
      setIsLaunching(false);
    }
  };

  const handleSkip = async () => {
    setIsLaunching(true);
    try {
      await skipWalkthrough();
    } finally {
      setIsLaunching(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-inter flex flex-col justify-center py-10 px-4 sm:px-8">
      <div className="max-w-4xl w-full mx-auto space-y-6 animate-in fade-in duration-300">
        {/* Top Vercel Brand Strip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shadow-sm">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 3 22 21 2 21" />
              </svg>
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-zinc-900">TEAM FLOW</span>
              <span className="ml-1.5 text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200 uppercase">
                AI
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Isolated Personal Sandbox Ready</span>
          </span>
        </div>

        {/* Hero Welcome Card */}
        <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm p-6 sm:p-10 space-y-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-[#0070F3] text-[11px] font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Interactive First-Time Onboarding</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900">
              Welcome to TeamFlow AI{user ? `, ${user.full_name.split(' ')[0]}` : ''}
            </h1>

            <p className="text-sm text-zinc-600 leading-relaxed">
              TeamFlow AI is an intelligent engineering project management and collaboration workspace combining Kanban delivery, hybrid AI team matching, architectural decision governance, What-If schedule simulation, and institutional Project Memory.
            </p>
          </div>

          {/* Campus Connect AI Practical Walkthrough Intro */}
          <div className="p-5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-900">
                  Campus Connect AI – Interactive Practical Walkthrough
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Learn by operating the real application — not watching passive slides or videos.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-white border border-zinc-200 text-[11px] font-mono font-semibold text-zinc-700 self-start">
                5 Hands-On Stages
              </span>
            </div>

            <p className="text-xs text-zinc-600 leading-relaxed">
              You will build the <strong className="text-zinc-900">Campus Connect AI</strong> project from scratch inside your own isolated sandbox environment — creating the project, forming your team, resolving architectural trade-offs, running What-If crisis simulations, and generating real PDF handover reports.
            </p>
          </div>

          {/* 5 Stages Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {WALKTHROUGH_STAGES.map((st, idx) => {
              const Icon = stageIcons[idx];
              const isDone = (progress?.completed_stages || []).includes(st.stage);
              return (
                <div
                  key={st.stage}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isDone
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-white border-zinc-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-blue-50 text-[#0070F3]'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-zinc-400">
                      STAGE 0{st.stage}
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-zinc-900">{st.title}</h3>
                  <p className="text-[11px] text-zinc-500 mt-1 leading-snug">{st.subtitle}</p>
                </div>
              );
            })}
          </div>

          {/* Primary Actions */}
          <div className="pt-4 border-t border-zinc-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              onClick={handleStart}
              disabled={isLaunching}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 hover:bg-black text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.99] disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#0070F3]" />
              <span>
                {isLaunching
                  ? 'Preparing Sandbox...'
                  : hasStartedBefore
                  ? `Resume Practical Walkthrough (Stage ${progress?.current_stage})`
                  : 'Start Practical Walkthrough'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={handleSkip}
              disabled={isLaunching}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-white hover:bg-zinc-50 text-zinc-600 hover:text-zinc-900 border border-zinc-200 text-xs font-medium transition-colors"
            >
              <SkipForward className="w-4 h-4" />
              <span>Skip and Go to Dashboard</span>
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-zinc-400">
          Your progress is automatically saved. You can pause anytime or revisit the walkthrough later under <strong className="text-zinc-600">Help</strong>.
        </p>
      </div>
    </div>
  );
};

export default OnboardingWelcome;
