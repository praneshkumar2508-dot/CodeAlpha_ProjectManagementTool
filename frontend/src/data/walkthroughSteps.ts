export interface WalkthroughStepDef {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5;
  stageTitle: string;
  title: string;
  instruction: string;
  actionRequirement: string;
  route: string;
  targetSelector: string;
}

export interface WalkthroughStageInfo {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  route: string;
}

export const WALKTHROUGH_STAGES: WalkthroughStageInfo[] = [
  {
    stage: 1,
    title: 'Project Creation',
    subtitle: 'Define Campus Connect AI scope, objectives & tech stack in sandbox',
    route: '/projects',
  },
  {
    stage: 2,
    title: 'Team Formation',
    subtitle: 'Assign leadership, assemble sandbox roles & create assigned tasks',
    route: '/team-formation',
  },
  {
    stage: 3,
    title: 'AI Decision Center',
    subtitle: 'Compare FastAPI vs Django vs Node.js, vote & save to Memory',
    route: '/decisions',
  },
  {
    stage: 4,
    title: 'What-If Simulator',
    subtitle: 'Simulate team departures, delays, deadline & stack shifts safely',
    route: '/simulator',
  },
  {
    stage: 5,
    title: 'Memory & Transition',
    subtitle: 'Generate Member Transition & New Member Onboarding PDF reports',
    route: '/memory',
  },
];

export const WALKTHROUGH_STEPS: WalkthroughStepDef[] = [
  // STAGE 1
  {
    id: 'stage1-open-modal',
    stage: 1,
    stageTitle: 'Stage 1: Project Creation',
    title: 'Open Project Creation Form',
    instruction:
      'Click the "New Project" button to initiate Campus Connect AI inside your isolated Sandbox Workspace.',
    actionRequirement: 'Click "New Project" to open the creation form.',
    route: '/projects',
    targetSelector: '[data-walkthrough="stage1-open-modal"]',
  },
  {
    id: 'stage1-name',
    stage: 1,
    stageTitle: 'Stage 1: Project Creation',
    title: 'Name Your Project',
    instruction:
      'Enter "Campus Connect AI" as the Project Name and "CCAI" as the Project Key.',
    actionRequirement: 'Enter valid Project Name & Key.',
    route: '/projects',
    targetSelector: '[data-walkthrough="stage1-name"]',
  },
  {
    id: 'stage1-description',
    stage: 1,
    stageTitle: 'Stage 1: Project Creation',
    title: 'Problem Statement & Objectives',
    instruction:
      'Describe Campus Connect AI, define the Problem Statement students face, and list measurable Project Objectives.',
    actionRequirement: 'Fill Project Description, Problem Statement & Objectives.',
    route: '/projects',
    targetSelector: '[data-walkthrough="stage1-description"]',
  },
  {
    id: 'stage1-techstack',
    stage: 1,
    stageTitle: 'Stage 1: Project Creation',
    title: 'Tech Stack, Timeline & Outcomes',
    instruction:
      'Specify the Technology Stack (e.g., React, FastAPI, PostgreSQL), Target Deadline, Expected Outcomes, and optional Budget.',
    actionRequirement: 'Fill Tech Stack, Timeline Deadline & Expected Outcomes.',
    route: '/projects',
    targetSelector: '[data-walkthrough="stage1-techstack"]',
  },
  {
    id: 'stage1-submit',
    stage: 1,
    stageTitle: 'Stage 1: Project Creation',
    title: 'Create Campus Connect AI',
    instruction:
      'Click "Create Project" to persist Campus Connect AI in your isolated sandbox workspace and validate Stage 1.',
    actionRequirement: 'Submit form to create the project in the database.',
    route: '/projects',
    targetSelector: '[data-walkthrough="stage1-submit"]',
  },

  // STAGE 2
  {
    id: 'stage2-assign-leader',
    stage: 2,
    stageTitle: 'Stage 2: Team Formation',
    title: 'Assign Yourself as Team Leader',
    instruction:
      'Define your leadership responsibilities and assign yourself as the Team Leader for Campus Connect AI.',
    actionRequirement: 'Click "Assign Self as Team Leader".',
    route: '/team-formation',
    targetSelector: '[data-walkthrough="stage2-assign-leader"]',
  },
  {
    id: 'stage2-add-members',
    stage: 2,
    stageTitle: 'Stage 2: Team Formation',
    title: 'Build Your Sandbox Team',
    instruction:
      'Add sample team members (e.g., Frontend Developer, Backend Developer, UI/UX Designer, Database Engineer) with explicit skills and responsibilities.',
    actionRequirement: 'Add at least 2 sandbox team members with roles & skills.',
    route: '/team-formation',
    targetSelector: '[data-walkthrough="stage2-add-members"]',
  },
  {
    id: 'stage2-create-tasks',
    stage: 2,
    stageTitle: 'Stage 2: Team Formation',
    title: 'Create & Assign Project Tasks',
    instruction:
      'Create at least 2 actionable tasks, assign them to your sandbox team members, and set priorities and deadlines.',
    actionRequirement: 'Create and assign >= 2 tasks with deadlines.',
    route: '/team-formation',
    targetSelector: '[data-walkthrough="stage2-create-tasks"]',
  },

  // STAGE 3
  {
    id: 'stage3-open-decision',
    stage: 3,
    stageTitle: 'Stage 3: AI Decision Center',
    title: 'Create Backend Technology Decision',
    instruction:
      'Open the Decision Request form to ask: "Which backend technology should Campus Connect AI use?" and include FastAPI, Django, and Node.js as alternatives.',
    actionRequirement: 'Open Decision form & add FastAPI, Django, Node.js.',
    route: '/decisions',
    targetSelector: '[data-walkthrough="stage3-open-decision"]',
  },
  {
    id: 'stage3-analyze-ai',
    stage: 3,
    stageTitle: 'Stage 3: AI Decision Center',
    title: 'Review AI Pros, Cons & Risk Analysis',
    instruction:
      'Run the AI Decision Advisor to compare cost, complexity, pros/cons, and risk levels across alternatives—then save the proposal (AI never silently approves).',
    actionRequirement: 'Analyze alternatives and submit Decision Proposal.',
    route: '/decisions',
    targetSelector: '[data-walkthrough="stage3-analyze-ai"]',
  },
  {
    id: 'stage3-vote-approve',
    stage: 3,
    stageTitle: 'Stage 3: AI Decision Center',
    title: 'Team Vote, Approval & Memory Sync',
    instruction:
      'Cast your team vote, select the preferred technology, and explicitly click "Approve & Save to Memory" to archive the decision rationale in Project Memory.',
    actionRequirement: 'Vote, Approve decision & save to Project Memory.',
    route: '/decisions',
    targetSelector: '[data-walkthrough="stage3-approve-btn"]',
  },

  // STAGE 4
  {
    id: 'stage4-select-scenario',
    stage: 4,
    stageTitle: 'Stage 4: What-If Simulator',
    title: 'Choose a Hypothetical Scenario',
    instruction:
      'Select any of the 5 What-If scenarios (e.g., Backend Developer leaves, New Developer joins, Deadline reduced, Task delayed, or Tech stack changes).',
    actionRequirement: 'Pick a What-If scenario card using live sandbox project data.',
    route: '/simulator',
    targetSelector: '[data-walkthrough="stage4-scenarios"]',
  },
  {
    id: 'stage4-run-simulation',
    stage: 4,
    stageTitle: 'Stage 4: What-If Simulator',
    title: 'Execute Simulation & Inspect Impact',
    instruction:
      'Click "Run What-If Simulation" to analyze affected members, tasks, timeline shifts, workload deltas, risks, and alternatives without mutating real data.',
    actionRequirement: 'Execute simulation & optionally save/apply inside sandbox.',
    route: '/simulator',
    targetSelector: '[data-walkthrough="stage4-run-btn"]',
  },

  // STAGE 5
  {
    id: 'stage5-transition-tab',
    stage: 5,
    stageTitle: 'Stage 5: Project Memory & Transition',
    title: 'Open Member Transitions Studio',
    instruction:
      'Switch to the "Member Transitions & Onboarding" tab in Project Memory to manage a member departure and replacement handover.',
    actionRequirement: 'Select the Member Transitions tab.',
    route: '/memory',
    targetSelector: '[data-walkthrough="stage5-transition-tab"]',
  },
  {
    id: 'stage5-generate-transition',
    stage: 5,
    stageTitle: 'Stage 5: Project Memory & Transition',
    title: 'Generate Member Transition Report',
    instruction:
      'Select an outgoing Campus Connect AI member (e.g., Backend Developer) and generate a Member Transition Report collecting all real project records.',
    actionRequirement: 'Click "Generate Member Transition Report".',
    route: '/memory',
    targetSelector: '[data-walkthrough="stage5-transition-btn"]',
  },
  {
    id: 'stage5-generate-onboarding',
    stage: 5,
    stageTitle: 'Stage 5: Project Memory & Transition',
    title: 'Introduce New Member & Onboarding Report',
    instruction:
      'Introduce the replacement developer, preserve historical authorship, and generate the 11-section New Member Onboarding Report.',
    actionRequirement: 'Click "Onboard New Member & Generate Report".',
    route: '/memory',
    targetSelector: '[data-walkthrough="stage5-onboarding-btn"]',
  },
  {
    id: 'stage5-preview-pdf',
    stage: 5,
    stageTitle: 'Stage 5: Project Memory & Transition',
    title: 'Preview & Export PDF Report',
    instruction:
      'Inspect the report preview (confirming undocumented items are clearly flagged) and export PDF or validate Stage 5 to finish onboarding!',
    actionRequirement: 'Preview/Export PDF and complete Stage 5 verification.',
    route: '/memory',
    targetSelector: '[data-walkthrough="stage5-export-pdf"]',
  },
];
