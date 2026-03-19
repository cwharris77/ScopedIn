# ScopedIn internal docs

**Start here** for planning and context. Prefer linking from this file over duplicating long specs in chat.

## Now (engineering focus)

- Monetization: **[Next steps plan](plans/monetization/2026-03-19-next-steps-plan.md)** (advanced recurrence → smart reminders → document ingestion → calendar → AI planner). Strategy: [monetization-strategy](plans/monetization/2026-03-19-monetization-strategy.md). Phase refs: [Phase 2](plans/monetization/2026-03-15-phase2-pro-features.md), [Phase 3](plans/monetization/2026-03-15-phase3-big-ticket-features.md).
- Active task UX plans: see [Plans index → tasks](plans/INDEX.md#tasks).

## Next (backlog candidates)

- [Backlog index](backlog/INDEX.md) — bugs, tech debt, performance, feature ideas.

## Where things live

| Kind | Location |
|------|----------|
| **Product / ordering** | `plans/monetization/2026-03-19-monetization-strategy.md`, `roadmap/` |
| **Implementation specs (active)** | `plans/<domain>/*.md` |
| **Shipped specs (archive)** | `plans/<domain>/completed/` |
| **Tickets & triage** | `backlog/*.md` |
| **Deep dives & audits** | `research/`, `refactoring-report.md`, `production-readiness-audit.md` |
| **Runbooks** | `release-flow.md`, repo root `CLAUDE.md` |

## Conventions

- **Backlog** = might happen. **Plans** = committed slice with file map / tasks.
- When work ships, move the plan to **`completed/`** under the same domain and link from strategy/index if needed.
- Avoid new loose `.md` files at repo root for feature notes; put them under `plans/` or `research/`.

## Full plan directory

See [plans/INDEX.md](plans/INDEX.md).
