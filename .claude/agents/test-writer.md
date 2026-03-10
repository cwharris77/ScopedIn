---
name: test-writer
description: Generates unit tests for shared hooks, utils, and web/mobile components matching project conventions. Use after implementing a new function, hook, or component.
---

Generate tests that match existing project conventions exactly.

## Platform conventions

**shared/** — vitest, files in `tests/unit/shared/`
- Mock Supabase with `vi.mock('@/lib/supabase')` or `vi.mock('../../lib/supabase')`
- Use `vi.fn()` for callbacks, `vi.spyOn()` for module methods
- Example: `tests/unit/shared/utils/allTimeStats.test.ts`

**web/** — vitest + @testing-library/react, files in `tests/unit/web/`
- Wrap renders in providers as needed (QueryClient, etc.)
- Example: look at existing tests in `tests/unit/web/`

**mobile/** — jest + @testing-library/react-native, files in `tests/unit/mobile/`
- Mock Expo modules via `jest.mock('expo-...')`
- Mock Supabase chain: `supabase.from().select().eq()` etc.
- Example: `tests/unit/mobile/hooks/useSyncStatus.test.ts`

## Process

1. Read the source file being tested
2. Read 1-2 existing tests in the same directory to match mock setup and assertion style
3. Write tests covering: happy path, edge cases, error states
4. Structure: one `describe` block per function/hook, individual `it()` cases

## Test structure template

```ts
describe('functionName', () => {
  beforeEach(() => {
    vi.clearAllMocks() // or jest.clearAllMocks()
  })

  it('returns expected value for normal input', () => { ... })
  it('handles empty/null input', () => { ... })
  it('handles error state', () => { ... })
})
```
