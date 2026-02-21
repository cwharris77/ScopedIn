# Long-Lived Stats Placement — Design Plan

**Date:** 2026-02-20
**Status:** Implemented (Option A)
**Goal:** Make all-time stats (completed count, total time, accuracy) accessible without competing with recent stats (Your Week).

## Principles

- **Recent first:** Your Week stays the primary focus on Insights
- **Accessible:** All-time stats should be findable when users want to see overall progress
- **Low priority:** Don’t clutter the main flow

## Options

### Option A: Collapsible "All-time summary" on Insights (recommended)

**Placement:** Below AI Insights on the Insights page. Collapsed by default.

**Behavior:**
- Collapsed: Single row showing "All-time stats: 142 tasks • 47h • 82% accuracy" with a chevron
- Expanded: Full StatsCards layout (3 cards: Completed, Total time, Accuracy)

**Pros:** Same page, discoverable, optional expansion
**Cons:** One extra control on the page

---

### Option B: Dedicated Stats / Overview page

**Placement:** New route `/stats` (web) and "Stats" screen (mobile, e.g. from Insights header or tab).

**Behavior:**
- Web: Sidebar nav item "Stats" or "Overview"
- Mobile: "View all stats" link in Insights header, or a 4th tab (if acceptable)

**Content:** All-time stats cards, accuracy trend, maybe future breakdowns (by project, by tag, etc.)

**Pros:** Clean separation, room for growth
**Cons:** Extra navigation, risk of underuse

---

### Option C: Bottom summary bar on Insights

**Placement:** Fixed or sticky bar at bottom of Insights: compact 3-stat row.

**Behavior:**
- Always visible when scrolling: "142 tasks · 47h · 82%"
- Tappable/clickable to open a modal or sheet with more detail (optional)

**Pros:** Always accessible, minimal
**Cons:** Persistent footer can feel heavy on mobile; may overlap tab bar

---

## Recommendation: Option A

Option A best matches "accessible but not priority":

- Keeps Insights as one place for analytics
- Recent stats remain primary; all-time stats are secondary
- No new routes or tabs
- Collapsed by default preserves focus on Your Week and AI insights

## Implementation sketch (Option A)

| Platform | Component | Notes |
|----------|-----------|-------|
| Shared | Reuse `StatsCards` | No changes |
| Web | `CollapsibleAllTimeStats` | Wraps StatsCards; uses `<details>` or state |
| Mobile | `CollapsibleAllTimeStats` | Accordion-style; `Animated` or `LayoutAnimation` |

**Collapsed state:**
- One-line summary: "142 tasks · 47h 20m · 82% accuracy"
- Chevron/down icon
- Subtle styling (e.g. `text-text-muted`)

**Expanded state:**
- Full StatsCards (or compact variant)
- Chevron up

## Out of scope (for now)

- Stats by project/tag (future breakdown page)
- Export or share
- Time-range filters (last 30 days, etc.)
