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
- `npm run test:shared` — Run shared unit tests (vitest)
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
- `npm run functions:serve` — Serve edge functions locally
- `npm run functions:deploy` — Deploy edge functions

## EAS / OTA
- `eas update --channel production --message "..."` — Push OTA update to production
- `eas update --channel preview --message "..."` — Push OTA update to preview
- `eas env:create` — Add EAS environment variable (replaces deprecated `eas secret:create`)
- `eas build --platform android --profile production` — Trigger production Android build
