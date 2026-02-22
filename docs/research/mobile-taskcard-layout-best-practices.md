# Mobile TaskCard Layout: Best Practices Research

> Research for redesigning the mobile TaskCard component. Synthesizes Material Design, iOS HIG, NN/G, UX Movement, and thumb-zone ergonomics.

---

## Current Layout (Problems)

```
┌─────────────────────────────────────┐
│ [project bar]                       │
│                                     │
│ Task Title (tap to edit)            │
│ Tags...                             │
│                                     │
│ Due date   LIVE/Paused   [✎] [🗑]   │  ← Edit/Delete in meta row
│                                     │
│ ┌───────────┬───────────┐          │
│ │ TARGET    │ ELAPSED   │          │
│ │ ~30m      │ 0:00      │          │
│ └───────────┴───────────┘          │
│                                     │
│ [▶ Start]     [✓ Finish]            │  ← Primary actions at bottom
│                                     │
│ (completed: variance + Reopen)       │
└─────────────────────────────────────┘
```

**Issues:**
- Edit/Delete sit in the meta row (middle of card) — neither top nor bottom
- Many actions scattered: title tap, Edit, Delete, Start/Pause, Finish, Reopen
- Material Design says limit to **2 actions max** on list items; we have 4–6
- Meta row competes for attention with content

---

## Best Practices Summary

### 1. Gutenberg Principle & Scanning (UX Movement)

- Users scan **top-left → bottom-right**
- **Primary CTA should be at the bottom** — users expect to find actions after reading content
- Top buttons only make sense for **selection mode** (e.g. app bar changes when items selected)

### 2. Material Design List Controls

| Side | What goes there |
|------|------------------|
| **Left (leading)** | States, primary actions, text (primary action target) |
| **Right (trailing)** | Secondary actions, secondary info |

- **Primary action** = fills most of tile; often the whole row is tappable
- **Secondary actions** = icons on the right, always separate targets
- **Limit supplemental actions** — don’t repeat the same icon in every tile; use overflow menu or swipe
- **Swipe (leave-behinds)** = good for destructive actions (Delete); users expect it
- On small screens: consider **hiding** some actions or using **overflow menu**

### 3. Thumb Zone (Steven Hoober, Smashing Magazine)

- **75%** of mobile use is one-handed
- **Easy zone** = bottom center (primary actions)
- **Stretch zone** = middle
- **Hard zone** = top corners (avoid for primary actions)

→ Primary actions should be in the **bottom center**.

### 4. Card Design (Atomic Design)

- **Max 2 action buttons** per card (one primary, one secondary)
- Headlines 1–2 lines
- One concept per card
- Button labels should be familiar and action-oriented

### 5. Swipe vs Tap (NN/G)

**Swipe**
- Good for: delete, archive, repetitive paired actions (done/undone)
- Problems: low discoverability, can hide content, non-standard behavior
- NN/G: Use swipe mainly for **destructive actions**; keep it consistent; don’t overload it

**Tap buttons**
- Always discoverable
- Clear affordance

**Recommendation:** Use **visible tap** for primary actions; **swipe** only for delete (with leave-behind hint).

### 6. Todo Apps (Things 3, Todoist, Any.do)

- **Things 3**: Minimal; tap row to open; completion usually via checkbox or swipe
- **Todoist**: Tap row for details; checkmark and overflow menu on the right
- **iOS Reminders**: Swipe left → More, Delete; tap row → open

Common pattern: **tap row = open/edit**, **completion = checkbox or swipe**, **more actions = menu or swipe**.

---

## Recommended Redesign Options

### Option A: List-Tile Style (Material-inspired)

Treat the card more like a list tile: content first, actions on the right.

```
┌─────────────────────────────────────┐
│ [●] Task Title              [⋮]     │  ← Checkbox (complete) left; overflow right
│     Tags • Due Jan 15               │
│     TARGET: 30m  ELAPSED: 0:00      │
│                                     │
│     [▶ Start]  ———  [✓ Finish]      │  ← Primary actions at bottom (thumb zone)
└─────────────────────────────────────┘
```

- **Left:** Checkbox for complete (or Start when pending)
- **Right:** Overflow menu (⋮) → Edit, Delete, Reopen
- **Bottom:** Start/Pause + Finish (primary in thumb zone)
- **Tap row:** Opens edit (keep title tap)

### Option B: Bottom-First (Gutenberg + Thumb Zone)

Put all actions at the bottom in a clear hierarchy.

```
┌─────────────────────────────────────┐
│ Task Title (tap to edit)             │
│ Tags                                 │
│ Due Jan 15  •  TARGET 30m  ELAPSED 0│
│ [LIVE] or [Paused]                   │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  [▶ Start]        [✓ Finish]    │ │  ← Primary (larger)
│ │  [✎ Edit]  [🗑 Delete]          │ │  ← Secondary (smaller, neutral)
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

- **Content** top → middle (title, tags, meta, time)
- **Actions** in a single bottom block
- **Primary** (Start/Pause, Finish) = larger, colored
- **Secondary** (Edit, Delete) = smaller, outline/muted
- Matches “primary at bottom, secondary above” from UX Movement

### Option C: Swipe + Simplified Tap

Reduce visible buttons; use swipe for delete.

```
┌─────────────────────────────────────┐
│ Task Title (tap to edit)             │
│ Tags • Due date • TARGET/ELAPSED     │
│                                     │
│ [▶ Start]          [✓ Finish]       │  ← Only 2 visible actions
│                                     │
│ (swipe left → Delete)                │
└─────────────────────────────────────┘
```

- **Tap title** → Edit
- **Start/Pause + Finish** → only visible row actions
- **Edit, Delete** → overflow menu (⋮) or **swipe-left → Delete**
- Aligns with Material: “limit to one supplementary action visible; rest in overflow”

### Option D: Hybrid (Recommended)

Combine strongest patterns: Material leading/trailing, Gutenberg bottom placement, overflow for secondary.

```
┌─────────────────────────────────────┐
│ Task Title (tap to edit)              │
│ Tags                                 │
│                                     │
│ Due Jan 15  TARGET 30m  ELAPSED 0:00 │
│ [LIVE]                         [⋮]   │  ← Trailing: overflow only
│                                     │
│ ┌─────────────┐ ┌─────────────────┐ │
│ │  ▶ Start    │ │    ✓ Finish     │ │  ← Primary at bottom
│ │  (or Pause) │ │                 │ │
│ └─────────────┘ └─────────────────┘ │
└─────────────────────────────────────┘

Overflow menu [⋮]: Edit | Delete | Reopen
```

**Changes:**
1. **Remove** Edit/Delete from meta row
2. **Add** overflow menu (⋮) on the right (Material “trailing”)
3. **Keep** Start/Pause + Finish at bottom (thumb zone, Gutenberg)
4. **Optional:** Swipe-left for Delete as alternative
5. **Keep** tap-title to edit (primary action)

---

## Specific Placement Rules

| Element | Where | Rationale |
|--------|-------|-----------|
| **Task title** | Top, full width | Primary content; tap = edit (primary action) |
| **Tags** | Below title | Supporting info; left/leading area |
| **Due date** | Meta row left | Secondary info |
| **LIVE/Paused** | Meta row left | State (Material leading) |
| **Edit, Delete, Reopen** | Overflow menu or swipe | Secondary; Material: avoid repeating in every tile |
| **Start/Pause** | Bottom left | Primary; thumb zone |
| **Finish** | Bottom right | Primary; thumb zone |
| **Reopen** (completed) | Bottom or overflow | Contextual |

---

## Accessibility & Tap Targets

- **Min tap size:** 44×44 pt (iOS), 48×48 dp (Android)
- **Gap between taps:** ≥ 8 pt
- **Labels:** `accessibilityLabel` on all actions

---

## Summary Recommendation

**Option D (Hybrid)** balances:

- Material Design (leading = state/info, trailing = overflow)
- Gutenberg (content first, actions at bottom)
- Thumb zone (primary actions in bottom area)
- Card guidance (fewer visible buttons, overflow for secondary)
- Consistency (tap title = edit on web and mobile)

**Implementation outline:**
1. Add trailing overflow menu (⋮) for Edit, Delete, Reopen
2. Remove Edit/Delete icons from meta row
3. Keep Start/Pause + Finish at bottom
4. Optionally add swipe-left for Delete (familiar pattern, leaves UI clean)

---

## Implemented (2026-02-22)

**Problem:** Overflow (⋮) was on the same row as due date; looked awkward when no due date.

**Solution (Apple-style):**
- **Header row**: Title (tap to edit) + overflow (⋮) on same row, top-right. Overflow always in fixed, predictable position.
- **Meta row conditional**: Only render when `due_date` OR `isRunning` OR `isPaused`. No more empty row with floating ellipsis.
- **Touch target**: Overflow button 44×44pt (Apple HIG minimum).
