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

### Unified Info Row (2026-02-22)

**Problem:** Due date and target/elapsed time had different typography, weren't aligned horizontally.

**Solution:** Single info row with three equal segments (DUE | TARGET | ELAPSED), consistent typography (9px labels, 12px values), vertical dividers. LIVE/Paused badges appended when applicable. Position: between tags and action buttons (content first, supporting info, then actions per Gutenberg).

---

## Implemented (2026-02-22)

**Problem:** Overflow (⋮) was on the same row as due date; looked awkward when no due date.

**Solution (Apple-style):**
- **Header row**: Title (tap to edit) + overflow (⋮) on same row, top-right. Overflow always in fixed, predictable position.
- **Meta row conditional**: Only render when `due_date` OR `isRunning` OR `isPaused`. No more empty row with floating ellipsis.
- **Touch target**: Overflow button 44×44pt (Apple HIG minimum).

---

## Info Area: 2×2 Grid vs Alternatives (2026-02-22)

**Question:** Is the 2×2 info grid (DUE|TARGET, ELAPSED|PRIO) the best way to display task metadata?

### Current Pattern: 2×2 Labeled Grid

```
┌───────────┬───────────┐
│ DUE       │ TARGET    │
│ Jan 15    │ ~30m      │
├───────────┼───────────┤
│ ELAPSED   │ PRIO      │
│ 0:00      │ High      │
└───────────┴───────────┘
```

**Pros:** Clear labels, consistent typography, room for values without wrapping, easy to scan when you know the layout.  
**Cons:** Takes vertical space; four segments always shown even when some are low relevance.

### Alternatives Researched

| Pattern | How it works | Used by | Pros | Cons |
|---------|--------------|---------|------|------|
| **Icon-first inline** | Calendar icon + "Jan 15", clock + "30m", flag for priority. Single row under title. | TaskNotes, Material Design (icons for supplemental) | Compact, universal recognition, less text | Icons need tooltips for accessibility; some users prefer explicit labels |
| **Right-side supplemental** | Title left, "Jan 15 • ~30m • High" on right in muted text. | Material Design, Apple (Value 1 style) | Fits list tiles; familiar on iOS/Android | Hard to fit DUE + TARGET + ELAPSED + PRIO on small screens without truncation |
| **Single inline row** | One line: "Jan 15 • ~30m • 0:00 • High" with bullet separators | Todoist, Things 3 (minimal) | Very compact, scannable | No labels; relies on order; truncation risk with 4 segments |
| **Progressive disclosure** | Show 1–2 most relevant items; tap to expand or "view details" | Many apps | Reduces clutter | Extra tap; we want time-tracking (elapsed) always visible when running |
| **2×2 grid (current)** | Two rows × two cols, labeled segments | Advanced task apps | Dense but readable; labels aid comprehension | Uses more vertical space than inline |

### Design Decision

**Keep the 2×2 grid** for ScopedIn because:

1. **Four distinct concepts:** DUE, TARGET, ELAPSED, PRIO serve different purposes; conflating them into one line risks truncation and ambiguity.
2. **Time-tracking focus:** ELAPSED is critical when a task is running; it deserves its own cell and visual emphasis (play icon, pulse, color).
3. **Labels help onboarding:** New users may not know what "30m" or "0:00" mean without context; DUE/TARGET/ELAPSED/PRIO are self-explanatory.
4. **Material Design alignment:** Material recommends supplemental info on the right but also says "place due dates and status on the right as secondary text." Our card is a **card**, not a list tile; we have more room. The labeled grid organizes secondary info in a scannable way without cramming.
5. **Consistency with research:** "Compact and comfortable" was the consensus for task metadata; the 2×2 layout fits that—dense but not overwhelming.

### When to Reconsider

- **If cards feel too tall:** Consider progressive disclosure (e.g. collapse info when task is pending and not running).
- **If icon-first proves popular in testing:** A/B test an icon row variant for power users.
- **If priority is rarely used:** Consider dropping PRIO from the grid and showing it only when high, or in the overflow/details.
