// supabase/functions/suggest-task/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';

export interface TaskHistoryItem {
  title: string;
  project: string;
  tags: string[];
  estimatedMinutes: number;
  actualMinutes: number | null;
}

export interface SuggestionInput {
  title: string;
  taskHistory: TaskHistoryItem[];
  availableTags: string[];
  availableProjects: string[];
}

export interface SuggestionOutput {
  estimatedMinutes: number;
  suggestedTags: string[];
  suggestedProject: string | null;
  confidence: 'low' | 'medium' | 'high';
}

const SYSTEM_PROMPT = `You are a task estimation assistant for a productivity app.
Given a user's task history and a new task title, suggest an estimate and categorization.
Always return valid JSON matching the required schema.`;

export const suggestTaskRecipe: Recipe<SuggestionInput, SuggestionOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.3, maxTokens: 256 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ title, taskHistory, availableTags, availableProjects }: SuggestionInput): string {
    const historyLines = taskHistory.slice(0, 20).map((t) => {
      const actual = t.actualMinutes != null ? `actual: ${t.actualMinutes}min` : 'no actual';
      const tags = t.tags.length ? t.tags.join(', ') : 'untagged';
      return `- "${t.title}" | project: ${t.project} | tags: ${tags} | estimated: ${t.estimatedMinutes}min | ${actual}`;
    });

    return [
      `New task: "${title}"`,
      '',
      'User task history (most recent first):',
      ...historyLines,
      '',
      `Available tags: ${availableTags.length ? availableTags.join(', ') : 'none'}`,
      `Available projects: ${availableProjects.length ? availableProjects.join(', ') : 'none'}`,
      '',
      'Return JSON with exactly these fields:',
      '- estimatedMinutes: integer (1-480)',
      '- suggestedTags: array of tag names from the available tags list only',
      '- suggestedProject: project name from the available projects list, or null',
      '- confidence: "low", "medium", or "high"',
    ].join('\n');
  },

  postProcess(raw: string): SuggestionOutput {
    const parsed = parseJsonResponse<{
      estimatedMinutes?: unknown;
      suggestedTags?: unknown;
      suggestedProject?: unknown;
      confidence?: unknown;
    }>(raw);

    if (
      typeof parsed.estimatedMinutes !== 'number' ||
      !Array.isArray(parsed.suggestedTags) ||
      !['low', 'medium', 'high'].includes(parsed.confidence as string)
    ) {
      throw new Error('Invalid suggestion response shape');
    }

    // Clamp estimatedMinutes: < 1 → 1, > 480 → 480
    const estimatedMinutes = Math.min(480, Math.max(1, Math.round(parsed.estimatedMinutes)));

    return {
      estimatedMinutes,
      suggestedTags: (parsed.suggestedTags as unknown[]).filter(
        (t): t is string => typeof t === 'string',
      ),
      suggestedProject:
        typeof parsed.suggestedProject === 'string' ? parsed.suggestedProject : null,
      confidence: parsed.confidence as 'low' | 'medium' | 'high',
    };
  },
};
