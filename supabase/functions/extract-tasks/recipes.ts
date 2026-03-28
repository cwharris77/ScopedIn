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
Extract actionable tasks from the provided text — both explicit to-dos and tasks implied by the context.
Meeting notes, status updates, and retrospectives often contain implied tasks: blockers that need fixing,
upcoming targets that need completion, transitions in progress, and follow-ups that were agreed upon.
Return only valid JSON. Do not include commentary outside the JSON.
Extract at most 20 tasks.`;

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
      '- Include explicit to-dos AND implied tasks from context.',
      '- Implied tasks come from: blockers/friction (something broken → task to fix it),',
      '  upcoming targets (deadline mentioned → task to complete it),',
      '  transitions in progress (switching tools, roles → task to complete the switch),',
      '  and agreed follow-ups (someone approved/needs something → task to follow through).',
      '- Omit pure status updates, observations, and facts with no implied action.',
      '- Omit tasks that are duplicated or too vague to act on.',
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
