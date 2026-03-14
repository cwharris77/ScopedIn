# AI Suggest Button Redesign — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing text-only "Suggest" button on web and mobile with a clearly labeled teal pill button ("✦ AI Suggest") plus an ⓘ info icon, and fix mobile alignment issues.

**Architecture:** Pure UI changes to two files — no hook, service, or schema changes. Both files consume the existing `isSuggesting`, `isRateLimited`, and `suggest()` from `useSuggestTask`. The pill is always visible (no conditional render), with disabled states for short title and rate-limited.

**Tech Stack:** React/TypeScript (web), React Native/TypeScript (mobile), Tailwind v4 (web), inline styles (mobile), `Colors` constants (mobile)

---

## Chunk 1: Web — `AddTaskModal.tsx`

### Task 1: Replace web suggest button with pill + ⓘ

**Files:**
- Modify: `web/components/AddTaskModal.tsx:146-164`

- [ ] **Step 1: Read the file**

  Read `web/components/AddTaskModal.tsx` to confirm current state before editing.

- [ ] **Step 2: Replace lines 146–164**

  Replace the entire `<div className="mt-1 flex items-center gap-2">` block (lines 146–164) with:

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

- [ ] **Step 3: Verify typecheck passes**

  Run: `npm run web:typecheck`
  Expected: no errors

- [ ] **Step 4: Commit**

  ```bash
  git add web/components/AddTaskModal.tsx
  git commit -m "feat(web): replace suggest button with AI Suggest pill + info popover"
  ```

---

## Chunk 2: Mobile — `add-task.tsx`

### Task 2: Replace mobile suggest button with pill + ⓘ callout

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx:29,184-210`

- [ ] **Step 1: Read the file**

  Read `mobile/app/(screens)/add-task.tsx` to confirm current state before editing.

- [ ] **Step 2: Add `useEffect` to the react import (line 29)**

  Current import at line 29:
  ```tsx
  import { useCallback, useState } from 'react';
  ```

  Replace with:
  ```tsx
  import { useCallback, useEffect, useState } from 'react';
  ```

- [ ] **Step 3: Add local state and derived values before the JSX return**

  Find the `const isDisabled` or equivalent variable declarations before the return statement (near the `isSuggesting` / `isRateLimited` usage). Add the following immediately before the `return (` line:

  ```tsx
  const [showInfo, setShowInfo] = useState(false);
  // Reset callout when loading starts so it doesn't linger during spinner state
  useEffect(() => {
    if (isSuggesting) setShowInfo(false);
  }, [isSuggesting]);
  const isDisabled = isSuggesting || title.trim().length < 3 || isRateLimited;
  const infoText = isRateLimited
    ? "You've hit the hourly limit. Try again later."
    : title.trim().length < 3
    ? 'Enter at least 3 characters to enable.'
    : null;
  ```

- [ ] **Step 4: Replace lines 184–210 (the old Pressable + rate-limit Text)**

  Replace the existing block from `<Pressable` (line 184) through `)}` closing the `{isRateLimited && ...}` block (line 210) with:

  ```tsx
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
            width: 16,
            height: 16,
            borderRadius: 8,
            borderWidth: 1.5,
            borderColor: showInfo ? Colors.textSecondary : Colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text
            style={{
              color: showInfo ? Colors.textSecondary : Colors.textMuted,
              fontSize: 10,
              fontStyle: 'italic',
              lineHeight: 12,
            }}>
            i
          </Text>
        </Pressable>
      )}
    </View>

    {showInfo && (
      <View
        style={{
          marginTop: 8,
          padding: 10,
          backgroundColor: Colors.backgroundSecondary,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: Colors.border,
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

- [ ] **Step 5: Verify `Ionicons` is still used elsewhere in the file**

  Search for other uses of `Ionicons` in `add-task.tsx`. It is used for `chevron-back` and `checkmark-circle` — do NOT remove the import.

- [ ] **Step 6: Verify typecheck passes**

  Run: `npm run mobile:typecheck`
  Expected: no errors

- [ ] **Step 7: Commit**

  ```bash
  git add mobile/app/(screens)/add-task.tsx
  git commit -m "feat(mobile): replace suggest button with AI Suggest pill + info callout, fix alignment"
  ```
