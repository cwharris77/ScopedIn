# Proposed Mobile Stack — Feasibility Research

> Research: Evaluate proposed stack elements against ScopedIn codebase.  
> Date: 2026-03-17

---

## Summary

| Element | Verdict | Notes |
|---------|---------|-------|
| Expo SDK 55 + Expo Router | ✅ Already in place | No change |
| HeroUI Native | ⚠️ Consider | Requires Uniwind; adds 40+ components |
| React Native Reanimated | ✅ Already in place | No change |
| Skia | ❌ Skip for now | Only if you add graphics-heavy features |
| Tailwind v4 via Uniwind | ⚠️ Migrate when ready | Alternative: NativeWind v5 + Tailwind v4 |
| Zustand + MMKV | ✅ Worth it | Faster than Context + AsyncStorage |
| TanStack Query | ✅ Already in place | No change |
| React Hook Form + Zod | ✅ Already in place | No change |
| i18next + expo-localization | ⚠️ Only if i18n needed | Skip until multi-language is a requirement |
| Hot Updater (R2/D1) | ❌ Not worth it | expo-updates is simpler and already integrated |
| Bun runtime | ⚠️ Optional | Use for package manager; Node for Metro if issues |

---

## Current ScopedIn Mobile Stack

From `mobile/package.json` and `architecture.md`:

- **Framework**: Expo SDK 55, Expo Router
- **Styling**: NativeWind + Tailwind v3 (`tailwindcss ^3.4.0`), `react-native-css-interop`
- **State**: React Context (`AuthContext`, `TasksContext`)
- **Data**: TanStack Query, Supabase
- **Forms**: React Hook Form, `@hookform/resolvers`, Zod (shared)
- **Storage**: `@react-native-async-storage/async-storage`
- **OTA**: `expo-updates` (EAS Updates)
- **Animations**: React Native Reanimated
- **Package manager**: npm (workspaces)

---

## Element-by-Element Analysis

### 1. Framework: Expo SDK 55 + Expo Router

**Verdict: ✅ Already in place**

No change needed. ScopedIn is on `expo ~55.0.5` with Expo Router.

---

### 2. UI: HeroUI Native

**Verdict: ⚠️ Consider — depends on Uniwind migration**

- **What it is**: Component library (40+ components) built on Tailwind v4 + Uniwind.
- **Pros**: Accessible, typed, tree-shaken, good defaults.
- **Cons**: Requires Uniwind (Tailwind v4). ScopedIn uses NativeWind + Tailwind v3.
- **Migration path**: Migrate to Uniwind + Tailwind v4 first, then add HeroUI Native.

**Alternative**: Stay with custom components + NativeWind, or migrate to NativeWind v5 + Tailwind v4 (see `.agents/skills/expo-tailwind-setup`). HeroUI Native is tied to Uniwind.

---

### 3. React Native Reanimated

**Verdict: ✅ Already in place**

`react-native-reanimated ~4.2.1` is already installed. No change.

---

### 4. Skia

**Verdict: ❌ Skip for now**

- **What it is**: `@shopify/react-native-skia` — native 2D graphics.
- **Use cases**: Charts, custom drawings, complex visuals, image filters.
- **ScopedIn**: Task management app. No heavy graphics. Recharts on web; mobile uses simple UI.
- **Recommendation**: Add only if you introduce graphics-heavy features (e.g. custom charts, drawing tools, filters).

---

### 5. Styling: Tailwind v4 via Uniwind + light/dark

**Verdict: ⚠️ Migrate when ready**

**Current**: NativeWind v4-style with Tailwind v3 (`global.css`, `withNativeWind`).

**Options**:

| Path | Pros | Cons |
|-----|------|------|
| **Uniwind + Tailwind v4** | Uniwind-native, HeroUI Native compatible | Different Metro config, `@source` for monorepo |
| **NativeWind v5 + Tailwind v4** | Closer to current setup | Requires `useCssElement` wrappers; see expo-tailwind-setup skill |

**Monorepo**: ScopedIn has `mobile/`, `web/`, `shared/`. Uniwind uses `@source` for external packages. NativeWind v5 + Tailwind v4 is documented in the skill.

**Light/dark**: Both support via CSS variables. ScopedIn already uses dark theme (`#181922`).

**Recommendation**: Plan migration when you want Tailwind v4 or HeroUI Native. Uniwind if you want HeroUI; NativeWind v5 if you prefer minimal change.

---

### 6. State: Zustand + MMKV persistence

**Verdict: ✅ Worth it**

- **Current**: React Context for auth and tasks. AsyncStorage for persistence.
- **Zustand**: Lightweight, no provider boilerplate, good for complex state.
- **MMKV**: 30–100× faster than AsyncStorage, synchronous, Expo-compatible.
- **Integration**: `zustand/middleware` `persist` + `createJSONStorage` with MMKV adapter.

**Migration**: Replace `AuthContext` and `TasksContext` with Zustand stores. Use MMKV for auth tokens, user prefs, offline cache.

---

### 7. Data Fetching: TanStack Query

**Verdict: ✅ Already in place**

`@tanstack/react-query ^5.90.21` is installed. No change.

---

### 8. Forms: React Hook Form + Zod

**Verdict: ✅ Already in place**

- `react-hook-form ^7.71.2`
- `@hookform/resolvers ^5.2.2`
- `zod ^3.25.76` in shared

No change.

---

### 9. i18n: i18next + expo-localization

**Verdict: ⚠️ Only if multi-language is required**

- **expo-localization**: Already in dependency tree (PostHog peer).
- **i18next**: Standard i18n library.
- **ScopedIn**: No i18n today. No evidence of multi-language plans.

**Recommendation**: Add only when you need multiple languages. Until then, skip to avoid extra complexity.

---

### 10. OTA Updates: Hot Updater with Cloudflare R2/D1

**Verdict: ❌ Not worth it**

- **Current**: `expo-updates` (EAS Updates). OTA via `eas update --channel production`.
- **Hot Updater**: Self-hosted OTA (CodePush alternative). Requires:
  - Cloudflare Workers + D1 + R2
  - `@hot-updater/server`, Drizzle, Hono
  - Wrangler deploy and ops

**Comparison**:

| | expo-updates | Hot Updater |
|---|--------------|-------------|
| Setup | Built-in, EAS | Self-hosted server |
| Ops | Minimal | You run and maintain |
| Cost | EAS plan | Cloudflare + your time |
| ScopedIn | Already integrated | New infra |

**Recommendation**: Stay with expo-updates. Hot Updater only makes sense if you need full control, custom hosting, or want to avoid EAS.

---

### 11. Runtime: Bun

**Verdict: ⚠️ Optional — use with caution**

- **Pros**: Faster installs, faster startup, native TypeScript.
- **EAS**: EAS detects Bun and uses it for builds.
- **Metro**: Known issue — Metro can fail to resolve transitive deps when using Bun as package manager (`node_modules/.bun/` layout). Workarounds: add transitive deps explicitly or adjust Metro.
- **Monorepo**: Expo SDK 52+ has better monorepo support with Bun.

**Recommendation**: You can try Bun for `bun install` and scripts. If Metro resolution fails, use npm/pnpm. Keep Node for dev server if needed.

---

## Recommended Adoption Order

1. **Zustand + MMKV** — Low risk, clear improvement over Context + AsyncStorage.
2. **Tailwind v4 + Uniwind or NativeWind v5** — When you want v4 or HeroUI.
3. **HeroUI Native** — After Uniwind migration, if you want a component library.
4. **i18n** — If you add multi-language support.
5. **Bun** — Optional; try for package manager, fall back if Metro breaks.

**Skip**:

- Skia (unless you add graphics-heavy features)
- Hot Updater (expo-updates is sufficient)

---

## References

- [Uniwind Quickstart](https://docs.uniwind.dev/quickstart)
- [HeroUI Native](https://v3.heroui.com/docs/native/getting-started)
- [Hot Updater + Cloudflare](https://hot-updater.dev/docs/custom/hosting/cloudflare)
- [Zustand + MMKV](https://github.com/mrousavy/react-native-mmkv/blob/main/docs/WRAPPER_ZUSTAND_PERSIST_MIDDLEWARE.md)
- [Expo + Bun](https://docs.expo.dev/guides/using-bun)
- [Metro + Bun issue](https://github.com/expo/expo/issues/41995)
- `.agents/skills/expo-tailwind-setup/SKILL.md` — NativeWind v5 + Tailwind v4
