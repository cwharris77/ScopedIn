# Memory: Preferences

How Cooper likes things done. Follow these without being asked.

## Communication
- Short and direct responses — no filler, no emojis unless asked
- Reference code by `file:line_number` so he can jump there
- Don't propose changes to code you haven't read first

## Code Style
- No over-engineering — minimum complexity for current task
- No unsolicited refactors, docstrings, or "improvements" beyond what's asked
- No backwards-compat hacks — delete unused code cleanly
- Prettier: single quotes, 100 char width, trailing commas (es5)

## Workflow
- Check for existing hooks/utils/components before creating new ones
- Always read a file before editing it
- Run verification before claiming something is fixed or complete
- **Always run `npm run fix-all` before committing** — lint failures in CI are a recurring issue
- Use gstack skills for all web browsing and QA — `/browse` for navigation, `/qa` for testing, `/design-review` for visual review, etc. Never use browser MCP tools directly.
- Write all gstack design docs and plans into the repo they relate to (e.g., `.claude/docs/plans/`) — not to `~/.gstack/projects/`.
