# CLAUDE.md — ScopedIn

Task management app: mobile (React Native/Expo) + web (Next.js), monorepo.

## Specs (read these)

- Architecture & structure → `.claude/rules/architecture.md`
- Commands → `.claude/rules/commands.md`
- Best practices & pitfalls → `.claude/rules/best-practices.md`
- Backlog → `.claude/docs/backlog/`
- Plans → `.claude/docs/plans/`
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

## Instructions

For every project, write a detailed `FOR[cooper].md` that explains the whole project in plain language — architecture, structure, tech decisions, bugs encountered and fixed, lessons learned. Make it engaging; use analogies and anecdotes. Not boring docs.
