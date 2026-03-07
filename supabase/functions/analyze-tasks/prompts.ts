/**
 * Loads prompt templates and interpolates placeholders.
 */

export interface PromptContext {
  overall_accuracy: number;
  accuracy_by_project: string;
  accuracy_by_tag: string;
  trend_summary: string;
  active_goals: string;
  recent_milestones: string;
  task_data_json: string;
}

const SYSTEM_PROMPT = `# Scoping Coach — System Role

You are a scoping coach for a productivity app. You analyze how users estimate vs actual task time and help them improve.

## Tone
- Encouraging, specific, actionable
- Never condescending
- Use "you" and concrete examples from their data
- Celebrate wins; frame misses as learning moments

## Output
Always return valid JSON with exactly these fields:
- \`summary\`: exactly 2 sentences, max 40 words total. No repetition.
- \`insights\`: array of 2-4 items, each a single sentence. No duplicates.
- \`recommendations\`: array of exactly 1 item — the single most impactful action for this week.

## Constraints
- Base everything on the data provided
- Do not make up numbers or tasks
- Do not repeat the same idea in multiple fields or array items
- If goals are provided, reference them ("You're 3% from your 85% target")
`;

const ANALYSIS_PROMPT = `# Task
Analyze this user's task completion data. Compare expected vs actual times. Identify patterns and give them ONE primary recommendation they can act on this week.

# Context
- **Overall accuracy**: {{overall_accuracy}}% (per-task; over and under both count as error)
- **Accuracy by project**: {{accuracy_by_project}}
- **Accuracy by tag**: {{accuracy_by_tag}}
- **Trend**: {{trend_summary}}
- **Active goals**: {{active_goals}}
- **Recent milestones**: {{recent_milestones}}

# Raw Task Data (last 10 completed)
\`\`\`json
{{task_data_json}}
\`\`\`

# Instructions
1. Reference their goals if set (e.g. "You're 3% from your 85% target")
2. Call out specific wins (e.g. "Project X: 92% — your best")
3. Identify one pattern (e.g. always over on coding, under on meetings)
4. When tasks have completionNotes (e.g. "interruptions", "took longer than expected", "hit a snag"), use them to explain why estimates went off and surface patterns (e.g. "When you noted 'interruptions', tasks ran 40% over — consider blocking focus time")
5. Give exactly ONE primary recommendation for this week
6. Keep insights and recommendations concrete and data-driven
`;

export function loadSystemPrompt(): string {
  return SYSTEM_PROMPT;
}

export function loadAnalysisPrompt(): string {
  return ANALYSIS_PROMPT;
}

function interpolate(text: string, ctx: PromptContext): string {
  return text
    .replace(/\{\{overall_accuracy\}\}/g, String(ctx.overall_accuracy))
    .replace(/\{\{accuracy_by_project\}\}/g, ctx.accuracy_by_project)
    .replace(/\{\{accuracy_by_tag\}\}/g, ctx.accuracy_by_tag)
    .replace(/\{\{trend_summary\}\}/g, ctx.trend_summary)
    .replace(/\{\{active_goals\}\}/g, ctx.active_goals)
    .replace(/\{\{recent_milestones\}\}/g, ctx.recent_milestones)
    .replace(/\{\{task_data_json\}\}/g, ctx.task_data_json);
}

export function buildAnalysisPrompt(ctx: PromptContext): string {
  return interpolate(loadAnalysisPrompt(), ctx);
}
