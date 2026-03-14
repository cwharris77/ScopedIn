export type OnboardingStep = {
  id: string;
  copy: string;
  cta: string;
  tooltipPosition: 'above' | 'below';
  isHardGated: boolean;
  isAutoAdvance?: boolean; // step advances automatically (e.g. on task save); spotlight dismisses so user can interact
  hideCta?: boolean; // hide the CTA button — user must interact with the spotlight target directly
  whenReadyTimeoutMs?: number; // override default 3000ms for whenReady
  hideTooltipAfterDismiss?: boolean; // hide tooltip entirely after spotlight dismiss (auto-advance steps)
  delayMs?: number; // wait this many ms after target is ready before measuring (e.g. for nav animation)
};

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome', // step 0 — handled by WelcomeOverlay, no target needed
    copy: '',
    cta: '',
    tooltipPosition: 'below',
    isHardGated: true,
  },
  {
    id: 'add-button', // step 1
    copy: 'Tap here to create your first task.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
    hideCta: true, // user must tap the plus button directly
  },
  {
    id: 'task-title-input', // step 2
    copy: 'Give your task a name.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'task-categories', // step 3
    copy: 'Use tags and projects to organize your tasks.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'task-estimation', // step 4
    copy: "Estimate how long this will take. You'll see how accurate you are over time.",
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'task-submit', // step 5
    copy: 'Tap the button to save your task.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
    isAutoAdvance: true,
    hideTooltipAfterDismiss: true, // after dismiss, form is accessible — no floating tooltip needed
  },
  {
    id: 'task-list', // step 6
    copy: 'Your task is here. Tap it to open.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
    whenReadyTimeoutMs: 6000,
    delayMs: 800,
  },
  {
    id: 'timer-bar', // step 7
    copy: "Use Start to begin timing your work. Pause when you stop. Complete when you're done.",
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
    whenReadyTimeoutMs: 10000,
  },
  {
    id: 'analytics-tab', // step 8
    copy: 'Insights appear here as you log more tasks.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'complete', // step 9 — handled by CompletionOverlay, no target needed
    copy: '',
    cta: '',
    tooltipPosition: 'below',
    isHardGated: false,
  },
];

// Total steps (equals ONBOARDING_STEPS.length; includes welcome and complete which have their own modals)
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;
