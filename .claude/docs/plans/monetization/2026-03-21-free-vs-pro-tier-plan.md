# Free vs Pro Tier Restructure (2026-03-21)

> **Context:** Pre-PMF, 1 user. Goal is to get to 20 real users and validate habit formation
> before optimizing conversion. RevenueCat trial: **7 days**.

---

## Decision

The core draw of ScopedIn is habit formation through time tracking. Free users must
experience enough of the product to build that habit. Gating the most differentiated
features (focus mode) before habit is formed kills retention before it starts.

**Conversion happens when the paywall hits something users already want.** Users need to
want focus mode before we gate it — that means they must use it first.

---

## Tier Structure

### Free (permanent, no trial required)

| Feature | Notes |
|---------|-------|
| Unlimited tasks | Core product |
| Time tracking (start/pause/stop timer) | Core product |
| Basic recurrence (daily, weekly, monthly) | Core habit loop |
| Basic analytics (last 7 days, simple charts) | Reinforces habit — "look what you did this week" |
| 1 active goal | Enough to experience goals |
| 5 AI credits/week | Enough to experience AI insights |

### Pro (trial unlocks everything for 7 days, then requires subscription)

| Feature | Why Pro |
|---------|---------|
| Focus / Pomodoro mode | Emotionally salient, high-frequency — the hook |
| Advanced analytics (full history, trends, depth) | Power user data ownership |
| Advanced recurrence (custom patterns, bi-weekly, weekdays-only, etc.) | Power user planning |
| Export (CSV/JSON) | Data ownership / lock-in escape hatch |
| Unlimited goals | Power user goal tracking |
| 30 AI credits/week | Heavy AI users |

---

## Code Changes Required

### `shared/utils/tierGating.ts`

```ts
free: {
  maxActiveGoals: 1,
  aiCreditsPerWeek: 5,      // was 7
  canExport: false,
  advancedRecurrence: false,
  canAdvancedAnalytics: false,
  canFocusMode: false,       // unchanged — trial handles this
},
```

**No change to `canFocusMode: false`** — the 7-day trial in RevenueCat gives free users
full Pro access including focus mode. After trial ends, they hit the gate and know exactly
what they're missing.

### Trial entitlement flow (RevenueCat)
- Trial already configured in RevenueCat (7 days)
- On first launch / first sign-in, trigger trial start prompt
- Trial gives full Pro entitlement via existing webhook → `user_profiles.tier = 'pro'`
- After trial ends, RevenueCat webhook fires → tier reverts to `'free'`

### Post-trial experience
- When `canFocusMode` gate is hit: show contextual upgrade prompt — "Your trial ended.
  Upgrade to keep Focus mode." — not a generic paywall
- Same pattern for advanced analytics and export gates

---

## What Does NOT Change

- Basic analytics stays free — it's the habit reinforcement loop, not a Pro differentiator
- Core task/timer flow stays free — this is the product
- AI credits stay partially free (5/week) — enough to experience insights, not enough
  to rely on them without upgrading

---

## Open Questions

- [ ] Should the trial start automatically on signup, or be user-triggered ("Start free trial")?
  - Auto-start = more users experience Pro; user-triggered = higher intent signal
  - **Recommendation:** Auto-start. At this stage, more exposure beats cleaner data.
- [ ] What is the post-trial upgrade prompt UX? (separate plan if needed)

---

## Success Metrics

Once at 20+ users:
- % of free users who start a focus session during trial
- % of trial users who convert to paid
- Retention at day 7 vs day 14 (does trial end cause churn?)
