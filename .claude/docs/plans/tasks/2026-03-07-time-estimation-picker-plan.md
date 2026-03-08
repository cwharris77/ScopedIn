# Time Estimation Inputs: Picker Research and Implementation Plan

> **For Claude:** Research-backed plan to replace manual number typing with scroll-wheel (mobile) and stepper controls (web).

## Current State

**Mobile** ([add-task.tsx](../../mobile/app/(screens)/add-task.tsx), [edit-task.tsx](../../mobile/app/(screens)/edit-task.tsx)):

- Three `TextInput` fields with `keyboardType="number-pad"` for HRS : MINS : SECS
- Users must tap and type each value manually
- Same pattern in [Timer.tsx](../../mobile/components/Timer.tsx) for estimated minutes

**Web** ([TaskFormFields.tsx](../../web/components/TaskFormFields.tsx)):

- Three `input` fields with `inputMode="numeric"` for Hours, Minutes, Seconds
- Same manual typing UX

**Data model:** `estimated_minutes` (integer). Seconds round to nearest minute via [formStringsToEstimatedMinutes](../../shared/validation/taskForm.ts).

---

## Platform Research Summary

### iOS

- **Native UIDatePicker countdown mode** — hours + minutes scroll wheel, built-in. Exposed via `@react-native-community/datetimepicker` with `mode="countdown"` (iOS only; has a known first-change bug).
- **@react-native-picker/picker** — wheel for arbitrary values; would need 3 columns (H, M, S).
- **react-native-timer-picker** — purpose-built duration picker, iOS-style wheel, haptics, H:M:S, 11.9K weekly downloads, Expo-compatible.

### Android

- **Native NumberPicker** — scroll wheel, Material Design.
- **react-native-timer-picker** — supports Android with wheel-style UI.
- **react-native-wheel-scrollview-picker** — pure JS, no native deps; less polished than native.
- **@react-native-picker/picker** — on Android uses dialog/dropdown, not inline wheel.

### Web

- No native duration picker.
- **Stepper pattern** — +/- buttons flanking number input; WAI-ARIA spinbutton; arrow keys for increment/decrement.
- **html-duration-picker.js** — transforms input to duration picker; adds dependency.
- **Custom scroll wheel** — possible but heavier; less common on desktop.

---

## Recommended Approach

### Mobile: react-native-timer-picker

| Factor         | Assessment                             |
| -------------- | -------------------------------------- |
| Purpose-built  | Duration (H:M:S), not clock time       |
| Cross-platform | iOS + Android with wheel-style UI     |
| Expo           | Compatible                             |
| Maintenance    | 11.9K weekly downloads, active        |
| UX             | Scroll wheel, haptics, modal or inline |

**Implementation:** Add `DurationPicker` component that wraps `TimerPickerModal` (or inline `TimerPicker`). Trigger: tap a summary row (e.g. "1h 30m") to open modal; Done commits value. Map picker output to `formStringsToEstimatedMinutes` and back.

**Styling:** Library supports custom styles; align with [ScopedIn brand guidelines](../../.agents/skills/scopedin-brand-guidelines/SKILL.md) (primary `#087f8c`, dark background).

### Web: Stepper Buttons

| Factor        | Assessment                               |
| ------------- | ---------------------------------------- |
| Familiar      | Common pattern (e.g. quantity selectors) |
| Accessibility | WAI-ARIA spinbutton, keyboard support    |
| No new deps   | Build with existing stack                |
| Consistency   | Keeps current H:M:S layout               |

**Implementation:** Add +/- buttons beside each Hours, Minutes, Seconds input. Support:

- Click: increment/decrement by 1 (or 5 for minutes)
- Arrow Up/Down: same
- Keep direct typing for power users

---

## Architecture

```mermaid
flowchart TB
    subgraph Mobile
        AddTask[add-task.tsx]
        EditTask[edit-task.tsx]
        DP[DurationPicker]
        AddTask --> DP
        EditTask --> DP
        DP --> RNTimer[react-native-timer-picker]
    end

    subgraph Web
        TFF[TaskFormFields.tsx]
        Stepper[DurationStepperInput]
        TFF --> Stepper
    end

    subgraph Shared
        FormUtils[formStringsToEstimatedMinutes]
    end

    DP --> FormUtils
    Stepper --> FormUtils
```

---

## Implementation Tasks

### Phase 1: Mobile DurationPicker

1. **Add dependency:** `npm install react-native-timer-picker` in `mobile/`
2. **Create `mobile/components/DurationPicker.tsx`:**
   - Props: `value` (total minutes), `onChange` (minutes), `label?`
   - Convert minutes ↔ { hours, minutes, seconds } for picker
   - Use `TimerPickerModal` with ScopedIn styling (Colors.primary, dark bg)
   - Trigger: Pressable showing formatted duration (e.g. "1h 30m" or "Select duration")
3. **Replace duration inputs in add-task.tsx** — swap the three TextInputs with `<DurationPicker value={totalMinutes} onChange={...} />`
4. **Replace duration inputs in edit-task.tsx** — same
5. **Timer.tsx** — consider DurationPicker for estimated_minutes edit, or keep compact TextInput if space is tight

### Phase 2: Web Stepper

1. **Create `web/components/DurationStepperInput.tsx`** (or extend TaskFormFields):
   - Reusable input with +/- buttons
   - `min`, `max`, `step`, `value`, `onChange`
   - Keyboard: ArrowUp/ArrowDown, optional Shift for larger step
   - aria-valuenow, aria-valuemin, aria-valuemax, role="spinbutton"
2. **Refactor TaskFormFields** — use DurationStepperInput for Hours (0–10), Minutes (0–59), Seconds (0–59)
3. **Elapsed time inputs** (edit mode) — same stepper pattern if editable

### Phase 3: Polish

1. **Remove focus highlight** — address backlog item: "Remove focus highlight box on time entry fields" (may be resolved when replacing inputs)
2. **Tests** — unit tests for DurationPicker, DurationStepperInput
3. **Accessibility** — verify screen reader and keyboard flows

---

## Alternatives Considered

| Option                                           | Why not chosen                                                 |
| ------------------------------------------------ | -------------------------------------------------------------- |
| @react-native-community/datetimepicker countdown | iOS only; first-change bug; need separate Android solution    |
| @react-native-picker/picker                      | Android uses dialog, not wheel; more wiring for 3 columns      |
| react-native-wheel-scrollview-picker             | Pure JS fallback; less polished than react-native-timer-picker |
| html-duration-picker.js (web)                    | Extra dependency; stepper is simpler and sufficient            |
| Custom web scroll wheel                          | Heavier; stepper is more familiar on desktop                   |

---

## Open Questions

1. **Seconds:** Current form has seconds; backend stores minutes. Options: (a) keep seconds in picker for precision, (b) drop seconds in picker (H:M only) to match most use cases. Recommendation: keep H:M:S in picker for consistency; seconds round on save.
2. **Timer.tsx:** Use DurationPicker (modal) or keep compact TextInput? Depends on whether inline edit is preferred vs. tap-to-open.
3. **Elapsed time (edit-task):** Those are display/edit of tracked time. Same stepper treatment on web; on mobile, consider DurationPicker for consistency.
