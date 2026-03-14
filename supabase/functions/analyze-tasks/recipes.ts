// supabase/functions/analyze-tasks/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';
import type { RicherTaskData } from './data.ts';
import type { InsightsOutput } from './insights.ts';
import type { UserGoal } from './goals.ts';

export interface NarrationInput {
  insights: InsightsOutput;
  data: RicherTaskData;
  activeGoals: UserGoal[];
}

const SYSTEM_PROMPT = `You are an AI productivity coach analyzing task management data.
Your role is to narrate analytical insights in clear, encouraging, and actionable prose.
Always return valid JSON matching the required schema exactly.`;

export const narrateInsightsRecipe: Recipe<NarrationInput, InsightsOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.4, maxTokens: 2048 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ insights, data, activeGoals }: NarrationInput): string {
    return [
      `Analyze and narrate the following task management data into natural prose insights.`,
      ``,
      `Overall accuracy: ${data.overallAccuracy ?? 'N/A'}`,
      `Accuracy by project: ${JSON.stringify(data.accuracyByProject ?? {})}`,
      `Accuracy by tag: ${JSON.stringify(data.accuracyByTag ?? {})}`,
      `Trend summary: ${data.trendSummary ?? 'No trend data'}`,
      `Active goals: ${activeGoals.length ? JSON.stringify(activeGoals) : 'None'}`,
      ``,
      `Task data:`,
      JSON.stringify(data.taskDataForPrompt ?? []),
      ``,
      `Current deterministic analysis (narrate and enhance this):`,
      JSON.stringify({
        summary: insights.summary,
        insights: insights.insights,
        recommendations: insights.recommendations,
      }),
      ``,
      `Return JSON with exactly these fields:`,
      `- summary: string (2-3 sentence narrative overview)`,
      `- insights: array of insight strings`,
      `- recommendations: array of actionable recommendation strings`,
    ].join('\n');
  },

  postProcess(raw: string): InsightsOutput {
    const parsed = parseJsonResponse<{
      summary?: unknown;
      insights?: unknown;
      recommendations?: unknown;
    }>(raw);

    if (
      typeof parsed.summary !== 'string' ||
      !Array.isArray(parsed.insights) ||
      !Array.isArray(parsed.recommendations)
    ) {
      throw new Error('Invalid narration response shape');
    }

    return {
      summary: parsed.summary,
      insights: parsed.insights as string[],
      recommendations: parsed.recommendations as string[],
      has_patterns: false, // placeholder — patched by index.ts
    };
  },
};
