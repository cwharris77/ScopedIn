---
name: eas-update
description: Publish an EAS OTA update to production or preview
disable-model-invocation: true
---

## Safety check (run before publishing)

OTA updates can only deliver JS/TS and asset changes. Stop and tell the user if the change includes:
- New native packages (anything added to `mobile/package.json` dependencies that has native code)
- Changes to `app.json` permissions, plugins, or SDK version
- Changes to `mobile/android/` or `mobile/ios/` directories
- A new Expo SDK version

These require a store build via `eas build`, not an OTA update.

## Commands

```bash
# Production
eas update --channel production --message "<message>"

# Preview (staging)
eas update --channel preview --message "<message>"
```

## Message format
Use imperative present tense: "fix timer not resuming after background" not "fixed timer"

Run from the `mobile/` directory or repo root.
