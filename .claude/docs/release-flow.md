# Mobile Release Flow — OTA vs Native Build

Ensures OTA updates never break devices on older app versions.

## How It Works

- **runtimeVersion** = `app.json` version (via `"policy": "appVersion"`)
- OTA updates only go to devices whose **native build** has the same runtimeVersion
- Example: Build 1.0.0 → only 1.0.0 devices get OTAs published for 1.0.0

## Pre-Release Checklist: OTA or Native?

Before releasing, answer: **Does this change require a new native build?**

| Requires new build? | Examples |
|---------------------|----------|
| **Yes**             | New Expo plugin, new permission, `app.json` changes (splash, icons, scheme), Expo SDK upgrade, new native dependency |
| **No**              | New JS-only npm package, React/component changes, API changes, shared hook changes, UI tweaks |

**Rule:** If you're unsure, do a native build. OTA is only safe for pure JS changes.

## Release Paths

### Path A: OTA-Only (JS changes)

1. Run `npm run fix-all && npm test`
2. Commit and push to main
3. Publish OTA:
   ```bash
   cd mobile && eas update --channel production --message "Brief description"
   ```
4. Devices with the **current** `app.json` version get the update on next launch

### Path B: Native Build Required

1. Run `npm run fix-all && npm test`
2. Bump version (or let EAS auto-increment):
   - Edit `mobile/app.json` → `expo.version` (e.g. 1.0.0 → 1.1.0)
   - Or rely on `"autoIncrement": true` in `eas.json` for build number
3. Commit and push
4. Create a version tag to trigger build:
   ```bash
   git tag v1.1.0 && git push origin v1.1.0
   ```
5. Wait for EAS build to complete
6. Submit to stores: `eas submit` (or your CI flow)
7. **After** the new build is in stores (or at least built), you can publish OTAs for that version

### Path C: Native Build + Immediate OTA Fix

If you need to fix something right after a native release:

1. Make the fix (JS-only)
2. Ensure `app.json` version matches the build you just released
3. `eas update --channel production --message "Fix: ..."`
4. Users who already updated to the new version get the fix via OTA

## Version Tracking (Optional)

Keep a simple log so you know which versions are "live" and when OTAs are safe:

```
## Release log
- 1.0.0 — Native build 2026-03-XX. In stores. OTA-safe for JS-only changes.
- 1.1.0 — Native build 2026-0X-XX. In stores. OTA-safe for JS-only changes.
```

Or use GitHub Releases / EAS dashboard as the source of truth.

## Beta vs Production

- **Beta:** You can publish OTA without bumping `app.json` version. All beta builds with the same version share OTAs — simpler for internal testing.
- **Production:** Bump version when doing a new store release so OTA targets the correct user base.

## Safety Rules

1. **Never publish OTA with a higher `app.json` version than your latest store build** — Users on the old version would not get it (correct), but you might forget and think you've "released" when you haven't.
2. **After a native build, wait for it to be in stores (or at least built) before publishing OTA** — Otherwise the OTA targets a version no one has yet.
3. **When in doubt, do a native build** — Safer than risking a broken OTA.

## Quick Reference

| Action              | Command                                                |
|---------------------|--------------------------------------------------------|
| OTA to production   | `cd mobile && eas update --channel production -m "..."` |
| OTA to preview      | `cd mobile && eas update --channel preview -m "..."`    |
| Trigger native build| `git tag v1.x.x && git push origin v1.x.x`            |
| Check build status  | `eas build:list` or EAS dashboard                      |
