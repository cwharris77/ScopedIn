# Onboarding Walkthrough: Bug Fixes & New Steps

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 6 bugs in the onboarding walkthrough and expand the step flow from 7 steps to 10 steps, adding spotlights for tags/project, estimation, and submit button on the add-task screen.

**Architecture:** The existing target registration system (`onboardingTargetRegistry`) is unchanged. `OnboardingTarget` gets an optional `style` prop. `OnboardingOverlay` gets fixes for completion ordering, tooltip visibility after spotlight dismiss, and per-step `whenReady` timeout. `OnboardingContext` fixes auto-advance to use step ID instead of index and defers completion persistence. Three new `OnboardingTarget` wrappers are added to `add-task.tsx`.

**Tech Stack:** React Native, AsyncStorage, React Context, Expo Router

**Spec:** This plan. Original design: `.claude/docs/plans/ux/2026-03-14-onboarding-design.md`

---

## New Step Flow (target state)

| Index | ID | Tooltip | Gate | Notes |
|-------|----|---------|------|-------|
| 0 | `welcome` | WelcomeOverlay | - | No target |
| 1 | `add-button` | "Tap here to create your first task." | hard, hideCta | Tap navigates to add-task |
| 2 | `task-title-input` | "Give your task a name." | hard, isAutoAdvance | Two-tap dismiss; after dismiss tooltip reappears with "Next" CTA |
| 3 | `task-categories` | "Use tags and projects to organize your tasks." | hard | "Got it" CTA |
| 4 | `task-estimation` | "Estimate how long this will take. You'll see how accurate you are over time." | hard | "Got it" CTA |
| 5 | `task-submit` | "Save your task to get started." | hard, isAutoAdvance, hideTooltipAfterDismiss | Two-tap dismiss; task-count watcher fires advance |
| 6 | `task-list` | "Your task is here. Tap it to open." | soft | "Got it" CTA |
| 7 | `timer-bar` | "Use Start to begin timing. Pause when you stop. Complete when done." | soft | Auto-skips if not visible (10s timeout) |
| 8 | `analytics-tab` | "Insights appear here as you log more tasks." | soft | "Got it" CTA |
| 9 | `complete` | CompletionOverlay | - | No target |

---

## File Map

### Modified files
| File | Change |
|------|--------|
| `mobile/constants/onboardingSteps.ts` | New `OnboardingStep` type fields (`whenReadyTimeoutMs`, `hideTooltipAfterDismiss`); rewrite step array to 10 steps; update copy |
| `mobile/contexts/OnboardingContext.tsx` | Fix `advance()` to not set `isComplete`/persist `completed: true`; fix auto-advance watcher to use step ID `'task-submit'` instead of index `2`; import `ONBOARDING_STEPS` for ID lookup |
| `mobile/components/onboarding/OnboardingTarget.tsx` | Add optional `style?: ViewStyle` prop, apply to wrapper View |
| `mobile/components/onboarding/OnboardingOverlay.tsx` | Reorder `isComplete`/`isCompletionStep` checks; fix `hideCta` logic for post-dismiss; use `step.whenReadyTimeoutMs` in `whenReady` call; support `hideTooltipAfterDismiss` |
| `mobile/components/FloatingTabBar.tsx` | Pass `style={{ alignSelf: 'center' }}` to add-button `OnboardingTarget` |
| `mobile/app/(screens)/add-task.tsx` | Add `OnboardingTarget` wrappers for `task-categories`, `task-estimation`, `task-submit` |

### No new files

---

## Chunk 1: Bug Fixes (Tasks 1-4)

### Task 1: Fix FAB centering (Bug 1)

**Files:**
- Edit: `mobile/components/onboarding/OnboardingTarget.tsx`
- Edit: `mobile/components/FloatingTabBar.tsx`

- [ ] **Step 1: Add `style` prop to `OnboardingTarget`**

```ts
// mobile/components/onboarding/OnboardingTarget.tsx
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import React, { useLayoutEffect, useRef } from 'react';
import { View, ViewStyle } from 'react-native';

interface OnboardingTargetProps {
  step: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function OnboardingTarget({ step, children, style }: OnboardingTargetProps) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    onboardingTargetRegistry.register(step, ref.current);
    return () => onboardingTargetRegistry.unregister(step);
  }, [step]);

  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
```

- [ ] **Step 2: Pass `style` from FloatingTabBar**

In `mobile/components/FloatingTabBar.tsx`, change the add-button `OnboardingTarget` wrapper:

```tsx
// Before (line 74):
<OnboardingTarget step="add-button">

// After:
<OnboardingTarget step="add-button" style={{ alignSelf: 'center' }}>
```

- [ ] **Step 3: Verify visually**

Run the app (`npm run mobile:start`), open the tasks tab. Confirm the + FAB is centered in the FloatingBar.

**Commit:** `fix(onboarding): add style prop to OnboardingTarget, fix FAB centering`

---

### Task 2: Fix CompletionOverlay never showing (Bug 2)

**Files:**
- Edit: `mobile/contexts/OnboardingContext.tsx`
- Edit: `mobile/components/onboarding/OnboardingOverlay.tsx`

- [ ] **Step 1: Fix `advance()` in OnboardingContext**

In `mobile/contexts/OnboardingContext.tsx`, replace the `advance` callback (lines 64-72):

```ts
// Before:
const advance = useCallback(() => {
  setStepIndex((prev) => {
    const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
    const completed = next >= ONBOARDING_STEP_COUNT - 1;
    persist({ stepIndex: next, completed });
    if (completed) setIsComplete(true);
    return next;
  });
}, [persist]);

// After:
const advance = useCallback(() => {
  setStepIndex((prev) => {
    const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
    persist({ stepIndex: next, completed: false });
    return next;
  });
}, [persist]);
```

Key change: `advance()` no longer calls `setIsComplete(true)` or persists `completed: true`. Reaching the `complete` step just renders the CompletionOverlay. The user explicitly finishes by tapping "Start using ScopedIn" (which calls `skip()`).

- [ ] **Step 2: Reorder checks in OnboardingOverlay**

In `mobile/components/onboarding/OnboardingOverlay.tsx`, reorder the early returns (lines 61-63):

```tsx
// Before:
if (isComplete) return null;
if (isWelcome) return <WelcomeOverlay />;
if (isCompletionStep) return <CompletionOverlay />;

// After:
if (isWelcome && !isComplete) return <WelcomeOverlay />;
if (isCompletionStep && !isComplete) return <CompletionOverlay />;
if (isComplete) return null;
```

Now `CompletionOverlay` renders when the step is `complete` AND the user hasn't finished yet. When the user taps "Start using ScopedIn" in `CompletionOverlay` (which calls `skip()`), `isComplete` becomes `true` and everything returns `null`.

- [ ] **Step 3: Verify**

Reset onboarding (`EXPO_PUBLIC_RESET_ONBOARDING=true`), walk through all steps. Confirm CompletionOverlay appears at the end and dismisses on CTA tap.

**Commit:** `fix(onboarding): show CompletionOverlay before marking complete`

---

### Task 3: Fix tooltip position and post-dismiss CTA (Bug 3)

**Files:**
- Edit: `mobile/constants/onboardingSteps.ts`
- Edit: `mobile/components/onboarding/OnboardingOverlay.tsx`

- [ ] **Step 1: Change `task-title-input` tooltipPosition**

In `mobile/constants/onboardingSteps.ts`, change `task-title-input` step:

```ts
// Before:
tooltipPosition: 'below',

// After:
tooltipPosition: 'above',
```

- [ ] **Step 2: Fix `hideCta` logic after spotlight dismiss**

In `mobile/components/onboarding/OnboardingOverlay.tsx`, change the tooltip `hideCta` prop (line 116):

```tsx
// Before:
hideCta={step.hideCta || step.isAutoAdvance}

// After:
hideCta={step.hideCta || (step.isAutoAdvance && !spotlightDismissed)}
```

This means: for `isAutoAdvance` steps, the CTA is hidden during the spotlight phase but reappears after the spotlight is dismissed (so the user sees a "Next" / "Got it" button floating above the input).

- [ ] **Step 3: Update tooltip CTA handler for post-dismiss auto-advance steps**

In the same tooltip block, also update `onCta` so that after spotlight dismiss on an auto-advance step, the CTA button calls `advance()`:

```tsx
// The existing onCta logic is:
onCta={step.isHardGated ? handleCutoutPress : advance}
```

This already works correctly: after spotlight dismiss, the tooltip CTA calls `handleCutoutPress` (for hard-gated steps) or `advance()` (for soft-gated). Since `task-title-input` is `isHardGated: true`, the CTA will call `handleCutoutPress` which calls `advance()` + `triggerAction()`. This is correct -- tapping "Next" after dismissing the spotlight will advance to the next step.

No code change needed here.

- [ ] **Step 4: Verify**

Reset onboarding, reach step 2. Confirm tooltip appears above the input. Tap the spotlight cutout to dismiss. Confirm tooltip reappears above with "Got it" / "Next" CTA visible. Confirm keyboard doesn't overlap the tooltip.

**Commit:** `fix(onboarding): move title tooltip above input, show CTA after spotlight dismiss`

---

### Task 4: Fix auto-advance watcher + timer-bar timeout (Bugs 4 & 6)

**Files:**
- Edit: `mobile/constants/onboardingSteps.ts` (add `whenReadyTimeoutMs` field, update `task-title-input` copy)
- Edit: `mobile/contexts/OnboardingContext.tsx` (use step ID not index for auto-advance)
- Edit: `mobile/components/onboarding/OnboardingOverlay.tsx` (use `whenReadyTimeoutMs`)

- [ ] **Step 1: Add `whenReadyTimeoutMs` and `hideTooltipAfterDismiss` to step type**

In `mobile/constants/onboardingSteps.ts`, update the type:

```ts
export type OnboardingStep = {
  id: string;
  copy: string;
  cta: string;
  tooltipPosition: 'above' | 'below';
  isHardGated: boolean;
  isAutoAdvance?: boolean;
  hideCta?: boolean;
  whenReadyTimeoutMs?: number; // override default 3000ms for whenReady
  hideTooltipAfterDismiss?: boolean; // hide tooltip entirely after spotlight dismiss (auto-advance steps)
};
```

- [ ] **Step 2: Add `whenReadyTimeoutMs: 10000` to `timer-bar` step**

In the `timer-bar` step definition:

```ts
{
  id: 'timer-bar',
  copy: "Use Start to begin timing your work. Pause when you stop. Complete when you're done.",
  cta: 'Got it',
  tooltipPosition: 'above',
  isHardGated: false,
  whenReadyTimeoutMs: 10000,
},
```

- [ ] **Step 3: Fix auto-advance in OnboardingContext to use step ID**

In `mobile/contexts/OnboardingContext.tsx`, replace the auto-advance effect (lines 48-58):

```ts
// Before:
// Auto-advance step 2 (task-title-input) when a new task is created
useEffect(() => {
  if (prevTasksLengthRef.current === null) return;
  if (stepIndex === 2 && tasks.length > prevTasksLengthRef.current) {
    advance();
  }
  prevTasksLengthRef.current = tasks.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [tasks.length, stepIndex]);

// After:
// Auto-advance the task-submit step when a new task is created
useEffect(() => {
  if (prevTasksLengthRef.current === null) return;
  const currentStep = ONBOARDING_STEPS[stepIndex];
  if (currentStep?.id === 'task-submit' && tasks.length > prevTasksLengthRef.current) {
    advance();
  }
  prevTasksLengthRef.current = tasks.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // `advance` is intentionally omitted: it uses setStepIndex(prev => ...) and stable `persist`,
  // so a stale closure is safe — no render-time state is captured.
}, [tasks.length, stepIndex]);
```

Also add the import at the top of the file:

```ts
import { ONBOARDING_STEP_COUNT, ONBOARDING_STEPS } from '@/constants/onboardingSteps';
```

(Change the existing `import { ONBOARDING_STEP_COUNT }` to include `ONBOARDING_STEPS`.)

- [ ] **Step 4: Use `whenReadyTimeoutMs` in OnboardingOverlay**

In `mobile/components/onboarding/OnboardingOverlay.tsx`, change the `whenReady` call (line 45):

```ts
// Before:
onboardingTargetRegistry.whenReady(step.id).then((ready) => {

// After:
onboardingTargetRegistry.whenReady(step.id, step.whenReadyTimeoutMs).then((ready) => {
```

The `whenReady` function signature already accepts an optional `timeoutMs` parameter with a default of `3000`. Passing `undefined` (when `whenReadyTimeoutMs` is not set) uses the default.

- [ ] **Step 5: Support `hideTooltipAfterDismiss` in OnboardingOverlay**

In the `isAutoAdvance` block of `OnboardingOverlay` (line 128-133), change the post-dismiss return:

```tsx
// Before:
if (step.isAutoAdvance) {
  if (spotlightDismissed) {
    return tooltip;
  }

// After:
if (step.isAutoAdvance) {
  if (spotlightDismissed) {
    if (step.hideTooltipAfterDismiss) return null;
    return tooltip;
  }
```

- [ ] **Step 6: Verify**

Test that `timer-bar` step waits 10s before auto-skipping. Test that task-count watcher no longer fires at step 2.

**Commit:** `fix(onboarding): use step ID for auto-advance, add whenReady timeout override`

---

## Chunk 2: New Steps Wire-up (Tasks 5-7)

### Task 5: Update step definitions

**Files:**
- Edit: `mobile/constants/onboardingSteps.ts`

- [ ] **Step 1: Replace entire `ONBOARDING_STEPS` array**

```ts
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
    hideCta: true, // user must tap the plus button directly
  },
  {
    id: 'task-title-input', // step 2
    copy: 'Give your task a name.',
    cta: 'Next',
    tooltipPosition: 'above',
    isHardGated: true,
    isAutoAdvance: true,
  },
  {
    id: 'task-categories', // step 3
    copy: 'Use tags and projects to organize your tasks.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
  },
  {
    id: 'task-estimation', // step 4
    copy: "Estimate how long this will take. You'll see how accurate you are over time.",
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
  },
  {
    id: 'task-submit', // step 5
    copy: 'Save your task to get started.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
    isAutoAdvance: true,
    hideTooltipAfterDismiss: true,
  },
  {
    id: 'task-list', // step 6
    copy: 'Your task is here. Tap it to open.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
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

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;
```

**Commit:** `feat(onboarding): add task-categories, task-estimation, task-submit step definitions`

---

### Task 6: Add OnboardingTarget wrappers in add-task.tsx

**Files:**
- Edit: `mobile/app/(screens)/add-task.tsx`

- [ ] **Step 1: Wrap tags + project in `task-categories` target**

Find the Tags and Project `inputGroup` sections (lines 312-321). Wrap both in a single `OnboardingTarget`:

```tsx
// Before (lines 312-321):
{/* Tags Selection */}
<View style={styles.inputGroup}>
  <TagChipPicker value={selectedTagIds} onChange={setSelectedTagIds} label="TAGS" />
</View>

{/* Project Selection */}
<View style={styles.inputGroup}>
  <Text style={styles.label}>PROJECT</Text>
  <ProjectPicker value={projectId} onChange={setProjectId} />
</View>

// After:
{/* Tags + Project Selection */}
<OnboardingTarget step="task-categories">
  <View>
    <View style={styles.inputGroup}>
      <TagChipPicker value={selectedTagIds} onChange={setSelectedTagIds} label="TAGS" />
    </View>
    <View style={styles.inputGroup}>
      <Text style={styles.label}>PROJECT</Text>
      <ProjectPicker value={projectId} onChange={setProjectId} />
    </View>
  </View>
</OnboardingTarget>
```

Note: The inner `<View>` wrapper is needed because `OnboardingTarget` expects a single child for measurement. The `OnboardingTarget` wrapper View itself gets `collapsable={false}` which is fine for layout since it's a direct child of the ScrollView content.

- [ ] **Step 2: Wrap estimation in `task-estimation` target**

Find the Estimation `inputGroup` (line 347, the `{/* Duration Input */}` section). Wrap the entire inputGroup:

```tsx
// Before (lines 346-408):
{/* Duration Input */}
<View style={styles.inputGroup}>
  <Text style={styles.label}>ESTIMATION</Text>
  <View style={styles.durationContainer}>
    {/* ... hours/mins/secs inputs ... */}
  </View>
</View>

// After:
{/* Duration Input */}
<OnboardingTarget step="task-estimation">
  <View style={styles.inputGroup}>
    <Text style={styles.label}>ESTIMATION</Text>
    <View style={styles.durationContainer}>
      {/* ... hours/mins/secs inputs ... */}
    </View>
  </View>
</OnboardingTarget>
```

- [ ] **Step 3: Wrap submit button in `task-submit` target**

Find the Submit Button IIFE (line 422). Wrap the outer `Pressable` returned by the IIFE. The cleanest approach is to wrap the entire IIFE output:

```tsx
// Before (lines 421-447):
{/* Submit Button */}
{(() => {
  const h = parseInt(expectedHours) || 0;
  const m = parseInt(expectedMins) || 0;
  const s = parseInt(expectedSecs) || 0;
  const totalH = h + m / 60 + s / 3600;
  const isDurationInvalid = totalH > 10;
  return (
    <Pressable
      onPress={handleSubmit}
      disabled={isSubmitting || isDurationInvalid}
      style={[
        styles.submitButton,
        (isSubmitting || isDurationInvalid) && styles.submitButtonDisabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={isSubmitting ? 'Creating task...' : 'Initialize Task'}
      accessibilityState={{
        disabled: isSubmitting || isDurationInvalid,
      }}>
      <Ionicons name="checkmark-circle" size={24} color={Colors.white} />
      <Text style={styles.submitButtonText}>
        {isSubmitting ? 'Creating...' : 'Initialize Task'}
      </Text>
    </Pressable>
  );
})()}

// After:
{/* Submit Button */}
<OnboardingTarget step="task-submit">
  {(() => {
    const h = parseInt(expectedHours) || 0;
    const m = parseInt(expectedMins) || 0;
    const s = parseInt(expectedSecs) || 0;
    const totalH = h + m / 60 + s / 3600;
    const isDurationInvalid = totalH > 10;
    return (
      <Pressable
        onPress={handleSubmit}
        disabled={isSubmitting || isDurationInvalid}
        style={[
          styles.submitButton,
          (isSubmitting || isDurationInvalid) && styles.submitButtonDisabled,
        ]}
        accessibilityRole="button"
        accessibilityLabel={isSubmitting ? 'Creating task...' : 'Initialize Task'}
        accessibilityState={{
          disabled: isSubmitting || isDurationInvalid,
        }}>
        <Ionicons name="checkmark-circle" size={24} color={Colors.white} />
        <Text style={styles.submitButtonText}>
          {isSubmitting ? 'Creating...' : 'Initialize Task'}
        </Text>
      </Pressable>
    );
  })()}
</OnboardingTarget>
```

- [ ] **Step 4: Verify `handleSubmit` navigates back**

`handleSubmit` (line 99) calls `handleClose()` at line 153 on success, which calls `router.back()` at line 96. This is correct -- after submission, the user returns to the tasks screen where the `task-list` target is mounted.

No code change needed.

- [ ] **Step 5: Run typecheck**

```bash
npm run mobile:typecheck
```

**Commit:** `feat(onboarding): add OnboardingTarget wrappers for categories, estimation, submit`

---

### Task 7: Update OnboardingContext for new step flow

**Files:**
- Edit: `mobile/contexts/OnboardingContext.tsx`

- [ ] **Step 1: Apply all context changes together**

The full updated file should have these changes (combining Bug 2 + Bug 4 fixes from Chunk 1):

1. Import `ONBOARDING_STEPS` alongside `ONBOARDING_STEP_COUNT`
2. Auto-advance effect uses `currentStep?.id === 'task-submit'` instead of `stepIndex === 2`
3. `advance()` does NOT set `isComplete(true)` or persist `completed: true`

Full updated `advance` and auto-advance effect:

```ts
import { ONBOARDING_STEP_COUNT, ONBOARDING_STEPS } from '@/constants/onboardingSteps';

// ... inside OnboardingProvider:

// Auto-advance the task-submit step when a new task is created
useEffect(() => {
  if (prevTasksLengthRef.current === null) return;
  const currentStep = ONBOARDING_STEPS[stepIndex];
  if (currentStep?.id === 'task-submit' && tasks.length > prevTasksLengthRef.current) {
    advance();
  }
  prevTasksLengthRef.current = tasks.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // `advance` is intentionally omitted: it uses setStepIndex(prev => ...) and stable `persist`,
  // so a stale closure is safe — no render-time state is captured.
}, [tasks.length, stepIndex]);

const advance = useCallback(() => {
  setStepIndex((prev) => {
    const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
    persist({ stepIndex: next, completed: false });
    return next;
  });
}, [persist]);
```

**Commit:** `fix(onboarding): update context for new 10-step flow`

---

## Final Verification

- [ ] **Full walkthrough test** -- reset onboarding (`EXPO_PUBLIC_RESET_ONBOARDING=true`), walk through all 10 steps:
  1. Welcome overlay appears, tap "Get Started"
  2. + FAB is spotlighted and centered, tap it -> navigates to add-task
  3. Title input spotlighted with tooltip above, tap cutout to dismiss, tooltip reappears with "Next" CTA, type a name
  4. Tags + Project section spotlighted, tap "Got it"
  5. Estimation section spotlighted, tap "Got it"
  6. Submit button spotlighted, tap cutout to dismiss, tooltip disappears, tap real submit button
  7. Back on tasks screen, task-list spotlighted, tap "Got it"
  8. Timer-bar spotlighted (or auto-skips after 10s if user hasn't opened a task), tap "Got it"
  9. Analytics tab spotlighted, tap "Got it"
  10. CompletionOverlay appears, tap "Start using ScopedIn" -> done

- [ ] **Resume test** -- kill the app at step 4, reopen. Should resume at step 4.

- [ ] **Skip test** -- tap "Skip tour" at any soft-gated step. Should complete immediately.

- [ ] **Typecheck**: `npm run mobile:typecheck`

- [ ] **Lint**: `npm run mobile:lint`
