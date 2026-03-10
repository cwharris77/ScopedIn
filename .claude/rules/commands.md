# Commands

Run from the repo root.

## Web
- `npm run web:dev` — Start Next.js dev server
- `npm run web:build` — Production build
- `npm run web:lint` — Lint web app
- `npm run web:typecheck` — TypeScript type check
- `npm run web:format` — Format web app

## Mobile
- `npm run mobile:start` — Start Expo dev server
- `npm run mobile:ios` — Run on iOS
- `npm run mobile:android` — Run on Android
- `npm run mobile:lint` — Lint mobile app
- `npm run mobile:typecheck` — TypeScript type check
- `npm run mobile:format` — Format mobile app

## Testing
- `npm test` — Run all tests (vitest for web/shared + jest for mobile)
- `npm run test:web` — Run web unit tests (vitest)
- `npm run test:shared` — Run shared unit tests (vitest) ⚠️ BROKEN — use `npx vitest run tests/unit/shared/` directly
- `npm run test:mobile` — Run mobile tests (jest)
- `npm run test:watch` — Watch mode for vitest
- `npm run test:mobile:watch` — Watch mode for jest
- `npm run test:coverage` — Full coverage report
- `npm run test:e2e` — End-to-end tests (Playwright, from `web/playwright.config.ts`)

Tests live in `tests/unit/{web,shared,mobile}/` and `tests/e2e/`.

## Code Quality
- `npm run lint` — Lint all packages
- `npm run lint:fix` — Lint and auto-fix all packages
- `npm run format` — Format all packages
- `npm run fix-all` — Format + lint:fix in one shot

## Supabase
- `npm run generate-types` — Regenerate Supabase types into `shared/types/supabase.ts`
- `npm run functions:serve` — Serve edge functions locally (deploy happens automatically on merge via CI)

## Git Worktrees

Env vars are shared across worktrees via `.envrc` + direnv. The `.envrc` uses
`git rev-parse --git-common-dir` to resolve env files from the main repo root,
so `.env`, `web/.env.local`, and `supabase/.env` are always found regardless of
where the worktree lives.

**One-time setup per worktree:**
```bash
direnv allow   # run once after cd'ing into a new worktree
```

After that, all env vars load automatically on every shell entry.

## EAS / OTA

See `.claude/docs/release-flow.md` for OTA vs native build workflow and safety rules.

- `eas update --channel production --message "..."` — Push OTA update to production
- `eas update --channel preview --message "..."` — Push OTA update to preview
- `eas env:create` — Add EAS environment variable (replaces deprecated `eas secret:create`)
- `eas build --platform android --profile production` — Trigger production Android build
