import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { OnboardingProgress } from '../types';
import { onboardingService } from '../services/onboarding';
import { projectService } from '../services/projects';
import { useAuth } from './AuthContext';
import { useWorkspace } from './WorkspaceContext';
import { WALKTHROUGH_STEPS, WalkthroughStepDef } from '../data/walkthroughSteps';

interface WalkthroughContextType {
  progress: OnboardingProgress | null;
  isLoadingProgress: boolean;
  isWalkthroughActive: boolean;
  currentStepIndex: number;
  currentStep: WalkthroughStepDef;
  verifiedStepIds: string[];
  validationMissing: string[];
  validationMessage: string | null;
  isValidating: boolean;
  refreshProgress: () => Promise<OnboardingProgress | null>;
  startWalkthrough: () => Promise<void>;
  resumeWalkthrough: () => Promise<void>;
  restartWalkthrough: () => Promise<void>;
  resetSandbox: () => Promise<void>;
  skipWalkthrough: () => Promise<void>;
  pauseWalkthrough: () => void;
  markStepActionDone: (stepId: string) => void;
  setActiveStepById: (stepId: string) => void;
  goPrevStep: () => void;
  goNextStep: () => Promise<void>;
  validateAndAdvanceStage: (stageNum?: number) => Promise<boolean>;
  focusSandboxWorkspace: () => Promise<void>;
}

const WalkthroughContext = createContext<WalkthroughContextType | undefined>(undefined);

export const WalkthroughProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUser } = useAuth();
  const { refreshWorkspaces, setActiveWorkspace, setActiveProject } = useWorkspace();
  const navigate = useNavigate();

  const [progress, setProgress] = useState<OnboardingProgress | null>(null);
  const [isLoadingProgress, setIsLoadingProgress] = useState(false);
  const [isWalkthroughActive, setIsWalkthroughActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [verifiedStepIds, setVerifiedStepIds] = useState<string[]>([]);
  const [validationMissing, setValidationMissing] = useState<string[]>([]);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const focusSandboxWorkspace = useCallback(async (progOverride?: OnboardingProgress | null) => {
    const targetProg = progOverride || progress;
    try {
      const wsList = await refreshWorkspaces();
      const sbxWs =
        wsList.find((w) => w.id === targetProg?.sandbox_workspace_id) ||
        wsList.find((w) => w.is_sandbox || w.is_practice);
      if (sbxWs) {
        setActiveWorkspace(sbxWs);
        const projs = await projectService.getProjects({ workspace_id: sbxWs.id });
        const sbxProj =
          projs.find((p) => p.id === targetProg?.sandbox_project_id) ||
          projs[0] ||
          null;
        setActiveProject(sbxProj);
      }
    } catch (err) {
      console.error('Failed to focus sandbox workspace:', err);
    }
  }, [progress, refreshWorkspaces, setActiveWorkspace, setActiveProject]);

  const syncVerifiedFromProgress = useCallback((prog: OnboardingProgress) => {
    const completedStages = prog.completed_stages || [];
    const doneIds = WALKTHROUGH_STEPS.filter((s) =>
      completedStages.includes(s.stage)
    ).map((s) => s.id);
    setVerifiedStepIds((prev) => Array.from(new Set([...prev, ...doneIds])));

    // Position index at last_visited_step or start of current_stage
    let idx = WALKTHROUGH_STEPS.findIndex((s) => s.id === prog.last_visited_step);
    if (idx < 0) {
      idx = WALKTHROUGH_STEPS.findIndex((s) => s.stage === prog.current_stage);
    }
    setCurrentStepIndex(idx >= 0 ? idx : 0);
  }, []);

  const refreshProgress = useCallback(async (): Promise<OnboardingProgress | null> => {
    if (!user) return null;
    setIsLoadingProgress(true);
    try {
      const p = await onboardingService.getStatus();
      setProgress(p);
      syncVerifiedFromProgress(p);
      return p;
    } catch (err) {
      console.error('Failed to load onboarding progress:', err);
      return null;
    } finally {
      setIsLoadingProgress(false);
    }
  }, [user, syncVerifiedFromProgress]);

  useEffect(() => {
    if (user) {
      refreshProgress();
    } else {
      setProgress(null);
      setIsWalkthroughActive(false);
      setVerifiedStepIds([]);
    }
  }, [user, refreshProgress]);

  const startWalkthrough = async () => {
    const p = await onboardingService.start();
    setProgress(p);
    syncVerifiedFromProgress(p);
    setValidationMissing([]);
    setValidationMessage(null);
    setIsWalkthroughActive(true);
    await focusSandboxWorkspace(p);
    const step =
      WALKTHROUGH_STEPS.find((s) => s.id === p.last_visited_step) ||
      WALKTHROUGH_STEPS.find((s) => s.stage === p.current_stage) ||
      WALKTHROUGH_STEPS[0];
    navigate(step.route);
  };

  const resumeWalkthrough = async () => {
    await startWalkthrough();
  };

  const restartWalkthrough = async () => {
    const p = await onboardingService.restart();
    setProgress(p);
    setVerifiedStepIds([]);
    setCurrentStepIndex(0);
    setValidationMissing([]);
    setValidationMessage(null);
    setIsWalkthroughActive(true);
    await focusSandboxWorkspace(p);
    navigate('/projects');
  };

  const resetSandbox = async () => {
    const p = await onboardingService.resetSandbox();
    setProgress(p);
    setVerifiedStepIds([]);
    setCurrentStepIndex(0);
    setValidationMissing([]);
    setValidationMessage('Isolated sandbox reset cleanly. Production projects untouched.');
    await focusSandboxWorkspace(p);
    if (isWalkthroughActive) {
      navigate('/projects');
    }
  };

  const skipWalkthrough = async () => {
    const p = await onboardingService.skip();
    setProgress(p);
    setIsWalkthroughActive(false);
    if (user) {
      updateUser({ ...user, has_seen_onboarding: true });
    }
    navigate('/dashboard');
  };

  const pauseWalkthrough = () => {
    setIsWalkthroughActive(false);
    // Switch back to production workspace if user exits walkthrough
    refreshWorkspaces().then((wsList) => {
      const prodWs = wsList.find((w) => !w.is_sandbox && !w.is_practice) || wsList[0];
      if (prodWs) setActiveWorkspace(prodWs);
    });
  };

  const markStepActionDone = useCallback((stepId: string) => {
    setVerifiedStepIds((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));
    setValidationMissing([]);
    setValidationMessage(null);

    // Advance within the same stage automatically when current step action completes
    setCurrentStepIndex((currIdx) => {
      const curr = WALKTHROUGH_STEPS[currIdx];
      if (curr && curr.id === stepId) {
        const next = WALKTHROUGH_STEPS[currIdx + 1];
        if (next && next.stage === curr.stage) {
          onboardingService.updateStep(next.stage, next.id).catch(() => {});
          return currIdx + 1;
        }
      }
      return currIdx;
    });
  }, []);

  const setActiveStepById = useCallback((stepId: string) => {
    const idx = WALKTHROUGH_STEPS.findIndex((s) => s.id === stepId);
    if (idx >= 0) {
      setCurrentStepIndex(idx);
      const step = WALKTHROUGH_STEPS[idx];
      onboardingService.updateStep(step.stage, step.id).catch(() => {});
    }
  }, []);

  const validateAndAdvanceStage = async (stageNum?: number): Promise<boolean> => {
    const stageToCheck = stageNum || WALKTHROUGH_STEPS[currentStepIndex]?.stage || 1;
    setIsValidating(true);
    setValidationMissing([]);
    setValidationMessage(null);
    try {
      const res = await onboardingService.validateStage(stageToCheck);
      setProgress(res.progress);

      if (!res.validated) {
        setValidationMissing(res.missing_requirements);
        setValidationMessage(res.message);
        return false;
      }

      // Mark all steps of this stage verified
      const stageStepIds = WALKTHROUGH_STEPS.filter((s) => s.stage === stageToCheck).map((s) => s.id);
      setVerifiedStepIds((prev) => Array.from(new Set([...prev, ...stageStepIds])));
      setValidationMessage(res.message);

      if (stageToCheck === 5 && res.progress.status === 'COMPLETED') {
        if (user) {
          updateUser({ ...user, has_seen_onboarding: true });
        }
      } else {
        const nextStage = stageToCheck + 1;
        const nextIdx = WALKTHROUGH_STEPS.findIndex((s) => s.stage === nextStage);
        if (nextIdx >= 0) {
          setCurrentStepIndex(nextIdx);
          await focusSandboxWorkspace(res.progress);
          navigate(WALKTHROUGH_STEPS[nextIdx].route);
        }
      }
      return true;
    } catch (err: any) {
      setValidationMessage(err.response?.data?.detail || 'Stage validation check failed.');
      return false;
    } finally {
      setIsValidating(false);
    }
  };

  const goPrevStep = () => {
    if (currentStepIndex > 0) {
      const prevIdx = currentStepIndex - 1;
      const prevStep = WALKTHROUGH_STEPS[prevIdx];
      setCurrentStepIndex(prevIdx);
      setValidationMissing([]);
      onboardingService.updateStep(prevStep.stage, prevStep.id).catch(() => {});
      navigate(prevStep.route);
    }
  };

  const goNextStep = async () => {
    const curr = WALKTHROUGH_STEPS[currentStepIndex];
    if (!curr) return;

    const next = WALKTHROUGH_STEPS[currentStepIndex + 1];
    const isLastInStage = !next || next.stage !== curr.stage;

    if (isLastInStage) {
      // Must pass real backend stage validation!
      await validateAndAdvanceStage(curr.stage);
      return;
    }

    // Intra-stage Next requires this step to be completed/verified
    const isStepDone =
      verifiedStepIds.includes(curr.id) ||
      (progress?.completed_stages || []).includes(curr.stage);
    if (!isStepDone) {
      setValidationMissing([curr.actionRequirement]);
      setValidationMessage('Complete the highlighted action before advancing.');
      return;
    }

    setCurrentStepIndex(currentStepIndex + 1);
    setValidationMissing([]);
    onboardingService.updateStep(next.stage, next.id).catch(() => {});
    if (next.route !== curr.route) {
      navigate(next.route);
    }
  };

  const currentStep = WALKTHROUGH_STEPS[currentStepIndex] || WALKTHROUGH_STEPS[0];

  return (
    <WalkthroughContext.Provider
      value={{
        progress,
        isLoadingProgress,
        isWalkthroughActive,
        currentStepIndex,
        currentStep,
        verifiedStepIds,
        validationMissing,
        validationMessage,
        isValidating,
        refreshProgress,
        startWalkthrough,
        resumeWalkthrough,
        restartWalkthrough,
        resetSandbox,
        skipWalkthrough,
        pauseWalkthrough,
        markStepActionDone,
        setActiveStepById,
        goPrevStep,
        goNextStep,
        validateAndAdvanceStage,
        focusSandboxWorkspace,
      }}
    >
      {children}
    </WalkthroughContext.Provider>
  );
};

export const useWalkthrough = () => {
  const ctx = useContext(WalkthroughContext);
  if (!ctx) {
    throw new Error('useWalkthrough must be used within a WalkthroughProvider');
  }
  return ctx;
};
