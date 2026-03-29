# Plan: Collapsible export + morning time picker (no Alert)

> **For Claude:** Implement as one ticket or two (export vs notifications); shared patterns below.

## Goals

1. **Export panel** — Present “Export your data” as a **collapsible section**, **collapsed by default**, on web and mobile wherever the full export UI appears today. Reduces vertical noise on Insights and Settings.
2. **Morning kickoff time** — Replace the **`Alert.alert` preset list** for choosing reminder time with a **native-style time picker** that allows **any hour and minute** (within the same 24h day). Keep existing scheduling (`scheduleMorningReminder(hour, minute)` in [`mobile/notifications/morningReminder.ts`](../../../../mobile/notifications/morningReminder.ts)) and persistence ([`useNotificationsEnabled`](../../../../mobile/hooks/useNotificationsEnabled.ts) / `setMorningTime`).

## Non-goals

- Changing notification copy, channels, or daily trigger semantics.
- Web morning reminders (scheduling is no-op on `Platform.OS === 'web'` today — unchanged).
- Due-date or idle nudge pickers (only morning kickoff time UI).

---

## Current state

**Export**

| Surface | File | Behavior |
|---------|------|----------|
| Web — Insights | [`web/components/AnalyticsContent.tsx`](../../../../web/components/AnalyticsContent.tsx) | `<ExportTasksPanel />` always expanded |
| Web — Settings | [`web/components/SettingsContent.tsx`](../../../../web/components/SettingsContent.tsx) | Same |
| Mobile — Analytics | [`mobile/app/(tabs)/analytics.tsx`](../../../../mobile/app/(tabs)/analytics.tsx) | Same |
| Mobile — Settings | [`mobile/app/(tabs)/settings.tsx`](../../../../mobile/app/(tabs)/settings.tsx) | Same |

Panels: [`web/components/ExportTasksPanel.tsx`](../../../../web/components/ExportTasksPanel.tsx), [`mobile/components/ExportTasksPanel.tsx`](../../../../mobile/components/ExportTasksPanel.tsx) — each includes its own title (“Export Your Data”) and description inside a card.

**Collapsible precedent (web):** [`web/components/CollapsibleAllTimeStats.tsx`](../../../../web/components/CollapsibleAllTimeStats.tsx) — header row + chevron, `useState` for expanded (defaults **open** there; export should default **closed**).

**Morning kickoff**

- Presets: [`MORNING_REMINDER_TIMES`](../../../../mobile/notifications/morningReminder.ts) in `morningReminder.ts` (labels + hour/minute).
- Picker UI: [`handleMorningTimePicker`](../../../../mobile/app/(tabs)/settings.tsx) uses `Alert.alert` with one button per preset.
- Backend: `scheduleMorningReminder` / `cancelMorningReminder` already take arbitrary `hour` and `minute`; `DEFAULT_MORNING_HOUR` / `DEFAULT_MORNING_MINUTE` exist.

---

## Part A — Collapsible export

### Behavior

- **Default:** `expanded === false` (collapsed).
- **Header (collapsed):** Clear label, e.g. “Export your data”, optional one-line hint (“CSV or JSON · pick date range”) — match [`scopedin-brand-guidelines`](../../../../.agents/skills/scopedin-brand-guidelines/SKILL.md) spacing/typography.
- **Header (expanded):** Same row; chevron indicates state (same pattern as `CollapsibleAllTimeStats`: [`ChevronDown` / `ChevronUp`](../../../../web/components/CollapsibleAllTimeStats.tsx) on web).
- **Expanded body:** Existing export form unchanged functionally.

### Implementation approach

**Web**

1. Add `CollapsibleExportTasksPanel` (or `ExportTasksSection`) in `web/components/`:
   - Client component; `useState(false)` for expanded.
   - Outer container: `rounded-xl bg-background-secondary overflow-hidden` (align with `CollapsibleAllTimeStats`).
   - Header: `<button type="button">` with full width, keyboard-accessible, `aria-expanded`.
2. **Avoid duplicate titles:** Either:
   - Add optional props to `ExportTasksPanel`: `showHeader?: boolean` (default `true`); when `false`, omit `<h2>` + lead paragraph (header lives in collapsible), or
   - Extract a shared inner fragment used by both standalone and collapsible modes.
3. Replace usages:
   - `AnalyticsContent` and `SettingsContent`: `<CollapsibleExportTasksPanel />` (or wrapper that passes `showHeader={false}` into `ExportTasksPanel`).

**Mobile**

1. Mirror pattern: `CollapsibleExportTasksPanel` in `mobile/components/` (or wrap `ExportTasksPanel` with `Pressable` header row + `Ionicons` chevron, `View` body when expanded).
2. Optional `showHeader` on `ExportTasksPanel` to hide duplicate `Text` heading + description when the collapsible supplies the summary line.
3. Replace usages in [`analytics.tsx`](../../../../mobile/app/(tabs)/analytics.tsx) and [`settings.tsx`](../../../../mobile/app/(tabs)/settings.tsx).

### Tests

- **Web:** Optional component test (e.g. Vitest + RTL): collapsed → body not in DOM or `hidden`; click header → form visible; `aria-expanded` toggles.
- **Mobile:** Jest + RTL if you already test similar screens; otherwise manual QA.

### Acceptance — Part A

- [ ] Insights + Settings (web): export collapses by default; expanding shows full export UI.
- [ ] Analytics + Settings (mobile): same.
- [ ] No duplicate “Export Your Data” headings when collapsed.
- [ ] `npm run fix-all` and `npm test` pass; `npm run web:build` and `npm run mobile:typecheck` if touched.

---

## Part B — Morning time: native picker, arbitrary time

### Behavior

- Tapping the time row (when morning kickoff is enabled) opens a **time picker**, not `Alert.alert`.
- User selects **any** time; on confirm, call existing `setMorningTime(hour, minute)` (already async + persists + reschedules).
- Display continues to use `formatMorningTime` from [`morningReminder.ts`](../../../../mobile/notifications/morningReminder.ts).

### Implementation approach

1. **Dependency:** Add **`@react-native-community/datetimepicker`** (Expo-compatible; use `expo install` to match SDK). This is the standard path for `mode="time"` on iOS and Android.

2. **Flow:**
   - **iOS:** Often inline `DateTimePicker` in a modal or bottom sheet; `onChange` updates local state; “Done” commits `setMorningTime`.
   - **Android:** Typically `DateTimePicker` opens the system dialog (`display="default"` or `spinner` per Material); `onChange` fires with `event.type === 'set'` or `dismissed` — handle per [RN docs](https://github.com/react-native-datetimepicker/datetimepicker).

3. **Mapping:** `Date` from picker → `getHours()` / `getMinutes()` → `setMorningTime(hour, minute)`.

4. **Cleanup:** Remove `handleMorningTimePicker`’s `Alert.alert` and the `MORNING_REMINDER_TIMES` mapping from **settings UI** only ([`settings.tsx`](../../../../mobile/app/(tabs)/settings.tsx)). Optionally keep `MORNING_REMINDER_TIMES` exported for tests/docs or delete if unused.

5. **Edge cases:** Respect 24h vs 12h display per locale (picker handles); ensure test notification button (`triggerMorningTest`) still works.

### Tests

- Unit: optional hook test for “given hour/minute, `setMorningTime` called” if you extract a small `MorningTimePicker` component.
- Manual: device QA on iOS + Android.

### Acceptance — Part B

- [ ] No `Alert.alert` for morning time selection on [`settings.tsx`](../../../../mobile/app/(tabs)/settings.tsx).
- [ ] User can pick times **not** in the old preset list (e.g. 7:17 AM).
- [ ] Persisted time survives app restart; scheduled notification still fires at chosen time (smoke test).
- [ ] `npm run fix-all`, `npm test`, `npm run mobile:typecheck` pass.

---

## Skill checkpoints

- UI: [`scopedin-brand-guidelines`](../../../../.agents/skills/scopedin-brand-guidelines/SKILL.md) (web + mobile).
- Mobile lists/layout: [`vercel-react-native-skills`](../../../../.agents/skills/vercel-react-native-skills/SKILL.md) if refactoring large lists.

---

## Order of work

1. Part A (export collapsible) — independent, safe to ship first.
2. Part B (morning picker) — mobile-only; ship after Part A or in parallel on a separate branch.

---

## Open questions

- **Analytics default:** Should Insights **expand** export the first time only (localStorage / AsyncStorage) — out of scope unless product asks; plan assumes always default collapsed.
- **Settings:** Same as Insights.
