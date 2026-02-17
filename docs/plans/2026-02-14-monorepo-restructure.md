# Monorepo Restructure Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Restructure the ScopeIt repo into a clean npm workspaces monorepo with `mobile/`, `web/`, and `shared/` packages.

**Architecture:** Move the Expo/React Native app from the repo root into a `mobile/` subdirectory. Root becomes a thin workspaces shell. Update all path aliases, configs, and imports accordingly.

**Tech Stack:** npm workspaces, Expo SDK 54, Next.js 16, TypeScript

---

### Task 1: Create mobile/ directory and move source files

**Files:**
- Create: `mobile/` directory
- Move from root to `mobile/`: `app/`, `components/`, `constants/`, `contexts/`, `hooks/`, `lib/`, `services/`, `utils/`, `assets/`

**Step 1: Create mobile directory and move source directories**

```bash
cd /Users/cwharris/Documents/GitHubProjects/ScopeIt
mkdir -p mobile
git mv app mobile/app
git mv components mobile/components
git mv constants mobile/constants
git mv contexts mobile/contexts
git mv hooks mobile/hooks
git mv lib mobile/lib
git mv services mobile/services
git mv utils mobile/utils
git mv assets mobile/assets
```

**Step 2: Move mobile config files into mobile/**

```bash
git mv app.json mobile/app.json
git mv babel.config.js mobile/babel.config.js
git mv metro.config.js mobile/metro.config.js
git mv tailwind.config.js mobile/tailwind.config.js
git mv eslint.config.js mobile/eslint.config.js
git mv prettier.config.js mobile/prettier.config.js
git mv global.css mobile/global.css
git mv nativewind-env.d.ts mobile/nativewind-env.d.ts
git mv eas.json mobile/eas.json
git mv cesconfig.jsonc mobile/cesconfig.jsonc
```

**Step 3: Verify files moved correctly**

```bash
ls mobile/
```

Expected: `app/`, `assets/`, `components/`, `constants/`, `contexts/`, `hooks/`, `lib/`, `services/`, `utils/`, `app.json`, `babel.config.js`, etc.

**Step 4: Commit**

```bash
git add -A
git commit -m "refactor: move mobile app source files into mobile/ directory"
```

---

### Task 2: Create mobile/package.json and mobile/tsconfig.json

**Files:**
- Create: `mobile/package.json`
- Create: `mobile/tsconfig.json`

**Step 1: Create mobile/package.json**

Take all mobile-specific deps from the current root `package.json` and move them here:

```json
{
  "name": "mobile",
  "version": "1.0.0",
  "private": true,
  "main": "expo-router/entry",
  "scripts": {
    "start": "expo start",
    "android": "expo run:android",
    "ios": "expo run:ios",
    "prebuild": "expo prebuild",
    "web": "expo start --web",
    "lint": "eslint \"**/*.{js,jsx,ts,tsx}\" && prettier -c \"**/*.{js,jsx,ts,tsx,json}\"",
    "format": "eslint \"**/*.{js,jsx,ts,tsx}\" --fix && prettier \"**/*.{js,jsx,ts,tsx,json}\" --write",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@expo/metro-runtime": "~6.1.2",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-navigation/bottom-tabs": "^7.9.0",
    "@supabase/supabase-js": "^2.88.0",
    "expo": "~54.0.30",
    "expo-auth-session": "^7.0.10",
    "expo-constants": "~18.0.12",
    "expo-dev-client": "~6.0.20",
    "expo-linking": "~8.0.11",
    "expo-router": "~6.0.21",
    "expo-secure-store": "~15.0.8",
    "expo-splash-screen": "~31.0.13",
    "expo-status-bar": "~3.0.9",
    "expo-system-ui": "~6.0.9",
    "expo-web-browser": "~15.0.10",
    "nativewind": "latest",
    "react": "19.2.3",
    "react-dom": "19.2.3",
    "react-icons": "^5.5.0",
    "react-native": "0.81.5",
    "react-native-safe-area-context": "~5.6.0",
    "react-native-screens": "~4.16.0",
    "react-native-url-polyfill": "^3.0.0",
    "react-native-web": "^0.21.0",
    "react-native-worklets": "0.5.1"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/react": "~19.1.10",
    "@types/react-navigation": "^3.0.8",
    "babel-preset-expo": "^54.0.9",
    "eslint": "^9.25.1",
    "eslint-config-expo": "~10.0.0",
    "eslint-config-prettier": "^10.1.2",
    "prettier": "^3.2.5",
    "prettier-plugin-tailwindcss": "^0.5.11",
    "tailwindcss": "^3.4.0",
    "typescript": "~5.9.2"
  }
}
```

**Step 2: Create mobile/tsconfig.json**

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"],
      "@shared/*": ["../shared/*"]
    }
  },
  "exclude": ["../supabase/functions"]
}
```

**Step 3: Commit**

```bash
git add mobile/package.json mobile/tsconfig.json
git commit -m "feat: add mobile package.json and tsconfig.json"
```

---

### Task 3: Update root package.json

**Files:**
- Modify: `package.json` (root)

**Step 1: Replace root package.json with thin monorepo shell**

```json
{
  "name": "scopedin",
  "version": "1.0.0",
  "private": true,
  "workspaces": [
    "mobile",
    "web",
    "shared"
  ],
  "scripts": {
    "web:dev": "npm run dev -w web",
    "web:build": "npm run build -w web",
    "web:lint": "npm run lint -w web",
    "mobile:start": "npm run start -w mobile",
    "mobile:ios": "npm run ios -w mobile",
    "mobile:android": "npm run android -w mobile",
    "mobile:lint": "npm run lint -w mobile",
    "mobile:typecheck": "npm run typecheck -w mobile",
    "generate-types": "npx supabase gen types typescript --project-id ouscsamzunholiaysnor > shared/types/supabase.ts",
    "functions:deploy": "supabase functions deploy",
    "functions:serve": "supabase functions serve --env-file supabase/.env --no-verify-jwt"
  }
}
```

**Step 2: Commit**

```bash
git add package.json
git commit -m "refactor: simplify root package.json to monorepo workspace shell"
```

---

### Task 4: Update .gitignore for monorepo structure

**Files:**
- Modify: `.gitignore` (root)

**Step 1: Update root .gitignore**

Add `mobile/ios`, `mobile/android` patterns (since `ios` and `android` were root-level before). Ensure `node_modules/` covers all workspaces. Keep existing patterns.

```
node_modules/
.expo/
dist/
npm-debug.*
*.jks
*.p8
*.p12
*.key
*.mobileprovision
*.orig.*
web-build/

.env.*
.env

mobile/ios
mobile/android

# macOS
.DS_Store

# Temporary files created by Metro to check the health of the file watcher
.metro-health-check*

# Claude Code
CLAUDE.md
FOR*.md
docs/plans/*
```

**Step 2: Commit**

```bash
git add .gitignore
git commit -m "chore: update .gitignore for monorepo mobile/ paths"
```

---

### Task 5: Reinstall dependencies and verify builds

**Step 1: Delete all node_modules and lockfile, reinstall**

```bash
cd /Users/cwharris/Documents/GitHubProjects/ScopeIt
rm -rf node_modules mobile/node_modules web/node_modules shared/node_modules package-lock.json
npm install
```

**Step 2: Verify web build**

```bash
npm run web:build
```

Expected: Next.js build succeeds.

**Step 3: Verify mobile typecheck**

```bash
npm run mobile:typecheck
```

Expected: TypeScript passes (or known pre-existing errors only).

**Step 4: Commit lockfile**

```bash
git add package-lock.json
git commit -m "chore: regenerate package-lock.json for monorepo structure"
```

---

### Task 6: Update CLAUDE.md for monorepo structure

**Files:**
- Modify: `CLAUDE.md` (root)

**Step 1: Rewrite CLAUDE.md**

Update to reflect the new monorepo structure, commands, and both apps. Keep the Instructions section at the bottom unchanged.

**Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: update CLAUDE.md for monorepo structure"
```

---

### Task 7: Clean up stale root files

**Step 1: Remove root tsconfig.json** (mobile has its own now)

```bash
git rm tsconfig.json
```

**Step 2: Remove any leftover mobile files at root**

Check for stray files that should have been moved (e.g. `.expo/` at root if it exists).

**Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove stale root config files after monorepo restructure"
```
