import { env } from "../env.js";

export interface MemoProvider {
  generate(prompt: string): Promise<string>;
}

/** No network call — deterministic templated text. The default provider, so
 * the full pipeline (including the live keeper run) works with LLM_API_KEY unset. */
export class StubMemoProvider implements MemoProvider {
  async generate(prompt: string): Promise<string> {
    return `[stub underwriting memo — LLM_PROVIDER=stub, no live model call]\n\n${prompt}`;
  }
}

export class AnthropicMemoProvider implements MemoProvider {
  constructor(private readonly apiKey: string) {}

  async generate(prompt: string): Promise<string> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5",
        max_tokens: 400,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      throw new Error(`AnthropicMemoProvider: request failed: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as { content: { type: string; text?: string }[] };
    const text = data.content.find((block) => block.type === "text")?.text;
    if (!text) throw new Error("AnthropicMemoProvider: no text content in response");
    return text;
  }
}

/**
 * Default LLM_PROVIDER="stub" works today with no key. If "anthropic" is
 * explicitly selected but LLM_API_KEY is missing, this throws a clear config
 * error rather than silently falling back — no silent fallback once the user
 * opts in to a real provider.
 */
export function getMemoProvider(): MemoProvider {
  if (env.LLM_PROVIDER === "stub") {
    return new StubMemoProvider();
  }

  if (!env.LLM_API_KEY) {
    throw new Error(`LLM_PROVIDER=${env.LLM_PROVIDER} but LLM_API_KEY is not set`);
  }
  return new AnthropicMemoProvider(env.LLM_API_KEY);
}
