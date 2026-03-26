# ScopedIn Design System

> **Aesthetic Direction: Abyssal Precision**
>
> Dieter Rams built a submarine. Military-grade grid discipline. Instruments that feel calibrated.
> Light emanates from within the data — not layered on top. You are reading a live sonar display, not filling out forms.

---

## Visual Thesis

_A deep-sea instrument panel where precision engineering meets bioluminescent dark, and data glows like it was always alive._

**Competitive position:** Linear (March 2026) went calmer and more consistent. Notion is document-first. The entire productivity category is converging on minimal/muted. ScopedIn owns the opposite end: intensity, data-forward, performance-first. The tool is watching. It knows.

**First 3 seconds:** "This was built by someone who actually cares about the problem." Not delight. Not whimsy. The feeling of picking up a well-machined tool — weight, intention, no wasted material.

---

## Color System

| Token | Hex | Name | Role |
|-------|-----|------|------|
| `--color-abyss` | `#0e0f17` | Abyss | True background — darker than current, kills the "dark gray SaaS" feeling |
| `--color-pressure` | `#181922` | Pressure | Card/surface layer — current bg becomes the mid-level |
| `--color-primary` | `#00c9b1` | Biolume | Primary accent — phosphorescent cyan-green; feels alive, not corporate |
| `--color-drift` | `#2d3a4a` | Drift | Borders, dividers — slate-blue, references deep water not concrete |
| `--color-flare` | `#f97316` | Flare | **Overrun/danger ONLY** — amber-orange; when you blow past your estimate, it burns; nothing else uses this color |
| `--color-bathyal` | `#a0b4c8` | Bathyal | Secondary text — desaturated sky; readable without competing with Biolume |
| `--color-surface` | `#1a1c28` | Surface | Elevated surfaces, modals, panels |

**Why shift from `#087f8c` to `#00c9b1`:** Current teal reads "fintech SaaS." Biolume reads "something built in a basement at 2am by someone obsessed." The shift is ~15% lighter and 20% more cyan — it glows.

**Color discipline:** Biolume is for interactive primary actions only. Flare appears nowhere except overrun states. No other accent colors. No gradients on interactive elements. Glow effects (subtle box-shadow in Biolume at 20-30% opacity) are permitted on focused inputs and active timers.

---

## Typography

### Font Stack

| Role | Font | Why |
|------|------|-----|
| **Display** | [Departure Mono](https://departuremono.com/) | Big accuracy numbers feel like mission-critical readouts. Geometric monospaced with slight imperfections — not sterile. |
| **Body** | [DM Sans](https://fonts.google.com/specimen/DM+Sans) | Humanist but not warm. Clinical enough to feel serious; legible at small sizes without feeling cold. |
| **Mono** | [Berkeley Mono](https://berkeleygraphics.com/typefaces/berkeley-mono/) | Premium, slightly condensed. Makes `2h 15m` feel like it was read off a flight instrument. |

**Note on Geist:** Current Geist Sans/Mono remains in the codebase until a full type migration is undertaken. When migrating: Departure Mono replaces Geist Mono for hero numbers; DM Sans replaces Geist Sans for body; Berkeley Mono handles code/estimates in detail views.

### Type Scale

```
Display:  Departure Mono, 48-72px, tracking -0.02em — accuracy scores, hero stats
Heading1: DM Sans, 24px, weight 600
Heading2: DM Sans, 18px, weight 600
Body:     DM Sans, 14px, weight 400, line-height 1.6
Small:    DM Sans, 12px, weight 400
Mono:     Berkeley Mono, 13px — durations, estimates, timestamps, code
Caption:  DM Sans, 11px, Bathyal, all-caps + 0.08em tracking — section labels
```

---

## Spacing & Layout

**Base unit:** 4px. All spacing in multiples of 4.

```
xs:  4px
sm:  8px
md:  16px
lg:  24px
xl:  32px
2xl: 48px
3xl: 64px
```

**Grid:** 12-column with 24px gutters. Sidebar: 240px fixed. Content area: fluid.

**Border radius:** 4px for cards/inputs (machine precision, not pill-rounded). 2px for badges/chips. 0px for data tables and timeline elements — they should feel like instrument panels, not consumer apps.

**Borders:** 1px, `var(--color-drift)`. No border-radius exceptions. Double-border (1px Drift outer, 1px transparent inner that becomes Biolume on focus) on interactive cards.

---

## Component Patterns

### The Accuracy Score Display

The signature component. Displayed as the primary number on the dashboard — above the fold, above the task list.

```
0.73
────────────────────────────────────────
You've logged 47h across 89 tasks.
You're consistently 27% over on deep work.
```

- `0.73` in Departure Mono at 64px. Color: Biolume when > 0.85, Bathyal when 0.70-0.85, Flare when < 0.70.
- The fraction (27%) in Departure Mono at 20px, Flare-colored when negative.
- Context line in DM Sans, Bathyal, 13px.

### Task Cards

- Border: 1px Drift
- Hover: left-border 3px Biolume, background shifts to Pressure
- Active timer: left-border 3px Biolume + Biolume glow (box-shadow: 0 0 8px rgba(0,201,177,0.2))
- **Overrun scar:** top-border 2px Flare, permanent. No badge, no icon, no animation — just the scar. Left side is reserved for project color. Top border is visible scanning a list vertically. Appears on tasks that ran 2x+ over estimate. Persists in history view.

### Duration/Estimate Displays

Always in Berkeley Mono. Format: `1h 30m`, not `90m` or `1:30`. Estimated and actual displayed together when both exist:

```
Est: 1h 00m  →  Act: 2h 15m  (+125%)
```

The `+125%` in Flare. No additional styling needed — the color says everything.

### Progress/Timer State

- Idle: static card
- Running: left-border Biolume, subtle pulse on the timer readout (opacity 0.6 → 1.0, 2s ease-in-out, infinite)
- Paused: left-border Drift, timer readout static
- Complete: no left-border, faint opacity reduction (0.7) in history view

### Buttons

- Primary: `background: var(--color-primary)`, `color: #0e0f17`, `border-radius: 4px`, no shadow
- Secondary: `background: transparent`, `border: 1px solid var(--color-drift)`, `color: var(--color-bathyal)`
- Danger: `background: transparent`, `border: 1px solid var(--color-flare)`, `color: var(--color-flare)`
- No hover background change — only border/opacity shift. Machine controls don't bounce.

### Inputs

- `background: var(--color-abyss)`, `border: 1px solid var(--color-drift)`
- Focus: `border-color: var(--color-primary)`, glow `box-shadow: 0 0 0 3px rgba(0,201,177,0.15)`
- Error: `border-color: var(--color-flare)`
- Placeholder: Bathyal at 60% opacity

---

## Motion

**Principle:** Instruments don't animate — they update. Prefer instant state transitions over decorative motion. When motion exists, it carries information.

| Interaction | Duration | Easing |
|-------------|----------|--------|
| Hover state | 80ms | linear |
| Focus ring | 100ms | ease-out |
| Modal open | 150ms | ease-out |
| Timer pulse | 2000ms | ease-in-out, infinite |
| Toast enter | 200ms | ease-out (slide up) |
| Toast exit | 150ms | ease-in (fade) |
| Page transition | none | — |
| Accordion/collapse | 200ms | ease-out |

**No:** bounce, spring physics, parallax, entrance animations on data cards, loading skeletons that animate more than a static placeholder would.

---

## The Two Deliberate Departures

### 1. Accuracy Score as Hero Metric

Every other productivity tool opens to a list or a count ("12 tasks today"). ScopedIn opens with your rolling accuracy score — `0.73` — displayed huge, in Departure Mono. The task list is _below_ the fold. The list is subordinate to the insight.

This is jarring and intentional. It says: this tool is watching. It knows.

**Implementation:** Dashboard route (`/`) shows the score card first, scrollable to task list. Score computed from `actual_seconds / (expected_minutes * 60)` rolling 30-day average.

### 2. Overrun Scars

When a task runs more than 2× its estimate, the task card acquires a permanent 2px top-border in Flare (`#f97316`). Not a badge. Not an alert. A scar. It stays on completed tasks in the history view. Your task history looks like a timeline with wounds in it. You can see _where_ your estimation breaks down spatially, without reading a single number. (Left side is reserved for project color — the scar runs across the top.)

Nobody does this. Everyone hides failure states. ScopedIn leans in — that's the entire value proposition.

**Threshold:** `actual_seconds > (expected_minutes * 60) * 2` AND `expected_minutes > 0`.

---

## Dark Mode

ScopedIn is dark-mode only. There is no light mode. The product is an instrument panel. Instrument panels are dark.

If a light mode is ever requested: reject it. The aesthetic identity is non-negotiable on this point.

---

## What to Avoid

- **Glassmorphism** — backdrop-blur effects, frosted panels. We use opacity and layered surfaces, not blur.
- **Gradient backgrounds** — solid surfaces only. Gradients are for the accent in data viz, nowhere else.
- **Rounded pill buttons** — 4px radius max on interactive elements.
- **Emoji or icon overload** — one icon per action, purposeful placement.
- **Progress bars as decoration** — only when there is meaningful progress to show.
- **Color for decoration** — Biolume and Flare are semantic. Do not use them as accent colors in illustrations, empty states, or marketing.
- **White text on colored backgrounds** — all text on surfaces, surfaces are dark.

---

## Implementation Notes

### Current state vs. target

| Element | Current | Target |
|---------|---------|--------|
| Background | `#181922` | `#0e0f17` (Abyss as true bg, `#181922` becomes surface) |
| Primary accent | `#087f8c` | `#00c9b1` (Biolume) |
| Danger | `#EF4444` | `#EF4444` (keep for destructive actions) + `#f97316` Flare for overrun |
| Body font | Geist Sans | DM Sans (migration) |
| Display font | Geist Mono | Departure Mono (migration, hero numbers only) |
| Borders | mixed | 1px `#2d3a4a` Drift, consistently |

### Migration priority

1. **Color tokens** — swap CSS variables in `globals.css`. Low risk, high visual impact.
2. **Overrun scars** — add left-border treatment to task cards. One CSS class + computed prop.
3. **Accuracy hero** — restructure dashboard to lead with score. UI/UX shift, medium effort.
4. **Typography** — load DM Sans; Departure Mono for display numbers only. Test Berkeley Mono for estimates.

### Token naming (Tailwind v4)

```css
--color-abyss: #0e0f17;
--color-pressure: #181922;
--color-surface: #1a1c28;
--color-primary: #00c9b1;
--color-drift: #2d3a4a;
--color-flare: #f97316;
--color-bathyal: #a0b4c8;
```
