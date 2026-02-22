---
name: scopedin-brand-guidelines
description: Use when building, reviewing, or modifying any UI component, screen, or stylesheet in the ScopedIn project — web (Next.js/Tailwind CSS v4) or mobile (Expo/NativeWind)
---

# ScopedIn Brand Guidelines

## Overview

Visual token reference for the ScopedIn app. Always use these tokens — never hardcode hex values or arbitrary Tailwind classes. Both web and mobile use identical class names.

## Colors

| Category | Token | Hex | Class |
|---|---|---|---|
| **Brand** | Primary | `#087f8c` | `bg-primary` / `text-primary` |
| | Primary Light | `#0a9dae` | `bg-primary-light` / `text-primary-light` |
| | Primary Dark | `#066a75` | `bg-primary-dark` / `text-primary-dark` |
| **Background** | Base | `#181922` | `bg-background` |
| | Secondary | `#1f2937` | `bg-background-secondary` |
| | Tertiary | `#252a36` | `bg-background-tertiary` |
| **Border** | Default | `#433e3f` | `border-border` |
| **Text** | Primary | `#f3f4f6` | `text-text` |
| | Secondary | `#9ca3af` | `text-text-secondary` |
| | Muted | `#6b7280` | `text-text-muted` |
| **Status** | Success | `#10b981` | `text-success` / `bg-success` |
| | Warning | `#f59e0b` | `text-warning` / `bg-warning` |
| | Danger | `#EF4444` | `text-danger` / `bg-danger` |

Status colors double as priority colors: success = low, warning = medium, danger = high.

## Typography

| Role | Font | Size | Weight | Class |
|---|---|---|---|---|
| Page header | Geist Sans | 36px | 700 | `text-4xl font-bold` |
| Section header | Geist Sans | 20px | 700 | `text-xl font-bold` |
| Body | Geist Sans | 14–16px | 400 | `text-sm` / `text-base` |
| Small / meta | Geist Sans | 12–13px | 400 | `text-xs` |
| Label / badge | Geist Sans | 11px | 600 | `text-[11px] font-semibold` |
| Monospace | Geist Mono | varies | — | `font-mono` |

## Spacing

Common gap scale: `gap-1` (4px) · `gap-2` (8px) · `gap-3` (12px) · `gap-4` (16px) · `gap-5` (20px) · `gap-6` (24px)

Common padding: `px-2.5` `px-3` `px-4` · `py-0.5` `py-1` `py-1.5` `py-2` `py-3` `p-4` `p-5`

## Border Radius

| Shape | Class | Usage |
|---|---|---|
| Card / container | `rounded-xl` | Cards, panels, modals |
| Button / interactive | `rounded-lg` | Buttons, inputs, selects |
| Pill / badge | `rounded-full` | Tags, status badges |
| Small control | `rounded-md` | Icon buttons, chips |

## Common Mistakes

- **Hardcoding hex values** — always use the token class instead
- **Using `gray-*` Tailwind defaults** — use `text-text-secondary` / `text-text-muted` instead
- **Using `rounded-sm` or `rounded`** — not in the design system; use `rounded-md`, `rounded-lg`, or `rounded-xl`
- **Arbitrary opacity for tinted backgrounds** — use `bg-{color}/20` or `bg-{color}/30` for tinted badge backgrounds
