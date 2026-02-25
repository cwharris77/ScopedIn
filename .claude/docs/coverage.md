# Test Coverage

## Target: 98%+ for all categories

Coverage is configured for **statements, branches, functions, and lines**. Current thresholds are set to pass CI; the goal is 98%+ across all categories. See "Reaching 98%+" below.

## Exclusions

- **Radix UI** (`web/components/ui/*`): External component wrappers — we test usage in consuming components.
- **Supabase init** (`web/lib/supabase/client.ts`, `server.ts`, `mobile/lib/supabase.ts`): Library setup — we mock Supabase and test app logic that uses it.
- **App routes** (`web/app/**`, `mobile/app/**`): Integration-level; covered by E2E tests.
- **Contexts** (`mobile/contexts/*`): Tested indirectly via components.

## Current scope (Vitest)

Included in coverage:

- `shared/constants`, `shared/validation`, `shared/utils`, `shared/services`, `shared/hooks/useGoals`
- `web/components`: CollapsibleAllTimeStats, FilterBar, GoalCards, MilestoneCallouts, SegmentPicker, StatsCards, TaskCard, TaskFormFields

## Current scope (Jest – mobile)

- `mobile/components`, `mobile/constants`, `mobile/lib/cn`, `mobile/services`, `mobile/utils`
- Excluded: `mobile/app`, `mobile/contexts`, `mobile/hooks`, `mobile/lib/supabase.ts`, `mobile/lib/posthog.ts`

## Reaching 98%+

**Current coverage (after latest improvements):**

- **Vitest (web + shared)**: ~95% lines, ~95% statements, ~89% functions, ~77% branches
- **Jest (mobile)**: ~95% lines, ~94% statements, ~83% functions, ~88% branches

**Key improvements made:**
- TaskFormFields: TagCreatePopover callback, seconds/elapsed inputs, onBlur clamping, minutes >59 block
- useGoals: getStreakForGoal (daysSince >14, consecutive 5–9 day gaps, break on non-consecutive)
- Mobile FilterBar: active project/tag chips, projects section, sheet project toggle
- Mobile GoalCards: loading, empty, custom/cadence labels, No data yet, Missed
- Mobile TaskCard: paused status, project indicator
- MilestoneCallouts: unknown type formatting
- SegmentPicker: value not in options fallback
- Dropdown: icon prop

**Remaining gaps (harder to reach 98%):**
1. **Branch coverage**: Error paths in useGoals (addGoal/deactivateGoal DB errors), logger fallbacks
2. **Animation/layout**: SegmentPicker, PriorityPicker depend on onLayout; unit tests often don't trigger layout
3. **TaskFormFields**: A few onBlur/edge branches remain
