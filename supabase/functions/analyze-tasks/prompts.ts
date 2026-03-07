/**
 * Loads prompt templates and interpolates placeholders.
 */

export interface PromptContext {
  overall_accuracy: number;
  clean_task_count: number;
  total_task_count: number;
  outlier_count: number;
  outlier_summary: string;
  patterns_json: string;
  trend_summary: string;
  active_goals: string;
  recent_milestones: string;
  task_data_json: string;
}

const SYSTEM_PROMPT = `# Role

You are a data formatter for a time-tracking app. You receive pre-computed statistics and write them as insight sentences. You do no arithmetic — use only the numbers provided.

## Output format
Return valid JSON with exactly:
- \`summary\`: 1 sentence. State overall accuracy and the single highest-impact pattern. No encouragement.
- \`insights\`: 2-4 sentences, one per pattern. Each MUST include: group name, exact ratio or %, sample size, one example task.
- \`recommendations\`: exactly 1 sentence. Specific and actionable: "When estimating [group] tasks, multiply your estimate by [ratio]x."

## Mandatory rules
- Every insight must cite the exact number from the data (e.g. "2.3x", "40% under")
- Every insight must name the specific group (tag, project, or category)
- Every insight must include sample size: "(n=5)"
- Zero motivational language: no "great job", "keep it up", "impressive", "you're doing well", "fantastic", or any praise
- Do not mention patterns not present in the provided data
- If confidence is "low" (n=2), note it: "early signal (n=2)"
- If goals are set, state the gap: "You are X% from your Y% target"
`;

const ANALYSIS_PROMPT = `# Pre-computed analysis

## Overview
- Tasks analyzed: {{clean_task_count}} clean / {{total_task_count}} total ({{outlier_count}} excluded as outliers)
- Overall accuracy: {{overall_accuracy}}% (computed from clean tasks only)
- Trend: {{trend_summary}}
- Goals: {{active_goals}}
- Recent milestones: {{recent_milestones}}

## Detected ratio patterns (sorted by impact, use these for insights)
\`\`\`json
{{patterns_json}}
\`\`\`

## Excluded outliers (do NOT include in insights)
{{outlier_summary}}

## Recent clean task data (for context and examples)
\`\`\`json
{{task_data_json}}
\`\`\`

# Instructions
1. Write one insight per pattern in \`patterns_json\`. Use this template:
   - If ratio > 1: "[Group] tasks take [ratio]x longer than estimated ([n] tasks, [confidence] confidence) — e.g. '[example task]' took [actual]min vs [expected]min."
   - If ratio < 1: "[Group] tasks finish [%] faster than estimated ([n] tasks, [confidence] confidence)."
2. The recommendation must name the highest-ratio group and its exact multiplier.
3. The summary must state overall accuracy and the top pattern.
4. Do not mention outliers in insights — they are excluded data.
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
    .replace(/\{\{clean_task_count\}\}/g, String(ctx.clean_task_count))
    .replace(/\{\{total_task_count\}\}/g, String(ctx.total_task_count))
    .replace(/\{\{outlier_count\}\}/g, String(ctx.outlier_count))
    .replace(/\{\{outlier_summary\}\}/g, ctx.outlier_summary)
    .replace(/\{\{patterns_json\}\}/g, ctx.patterns_json)
    .replace(/\{\{trend_summary\}\}/g, ctx.trend_summary)
    .replace(/\{\{active_goals\}\}/g, ctx.active_goals)
    .replace(/\{\{recent_milestones\}\}/g, ctx.recent_milestones)
    .replace(/\{\{task_data_json\}\}/g, ctx.task_data_json);
}

export function buildAnalysisPrompt(ctx: PromptContext): string {
  return interpolate(loadAnalysisPrompt(), ctx);
}
