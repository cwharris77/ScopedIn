# AI Suggest Button Redesign — Design Spec

**Date:** 2026-03-13
**Status:** Approved

---

## Overview

Replace the existing "Suggest" text button in the task creation form with a clearly labeled teal pill button ("✦ AI Suggest") that is always visible and accompanied by a ⓘ info icon explaining what it does. Fix mobile alignment issues. Unify disabled/rate-limited states under the pill rather than separate inline messages.

Changes are purely UI — no hook, service, or schema changes required.

---

## Affected Files

- `web/components/AddTaskModal.tsx` — replace conditional text button with pill + ⓘ
- `mobile/app/(screens)/add-task.tsx` — replace misaligned Pressable with pill + ⓘ, fix layout

---

## Visual Design

### Pill button

| Property | Value |
|---|---|
| Label | `✦ AI Suggest` |
| Shape | Rounded pill (`border-radius: 9999px`) |
| Enabled colors | Text `#087f8c` (primary), background `rgba(8,127,140,0.1)`, border `rgba(8,127,140,0.3)` |
| Disabled colors | Text `Colors.textMuted` (`#6b7280`), background `rgba(75,85,99,0.08)`, border `rgba(75,85,99,0.2)` |
| Font size | `13px` / `text-sm` |
| Padding | `5px 13px` |
| Icon | `✦` sparkle character (no icon library dependency) |

### ⓘ info icon

Small circular icon (16×16px on web, 16×16px on mobile) with italic "i". Sits immediately to the right of the pill in a flex row. Styled with a muted border that brightens on hover/active.

### Placement

Below the title input, separated by `10px` of space. The pill + ⓘ sit in a flex row aligned to the left edge of the input.

---

## States

### Enabled
Title ≥ 3 characters, not rate limited, not loading.
- Pill: teal colors, clickable
- ⓘ popover text: *"Uses your task history to suggest an estimate, tags, and project. Fields are editable after."*

### Loading
Request is in flight.
- Pill: teal colors, spinner replaces `✦` icon, label becomes "Suggesting…", `disabled`
- ⓘ icon: hidden during loading (no partial state to explain)

### Disabled — title too short
Title < 3 characters.
- Pill: disabled gray colors, `cursor: not-allowed` / `disabled` prop
- ⓘ popover text: description + divider + *"Enter at least 3 characters to enable."*

### Disabled — rate limited
`isRateLimited` is true from `useSuggestTask`.
- Pill: disabled gray colors (button is not clickable)
- ⓘ popover text: description + divider + *"You've hit the hourly limit. Try again later."*
- The separate inline "Too many suggestions" text message below the button is **removed**

---

## Web Implementation (`AddTaskModal.tsx`)

The existing button lives inside the title field's `<div>` block (the `<div className="mt-1 flex items-center gap-2">` at line ~146). Replace that entire `<div>` with:

```tsx
<div className="mt-2.5 flex items-center gap-2">
  <button
    type="button"
    onClick={() => suggest(name.trim())}
    disabled={isSuggesting || name.trim().length < 3 || isRateLimited}
    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition ${
      isSuggesting
        ? 'cursor-default border-primary/30 bg-primary/10 text-primary'
        : name.trim().length < 3 || isRateLimited
        ? 'cursor-not-allowed border-border bg-background text-text-muted opacity-50'
        : 'border-primary/30 bg-primary/10 text-primary hover:opacity-80'
    }`}>
    {isSuggesting ? (
      <span className="inline-block h-3 w-3 animate-spin rounded-full border border-primary/30 border-t-primary" />
    ) : (
      <span>✦</span>
    )}
    {isSuggesting ? 'Suggesting…' : 'AI Suggest'}
  </button>

  {!isSuggesting && (
    <div className="group relative inline-flex items-center">
      <span className="flex h-4 w-4 cursor-default items-center justify-center rounded-full border border-border font-serif text-[9px] italic text-text-muted transition group-hover:border-text-secondary group-hover:text-text-secondary">
        i
      </span>
      <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2.5 w-52 -translate-x-1/2 rounded-xl border border-border bg-background-secondary px-3 py-2.5 text-xs leading-relaxed text-text opacity-0 shadow-lg transition group-hover:opacity-100">
        Uses your task history to suggest an estimate, tags, and project. Fields are editable after.
        {(name.trim().length < 3 || isRateLimited) && (
          <>
            <hr className="my-1.5 border-border" />
            <span className="text-text-secondary">
              {isRateLimited
                ? "You've hit the hourly limit. Try again later."
                : 'Enter at least 3 characters to enable.'}
            </span>
          </>
        )}
        <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-border" />
      </div>
    </div>
  )}
</div>
```

The `isRateLimited` state from `useSuggestTask` drives the disabled state and popover hint. Remove the existing `{isRateLimited && <span>...}` block.

**Token note:** `text-text-muted`, `border-border`, `bg-background`, `text-text-secondary`, `bg-background-secondary` are all valid custom tokens already used throughout the web app (e.g. `TaskFormFields.tsx`).

---

## Mobile Implementation (`add-task.tsx`)

Replace the existing `Pressable` + rate-limit `Text` block. Add two local state values: `showInfo` (`useState(false)`) for the ⓘ tap-to-toggle callout, and a `useEffect` that resets `showInfo` to `false` when `isSuggesting` becomes `true` (so the callout doesn't persist visibly while the spinner is showing).

```tsx
const [showInfo, setShowInfo] = useState(false);
// Reset callout when loading starts so it doesn't linger during the spinner state
useEffect(() => { if (isSuggesting) setShowInfo(false); }, [isSuggesting]);
const isDisabled = isSuggesting || title.trim().length < 3 || isRateLimited;
const infoText = isRateLimited
  ? "You've hit the hourly limit. Try again later."
  : title.trim().length < 3
  ? 'Enter at least 3 characters to enable.'
  : null;

// In JSX:
<View style={{ marginTop: 12 }}>
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Pressable
      onPress={() => !isDisabled && suggest(title.trim())}
      disabled={isDisabled}
      accessibilityState={{ disabled: isDisabled }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 999,
        paddingVertical: 5,
        paddingHorizontal: 13,
        borderWidth: 1,
        borderColor: isDisabled ? 'rgba(75,85,99,0.2)' : 'rgba(8,127,140,0.3)',
        backgroundColor: isDisabled ? 'rgba(75,85,99,0.08)' : 'rgba(8,127,140,0.1)',
        opacity: pressed ? 0.7 : 1,
      })}>
      {isSuggesting ? (
        <ActivityIndicator size="small" color={Colors.primary} style={{ width: 14, height: 14 }} />
      ) : (
        <Text style={{ color: isDisabled ? Colors.textMuted : Colors.primary, fontSize: 12 }}>✦</Text>
      )}
      <Text style={{ color: isDisabled ? Colors.textMuted : Colors.primary, fontSize: 13 }}>
        {isSuggesting ? 'Suggesting…' : 'AI Suggest'}
      </Text>
    </Pressable>

    {!isSuggesting && (
      <Pressable
        onPress={() => setShowInfo((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel="About AI Suggest"
        style={{
          width: 16, height: 16, borderRadius: 8,
          borderWidth: 1.5,
          borderColor: showInfo ? Colors.textSecondary : Colors.border,
          alignItems: 'center', justifyContent: 'center',
        }}>
        <Text style={{
          color: showInfo ? Colors.textSecondary : Colors.textMuted,
          fontSize: 10, fontStyle: 'italic',
          lineHeight: 12,
        }}>i</Text>
      </Pressable>
    )}
  </View>

  {showInfo && (
    <View style={{
      marginTop: 8, padding: 10,
      backgroundColor: Colors.backgroundSecondary,
      borderRadius: 8, borderWidth: 1, borderColor: Colors.border,
    }}>
      <Text style={{ color: Colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
        Uses your task history to suggest an estimate, tags, and project. Fields are editable after.
      </Text>
      {infoText && (
        <>
          <View style={{ height: 1, backgroundColor: Colors.border, marginVertical: 6 }} />
          <Text style={{ color: Colors.textMuted, fontSize: 11, lineHeight: 16 }}>{infoText}</Text>
        </>
      )}
    </View>
  )}
</View>
```

**Import note:** Add `useEffect` to the existing `useState, useCallback` import from `react`. `Colors.textSecondary`, `Colors.backgroundSecondary`, and `Colors.border` are all present in `mobile/constants/Colors.ts`.

**Key alignment fixes:**
- Outer `View` wraps the full pill+ⓘ row plus callout — provides consistent left-edge alignment with the input above it
- `flexDirection: 'row', alignItems: 'center'` on the inner row ensures ✦ icon and text are vertically centered
- `ActivityIndicator` given explicit `width`/`height` so it matches the line height of the text
- `marginTop: 12` replaces the previous `marginTop: 8, marginLeft: 4` (which caused the left-edge drift)

---

## What's Removed

- The conditional `{title.trim().length >= 3 && ...}` wrapper — pill is always rendered
- The separate `{isRateLimited && <span/Text>}` below the button — rate limit info moves into the ⓘ popover/callout
- `marginLeft: 4` on the mobile button (was causing misalignment)
- `Ionicons name="sparkles-outline"` for the pill icon — replaced with plain `✦` Text character (removes icon library dependency for this element)

---

## Out of Scope

- Animation on the mobile callout (slide/fade) — plain show/hide is sufficient
- Persisting the ⓘ callout open state across renders
- Any changes to `useSuggestTask`, `suggestTask`, or the edge function
