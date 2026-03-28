// supabase/functions/extract-tasks/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';

export interface ExtractTasksInput {
  text: string;
  today: string; // YYYY-MM-DD
}

export interface ExtractedTask {
  name: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high';
  estimated_minutes: number;
  due_date: string | null; // YYYY-MM-DD or null
}

export interface ExtractTasksOutput {
  tasks: ExtractedTask[];
}

/** YYYY-MM-DD that matches format and parses to a real calendar date (rejects e.g. 2026-02-30). */
export function isValidYyyyMmDd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime());
}

const SYSTEM_PROMPT = `You are a task extraction assistant for a productivity app.
Extract actionable tasks from the provided text — both explicit to-dos and tasks implied by the context.
Meeting notes, status updates, and retrospectives often contain implied tasks: blockers that need fixing,
upcoming targets that need completion, transitions in progress, and follow-ups that were agreed upon.
When the text mentions a deadline, timeframe, or date reference (e.g. "next week", "by Friday", "end of month"),
convert it to an absolute ISO date (YYYY-MM-DD) using the provided TODAY date as the reference point.
Return only valid JSON. Do not include commentary outside the JSON.
Extract at most 20 tasks.`;

export const extractTasksRecipe: Recipe<ExtractTasksInput, ExtractTasksOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.2, maxTokens: 2048 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ text, today }: ExtractTasksInput): string {
    return [
      `TODAY: ${today}`,
      '',
      'Extract actionable tasks from the following text.',
      '',
      'TEXT:',
      text,
      '',
      'Return a JSON object with this exact shape:',
      '{',
      '  "tasks": [',
      '    {',
      '      "name": "short task title (required, max 120 chars)",',
      '      "description": "additional context or null",',
      '      "priority": "low" | "medium" | "high",',
      '      "estimated_minutes": integer between 1 and 480,',
      '      "due_date": "YYYY-MM-DD or null"',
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
      '- due_date: if the text mentions a deadline or timeframe (e.g. "next week", "by Friday",',
      '  "end of month", "tomorrow"), resolve it to an absolute YYYY-MM-DD date using TODAY as',
      '  the reference. "Next week" means the Monday of next week. Use null if no date is implied.',
      '- Do not put date/timeframe phrases in the task name or description — put them in due_date.',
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
        due_date: typeof t.due_date === 'string' && isValidYyyyMmDd(t.due_date) ? t.due_date : null,
      }));

    return { tasks };
  },
};
