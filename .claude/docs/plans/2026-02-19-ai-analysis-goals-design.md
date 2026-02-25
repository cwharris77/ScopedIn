# AI Analysis & Goals: Personalized, Actionable, Memorable

**Goal**: Make AI analysis the main pull of the app — more personalized, useful, with real goals users can shoot for and remember when they hit or miss.

---

## 1. Data You Can Use Today (No Schema Changes)

| Data | Source | Use in AI |
|------|--------|-----------|
| **Per-task accuracy** | `estimated_minutes`, `actual_seconds` | Overall %, variance patterns |
| **Project** | `tasks.project_id` → `projects.name` | "You scope better on Client X than Y" |
| **Tags** | `task_tags` → `tags.name`, `tags.color` | "Coding tasks: 65% accuracy vs Meetings: 90%" |
| **Priority** | `tasks.priority` | "High-priority tasks tend to run over" |
| **Time span** | `completed_at`, `started_at` | "Tasks completed in the afternoon run 15% over" |
| **Category** | `tasks.category` | Legacy, but still present |
| **Weekly/rolling trends** | Derived from `completed_at` | "You're improving" or "Last 2 weeks dipped" |

**Today’s gap**: The edge function only fetches `name, category, estimated_minutes, actual_seconds`. It ignores project, tags, priority, and time. You can personalize a lot by expanding the fetch and passing richer data to Gemini.

---

## 2. New Tables & Indexes

### 2.1 `user_goals`

Stores what the user is aiming for. Supports both system-suggested and user-set goals.

```sql
CREATE TABLE public.user_goals (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('accuracy', 'consistency', 'cadence', 'custom')),
  
  -- Goal definition
  target_value numeric,           -- e.g. 85 for "85% accuracy"
  target_unit text,              -- e.g. 'percent', 'tasks_per_week'
  window_days integer,           -- e.g. 7 for weekly, 30 for monthly
  
  -- Optional: scope (e.g. per project, per tag)
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  tag_id uuid REFERENCES public.tags(id) ON DELETE SET NULL,
  
  -- Meta
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX idx_user_goals_user_active ON public.user_goals (user_id, is_active) WHERE is_active;
```

### 2.2 `goal_checkpoints`

Periodic snapshots: “did the user meet their goal in this window?”

```sql
CREATE TABLE public.goal_checkpoints (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id uuid REFERENCES public.user_goals(id) ON DELETE CASCADE,
  
  -- Window
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  
  -- Outcome
  achieved boolean NOT NULL,
  actual_value numeric,           -- e.g. 82 (actual accuracy %)
  task_count integer DEFAULT 0,
  
  created_at timestamptz DEFAULT now() NOT NULL,
  
  UNIQUE (goal_id, window_start)
);

CREATE INDEX idx_goal_checkpoints_user_window 
  ON public.goal_checkpoints (user_id, window_end DESC);
CREATE INDEX idx_goal_checkpoints_goal 
  ON public.goal_checkpoints (goal_id, window_start DESC);
```

### 2.3 `user_milestones`

“First time you hit X” — one-row events for celebration.

```sql
CREATE TABLE public.user_milestones (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  milestone_type text NOT NULL,   -- e.g. 'first_90_accuracy', '5_tasks_week', 'streak_3'
  achieved_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb,                -- extra context, e.g. { "accuracy": 91, "task_count": 8 }
  
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX idx_user_milestones_user ON public.user_milestones (user_id, achieved_at DESC);
```

### 2.4 Extend `task_analyses`

Keep caching AI output, but add structured fields for goals/milestones.

```sql
-- Optional: add columns to task_analyses for richer caching
ALTER TABLE public.task_analyses
  ADD COLUMN IF NOT EXISTS goals_snapshot jsonb,  -- goals active at analysis time
  ADD COLUMN IF NOT EXISTS milestones_hit jsonb;   -- ["first_90_accuracy"] that run
```

---

## 3. Richer Input Data for the AI (Immediate Win)

Expand the `analyze-tasks` edge function to fetch and pass:

```ts
// Current fetch (narrow)
.select('name, category, estimated_minutes, actual_seconds, status')

// Richer fetch (with joins)
.select(`
  name,
  description,
  category,
  estimated_minutes,
  actual_seconds,
  completed_at,
  started_at,
  priority,
  project_id,
  projects(name, color)
`)
// Plus separate: task_tags + tags for each task
```

**Structured context for Gemini**:

- Accuracy by project (e.g. `"Client Alpha": 78%, "Internal": 92%`)
- Accuracy by tag (e.g. `"coding": 70%, "meetings": 88%`)
- Average variance (over vs under)
- Weekly/rolling trend (improving, flat, declining)
- Last N analyses for “you’ve been here before” narrative

---

## 4. Prompt Architecture (`.md` Files)

Move prompts into maintainable files:

```
supabase/functions/analyze-tasks/
  prompts/
    system.md         # Role, tone, constraints
    analysis.md       # Main analysis prompt template
    goals.md          # Goal-setting / progress prompt
    milestones.md     # "First time you hit X" copy
```

### `system.md`

```markdown
# Role
You are a scoping coach for a productivity app. You analyze how users estimate vs actual task time.

# Tone
Encouraging, specific, actionable. Never condescending. Use "you" and concrete examples.

# Output
Structured JSON: summary, insights[], recommendations[]
```

### `analysis.md` (template)

```markdown
# Task
Analyze this user's task completion data. Compare expected vs actual times. Identify patterns.

# Context
- Overall accuracy: {{overall_accuracy}}%
- Accuracy by project: {{accuracy_by_project}}
- Accuracy by tag: {{accuracy_by_tag}}
- Trend: {{trend_summary}}
- Active goals: {{active_goals}}
- Recent milestones: {{recent_milestones}}

# Data
{{task_data_json}}

# Instructions
- Reference their goals if set (e.g. "You're 3% from your 85% target")
- Call out wins and near-misses
- Give ONE primary recommendation they can act on this week
```

---

## 5. Goal Flow: Meet / Fail

1. **Define goals** (in settings or via AI suggestion)
   - e.g. “Hit 85% accuracy” (weekly window)
   - e.g. “Complete at least 5 tasks per week”

2. **Compute checkpoints**
   - After each analysis (or nightly job), compute whether the user met the goal in the last window.
   - Insert/update `goal_checkpoints`.

3. **Show in UI**
   - “This week: 82% — 3% short of goal”
   - “This week: 87% — goal met”
   - “3-week streak of meeting your goal”

4. **Milestones**
   - On first goal hit (or first 90%, first 5-tasks week, etc.), insert into `user_milestones` and surface in the AI summary: “First time you hit 90% this week.”

---

## 6. Implementation Order

| Phase | Work | Delivers |
|-------|------|----------|
| **1** | Richer fetch in `analyze-tasks` (project, tags, priority, time) | Better personalization with no schema change |
| **2** | Move prompts to `.md` files, add template variables | Easier prompt iteration |
| **3** | Add `user_goals`, `goal_checkpoints`, RLS, indexes | Goal infrastructure |
| **4** | Add checkpoint computation (in edge fn or cron) | “Met / didn’t meet” data |
| **5** | Add `user_milestones`, trigger on first-time wins | “First time you hit X” |
| **6** | UI: goal cards, streak, milestone callouts | Visible goals and wins |

---

## 7. Indexes Summary

```sql
-- user_goals
CREATE INDEX idx_user_goals_user_active ON public.user_goals (user_id, is_active) WHERE is_active;

-- goal_checkpoints
CREATE INDEX idx_goal_checkpoints_user_window ON public.goal_checkpoints (user_id, window_end DESC);
CREATE INDEX idx_goal_checkpoints_goal ON public.goal_checkpoints (goal_id, window_start DESC);

-- user_milestones
CREATE INDEX idx_user_milestones_user ON public.user_milestones (user_id, achieved_at DESC);
```

---

## 8. Metrics to Compute (for Goals & AI)

| Metric | Formula | Use |
|--------|---------|-----|
| Per-task accuracy | `(1 - |actual - expected|/expected) * 100` | Already used |
| Weekly accuracy | Same, over `completed_at` in that week | Goal: “85% weekly” |
| Over/under tendency | % of tasks over vs under estimate | Personalization |
| Streak | Consecutive weeks meeting goal | Milestone, “3-week streak” |
| Best week | Max weekly accuracy | “Your best so far was 91%” |
| Accuracy by project/tag | Per-task accuracy grouped | “Code: 72%, Meetings: 88%” |
