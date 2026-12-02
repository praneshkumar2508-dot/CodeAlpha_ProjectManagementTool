import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ShieldCheck,
  RotateCcw,
  X,
  AlertCircle,
  Trophy,
  Minimize2,
  Maximize2,
  ArrowRight,
} from 'lucide-react';
import { useWalkthrough } from '../../context/WalkthroughContext';
import { WALKTHROUGH_STAGES, WALKTHROUGH_STEPS } from '../../data/walkthroughSteps';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const WalkthroughHUD: React.FC = () => {
  const {
    progress,
    isWalkthroughActive,
    currentStep,
    currentStepIndex,
    verifiedStepIds,
    validationMissing,
    validationMessage,
    isValidating,
    goPrevStep,
    goNextStep,
    pauseWalkthrough,
    resetSandbox,
    validateAndAdvanceStage,
  } = useWalkthrough();

  const location = useLocation();
  const navigate = useNavigate();

  const [highlightRect, setHighlightRect] = useState<RectBox | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const findAndMeasureTarget = () => {
    if (!isWalkthroughActive || !currentStep?.targetSelector) {
      setHighlightRect(null);
      return;
    }
    const el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
    if (!el) {
      setHighlightRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setHighlightRect(null);
      return;
    }
    setHighlightRect({
      top: rect.top - 4,
      left: rect.left - 4,
      width: rect.width + 8,
      height: rect.height + 8,
    });
  };

  useEffect(() => {
    if (!isWalkthroughActive) {
      setHighlightRect(null);
      return;
    }

    findAndMeasureTarget();
    const interval = setInterval(findAndMeasureTarget, 450);
    window.addEventListener('resize', findAndMeasureTarget);
    window.addEventListener('scroll', findAndMeasureTarget, true);

    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', findAndMeasureTarget);
      window.removeEventListener('scroll', findAndMeasureTarget, true);
    };
  }, [isWalkthroughActive, currentStep, location.pathname]);

  const handleFocusTarget = () => {
    if (location.pathname !== currentStep.route) {
      navigate(currentStep.route);
      setTimeout(() => {
        const el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        findAndMeasureTarget();
      }, 250);
      return;
    }
    const el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus?.();
      findAndMeasureTarget();
    }
  };

  if (!isWalkthroughActive || !progress) return null;

  const isCompletedAll = progress.status === 'COMPLETED' && (progress.completed_stages || []).includes(5);
  const isCurrentStepVerified =
    verifiedStepIds.includes(currentStep.id) ||
    (progress.completed_stages || []).includes(currentStep.stage);

  const nextStepObj = WALKTHROUGH_STEPS[currentStepIndex + 1];
  const isEndOfStage = !nextStepObj || nextStepObj.stage !== currentStep.stage;
  const wrongRoute = location.pathname !== currentStep.route;

  return (
    <>
      {/* Live Electric-Blue DOM Spotlight Overlay */}
      {highlightRect && !isCompletedAll && !isMinimized && (
        <div
          className="fixed pointer-events-none z-[70] rounded-xl border-2 border-[#0070F3] shadow-[0_0_0_4px_rgba(0,112,243,0.18)] transition-all duration-200"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
          }}
        >
          <span className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-[#0070F3] text-white text-[10px] font-semibold tracking-wide shadow-sm whitespace-nowrap flex items-center gap-1">
            <Crosshair className="w-3 h-3" />
            Step {currentStepIndex + 1}/{WALKTHROUGH_STEPS.length}: {currentStep.title}
          </span>
        </div>
      )}

      {/* Floating Walkthrough Command HUD */}
      <div className="fixed bottom-4 right-4 z-[80] w-[92vw] max-w-md font-inter">
        {isMinimized ? (
          <button
            onClick={() => setIsMinimized(false)}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold shadow-xl border border-zinc-700 hover:bg-black transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0070F3]" />
            <span>Campus Connect AI Walkthrough • Stage {currentStep.stage}/5</span>
            <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        ) : (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
            {/* Top Sandbox Isolation Header */}
            <div className="bg-zinc-950 text-white px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="truncate">
                  <span className="text-[11px] font-semibold tracking-wide uppercase text-emerald-300">
                    Isolated Sandbox
                  </span>
                  <span className="text-[11px] text-zinc-400 ml-2">Campus Connect AI</span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    if (confirm('Reset your isolated Campus Connect AI sandbox workspace and restart from Stage 1?')) {
                      resetSandbox();
                    }
                  }}
                  title="Reset Sandbox"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsMinimized(true)}
                  title="Minimize Guide"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={pauseWalkthrough}
                  title="Pause & Exit Walkthrough (Progress Saved)"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 5-Stage Progress Bar */}
            <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-200">
              <div className="grid grid-cols-5 gap-1.5">
                {WALKTHROUGH_STAGES.map((st) => {
                  const done = (progress.completed_stages || []).includes(st.stage);
                  const active = currentStep.stage === st.stage && !isCompletedAll;
                  return (
                    <button
                      key={st.stage}
                      onClick={() => {
                        if (done || st.stage <= progress.current_stage) {
                          navigate(st.route);
                        }
                      }}
                      disabled={!done && st.stage > progress.current_stage}
                      title={`Stage ${st.stage}: ${st.title}`}
                      className={`px-1.5 py-1 rounded-md text-[10px] font-semibold transition-all flex items-center justify-center gap-1 border ${
                        done
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : active
                          ? 'bg-[#0070F3] text-white border-[#0070F3] shadow-xs'
                          : 'bg-white text-zinc-400 border-zinc-200 cursor-not-allowed'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <span>{st.stage}</span>}
                      <span className="truncate hidden sm:inline">
                        {st.title.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Main Guidance Content */}
            {isCompletedAll ? (
              <div className="p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    Walkthrough Complete!
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    You have built Campus Connect AI end-to-end across all 5 stages inside your sandbox. You are ready to manage production projects in TeamFlow AI.
                  </p>
                </div>
                <div className="flex items-center gap-2 justify-center pt-1">
                  <button
                    onClick={() => {
                      pauseWalkthrough();
                      navigate('/dashboard');
                    }}
                    className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <span>Go to Production Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-[#0070F3] border border-blue-200">
                    {currentStep.stageTitle}
                  </span>
                  <span className="text-[11px] font-medium text-zinc-500">
                    Step {currentStepIndex + 1} of {WALKTHROUGH_STEPS.length}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-zinc-900">{currentStep.title}</h4>
                  <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                    {currentStep.instruction}
                  </p>
                </div>

                {/* Action Verification Pill */}
                <div
                  className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                    isCurrentStepVerified
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {isCurrentStepVerified ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Crosshair className="w-4 h-4 text-[#0070F3] shrink-0 mt-0.5" />
                  )}
                  <div className="text-[11px] leading-snug">
                    <span className="font-semibold block">
                      {isCurrentStepVerified ? 'Action Verified' : 'Required Action:'}
                    </span>
                    {currentStep.actionRequirement}
                  </div>
                </div>

                {/* Wrong Page Alert */}
                {wrongRoute && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center justify-between gap-2">
                    <span>You navigated away from this stage module.</span>
                    <button
                      onClick={() => navigate(currentStep.route)}
                      className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold hover:bg-amber-700 shrink-0"
                    >
                      Return
                    </button>
                  </div>
                )}

                {/* Validation Errors */}
                {validationMissing.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[11px] space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>{validationMessage || 'Complete required actions:'}</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {validationMissing.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {validationMessage && validationMissing.length === 0 && (
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                    {validationMessage}
                  </div>
                )}

                {/* Controls Footer */}
                <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={goPrevStep}
                      disabled={currentStepIndex === 0}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>

                    <button
                      onClick={handleFocusTarget}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                      title="Highlight Target Element"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-[#0070F3]" />
                      <span>Locate</span>
                    </button>
                  </div>

                  {isEndOfStage ? (
                    <button
                      onClick={() => validateAndAdvanceStage(currentStep.stage)}
                      disabled={isValidating}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0070F3] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-60"
                    >
                      <span>
                        {isValidating
                          ? 'Validating...'
                          : currentStep.stage === 5
                          ? 'Complete Walkthrough'
                          : `Verify & Next Stage`}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={goNextStep}
                      disabled={!isCurrentStepVerified}
                      title={
                        !isCurrentStepVerified
                          ? 'Complete the highlighted action first'
                          : 'Proceed to next step'
                      }
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isCurrentStepVerified
                          ? 'bg-zinc-900 hover:bg-black text-white shadow-sm'
                          : 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed'
                      }`}
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default WalkthroughHUD;
