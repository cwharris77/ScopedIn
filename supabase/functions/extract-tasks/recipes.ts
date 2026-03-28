// supabase/functions/extract-tasks/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';

export interface ExtractTasksInput {
  text: string;
}

export interface ExtractedTask {
  name: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high';
  estimated_minutes: number;
}

export interface ExtractTasksOutput {
  tasks: ExtractedTask[];
}

const SYSTEM_PROMPT = `You are a task extraction assistant for a productivity app.
Extract discrete, actionable tasks from the provided text.
Return only valid JSON. Do not include commentary outside the JSON.
Extract at most 20 tasks. Skip vague or non-actionable sentences.`;

export const extractTasksRecipe: Recipe<ExtractTasksInput, ExtractTasksOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.2, maxTokens: 2048 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ text }: ExtractTasksInput): string {
    return [
      'Extract actionable tasks from the following text.',
      '',
      'TEXT:',
      text.slice(0, 8000),
      '',
      'Return a JSON object with this exact shape:',
      '{',
      '  "tasks": [',
      '    {',
      '      "name": "short task title (required, max 120 chars)",',
      '      "description": "additional context or null",',
      '      "priority": "low" | "medium" | "high",',
      '      "estimated_minutes": integer between 1 and 480',
      '    }',
      '  ]',
      '}',
      '',
      'Rules:',
      '- Only include clear, actionable tasks.',
      '- Omit tasks that are vague, duplicated, or not actionable.',
      '- Extract at most 20 tasks.',
      '- estimated_minutes should reflect realistic effort (e.g. send email = 5, write report = 60).',
    ].join('\n');
  },

  postProcess(raw: string): ExtractTasksOutput {
    const parsed = parseJsonResponse<{ tasks?: unknown }>(raw);

    if (!Array.isArray(parsed?.tasks)) {
      throw new Error('Invalid extract-tasks response: missing tasks array');
    }

    const tasks: ExtractedTask[] = (parsed.tasks as unknown[])
      .slice(0, 20)
      .filter((t): t is Record<string, unknown> => typeof t === 'object' && t !== null)
      .filter((t) => typeof t.name === 'string' && t.name.trim().length > 0)
      .map((t) => ({
        name: String(t.name).trim().slice(0, 120),
        description: typeof t.description === 'string' && t.description.trim()
          ? t.description.trim()
          : null,
        priority: ['low', 'medium', 'high'].includes(t.priority as string)
          ? (t.priority as 'low' | 'medium' | 'high')
          : 'low',
        estimated_minutes: typeof t.estimated_minutes === 'number'
          ? Math.min(480, Math.max(1, Math.round(t.estimated_minutes)))
          : 30,
      }));

    return { tasks };
  },
};
