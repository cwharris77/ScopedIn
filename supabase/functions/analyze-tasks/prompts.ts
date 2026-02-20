/**
 * Loads prompt templates and interpolates placeholders.
 */

const PROMPT_DIR = new URL('./prompts', import.meta.url);

export interface PromptContext {
  overall_accuracy: number;
  accuracy_by_project: string;
  accuracy_by_tag: string;
  trend_summary: string;
  active_goals: string;
  recent_milestones: string;
  task_data_json: string;
}

export async function loadSystemPrompt(): Promise<string> {
  const path = new URL('system.md', PROMPT_DIR);
  return await Deno.readTextFile(path);
}

export async function loadAnalysisPrompt(): Promise<string> {
  const path = new URL('analysis.md', PROMPT_DIR);
  return await Deno.readTextFile(path);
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

export async function buildAnalysisPrompt(ctx: PromptContext): Promise<string> {
  const template = await loadAnalysisPrompt();
  return interpolate(template, ctx);
}
