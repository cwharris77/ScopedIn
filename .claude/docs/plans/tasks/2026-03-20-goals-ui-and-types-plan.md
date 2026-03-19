# Goals: UI & types — plan and open questions

**Status:** Draft — awaiting product answers (see [Questions](#questions-types-of-goals)).  
**Related:** Insights `GoalCards` (web + mobile), `supabase/functions/analyze-tasks/goals.ts`, `shared/hooks/useGoals`, `shared/utils/goals.ts`.

---

## Plan: goals product (UI + types)

### Context (current state)

- **Types in DB / edge:** `accuracy`, `cadence`, `hours`, plus `consistency` / `custom` in the check constraint; checkpoints fully implement accuracy, cadence, and hours.
- **UI:** Web + mobile `GoalCards` with type pills, numeric target, optional **project/tag** scope, tier limits, checkpoint “Last wk” line.
- **Gaps for a “v2”:** Decide the **goal catalog** (what we promise users), align **UI** to that catalog, finish or remove **placeholder types**, and tighten **copy / empty / error** states.

### Phase 1 — Product definition (short)

- Lock a **small set of goal templates** (name, definition, unit, default targets, whether scope is allowed, pro vs free).
- For each type: define **minimum data** (e.g. hours needs `actual_seconds`; accuracy needs estimates + completions).
- Decide **one primary “add goal” flow**: wizard vs single form (today: compact form).

### Phase 2 — Types & server truth

- Extend or replace `consistency` / `custom` with **clear, testable definitions** *or* drop them from the CHECK and UI until defined.
- Keep **one source of truth** for “how we score this week” in `computeCheckpoints` (mirror in insights only with documented limits, e.g. task fetch caps).
- Add **validation** on insert (e.g. reject impossible targets) if we want fewer “empty” goals.

### Phase 3 — UI

- **Picker:** goal **type** → **scope** → **target** (with sane defaults and help text per type).
- **List:** show type, scope, target, last week actual, streak; consider **progress bar** for non-boolean feel (e.g. 7h / 10h).
- **Empty / low data:** explain what to do (“Log time on completed tasks to use hours goals”).
- **Pro:** clarify what’s free vs pro (count of goals vs scoped goals vs types).

### Phase 4 — Quality

- Unit tests for label/formatting, duplicate rules, and checkpoint math where feasible.
- Analytics: type + scope + tier (partially present today).

---

## Questions: types of goals

1. **North star:** Should goals be **weekly only** forever, or do we want **monthly / rolling 7-day** soon? (Affects UX copy and streak logic.)

2. **Hours:** Should “tracked” mean **only `actual_seconds`**, or also **estimated time** when actual is missing? (Large product difference.)

3. **Accuracy:** Is **per-task accuracy** (current) the right definition, or do users think “I hit my estimates on average across time”?

4. **Cadence:** Count **completed tasks** only, or include **started / in progress** for habit goals?

5. **`consistency`:** Something like **“complete ≥1 task on ≥4 distinct days”** or **“same cadence as last month”**? If there’s no crisp rule, should we **hide the type** until we do?

6. **`custom`:** **Power user / JSON**, **admin-only**, or **remove** until v2?

7. **Scoped goals:** Should **accuracy** on a project use **only tasks in that project** (current) — and should we **say that explicitly** in insights (“Your *Work* project accuracy was …”)?

8. **Conflicts:** Can a user have **both** a global and a scoped goal of the **same type** (allowed today). Is that intentional?

---

## Questions: UI

9. **Density:** Is the Insights card **too tall** now (scope + three types)? Prefer a single **“Add goal” sheet/modal** on both platforms?

10. **Scope:** On mobile, is the **modal** OK long-term, or **inline chips** (e.g. project color dots) without a second step?

11. **Hours input:** Are **decimals** (e.g. 7.5h) important, or **snap to 0.5h** everywhere?

12. **Validation:** Should **Add** be disabled with **inline error** (“Pick a project”) vs silent disable?

13. **Progress:** **Linear progress** (“70% of goal”) for hours/cadence, or keep **Met/Missed** only?

14. **Education:** Per type, show a **one-line tooltip** (“Based on completed tasks last Mon–Sun”)?

15. **Free vs Pro:** Should **scoped goals** be Pro-only for simplicity, or stay available with the **1 active goal** cap?

---

## Next step

Reply with answers (any order). If you name a priority — **simplicity**, **power users**, or **monetization** — fold that into a tighter v2 spec and tickets.
