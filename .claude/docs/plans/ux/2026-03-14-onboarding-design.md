# Onboarding Walkthrough — Design Spec

**Date:** 2026-03-14
**Status:** **Not pursuing (2026-03-25)** — cancelled due to implementation complications (overlay/target measurement, navigation timing, and maintenance cost outweigh near-term value). Spec retained for reference if we revisit lighter-weight activation.
**Goal:** New user activation — guide users to create and complete their first task through an in-app coached walkthrough.

---

## Problem

There is no onboarding experience. New users land on a blank task list with no guidance, leading to drop-off before they experience the core loop (create → time → complete).

**Activation target:** User creates and completes at least one task in their first session.

---

## Approach

In-app coach marks on the real UI using a custom overlay system. Users land directly in the app; a spotlight + tooltip overlay guides them step by step. The overlay is fully isolated — no screen or business-logic component needs to know about onboarding state.

A separate onboarding UI (pre-app screens) was considered and rejected: it would require teaching a simplified version of the app, then users re-learn the real UI. The real app is the right canvas.

Libraries (`react-native-copilot`, `react-native-spotlight-tour`, etc.) were evaluated and rejected: all have unresolved React Native New Architecture (Fabric) compatibility issues as of March 2026. Custom implementation using `react-native-svg` is the safe path; revisit libraries when New Arch support ships.

---

## Step Sequence (Mobile)

| # | Step | Gate | `OnboardingTarget` owner |
|---|------|------|--------------------------|
| 1 | Welcome overlay — brief headline, "Let's get started" CTA | Hard — one tap to proceed | No target (full-screen modal) |
| 2 | Spotlight the add button — "Tap here to create your first task" | Hard — UI dimmed, touch passthrough to add button only | `FloatingTabBar.tsx` wraps `AddTabButton` |
| 3 | Task creation screen (stack push) — tooltip on title field | Hard — auto-advances when `tasks.length` increases | `add-task.tsx` wraps title `TextInput` |
| 4 | Spotlight the task list area — "Tap your task to open it" | Skippable from here | `TasksListView.tsx` wraps list container |
| 5 | Inside task view — coach marks on floating bar: Start → Pause → Complete | Skippable | `TaskTimerFloatingBar.tsx` wraps the bar |
| 6 | Spotlight Analytics tab — "Insights appear as you log more tasks" | Skippable | `FloatingTabBar.tsx` wraps Analytics tab button |
| 7 | Completion overlay — celebration moment, app fully unlocked | — | No target (full-screen modal) |

Hard gates are at steps 1–3. Steps 4–7 have a persistent "Skip tour" option.

**Isolation rule:** Only the components in the `OnboardingTarget` owner column and the `onboarding/` directory import anything onboarding-related. Screen-level business logic (navigation, form submission, data fetching) has zero onboarding imports.

---

## Architecture

### State Persistence

- `AsyncStorage` key: `onboarding_v1`
- Shape: `{ stepIndex: number, completed: boolean }`
- Written on every step advance and on completion
- Read once on app launch; if `completed: true`, onboarding is skipped entirely

**Mid-flow resume:** On resume, the overlay restarts from the persisted `stepIndex`. If the target for that step is not on screen, the overlay waits for the target to register (via the registry subscriber pattern below) up to 3 seconds, then skips that step.

### Step Definitions

`mobile/constants/onboardingSteps.ts` exports an ordered array. Each step has a string `id` used as the registry key. `OnboardingContext` holds `stepIndex: number`; the current step ID is always `onboardingSteps[stepIndex].id`.

```ts
type OnboardingStep = {
  id: string;           // registry key e.g. 'add-button'
  copy: string;         // tooltip body text
  cta: string;          // button label e.g. 'Got it'
  tooltipPosition: 'above' | 'below';
  isHardGated: boolean;
};
```

### Runtime State

`OnboardingProvider` is placed **inside `TasksProvider`** in `mobile/app/_layout.tsx` so it can call `useTasks()`. `OnboardingOverlay` renders as a sibling of `RootLayoutNav` inside that same provider scope:

```tsx
// mobile/app/_layout.tsx (inside TasksProvider)
<TasksProvider>
  <ProjectsProvider>
    <TagsProvider>
      <TaskTagsProvider>
        <OnboardingProvider>          {/* ← inside TasksProvider */}
          <RootLayoutNav />
          <OnboardingOverlay />       {/* ← sibling of RootLayoutNav, inside provider */}
        </OnboardingProvider>
      </TaskTagsProvider>
    </TagsProvider>
  </ProjectsProvider>
</TasksProvider>
```

`OnboardingContextValue`:

```ts
type OnboardingContextValue = {
  stepIndex: number;   // index into onboardingSteps array
  advance: () => void; // move to next step, persists to AsyncStorage
  skip: () => void;    // skip remaining steps, mark complete
  isComplete: boolean;
};
```

**Step 3 auto-advance:** `OnboardingContext` subscribes to `tasks` from `useTasks()`. It holds `prevTasksLengthRef` via `useRef`. When `tasks.length > prevTasksLengthRef.current && stepIndex === 3`, it calls `advance()`. `prevTasksLengthRef` is updated on every render. This means: (a) the advance only fires on a net increase, not on initial load, so resuming with existing tasks at step 3 does not fire spuriously; (b) `add-task.tsx` requires zero onboarding imports.

### Target Registration System

`OnboardingTarget` is a pass-through wrapper that registers a ref with `onboardingTargetRegistry` on mount and unregisters on unmount. Structural components (listed in the step table above) wrap their spotlight targets with `OnboardingTarget`. Screen and business-logic components do not.

```tsx
// Example — only addition to FloatingTabBar.tsx is the wrapper
<OnboardingTarget step="add-button">
  <AddTabButton onPress={...} />
</OnboardingTarget>
```

### `onboardingTargetRegistry` API

```ts
// mobile/lib/onboardingTargetRegistry.ts

type TargetRef = { measureInWindow: (cb: MeasureInWindowOnSuccessCallback) => void };
type MeasureResult = { x: number; y: number; width: number; height: number };
type ReadyCallback = () => void;

const registry = new Map<string, TargetRef>();
const subscribers = new Map<string, Set<ReadyCallback>>();

export const onboardingTargetRegistry = {
  register(step: string, ref: TargetRef): void {
    registry.set(step, ref);
    // Notify any overlay waiting for this target
    subscribers.get(step)?.forEach(cb => cb());
    subscribers.delete(step);
  },

  unregister(step: string): void {
    registry.delete(step);
  },

  measure(step: string): Promise<MeasureResult | null> {
    return new Promise(resolve => {
      const ref = registry.get(step);
      if (!ref) return resolve(null);
      ref.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
    });
  },

  // Wait for a target to register, with a timeout
  whenReady(step: string, timeoutMs = 3000): Promise<boolean> {
    if (registry.has(step)) return Promise.resolve(true);
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        subscribers.get(step)?.delete(cb);
        resolve(false); // timed out — caller should skip
      }, timeoutMs);
      const cb = () => { clearTimeout(timer); resolve(true); };
      if (!subscribers.has(step)) subscribers.set(step, new Set());
      subscribers.get(step)!.add(cb);
    });
  },
};
```

`OnboardingTarget` calls `register` in a `useLayoutEffect` (fires synchronously after layout, so coordinates are valid). The overlay calls `whenReady(stepId)` before measuring, ensuring it waits for cross-screen targets (e.g., step 3 title field after stack push).

### Touch Passthrough for Hard-Gated Spotlights (Step 2)

React Native `Modal` captures all touches by default. For step 2, the overlay needs to:
1. Block touches everywhere except the spotlight cutout area
2. Forward touches within the cutout to the underlying `AddTabButton`

Implementation: render a transparent `Pressable` positioned exactly over the cutout coordinates (obtained from `measureInWindow`) with `onPress` wired to call `advance()` and trigger the underlying navigation. The rest of the modal uses `pointerEvents="box-only"` to absorb touches. This avoids any native touch forwarding complexity.

### Overlay Rendering

`OnboardingOverlay` renders nothing when `isComplete`. When a step is active:

1. Calls `onboardingTargetRegistry.whenReady(currentStepId)` — waits for target to mount
2. Calls `measure(currentStepId)` to get screen coordinates
3. Renders a full-screen `Modal` (`transparent`, `statusBarTranslucent`) — sits above all navigators and the `FloatingTabBar`
4. Uses `react-native-svg`:
   - Full-screen `<Rect>` fill at `rgba(0,0,0,0.75)` with a `<Mask>` containing a rounded rect cutout at the target's coordinates
5. Renders `OnboardingTooltip` positioned above or below the target
6. For hard-gated steps: backdrop `onPress` is a no-op; a transparent `Pressable` over the cutout forwards the user's intended action
7. For skippable steps: "Skip tour" link calls `skip()`

### File Structure

```
mobile/
  components/
    onboarding/
      OnboardingOverlay.tsx      # root Modal + SVG spotlight + tooltip positioning
      OnboardingTarget.tsx       # pass-through wrapper, registers ref via useLayoutEffect
      OnboardingTooltip.tsx      # tooltip bubble (copy, CTA button, optional skip link)
      WelcomeOverlay.tsx         # step 1 full-screen welcome modal
      CompletionOverlay.tsx      # step 7 celebration modal
  contexts/
    OnboardingContext.tsx        # state, advance(), skip(), isComplete, TasksContext subscription
  lib/
    onboardingTargetRegistry.ts  # ref registry + whenReady subscriber pattern
  constants/
    onboardingSteps.ts           # ordered step definitions (id, copy, cta, tooltipPosition, isHardGated)
```

---

## AI Insights

The previous 5-task gate before showing insights is **removed**. The Analytics tab is always accessible. `buildInsights()` naturally returns minimal output when data is thin — no explicit gate needed. The onboarding step 6 sets expectations in copy ("Insights appear as you log more tasks") rather than blocking access.

---

## Web Treatment

On first visit, show a dismissible banner in `web/app/(app)/layout.tsx`:

> "Create a task to get started →"

- Component: `web/components/OnboardingBanner.tsx`
- Persisted via `localStorage` key `onboarding_web_v1`
- Dismissed on: user clicks dismiss, or first task is created (watch `useTasks` length increase from 0 using the same `prevTasksLengthRef` pattern)
- No coach marks on web

---

## Out of Scope

- Goal/preference collection during onboarding ("What are your goals?") — separate feature if ever added
- iOS-specific treatment — Android-only for now
- Re-triggerable walkthrough / "help tour" — **P2.** The step system already supports it: add a "Replay tutorial" option in Settings that resets `onboarding_v1` in AsyncStorage (`{ stepIndex: 0, completed: false }`) and calls a `reset()` method on `OnboardingContext`. No architectural changes needed.

---

## Success Criteria

- New user creates and completes at least one task in their first session
- Onboarding state persists across app restarts; mid-flow resume lands on the correct step
- `OnboardingOverlay` renders nothing after `isComplete: true` — zero runtime cost
- No screen or business-logic component imports `OnboardingContext` or `OnboardingTarget`
- Step 3 advances automatically on task creation without `add-task.tsx` importing any onboarding code
- Step 3 does not auto-advance on resume when tasks already exist (previous-length comparison)
- Web banner dismisses on first task creation
