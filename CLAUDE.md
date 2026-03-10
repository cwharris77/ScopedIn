# CLAUDE.md — ScopedIn

Task management app: mobile (React Native/Expo) + web (Next.js), monorepo.

## Specs (read these)

- Architecture & structure → `.claude/rules/architecture.md`
- Commands → `.claude/rules/commands.md`
- Mobile release flow (OTA vs native) → `.claude/docs/release-flow.md`
- Best practices & pitfalls → `.claude/rules/best-practices.md`
- Backlog → `.claude/docs/backlog/INDEX.md`
- Plans → `.claude/docs/plans/` (see INDEX.md for structure)
- Research → `.claude/docs/research/`

## Code Style

- Prettier: single quotes, 100 char width, trailing commas (es5), bracket same line
- ESLint: `eslint-config-expo` (mobile), `eslint-config-next` (web)
- Imports: `@/*` → app root, `@shared/*` → `shared/`

## Auto-Update Memory (MANDATORY)

**Update memory files AS YOU GO, not at the end.** When you learn something new, update immediately.

| Trigger | Action |
|---------|--------|
| Cooper shares a fact about himself | → Update `.claude/rules/memory-profile.md` |
| Cooper states a preference | → Update `.claude/rules/memory-preferences.md` |
| A decision is made | → Update `.claude/rules/memory-decisions.md` with date |
| Meaningful work completes | → Add to `.claude/rules/memory-sessions.md` |

**Skip:** quick factual questions, trivial tasks with no new info.

**DO NOT ASK. Just update the files when you learn something.**

## Memory Files (read these every session)

- Profile → `.claude/rules/memory-profile.md`
- Preferences → `.claude/rules/memory-preferences.md`
- Decisions → `.claude/rules/memory-decisions.md`
- Sessions → `.claude/rules/memory-sessions.md`
