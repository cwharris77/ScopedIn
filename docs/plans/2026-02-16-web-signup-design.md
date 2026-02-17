# Web Signup Page Design

## Overview

Add a `/signup` page to the web app matching mobile's signup flow. Currently web only has a login page with no way for new users to create an account.

## Changes

### New files
- `web/app/signup/page.tsx` — client component wrapper
- `web/app/signup/signup-form.tsx` — email, password, confirm password form + OAuth buttons

### Modified files
- `web/lib/supabase/middleware.ts` — add `/signup` to public paths
- `web/app/login/login-form.tsx` — add "Don't have an account? Sign Up" link
- `web/app/auth/callback/route.ts` — add error handling for failed code exchange
- `web/app/about/page.tsx` — change CTA buttons from `/login` to `/signup`
- `supabase/templates/invite.html` — no change needed (ConfirmationURL goes through Supabase auth flow)

### Signup form behavior
- Fields: email, password, confirm password
- Client-side validation: passwords must match
- Calls `supabase.auth.signUp()` with `emailRedirectTo` to `/auth/callback`
- Success: show "Check your email" message
- Error: show inline error
- Includes Google + GitHub OAuth (same as login)

### Navigation
- Login → "Don't have an account? Sign Up" → `/signup`
- Signup → "Already have an account? Sign In" → `/login`
- About page CTAs → `/signup`

### Styling
- Matches existing login page layout and colors
