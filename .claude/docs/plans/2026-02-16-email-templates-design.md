# Email Templates Design

## Overview

Create 6 branded HTML email templates for Supabase auth flows, stored in `supabase/templates/` and referenced in `config.toml`.

## Templates

| Template | Subject | CTA |
|---|---|---|
| Invite | "You've been invited to ScopedIn" | "Accept Invitation" |
| Confirm signup | "Confirm your ScopedIn account" | "Confirm Email" |
| Reset password | "Reset your ScopedIn password" | "Reset Password" |
| Magic link | "Your ScopedIn login link" | "Sign In" |
| Email change | "Confirm your new email address" | "Confirm Email Change" |
| Reauthentication | "ScopedIn security verification" | "Verify Identity" |

## Visual Design

- Dark background (#181922) with card body (#1f2937), matching the app
- "ScopedIn" wordmark header with "In" in teal (#087f8c)
- Teal CTA button, white text, rounded
- Muted footer with scopedin.app link and safety disclaimer
- Table-based layout for email client compatibility
- Mobile responsive, dark-mode friendly

## Best Practices

- Preheader text for email client previews
- Plain link fallback below CTA button
- "If you didn't request this" safety disclaimer
- System font stack (no web fonts)
- 560px max-width, 16px+ body font

## File Structure

```
supabase/templates/
  invite.html
  confirm.html
  recovery.html
  magic_link.html
  email_change.html
  reauthentication.html
```

Config added to `supabase/config.toml` via `[auth.email.template.*]` sections.
