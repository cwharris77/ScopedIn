# ScopedIn Brand Guidelines Skill — Design

**Date:** 2026-02-21
**Status:** Approved

## Purpose

Create a Claude skill (`scopedin-brand-guidelines`) that ensures Claude always uses correct visual tokens when building, reviewing, or modifying any ScopedIn UI — on both the web (Next.js / Tailwind CSS v4) and mobile (Expo / NativeWind) platforms.

## Scope

Visual tokens only: colors, typography, spacing, border radius. No component patterns, tone of voice, or copy guidelines.

## Skill Identity

- **Name:** `scopedin-brand-guidelines`
- **Locations:**
  - `~/.claude/skills/scopedin-brand-guidelines/SKILL.md`
  - `~/.agents/skills/scopedin-brand-guidelines/SKILL.md`
- **Trigger:** Any UI work — building, reviewing, or modifying components, screens, or stylesheets in the ScopedIn project

## Structure

Single flat `SKILL.md` file (Option A). Quick-reference tables per token category with web and mobile columns. No separate files. Target <300 lines.

## Color Tokens

| Category | Token | Hex | Web / Mobile class |
|---|---|---|---|
| Brand | Primary | `#087f8c` | `bg-primary` / `text-primary` |
| | Primary Light | `#0a9dae` | `bg-primary-light` |
| | Primary Dark | `#066a75` | `bg-primary-dark` |
| Backgrounds | Base | `#181922` | `bg-background` |
| | Secondary | `#1f2937` | `bg-background-secondary` |
| | Tertiary | `#252a36` | `bg-background-tertiary` |
| Border | Default | `#433e3f` | `border-border` |
| Text | Primary | `#f3f4f6` | `text-text` |
| | Secondary | `#9ca3af` | `text-text-secondary` |
| | Muted | `#6b7280` | `text-text-muted` |
| Status | Success | `#10b981` | `text-success` / `bg-success` |
| | Warning | `#f59e0b` | `text-warning` / `bg-warning` |
| | Danger | `#EF4444` | `text-danger` / `bg-danger` |

## Typography Tokens

| Role | Font | Size | Weight | Class |
|---|---|---|---|---|
| Page header | Geist Sans | 36px | 700 | `text-4xl font-bold` |
| Section header | Geist Sans | 20px | 700 | `text-xl font-bold` |
| Body | Geist Sans | 14–16px | 400 | `text-sm` / `text-base` |
| Small / meta | Geist Sans | 12–13px | 400 | `text-xs` |
| Label / badge | Geist Sans | 11px | 600 | `text-[11px] font-semibold` |
| Mono | Geist Mono | varies | — | `font-mono` |

## Spacing

`gap-1` (4px) · `gap-2` (8px) · `gap-3` (12px) · `gap-4` (16px) · `gap-5` (20px) · `gap-6` (24px)
Padding: `px-2.5` `px-3` `px-4` · `py-0.5` `py-1` `py-1.5` `py-2`

## Border Radius

| Shape | Class | Usage |
|---|---|---|
| Card / container | `rounded-xl` | Cards, panels, modals |
| Button / interactive | `rounded-lg` | Buttons, inputs, dropdowns |
| Pill / badge | `rounded-full` | Tags, status badges |
| Small control | `rounded-md` | Icon buttons, chips |

## Platform Notes

Both web and mobile use identical Tailwind/NativeWind class names for all tokens above. No platform-specific divergence in token naming.

## What's Out of Scope

- Component patterns (buttons, cards, modals)
- Copy / tone of voice
- Logo and icon assets (not yet defined)
- Animation / motion tokens
