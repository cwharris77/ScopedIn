---
name: block-dangerous-commands
enabled: true
event: bash
pattern: rm\s+-rf|git\s+push\s+.*--force|git\s+reset\s+--hard|chmod\s+777|chown\s+root
action: block
---

🚫 **Dangerous command blocked**

This command matches a rule that requires explicit user confirmation before proceeding:

- `rm -rf` — recursive force delete, permanent data loss
- `git push --force` — can overwrite remote history
- `git reset --hard` — discards all local changes permanently
- `chmod 777` / `chown root` — dangerous permission/ownership changes

**Do not proceed.** Ask the user to confirm this command explicitly before running it.
