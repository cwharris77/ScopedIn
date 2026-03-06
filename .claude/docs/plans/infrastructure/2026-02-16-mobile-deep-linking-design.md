# Mobile Deep Linking Design

## Overview

Enable iOS universal links so that auth callback URLs from `https://scopedin.app` open the mobile app directly (invite links, magic links, password reset).

## Changes

### mobile/app.json
Add `associatedDomains` to iOS config.

### web/app/.well-known/apple-app-site-association/route.ts
New route handler serving the AASA JSON for `/auth/callback` path.

### mobile/lib/supabase.ts
Add HTTPS redirect URL constant for email-based auth flows.

### mobile/contexts/AuthContext.tsx
Use `https://scopedin.app/auth/callback` for email flows (signUp, magic link).
Keep `scopedin://callback` for OAuth in-app browser flows.

### Supabase Dashboard
Add `https://scopedin.app/auth/callback` to allowed redirect URLs.

## Post-implementation
- Replace `YOUR_TEAM_ID` placeholder in AASA with real Apple Team ID
- Run `expo prebuild` to regenerate native project with associated domains
- Rebuild and deploy to TestFlight
