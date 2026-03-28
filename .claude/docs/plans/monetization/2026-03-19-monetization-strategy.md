# Monetization Strategy — PM Review (2026-03-19)

Captures the full PM assessment and decisions from the March 2026 strategy review. Reference this when making prioritization calls.

**Last reviewed (docs sync):** 2026-03-19 — plan statuses aligned with the repo; **value hypothesis refocused** (see [Where value comes from](#where-value-comes-from-refocus)).

---

## Pricing (confirmed)

| Plan     | Price     | Notes                   |
| -------- | --------- | ----------------------- |
| Monthly  | $4.99/mo  | Standard                |
| Annual   | $39.99/yr | ~$3.33/mo, ~33% savings |
| Lifetime | $99.99    | One-time                |

**Founding member discount (under consideration):** $2.99/mo or $24.99/yr for the first 100–200 users while the feature set is thin. Accept fewer dollars now to lock in early adopters and gather usage data before a harder paywall push.

Decision: not yet committed — revisit once payment infra is live and we can measure conversion rate at full price.

---

## Where value comes from (refocus)

This is the **product strategist lens**: optimize for **features that create repeated touchpoints and defensible differentiation**, not a long checklist of “Pro badges.”

### North-star outcomes (monetization-adjacent)

| Outcome                                                  | Why it matters                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Weekly active subscribers** who use **depth features** | Revenue follows habit; one-time upgrades without habit churn                 |
| **Clear “reason to pay” in-session**                     | Conversion spikes when the paywall blocks something the user already started |
| **Retention after month 1**                              | Single-player productivity apps win on routine + integrations                |

### Three value layers (current vs next)

1. **Habit & session value (shipped)** — Focus / Pomodoro: high frequency, emotionally salient (“don’t interrupt my block”). Best lever for _individual_ contributors who pay for flow.
2. **Insight & ownership (shipped)** — Advanced analytics + CSV/JSON export: answers “where did my time go?” and reduces fear of lock-in. Strong for analytical buyers and dual web/mobile users.
3. **Ecosystem lock-in (next)** — Google Calendar sync: strongest **retention** bet once daily use is proven; turns ScopedIn into a hub rather than a silo.

**Lower ROI for conversion right now:** cosmetic themes, shareable stat cards, niche integrations (e.g. GitHub) — revisit only when data or positioning demands them.

---

## Pro value gap — updated

The original gap (“AI credits + export + goals alone aren’t worth $4.99”) is **narrowed**: **focus mode**, **advanced analytics**, and **export** are now in market. Residual risk: free tier still feels generous if users never hit **focus** or **analytics** depth — instrumentation (focus starts, analytics section views, export attempts) should validate whether free users _feel_ the limit.

---

## Build sequence (updated 2026-03-19)

| #   | Item                                                   | Status                                                                    |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------------- |
| 1   | CSV / JSON export                                      | **Shipped**                                                               |
| 2   | Payment infra (RevenueCat + webhook → `user_profiles`) | **Shipped**                                                               |
| 3   | Focus / Pomodoro (Pro)                                 | **Shipped**                                                               |
| 4   | Advanced analytics (mobile + web)                      | **Shipped**                                                               |
| 5   | Advanced recurrence patterns (Pro)                     | **Shipped**                                                               |
| 6   | "Forget to start" smart reminders                      | **Next** — core UX; increases DAU before Phase 3                          |
| 7   | Document ingestion → task creation (AI Pro)            | **Shipped** — web only; `extract-tasks` edge function + `DocIngestionModal` + Import split-button |
| 8   | Google Calendar sync                                   | **Planned** — highest retention follow-on                                 |
| 9   | AI Daily Planner                                       | **Planned** — natural variable-cost / credit paywall; best after calendar |
| —   | GitHub integration                                     | **Deferred indefinitely**                                                 |
| —   | Granola / Glean integrations                           | **Research only** — see `2026-03-19-next-steps-plan.md`                   |

---

## Deprioritized Features

### Custom Themes / Accent Colors

Low conversion impact. Cosmetic features don't move free→pro at this stage. Remove from near-term roadmap; revisit after analytics show demand.

### Shareable Stat Cards

Won't drive conversions. Users sharing with friends ≠ users upgrading. Good for virality but not for revenue. Revisit if we lean into viral growth.

### GitHub Integration

Niche developer audience. Building it before understanding user demographics is speculative. Validate demand first — if developer users appear in analytics, revisit.

---

## Key Principle

**Conversion happens when the paywall hits something users already want.** Focus and analytics address that; the next increment is **recurrence depth** (power users) and **calendar** (stickiness). Don’t pour paid acquisition into the paywall until funnel metrics show free users repeatedly bumping into gated value.

### Metrics to watch (lightweight)

- Focus: sessions started / completed (event funnel already spec’d in focus plan)
- Analytics: gated section views vs upgrades (proxy for “felt the gap”)
- Export: attempts blocked on free tier
- Subscriber churn after M0/M1 — calendar sync is the designed antidote

---

## Document index

**Active**

- Strategy (this file): `2026-03-19-monetization-strategy.md`
- **Next steps (implementation plan):** `2026-03-19-next-steps-plan.md` — advanced recurrence, smart reminders, document ingestion, Granola/Glean research, Phase 3 order
- Phase 2 (Pro surface area): `2026-03-15-phase2-pro-features.md`
- Phase 3 (big tickets): `2026-03-15-phase3-big-ticket-features.md`

**Completed** (see `monetization/completed/`)

- Phase 1 (payments): `completed/2026-03-15-phase1-payment-integration.md`
- CSV / JSON export plan + design: `completed/2026-03-18-csv-json-export-plan.md`, `completed/2026-03-18-csv-json-export-design.md`
- Subscription management UI: `completed/2026-03-18-subscription-management-ui.md`
- Focus / Pomodoro: `completed/2026-03-20-focus-pomodoro-plan.md`
