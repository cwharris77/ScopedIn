// supabase/functions/_shared/llm.ts

export interface Recipe<TInput, TOutput> {
  model: string;
  modelConfig?: { temperature?: number; maxTokens?: number };
  systemPrompt: string;
  buildPrompt: (input: TInput) => string;
  postProcess: (raw: string) => TOutput;
  preProcess?: (input: TInput) => TInput;
}

/**
 * Attempt direct JSON.parse, then strip markdown fences and retry.
 * Throws SyntaxError if both attempts fail.
 */
export function parseJsonResponse<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const stripped = raw
      .replace(/^```(?:json)?\s*/m, '')
      .replace(/\s*```\s*$/m, '')
      .trim();
    return JSON.parse(stripped) as T;
  }
}

/**
 * Executes a recipe: preProcess → buildPrompt → Groq API (20s timeout) → postProcess.
 * Throws on any failure — callers are responsible for fallback.
 */
export async function runRecipe<TInput, TOutput>(
  recipe: Recipe<TInput, TOutput>,
  input: TInput,
  groqApiKey: string,
): Promise<TOutput> {
  const processed = recipe.preProcess ? recipe.preProcess(input) : input;
  const prompt = recipe.buildPrompt(processed);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  let raw: string;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: recipe.model,
        temperature: recipe.modelConfig?.temperature ?? 0.4,
        max_tokens: recipe.modelConfig?.maxTokens ?? 1024,
        messages: [
          { role: 'system', content: recipe.systemPrompt },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Groq API error: ${res.status} ${await res.text()}`);
    }

    const data = await res.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    raw = data.choices?.[0]?.message?.content ?? '';
    if (!raw) {
      throw new Error('Empty response from Groq API');
    }
  } finally {
    clearTimeout(timeout);
  }

  return recipe.postProcess(raw);
}
