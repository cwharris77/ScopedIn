export type OnboardingStep = {
  id: string;
  copy: string;
  cta: string;
  tooltipPosition: 'above' | 'below';
  isHardGated: boolean;
  isAutoAdvance?: boolean; // step advances automatically (e.g. on task save); no CTA, no cutout Pressable, no Modal
  hideCta?: boolean; // hide the CTA button — user must interact with the spotlight target directly
  whenReadyTimeoutMs?: number; // override default 3000ms for whenReady
  hideTooltipAfterDismiss?: boolean; // hide tooltip entirely after spotlight dismiss (auto-advance steps)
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
    hideCta: true, // user must tap the plus button directly; no "Got it" shortcut
  },
  {
    id: 'task-title-input', // step 2
    copy: 'Give your task a name, then save it.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true, // auto-advances when task saved; CTA hidden for this step
    isAutoAdvance: true,
  },
  {
    id: 'task-list', // step 3
    copy: 'Your task is here. Tap it to open.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'timer-bar', // step 4
    copy: "Use Start to begin timing your work. Pause when you stop. Complete when you're done.",
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
    whenReadyTimeoutMs: 10000,
  },
  {
    id: 'analytics-tab', // step 5
    copy: 'Insights appear here as you log more tasks.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'complete', // step 6 — handled by CompletionOverlay, no target needed
    copy: '',
    cta: '',
    tooltipPosition: 'below',
    isHardGated: false,
  },
];

// Total steps that use the overlay (excludes welcome/complete which have their own modals)
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;
