# Monetization Strategy — PM Review (2026-03-19)

Captures the full PM assessment and decisions from the March 2026 strategy review. Reference this when making prioritization calls.

---

## Pricing (confirmed)

| Plan | Price | Notes |
|------|-------|-------|
| Monthly | $4.99/mo | Standard |
| Annual | $39.99/yr | ~$3.33/mo, ~33% savings |
| Lifetime | $99.99 | One-time |

**Founding member discount (under consideration):** $2.99/mo or $24.99/yr for the first 100–200 users while the feature set is thin. Accept fewer dollars now to lock in early adopters and gather usage data before a harder paywall push.

Decision: not yet committed — revisit once payment infra is live and we can measure conversion rate at full price.

---

## Current Pro Value Gap

The current Pro tier (more AI credits + CSV export + unlimited goals) is **not worth $4.99/mo** for most users. The feature delta between free and pro is too narrow to justify the ask.

**What's missing before a serious monetization push:**
1. Focus/Pomodoro timer — something users actively use every session
2. Advanced analytics — per-project/per-tag breakdowns that free users want but can't access

Until these ship, the paywall should exist but we should not actively drive traffic to it.

---

## Build Sequence (confirmed)

1. **Finish CSV export PR** (#123) — in review
2. **Payment infra** (Phase 1, already complete)
3. **Focus/Pomodoro timer** — Priority #1 next feature
4. **Advanced analytics** (mobile + web) — Priority #2, high conversion driver
5. **Google Calendar sync** — Priority #3, the single biggest retention feature
6. **AI Daily Planner** — Priority #4, natural LLM cost paywall
7. ~~GitHub integration~~ — **deferred indefinitely**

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

**Conversion happens when the paywall hits something users already want.** The focus timer and advanced analytics need to ship first so free users are already hitting the limit before we push upgrades. Don't invest in marketing the paywall until the value gap is closed.
