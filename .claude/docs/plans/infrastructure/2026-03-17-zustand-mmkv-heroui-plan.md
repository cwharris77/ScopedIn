# Zustand + MMKV + HeroUI Adoption Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Zustand with MMKV persistence for faster, simpler state management; optionally adopt HeroUI Native components where they replace custom implementations and align with future UI work.

**Architecture:** Phase 1 introduces Zustand + MMKV as the persistence layer, migrating AsyncStorage usages incrementally. Phase 2 (optional) adds Uniwind + Tailwind v4 + HeroUI Native for component upgrades.

**Tech Stack:** zustand, react-native-mmkv, zustand persist middleware; (Phase 2) uniwind, tailwindcss v4, heroui-native.

**Depends on:** None. Phase 1 is independent. Phase 2 depends on Phase 1 completion.

---

## Executive Summary

| Phase | Scope | Effort | Value |
|-------|-------|--------|-------|
| **Phase 1** | Zustand + MMKV | 1–2 days | Faster persistence, simpler state, foundation for future |
| **Phase 2** | Uniwind + HeroUI | 2–3 days | Component library, less custom UI code, future-proof styling |
| **Phase 2b** | @expo/ui (native) | 0.5–1 day POC | Native Material 3 / SwiftUI, no styling migration |

**HeroUI component mapping** (see Phase 2 section):
- Dropdown → HeroUI Select or Menu
- TaskCardActions → HeroUI Button
- ForceUpdateModal, CompletionNotesSheet → HeroUI Dialog, BottomSheet
- RecurrencePicker, TagChipPicker → HeroUI Select, TagGroup
- Onboarding modals (future) → HeroUI Dialog, Button
- Phase 2 themes, stat cards → HeroUI Card, Surface

---

## Phase 1: Zustand + MMKV

### Why This Helps

1. **MMKV is 30–100× faster than AsyncStorage** — synchronous reads/writes, no UI blocking.
2. **Zustand simplifies state** — no provider nesting, selectors avoid re-renders, persist middleware is built-in.
3. **Future-proof** — Onboarding (AsyncStorage), ThemeContext (Phase 2), widget state, sync service all benefit.
4. **Offline-first** — sync service uses AsyncStorage for `last_synced_at`; MMKV will speed that up.

### File Map

| File | Change |
|------|--------|
| `mobile/package.json` | Add zustand, react-native-mmkv |
| `mobile/lib/storage.ts` | MMKV wrapper + Zustand StateStorage adapter |
| `mobile/stores/useAppStore.ts` | Optional: app-level UI state (theme, onboarding) — can defer |
| `mobile/widgets/widgetState.ts` | Replace AsyncStorage with MMKV |
| `mobile/hooks/useNotificationsEnabled.ts` | Replace AsyncStorage with MMKV |
| `mobile/services/sync/service.ts` | Replace AsyncStorage with MMKV for last_synced_at |

**Deferred:** AuthContext and TasksContext stay as-is for Phase 1. Auth uses Supabase session storage; TasksContext is tightly coupled to TanStack Query. Zustand can later hold UI-only state (expanded IDs, filters) if desired.

---

### Task 1: Install zustand and react-native-mmkv

**Files:**
- Modify: `mobile/package.json`

- [ ] **Step 1: Install**

```bash
cd mobile && npx expo install react-native-mmkv && npm install zustand
```

- [ ] **Step 2: Verify**

```bash
grep -E "zustand|react-native-mmkv" mobile/package.json
```
Expected: both packages present.

- [ ] **Step 3: Run prebuild (if using dev client)**

```bash
cd mobile && npx expo prebuild --clean
```
MMKV has native code; prebuild may be needed. If using Expo Go, check compatibility — MMKV works with dev builds.

- [ ] **Step 4: Commit**

```bash
git add mobile/package.json package-lock.json
git commit -m "chore(mobile): add zustand and react-native-mmkv"
```

---

### Task 2: Create MMKV storage adapter

**Files:**
- Create: `mobile/lib/storage.ts`

- [ ] **Step 1: Create storage module**

```ts
// mobile/lib/storage.ts
import { MMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

const mmkv = new MMKV({ id: 'scopedin-storage' });

/** Synchronous key-value storage for Zustand persist middleware */
export const mmkvStorage: StateStorage = {
  getItem: (name: string) => mmkv.getString(name) ?? null,
  setItem: (name: string, value: string) => mmkv.set(name, value),
  removeItem: (name: string) => mmkv.delete(name),
};

/** Direct MMKV instance for non-Zustand usage (widget state, sync, etc.) */
export { mmkv };
```

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/lib/storage.ts
git commit -m "feat(mobile): add MMKV storage adapter for Zustand"
```

---

### Task 3: Migrate widget state to MMKV

**Files:**
- Modify: `mobile/widgets/widgetState.ts`

- [ ] **Step 1: Replace AsyncStorage with MMKV**

```ts
// mobile/widgets/widgetState.ts
import { mmkv } from '@/lib/storage';

const WIDGET_STATE_KEY = '@scopedin/widget_task_state';
const WIDGET_NEXT_TASK_KEY = '@scopedin/widget_next_task';

export type WidgetTaskState = { ... } | null;  // unchanged
export type WidgetNextTaskState = { ... } | null;  // unchanged

export function getWidgetTaskState(): WidgetTaskState {
  try {
    const raw = mmkv.getString(WIDGET_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetTaskState;
  } catch {
    return null;
  }
}

export function setWidgetTaskState(state: WidgetTaskState): void {
  try {
    if (state === null) {
      mmkv.delete(WIDGET_STATE_KEY);
    } else {
      mmkv.set(WIDGET_STATE_KEY, JSON.stringify(state));
    }
  } catch (e) {
    console.warn('Failed to persist widget state:', e);
  }
}

// Same pattern for getWidgetNextTaskState / setWidgetNextTaskState
```

**Note:** Change from async to sync. Callers:
- `taskWidgetTaskHandler` — `getWidgetNextTaskState()` becomes sync; remove `await`.
- `useWidgetTaskSync` — `getWidgetNextTaskState()` and `setWidgetNextTaskState()` become sync; remove `.then()`.
- `notifications/setup.ts` — `getWidgetNextTaskState()` becomes sync; remove `await`.

`getWidgetTaskState`/`setWidgetTaskState` exist but are currently unused (widget uses only nextTask); migrate them for consistency.

- [ ] **Step 2: Update callers**

In `mobile/hooks/useWidgetTaskSync.tsx` and `mobile/widgets/taskWidgetTaskHandler.tsx`, remove `await` from `getWidgetTaskState`, `setWidgetTaskState`, `getWidgetNextTaskState`, `setWidgetNextTaskState` — they are now sync.

- [ ] **Step 3: Run typecheck and tests**

```bash
npm run mobile:typecheck && npm test
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add mobile/widgets/widgetState.ts mobile/hooks/useWidgetTaskSync.tsx mobile/widgets/taskWidgetTaskHandler.tsx
git commit -m "feat(mobile): migrate widget state from AsyncStorage to MMKV"
```

---

### Task 4: Migrate useNotificationsEnabled to MMKV

**Files:**
- Modify: `mobile/hooks/useNotificationsEnabled.ts`

- [ ] **Step 1: Replace AsyncStorage with MMKV**

Use `mmkv` from `@/lib/storage`. Change `getItem`/`setItem` to sync `mmkv.getString`/`mmkv.set`. Update the hook to use sync reads (no async state loading) — MMKV is sync, so initial value can be read immediately.

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```

- [ ] **Step 3: Commit**

```bash
git add mobile/hooks/useNotificationsEnabled.ts
git commit -m "feat(mobile): migrate notification preferences to MMKV"
```

---

### Task 5: Migrate sync service to MMKV

**Files:**
- Modify: `mobile/services/sync/service.ts`

- [ ] **Step 1: Replace AsyncStorage with MMKV for last_synced_at**

Use `mmkv` from `@/lib/storage`. Change `LAST_SYNCED_KEY` reads/writes to sync MMKV calls. The sync service functions will become sync for storage ops (the rest stays async).

- [ ] **Step 2: Run typecheck**

```bash
npm run mobile:typecheck
```

- [ ] **Step 3: Commit**

```bash
git add mobile/services/sync/service.ts
git commit -m "feat(mobile): migrate sync service last_synced_at to MMKV"
```

---

### Task 6: Remove AsyncStorage dependency (optional)

**Files:**
- Modify: `mobile/package.json`

- [ ] **Step 1: Remove AsyncStorage if unused**

```bash
grep -r "AsyncStorage\|async-storage" mobile --include="*.ts" --include="*.tsx" | grep -v node_modules
```
If no matches (or only in skills/docs), remove `@react-native-async-storage/async-storage` from `mobile/package.json`.

**Note:** Onboarding plan uses AsyncStorage. When implementing onboarding, use MMKV instead — add `OnboardingContext` to read/write via `mmkv` or a Zustand store with `mmkvStorage` persist.

- [ ] **Step 2: Commit (if removed)**

```bash
git add mobile/package.json package-lock.json
git commit -m "chore(mobile): remove AsyncStorage in favor of MMKV"
```

---

### Phase 1 Verification

- [ ] **Full typecheck**

```bash
npm run mobile:typecheck
```

- [ ] **Full test run**

```bash
npm test
```

- [ ] **Manual smoke test**
  - Start a task → widget shows running state
  - Complete task → widget shows next task or idle
  - Notification preferences persist across restart
  - Sync service runs (if offline-first is active)

---

## Phase 2: Uniwind + HeroUI Native (Optional)

**Prerequisite:** Phase 1 complete. Uniwind requires Tailwind v4; HeroUI Native requires Uniwind.

### HeroUI Component Mapping

| Current Component | HeroUI Replacement | Notes |
|------------------|-------------------|-------|
| `Dropdown.tsx` | Select or Menu | HeroUI Menu/Select for option lists |
| `TaskCardActions.tsx` | Button | Primary + outlined button variants |
| `ForceUpdateModal.tsx` | Dialog | Modal with title, body, CTA |
| `CompletionNotesSheet.tsx` | BottomSheet + Input, Checkbox | BottomSheet for sheet; form controls |
| `RecurrencePicker.tsx` | Select | Dropdown for recurrence options |
| `TagChipPicker.tsx` | TagGroup, Chip | Multi-select chips |
| `Loading.tsx` | Spinner | Loading indicator |
| `ErrorView.tsx` | Alert | Error state display |
| `SegmentPicker.tsx` | Tabs or custom | HeroUI Tabs for segment-style; may keep custom |
| `PriorityPicker.tsx` | RadioGroup or custom | May keep custom for sliding indicator |
| `DatePicker.tsx` | Keep react-native-ui-datepicker | Or evaluate HeroUI date input |

### Future Plans — HeroUI Impact

| Plan | HeroUI Components That Help |
|------|----------------------------|
| **Onboarding** (2026-03-14) | Dialog (WelcomeOverlay, CompletionOverlay), Button (CTAs), OnboardingTooltip can use HeroUI patterns |
| **Time estimation picker** (2026-03-07) | Modal/Dialog for DurationPicker trigger; Button for Done |
| **Recurrence redesign** (2026-03-06) | Select for options; RadioGroup for interval type |
| **Widget redesign** (2026-03-06) | N/A — Android widget uses FlexWidget (native) |
| **Phase 2 Pro features** (2026-03-15) | Card, Surface for stat cards; Theme picker with Switch, Chip; Select for export format |

### Phase 2 Tasks (High-Level)

1. **Migrate to Uniwind + Tailwind v4**
   - Add uniwind, tailwindcss v4
   - Create `global.css` with `@import 'tailwindcss'; @import 'uniwind';`
   - Update `metro.config.js` with `withUniwindConfig` (outermost wrapper)
   - Migrate `global.css` from NativeWind to Uniwind format
   - Add `@source` for shared/monorepo if needed

2. **Install HeroUI Native**
   - `npm install heroui-native` (or equivalent)
   - Configure HeroUI provider in root layout

3. **Replace components incrementally**
   - Start with ForceUpdateModal → Dialog (low risk)
   - Then Dropdown → Select
   - Then TaskCardActions → Button
   - Then CompletionNotesSheet → BottomSheet + form components
   - Then RecurrencePicker, TagChipPicker, Loading, ErrorView

4. **Onboarding implementation**
   - When implementing onboarding plan, use MMKV (or Zustand + MMKV persist) for step state instead of AsyncStorage
   - Use HeroUI Dialog for WelcomeOverlay, CompletionOverlay
   - Use HeroUI Button for CTAs

---

## Phase 2b: @expo/ui — Native Jetpack Compose & SwiftUI (Optional)

**Source:** `.claude/docs/research/expo-sdk55-jetpack-compose-swiftui.md`

### What It Is

Expo SDK 55 ships **@expo/ui** — real native UI components:
- **Android:** Jetpack Compose (Material Design 3)
- **iOS:** SwiftUI
- Same React API, platform-specific native rendering (not a JS approximation)

ScopedIn is already compatible: Expo SDK 55, `expo-dev-client` (required; Expo Go not supported).

### Feasibility: ✅ Yes

| Factor | Status |
|--------|--------|
| Expo SDK 55 | ✅ Already on it |
| Dev builds | ✅ Uses expo-dev-client |
| Jetpack Compose | Beta in SDK 55 |
| SwiftUI | Available since SDK 54 |

### Usefulness: ⚠️ Situational

**Pros:**
- Native Material 3 ripple, touch feedback, accessibility on Android
- Native SwiftUI on iOS
- **No Uniwind/Tailwind migration** — uses modifiers or `colors` prop
- Lower friction than HeroUI for buttons/actions
- Mixed trees supported — Host can wrap RN children, RN can wrap Host

**Cons:**
- Platform-specific files (`.android.tsx`, `.ios.tsx`) — 2× maintenance
- Beta API — expect changes before stable (mid-2026)
- **No web** — RN fallback needed for web
- **No Tailwind** — Compose/SwiftUI use modifiers, not `className`

### @expo/ui vs HeroUI

| | @expo/ui | HeroUI Native |
|---|----------|---------------|
| Rendering | Native (Compose/SwiftUI) | JS (React Native) |
| Styling | Modifiers, `colors` prop | Tailwind/Uniwind |
| Prerequisite | None | Uniwind + Tailwind v4 |
| Platform parity | .android.tsx + .ios.tsx | Single file |
| Web | No (RN fallback) | Yes |
| Best for | High-touch buttons, FAB | Forms, modals, full component set |

### ScopedIn Integration Targets (from research)

| Component | @expo/ui Replacement | Effort |
|-----------|----------------------|--------|
| TaskCardActions | Compose `Button` / `OutlinedButton` (Android) | Low — POC candidate |
| FloatingTabBar add button | `FloatingActionButton` (if available) or `Button` | Low |
| Add/Edit task forms | `Button`, `FilledTonalButton`, `TextField` | Medium |
| ForceUpdateModal, CompletionNotesSheet | Check for Dialog/Modal in @expo/ui | TBD |

### Implementation Strategy (from research)

**Phase 1: POC (0.5–1 day)**
1. `npx expo install @expo/ui`
2. Create `TaskCardActions.android.tsx` using Compose `Button` / `OutlinedButton`
3. Keep `TaskCardActions.tsx` (or `.ios.tsx`) as RN fallback for iOS
4. Verify on Android dev build

**Phase 2: Expand (if POC succeeds)**
- Task forms: primary/secondary buttons
- FloatingTabBar add button (if FAB exists)
- Other high-touch surfaces

**Phase 3: SwiftUI (iOS)**
- Add `TaskCardActions.ios.tsx` with SwiftUI equivalents

### When to Choose @expo/ui vs HeroUI

| Choose @expo/ui when… | Choose HeroUI when… |
|----------------------|---------------------|
| You want native Material 3 / SwiftUI feel | You want one codebase, Tailwind styling |
| You don't want to migrate to Uniwind | You're already migrating to Tailwind v4 |
| You're okay with platform-specific files | You want web support |
| You need only buttons/actions | You need forms, modals, selects, etc. |

### Recommendation for @expo/ui

**Feasible and useful for a focused POC.** Try it on TaskCardActions (Android) first — low risk, high signal. If it feels good, expand to forms and FAB. If platform-specific maintenance is a burden, stick with HeroUI or custom RN components.

**Can run in parallel with HeroUI:** Use @expo/ui for TaskCardActions + FAB (native polish); use HeroUI for forms, modals, selects (richer component set, Tailwind).

---

## Recommendation

**Do Phase 1 now.** Zustand + MMKV delivers immediate value with low risk. It simplifies persistence, speeds up storage, and sets up onboarding, themes, and future features.

**For UI upgrades, choose based on goals:**

| Goal | Path |
|------|------|
| **Native Material 3 / SwiftUI feel, no styling migration** | Phase 2b: @expo/ui POC on TaskCardActions (0.5–1 day) |
| **Full component library, Tailwind v4, forms/modals** | Phase 2: Uniwind + HeroUI (2–3 days) |
| **Both** | @expo/ui for buttons/FAB; HeroUI for forms, modals, selects |

**Defer Phase 2** until you need it. Trigger when:
- You start onboarding implementation (HeroUI Dialog/Button will help), or
- You start Phase 2 Pro features (themes, stat cards), or
- You want to reduce custom component maintenance.

**Try Phase 2b** when you want native polish on high-touch surfaces without a full styling migration.

---

## References

- [Expo SDK 55 Jetpack Compose / SwiftUI research](.claude/docs/research/expo-sdk55-jetpack-compose-swiftui.md)
- [Zustand + MMKV](https://github.com/mrousavy/react-native-mmkv/blob/main/docs/WRAPPER_ZUSTAND_PERSIST_MIDDLEWARE.md)
- [Uniwind Quickstart](https://docs.uniwind.dev/quickstart)
- [HeroUI Native Components](https://v3.heroui.com/docs/native/components)
- [Proposed stack feasibility](.claude/docs/research/proposed-mobile-stack-feasibility.md)
- Onboarding plan: `.claude/docs/plans/ux/2026-03-14-onboarding-plan.md` — **not pursuing (2026-03-25)**; MMKV/Zustand notes in this doc still apply to other features
- Phase 2 Pro features: `.claude/docs/plans/monetization/2026-03-15-phase2-pro-features.md`
