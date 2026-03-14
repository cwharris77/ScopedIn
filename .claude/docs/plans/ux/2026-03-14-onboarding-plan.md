# Onboarding Walkthrough Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an in-app coached walkthrough that gates new users through creating their first task, teaching the core loop (create → time → complete) without any screen-level component needing to know about onboarding state.

**Architecture:** A target registration system (`onboardingTargetRegistry`) decouples the overlay from the UI. Structural components wrap spotlight targets with `OnboardingTarget` (a dumb ref wrapper). `OnboardingOverlay` — mounted once at the root — measures registered targets via `measureInWindow` and renders a four-rect spotlight overlay (non-SVG) inside a `Modal`. `OnboardingContext` owns step state, persists to AsyncStorage, and auto-advances step 3 by watching `TasksContext` for a task count increase.

**Tech Stack:** React Native, `react-native-svg` (already in dep tree), AsyncStorage (`@react-native-async-storage/async-storage`), React Context, Jest + `@testing-library/react-native`

**Spec:** `.claude/docs/plans/ux/2026-03-14-onboarding-design.md`

---

## File Map

### New files

| File | Responsibility |
|------|---------------|
| `mobile/lib/onboardingTargetRegistry.ts` | Ref map + `whenReady` subscriber pattern |
| `mobile/constants/onboardingSteps.ts` | Ordered step definitions (id, copy, cta, position, isHardGated) |
| `mobile/contexts/OnboardingContext.tsx` | Step state, AsyncStorage persistence, TasksContext subscription for auto-advance |
| `mobile/components/onboarding/OnboardingTarget.tsx` | Pass-through View wrapper; registers ref on mount |
| `mobile/components/onboarding/OnboardingTooltip.tsx` | Tooltip bubble: copy, CTA button, optional Skip link |
| `mobile/components/onboarding/OnboardingOverlay.tsx` | Root Modal: four-rect spotlight + tooltip + touch passthrough Pressable |
| `mobile/components/onboarding/WelcomeOverlay.tsx` | Step 1 full-screen welcome modal |
| `mobile/components/onboarding/CompletionOverlay.tsx` | Step 7 celebration modal |
| `web/components/OnboardingBanner.tsx` | Web first-visit banner (localStorage-persisted) |
| `tests/unit/mobile/lib/onboardingTargetRegistry.test.ts` | Registry unit tests |
| `tests/unit/mobile/hooks/useOnboarding.test.ts` | OnboardingContext unit tests |

### Modified files

| File | Change |
|------|--------|
| `mobile/app/_layout.tsx` | Add `OnboardingProvider` + `OnboardingOverlay` inside `TaskTagsProvider` |
| `mobile/components/FloatingTabBar.tsx` | Wrap `AddTabButton` with `OnboardingTarget step="add-button"`, wrap analytics `TabButton` with `OnboardingTarget step="analytics-tab"` |
| `mobile/app/(screens)/add-task.tsx` | Wrap title `TextInput` `View` with `OnboardingTarget step="task-title-input"` |
| `mobile/components/TasksListView.tsx` | Wrap `FlatList` with `OnboardingTarget step="task-list"` |
| `mobile/components/TaskTimerFloatingBar.tsx` | Wrap outer `FloatingBar` with `OnboardingTarget step="timer-bar"` |
| `web/app/(app)/layout.tsx` | Import and render `OnboardingBanner` |

---

## Chunk 1: Foundation — Registry, Steps, Context

### Task 1: `onboardingTargetRegistry`

**Files:**
- Create: `mobile/lib/onboardingTargetRegistry.ts`
- Test: `tests/unit/mobile/lib/onboardingTargetRegistry.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/mobile/lib/onboardingTargetRegistry.test.ts
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';

const makeRef = (x = 0, y = 0, w = 100, h = 50) => ({
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
    cb(x, y, w, h),
});

beforeEach(() => {
  onboardingTargetRegistry.unregister('step-a');
  onboardingTargetRegistry.unregister('step-b');
});

afterEach(() => {
  jest.useRealTimers();
});

test('measure returns null when step not registered', async () => {
  expect(await onboardingTargetRegistry.measure('step-a')).toBeNull();
});

test('measure returns coords after register', async () => {
  onboardingTargetRegistry.register('step-a', makeRef(10, 20, 80, 40));
  expect(await onboardingTargetRegistry.measure('step-a')).toEqual({ x: 10, y: 20, width: 80, height: 40 });
});

test('measure returns null after unregister', async () => {
  onboardingTargetRegistry.register('step-a', makeRef());
  onboardingTargetRegistry.unregister('step-a');
  expect(await onboardingTargetRegistry.measure('step-a')).toBeNull();
});

test('whenReady resolves true immediately if already registered', async () => {
  onboardingTargetRegistry.register('step-a', makeRef());
  expect(await onboardingTargetRegistry.whenReady('step-a', 100)).toBe(true);
});

test('whenReady resolves true when registered before timeout', async () => {
  jest.useFakeTimers();
  const promise = onboardingTargetRegistry.whenReady('step-a', 1000);
  setTimeout(() => onboardingTargetRegistry.register('step-a', makeRef()), 200);
  jest.advanceTimersByTime(200);
  expect(await promise).toBe(true);
});

test('whenReady resolves false on timeout', async () => {
  jest.useFakeTimers();
  const promise = onboardingTargetRegistry.whenReady('step-a', 100);
  jest.advanceTimersByTime(200);
  expect(await promise).toBe(false);
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm run test:mobile -- --testPathPattern=onboardingTargetRegistry
```
Expected: 6 failures ("Cannot find module '@/lib/onboardingTargetRegistry'")

- [ ] **Step 3: Implement the registry**

```ts
// mobile/lib/onboardingTargetRegistry.ts
type MeasureInWindowFn = (cb: (x: number, y: number, w: number, h: number) => void) => void;
type TargetRef = { measureInWindow: MeasureInWindowFn };
type MeasureResult = { x: number; y: number; width: number; height: number };
type ReadyCallback = () => void;

const registry = new Map<string, TargetRef>();
const subscribers = new Map<string, Set<ReadyCallback>>();
// Per-step side effect callbacks (e.g. trigger navigation after cutout tap)
const actions = new Map<string, () => void>();

export const onboardingTargetRegistry = {
  register(step: string, ref: TargetRef): void {
    registry.set(step, ref);
    subscribers.get(step)?.forEach(cb => cb());
    subscribers.delete(step);
  },

  unregister(step: string): void {
    registry.delete(step);
  },

  /** Register a side effect to run when the step's spotlight cutout is tapped */
  registerAction(step: string, action: () => void): void {
    actions.set(step, action);
  },

  unregisterAction(step: string): void {
    actions.delete(step);
  },

  /** Called by OnboardingOverlay after advance() — runs any registered side effect */
  triggerAction(step: string): void {
    actions.get(step)?.();
  },

  measure(step: string): Promise<MeasureResult | null> {
    return new Promise(resolve => {
      const ref = registry.get(step);
      if (!ref) return resolve(null);
      ref.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
    });
  },

  whenReady(step: string, timeoutMs = 3000): Promise<boolean> {
    if (registry.has(step)) return Promise.resolve(true);
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        subscribers.get(step)?.delete(cb);
        resolve(false);
      }, timeoutMs);
      const cb = () => { clearTimeout(timer); resolve(true); };
      if (!subscribers.has(step)) subscribers.set(step, new Set());
      subscribers.get(step)!.add(cb);
    });
  },
};
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm run test:mobile -- --testPathPattern=onboardingTargetRegistry
```
Expected: 6 passing

- [ ] **Step 5: Commit**

```bash
git add mobile/lib/onboardingTargetRegistry.ts tests/unit/mobile/lib/onboardingTargetRegistry.test.ts
git commit -m "feat(onboarding): add target registry with whenReady subscriber pattern"
```

---

### Task 2: Step definitions

**Files:**
- Create: `mobile/constants/onboardingSteps.ts`

- [ ] **Step 1: Create step definitions**

```ts
// mobile/constants/onboardingSteps.ts
export type OnboardingStep = {
  id: string;
  copy: string;
  cta: string;
  tooltipPosition: 'above' | 'below';
  isHardGated: boolean;
};

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',           // step 0 — handled by WelcomeOverlay, no target needed
    copy: '',
    cta: '',
    tooltipPosition: 'below',
    isHardGated: true,
  },
  {
    id: 'add-button',        // step 1
    copy: 'Tap here to create your first task.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: true,
  },
  {
    id: 'task-title-input',  // step 2
    copy: 'Give your task a name, then save it.',
    cta: 'Got it',
    tooltipPosition: 'below',
    isHardGated: true,       // auto-advances when task saved; CTA hidden for this step
  },
  {
    id: 'task-list',         // step 3
    copy: 'Your task is here. Tap it to open.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'timer-bar',         // step 4
    copy: 'Use Start to begin timing your work. Pause when you stop. Complete when you\'re done.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'analytics-tab',     // step 5
    copy: 'Insights appear here as you log more tasks.',
    cta: 'Got it',
    tooltipPosition: 'above',
    isHardGated: false,
  },
  {
    id: 'complete',          // step 6 — handled by CompletionOverlay, no target needed
    copy: '',
    cta: '',
    tooltipPosition: 'below',
    isHardGated: false,
  },
];

// Total steps that use the overlay (excludes welcome/complete which have their own modals)
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;
```

- [ ] **Step 2: Commit**

```bash
git add mobile/constants/onboardingSteps.ts
git commit -m "feat(onboarding): add step definitions"
```

---

### Task 3: `OnboardingContext`

**Files:**
- Create: `mobile/contexts/OnboardingContext.tsx`
- Test: `tests/unit/mobile/hooks/useOnboarding.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/mobile/hooks/useOnboarding.test.ts
import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/contexts/TasksContext', () => ({
  useTasks: jest.fn(),
}));

import { useTasks } from '@/contexts/TasksContext';
import { OnboardingProvider, useOnboarding } from '@/contexts/OnboardingContext';
import type { Task } from '@shared/types';

const mockUseTasks = useTasks as jest.Mock;

function makeTask(id: string): Task {
  return { id, name: 'Task ' + id } as unknown as Task;
}

beforeEach(() => {
  jest.clearAllMocks();
  AsyncStorage.clear();
  mockUseTasks.mockReturnValue({ tasks: [] });
});

test('initial state: stepIndex 0, not complete', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(result.current.stepIndex).toBe(0);
  expect(result.current.isComplete).toBe(false);
});

test('advance increments stepIndex and persists to AsyncStorage', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.advance(); });
  expect(result.current.stepIndex).toBe(1);
  const stored = JSON.parse((await AsyncStorage.getItem('onboarding_v1'))!);
  expect(stored.stepIndex).toBe(1);
});

test('skip marks isComplete and persists', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.skip(); });
  expect(result.current.isComplete).toBe(true);
  const stored = JSON.parse((await AsyncStorage.getItem('onboarding_v1'))!);
  expect(stored.completed).toBe(true);
});

test('reset clears completion and stepIndex', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.skip(); });
  await act(async () => { result.current.reset(); });
  expect(result.current.isComplete).toBe(false);
  expect(result.current.stepIndex).toBe(0);
});

test('resumes from persisted stepIndex on mount', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 3, completed: false }));
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  // Wait for the useEffect to load from AsyncStorage
  await act(async () => {});
  expect(result.current.stepIndex).toBe(3);
});

test('restores complete state on mount', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 6, completed: true }));
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => {});
  expect(result.current.isComplete).toBe(true);
});

test('step 2 auto-advances when task count increases', async () => {
  mockUseTasks.mockReturnValue({ tasks: [] });
  const { result, rerender } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  // Advance to step 2 (task-title-input)
  await act(async () => { result.current.advance(); result.current.advance(); });
  expect(result.current.stepIndex).toBe(2);

  // Simulate task being created
  mockUseTasks.mockReturnValue({ tasks: [makeTask('t1')] });
  await act(async () => { rerender({}); });
  expect(result.current.stepIndex).toBe(3);
});

test('step 2 does NOT auto-advance on resume when tasks already exist', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 2, completed: false }));
  mockUseTasks.mockReturnValue({ tasks: [makeTask('t1')] });
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => {});
  // Should still be at step 2 — tasks existed before we mounted, not a new creation
  expect(result.current.stepIndex).toBe(2);
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm run test:mobile -- --testPathPattern=useOnboarding
```
Expected: 8 failures ("Cannot find module '@/contexts/OnboardingContext'")

- [ ] **Step 3: Implement `OnboardingContext`**

```tsx
// mobile/contexts/OnboardingContext.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTasks } from '@/contexts/TasksContext';
import { ONBOARDING_STEP_COUNT } from '@/constants/onboardingSteps';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'onboarding_v1';

type OnboardingContextValue = {
  stepIndex: number;
  advance: () => void;
  skip: () => void;
  reset: () => void;
  isComplete: boolean;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const { tasks } = useTasks();
  const prevTasksLengthRef = useRef<number | null>(null);

  // Load persisted state on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!raw) return;
      const { stepIndex: saved, completed } = JSON.parse(raw);
      if (completed) {
        setIsComplete(true);
      } else {
        setStepIndex(saved ?? 0);
      }
    });
  }, []);

  // Seed prevTasksLengthRef once after AsyncStorage loads (avoid spurious advance on resume)
  useEffect(() => {
    if (prevTasksLengthRef.current === null) {
      prevTasksLengthRef.current = tasks.length;
    }
  }, [tasks.length]);

  // Auto-advance step 2 (task-title-input) when a new task is created
  useEffect(() => {
    if (prevTasksLengthRef.current === null) return;
    if (stepIndex === 2 && tasks.length > prevTasksLengthRef.current) {
      advance();
    }
    prevTasksLengthRef.current = tasks.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // `advance` is intentionally omitted: it uses setStepIndex(prev => ...) and stable `persist`,
  // so a stale closure is safe — no render-time state is captured.
  }, [tasks.length, stepIndex]);

  const persist = useCallback((next: { stepIndex: number; completed: boolean }) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const advance = useCallback(() => {
    setStepIndex(prev => {
      const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
      const completed = next >= ONBOARDING_STEP_COUNT - 1;
      persist({ stepIndex: next, completed });
      if (completed) setIsComplete(true);
      return next;
    });
  }, [persist]);

  const skip = useCallback(() => {
    setIsComplete(true);
    persist({ stepIndex: ONBOARDING_STEP_COUNT, completed: true });
  }, [persist]);

  const reset = useCallback(() => {
    setIsComplete(false);
    setStepIndex(0);
    prevTasksLengthRef.current = null;
    persist({ stepIndex: 0, completed: false });
  }, [persist]);

  return (
    <OnboardingContext.Provider value={{ stepIndex, advance, skip, reset, isComplete }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used within OnboardingProvider');
  return ctx;
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm run test:mobile -- --testPathPattern=useOnboarding
```
Expected: 8 passing

- [ ] **Step 5: Commit**

```bash
git add mobile/contexts/OnboardingContext.tsx tests/unit/mobile/hooks/useOnboarding.test.ts
git commit -m "feat(onboarding): add OnboardingContext with AsyncStorage persistence and auto-advance"
```

---

### Task 4: `OnboardingTarget` wrapper

**Files:**
- Create: `mobile/components/onboarding/OnboardingTarget.tsx`

- [ ] **Step 1: Implement `OnboardingTarget`**

```tsx
// mobile/components/onboarding/OnboardingTarget.tsx
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import React, { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';

interface OnboardingTargetProps {
  step: string;
  children: React.ReactNode;
}

export function OnboardingTarget({ step, children }: OnboardingTargetProps) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    onboardingTargetRegistry.register(step, ref.current);
    return () => onboardingTargetRegistry.unregister(step);
  }, [step]);

  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}
```

Note: `collapsable={false}` is required on Android — without it, React Native may optimize the View away and `measureInWindow` will fail.

- [ ] **Step 2: Commit**

```bash
git add mobile/components/onboarding/OnboardingTarget.tsx
git commit -m "feat(onboarding): add OnboardingTarget ref wrapper"
```

---

## Chunk 2: Overlay Components

### Task 5: `WelcomeOverlay` (step 0)

**Files:**
- Create: `mobile/components/onboarding/WelcomeOverlay.tsx`

- [ ] **Step 1: Implement `WelcomeOverlay`**

```tsx
// mobile/components/onboarding/WelcomeOverlay.tsx
import { Colors } from '@/constants/colors';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { Pressable, StyleSheet, Text, View, Modal } from 'react-native';

export function WelcomeOverlay() {
  const { stepIndex, advance } = useOnboarding();

  if (stepIndex !== 0) return null;

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Welcome to ScopedIn</Text>
          <Text style={styles.body}>
            Let's get you set up. We'll walk you through creating your first task.
          </Text>
          <Pressable onPress={advance} style={styles.cta}>
            <Text style={styles.ctaText}>Let's get started</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  cta: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add mobile/components/onboarding/WelcomeOverlay.tsx
git commit -m "feat(onboarding): add WelcomeOverlay for step 0"
```

---

### Task 6: `CompletionOverlay` (step 6)

**Files:**
- Create: `mobile/components/onboarding/CompletionOverlay.tsx`

- [ ] **Step 1: Implement `CompletionOverlay`**

```tsx
// mobile/components/onboarding/CompletionOverlay.tsx
import { Colors } from '@/constants/colors';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import { Pressable, StyleSheet, Text, View, Modal } from 'react-native';

const COMPLETE_STEP_INDEX = ONBOARDING_STEPS.findIndex(s => s.id === 'complete');

export function CompletionOverlay() {
  const { stepIndex, skip } = useOnboarding();

  if (stepIndex !== COMPLETE_STEP_INDEX) return null;

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.emoji}>🎉</Text>
          <Text style={styles.title}>You're all set!</Text>
          <Text style={styles.body}>
            You've completed the tour. Start logging tasks and watch your insights grow.
          </Text>
          {/* Use skip() not advance() — advance() is clamped at last index and won't
              set isComplete. skip() is the only path that forces completion. */}
          <Pressable onPress={skip} style={styles.cta}>
            <Text style={styles.ctaText}>Start using ScopedIn</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  emoji: { fontSize: 40 },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  cta: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add mobile/components/onboarding/CompletionOverlay.tsx
git commit -m "feat(onboarding): add CompletionOverlay for step 6"
```

---

### Task 7: `OnboardingTooltip`

**Files:**
- Create: `mobile/components/onboarding/OnboardingTooltip.tsx`

- [ ] **Step 1: Implement `OnboardingTooltip`**

```tsx
// mobile/components/onboarding/OnboardingTooltip.tsx
import { Colors } from '@/constants/colors';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface OnboardingTooltipProps {
  copy: string;
  cta: string;
  isHardGated: boolean;
  // Absolute position of the tooltip bubble
  top: number;
  left: number;
  width: number;
  onCta: () => void;
  onSkip: () => void;
}

export function OnboardingTooltip({
  copy,
  cta,
  isHardGated,
  top,
  left,
  width,
  onCta,
  onSkip,
}: OnboardingTooltipProps) {
  return (
    <View style={[styles.container, { top, left, width }]}>
      <Text style={styles.copy}>{copy}</Text>
      <View style={styles.actions}>
        <Pressable onPress={onCta} style={styles.ctaButton}>
          <Text style={styles.ctaText}>{cta}</Text>
        </Pressable>
        {!isHardGated && (
          <Pressable onPress={onSkip} hitSlop={8}>
            <Text style={styles.skipText}>Skip tour</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  copy: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctaButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 14,
  },
  skipText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add mobile/components/onboarding/OnboardingTooltip.tsx
git commit -m "feat(onboarding): add OnboardingTooltip bubble"
```

---

### Task 8: `OnboardingOverlay` — four-rect spotlight overlay

**Files:**
- Create: `mobile/components/onboarding/OnboardingOverlay.tsx`

This is the main overlay. It handles:
- WelcomeOverlay (step 0) and CompletionOverlay (step 6) delegation
- Four-rect spotlight for steps 1–5
- Touch passthrough Pressable over the cutout for hard-gated steps
- Tooltip positioning above/below the target

- [ ] **Step 1: Implement `OnboardingOverlay`**

The spotlight is built from four semi-transparent `View` rectangles surrounding the cutout (top, bottom, left, right). This avoids react-native-svg mask compatibility concerns on Android New Architecture and is unconditionally reliable.

Render order inside the Modal (first = bottom, last = top):
1. Four dark rects (spotlight effect) — `pointerEvents="none"`
2. Backdrop absorber `View` — `pointerEvents="box-only"` (absorbs touches outside cutout for hard gates)
3. Cutout `Pressable` — positioned over the spotlight hole, on top of the absorber
4. `OnboardingTooltip` — topmost

```tsx
// mobile/components/onboarding/OnboardingOverlay.tsx
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { OnboardingTooltip } from './OnboardingTooltip';
import { WelcomeOverlay } from './WelcomeOverlay';
import { CompletionOverlay } from './CompletionOverlay';
import { useEffect, useState } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, View } from 'react-native';

const SCREEN = Dimensions.get('screen');
const OVERLAY_COLOR = 'rgba(0,0,0,0.75)';
const SPOTLIGHT_PADDING = 8;
const TOOLTIP_WIDTH = 260;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_ESTIMATED_HEIGHT = 130; // generous estimate; adjust if content grows

type TargetLayout = { x: number; y: number; width: number; height: number } | null;

export function OnboardingOverlay() {
  const { stepIndex, isComplete, advance, skip } = useOnboarding();
  const [targetLayout, setTargetLayout] = useState<TargetLayout>(null);

  const step = ONBOARDING_STEPS[stepIndex];
  const isWelcome = step?.id === 'welcome';
  const isCompletionStep = step?.id === 'complete';
  const hasTarget = step && !isWelcome && !isCompletionStep;

  // Measure target whenever step changes
  useEffect(() => {
    if (isComplete || !hasTarget) {
      setTargetLayout(null);
      return;
    }

    let cancelled = false;
    onboardingTargetRegistry.whenReady(step.id).then(ready => {
      if (cancelled) return;
      if (!ready) {
        advance(); // target never mounted — skip this step
        return;
      }
      onboardingTargetRegistry.measure(step.id).then(layout => {
        if (!cancelled) setTargetLayout(layout);
      });
    });

    return () => { cancelled = true; };
  }, [stepIndex, isComplete, hasTarget, step?.id, advance]);

  if (isComplete) return null;
  if (isWelcome) return <WelcomeOverlay />;
  if (isCompletionStep) return <CompletionOverlay />;
  if (!targetLayout) return null;

  const { x, y, width, height } = targetLayout;
  // Clamp to screen bounds so cutout Pressable never gets a negative left/top
  const spotX = Math.max(0, x - SPOTLIGHT_PADDING);
  const spotY = Math.max(0, y - SPOTLIGHT_PADDING);
  const spotW = width + (x - spotX) + SPOTLIGHT_PADDING;
  const spotH = height + (y - spotY) + SPOTLIGHT_PADDING;

  // Four rects surrounding the cutout
  const rects = {
    top:    { top: 0,            left: 0,           width: SCREEN.width,       height: spotY },
    bottom: { top: spotY + spotH, left: 0,          width: SCREEN.width,       height: SCREEN.height - spotY - spotH },
    left:   { top: spotY,        left: 0,           width: spotX,              height: spotH },
    right:  { top: spotY,        left: spotX + spotW, width: SCREEN.width - spotX - spotW, height: spotH },
  };

  // Position tooltip above or below, clamped to screen
  const tooltipLeft = Math.max(16, Math.min(x, SCREEN.width - TOOLTIP_WIDTH - 16));
  const tooltipTop =
    step.tooltipPosition === 'above'
      ? Math.max(8, spotY - TOOLTIP_MARGIN - TOOLTIP_ESTIMATED_HEIGHT)
      : spotY + spotH + TOOLTIP_MARGIN;

  const handleCutoutPress = () => {
    advance();
    onboardingTargetRegistry.triggerAction(step.id);
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      statusBarTranslucent
      onRequestClose={step.isHardGated ? undefined : skip}>

      {/* 1. Spotlight: four dark rects surrounding the cutout — no touch absorption */}
      {Object.entries(rects).map(([key, rect]) => (
        <View
          key={key}
          pointerEvents="none"
          style={[styles.overlayRect, { backgroundColor: OVERLAY_COLOR }, rect]}
        />
      ))}

      {/* 2. Backdrop touch absorber for hard-gated steps — renders below cutout Pressable */}
      {step.isHardGated && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-only" />
      )}

      {/* 3. Cutout Pressable — on top of absorber, only for hard-gated steps */}
      {step.isHardGated && (
        <Pressable
          onPress={handleCutoutPress}
          style={[styles.cutoutPressable, { left: spotX, top: spotY, width: spotW, height: spotH }]}
        />
      )}

      {/* 4. Tooltip — topmost */}
      <OnboardingTooltip
        copy={step.copy}
        cta={step.cta}
        isHardGated={step.isHardGated}
        top={tooltipTop}
        left={tooltipLeft}
        width={TOOLTIP_WIDTH}
        onCta={step.isHardGated ? handleCutoutPress : advance}
        onSkip={skip}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRect: {
    position: 'absolute',
  },
  cutoutPressable: {
    position: 'absolute',
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add mobile/components/onboarding/OnboardingOverlay.tsx
git commit -m "feat(onboarding): add OnboardingOverlay with 4-rect spotlight and touch passthrough"
```

---

## Chunk 3: Wire-Up

### Task 9: Wire `OnboardingProvider` and `OnboardingOverlay` into `_layout.tsx`

**Files:**
- Modify: `mobile/app/_layout.tsx`

- [ ] **Step 1: Add provider and overlay inside `TaskTagsProvider`**

In `mobile/app/_layout.tsx`, locate the `TaskTagsProvider` block (around line 215) and add `OnboardingProvider` + `OnboardingOverlay`:

```tsx
// Add to imports at top of _layout.tsx
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { OnboardingOverlay } from '@/components/onboarding/OnboardingOverlay';
```

Change:
```tsx
<TaskTagsProvider>
  <RootLayoutNav />
</TaskTagsProvider>
```

To:
```tsx
<TaskTagsProvider>
  <OnboardingProvider>
    <RootLayoutNav />
    <OnboardingOverlay />
  </OnboardingProvider>
</TaskTagsProvider>
```

- [ ] **Step 2: Start the dev server and verify no import errors**

```bash
npm run mobile:start
```
Expected: Metro bundler starts, no red-screen errors on launch.

- [ ] **Step 3: Commit**

```bash
git add mobile/app/_layout.tsx
git commit -m "feat(onboarding): wire OnboardingProvider and OnboardingOverlay into root layout"
```

---

### Task 10: Wrap `FloatingTabBar` targets (steps 1 and 5)

**Files:**
- Modify: `mobile/components/FloatingTabBar.tsx`

The overlay for step 1 (`add-button`) has a hard gate: when the user taps the spotlight cutout, `OnboardingOverlay` calls `advance()` then `triggerAction('add-button')`. `FloatingTabBar` registers the navigation side effect via `registerAction` so the router push happens automatically.

- [ ] **Step 1: Modify `FloatingTabBar.tsx`**

Add imports:
```tsx
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
```

Add a `useEffect` inside `FloatingTabBar` to register (and clean up) the navigation action for the add-button step:
```tsx
export function FloatingTabBar({ state, navigation, insets }: BottomTabBarProps) {
  const router = useRouter();
  const bottomPadding = Math.max(insets?.bottom ?? 0, FLOATING_TAB_BAR_BOTTOM);

  // Register the navigation side effect for the onboarding spotlight.
  // OnboardingOverlay calls triggerAction('add-button') after advance() — this runs the push.
  useEffect(() => {
    onboardingTargetRegistry.registerAction('add-button', () => {
      router.push('/(screens)/add-task');
    });
    return () => onboardingTargetRegistry.unregisterAction('add-button');
  }, [router]);

  return (
    <FloatingBar ...>
      {/* ... tab buttons ... */}
      <OnboardingTarget step="add-button">
        <AddTabButton onPress={() => router.push('/(screens)/add-task')} />
      </OnboardingTarget>
      <OnboardingTarget step="analytics-tab">
        <TabButton
          icon={TABS[2].icon}
          focused={state.index === 2}
          onPress={() => navigation.navigate(TABS[2].route)}
        />
      </OnboardingTarget>
      {/* ... */}
    </FloatingBar>
  );
}
```

Replace the existing `<AddTabButton onPress={() => router.push('/(screens)/add-task')} />` (line 65) with the wrapped version above. Wrap the analytics `TabButton` (line 66–69) with `OnboardingTarget step="analytics-tab"`. Keep `AddTabButton.onPress` unchanged — it still navigates normally when the overlay is not active.

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add mobile/components/FloatingTabBar.tsx
git commit -m "feat(onboarding): wrap add-button and analytics-tab in FloatingTabBar"
```

---

### Task 11: Wrap `add-task.tsx` title input (step 2)

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx`

- [ ] **Step 1: Wrap the title `TextInput` group**

Add import:
```tsx
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
```

Locate the title input group (around line 186–195):
```tsx
<View style={styles.inputGroup}>
  <Text style={styles.label}>TITLE</Text>
  <TextInput ... />
  ...
</View>
```

Wrap the `TextInput` element only — **do not** wrap the `styles.inputGroup` View, the `<Text style={styles.label}>TITLE</Text>` label, or the AI suggest `Pressable` row below it. Only the `<TextInput ... />` line gets the wrapper:
```tsx
<View style={styles.inputGroup}>
  <Text style={styles.label}>TITLE</Text>
  <OnboardingTarget step="task-title-input">
    <TextInput ... />
  </OnboardingTarget>
  {/* AI suggest row below remains unchanged */}
  <View style={{ marginTop: 12, ... }}>
    ...
  </View>
</View>
```

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add mobile/app/\(screens\)/add-task.tsx
git commit -m "feat(onboarding): wrap task title input as onboarding target"
```

---

### Task 12: Wrap `TasksListView` list container (step 3)

**Files:**
- Modify: `mobile/components/TasksListView.tsx`

- [ ] **Step 1: Wrap `FlatList` with `OnboardingTarget`**

Add import:
```tsx
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
```

Find the `FlatList` render (search for `<FlatList`) and wrap it:
```tsx
<OnboardingTarget step="task-list">
  <FlatList
    ...
  />
</OnboardingTarget>
```

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add mobile/components/TasksListView.tsx
git commit -m "feat(onboarding): wrap task list as onboarding target"
```

---

### Task 13: Wrap `TaskTimerFloatingBar` (step 4)

**Files:**
- Modify: `mobile/components/TaskTimerFloatingBar.tsx`

- [ ] **Step 1: Wrap outer `FloatingBar`**

Add import:
```tsx
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
```

Wrap the return value:
```tsx
return (
  <OnboardingTarget step="timer-bar">
    <FloatingBar ...>
      {/* existing content unchanged */}
    </FloatingBar>
  </OnboardingTarget>
);
```

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add mobile/components/TaskTimerFloatingBar.tsx
git commit -m "feat(onboarding): wrap timer bar as onboarding target"
```

---

## Chunk 4: Web Banner + Insights Threshold

### Task 14: Web `OnboardingBanner`

**Files:**
- Create: `web/components/OnboardingBanner.tsx`
- Modify: `web/app/(app)/layout.tsx`

- [ ] **Step 1: Verify auth providers are available in the web app layout tree**

`OnboardingBanner` calls `useTasks()` which requires `QueryProvider` and `AuthProvider`. Confirm `web/app/layout.tsx` (root) wraps both:

```bash
grep -n "QueryProvider\|AuthProvider" web/app/layout.tsx
```
Expected: both present. If either is missing, do not proceed — raise with the project maintainer.

- [ ] **Step 2: Implement `OnboardingBanner`**

```tsx
// web/components/OnboardingBanner.tsx
'use client';

import { useTasks } from '@shared/hooks/useTasks';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const STORAGE_KEY = 'onboarding_web_v1';

export function OnboardingBanner() {
  const [visible, setVisible] = useState(false);
  const { tasks } = useTasks();
  const prevLengthRef = useRef<number | null>(null);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return;
    setVisible(true);
  }, []);

  // Dismiss when first task is created
  useEffect(() => {
    if (prevLengthRef.current === null) {
      prevLengthRef.current = tasks.length;
      return;
    }
    if (tasks.length > prevLengthRef.current && visible) {
      dismiss();
    }
    prevLengthRef.current = tasks.length;
  }, [tasks.length, visible]);

  const dismiss = useCallback(() => {
    setVisible(false);
    localStorage.setItem(STORAGE_KEY, '1');
  }, []);

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-4 bg-primary/10 border border-primary/30 rounded-lg px-4 py-3 mx-4 mt-4 text-sm">
      <span className="text-foreground">
        Create a task to get started{' '}
        <Link href="/tasks" className="text-primary font-medium underline underline-offset-2">
          →
        </Link>
      </span>
      <button
        onClick={dismiss}
        className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
        aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Add to `web/app/(app)/layout.tsx`**

```tsx
import { OnboardingBanner } from '@/components/OnboardingBanner';
```

Add `<OnboardingBanner />` after the opening of the main content area, before the page children. Find the existing layout structure and insert it at the top of the content region.

- [ ] **Step 3: Run web typecheck**

```bash
npm run web:typecheck
```
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add web/components/OnboardingBanner.tsx web/app/\(app\)/layout.tsx
git commit -m "feat(onboarding): add web first-visit banner"
```

---

### Task 15: Remove AI insights threshold

- [ ] **Step 1: Find and remove any insights gate**

Check if there's still a task count gate on the Analytics screen:

```bash
grep -rn "5\|threshold\|insights.*gate\|gate.*insights\|tasks\.length" mobile/app/\(tabs\)/analytics.tsx 2>/dev/null || grep -rn "ANALYTICS_MIN\|MIN_TASKS\|minTasks" mobile/ --include="*.tsx" --include="*.ts"
```

If a gate exists (e.g. `tasks.length < 5` renders an empty state instead of insights), remove it. The Analytics tab should always render; `buildInsights()` returns minimal data when there's not enough history.

- [ ] **Step 2: Run typecheck + tests**

```bash
npm run mobile:typecheck && npm run test:mobile
```
Expected: no errors, no regressions

- [ ] **Step 3: Commit (only if changes were made)**

```bash
git add -p
git commit -m "feat(onboarding): remove AI insights task count gate"
```

---

## Final Verification

- [ ] **Full type check**

```bash
npm run mobile:typecheck && npm run web:typecheck
```
Expected: zero errors on both

- [ ] **Full test run**

```bash
npm test
```
Expected: all existing tests pass + new onboarding tests pass

- [ ] **Manual smoke test checklist**
  - Fresh install (or clear AsyncStorage): WelcomeOverlay appears on launch
  - Tapping the add-button spotlight navigates to add-task and shows step 2 tooltip on title field
  - Saving a task auto-advances to step 3 (task list spotlight)
  - Steps 3–5 show tooltips with "Skip tour" link
  - Skipping completes onboarding; overlay never shows again on relaunch
  - Web: banner shows on first load, dismisses on task creation
