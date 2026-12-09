import Anthropic from '@anthropic-ai/sdk';
import type { Env } from '../env';

export const DEFAULT_AI_MODEL = 'claude-opus-5-5';

export type AiImage = { mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'; data: string };

export interface AiJsonRequest {
  system: string;
  text: string;
  images?: AiImage[];
  schema: Record<string, unknown>;
  effort: 'low' | 'medium' | 'high';
  maxTokens: number;
}

/** Errors the routes translate into stable error codes for the app. */
export class AiError extends Error {
  constructor(
    readonly code: 'ai-refused' | 'ai-incomplete' | 'ai-failed' | 'ai-rate-limited' | 'ai-auth',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'AiError';
  }
}

/** The only thing routes need from the model – swapped for a fake in tests. */
export interface AiModel {
  json(req: AiJsonRequest): Promise<unknown>;
}

/**
 * Claude via the official SDK. The API key only exists as worker secret
 * `AI_API_KEY`. Structured outputs guarantee JSON matching `schema`; server-side
 * fallbacks re-run a request the safety classifier declines on another model.
 */
export class ClaudeModel implements AiModel {
  private client: Anthropic;
  constructor(
    apiKey: string,
    private model: string = DEFAULT_AI_MODEL,
    /** Tests only: replace the HTTP layer. */
    fetchImpl?: typeof fetch,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 1, timeout: 90_000, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
  }

  async json(req: AiJsonRequest): Promise<unknown> {
    const content: Anthropic.Beta.BetaContentBlockParam[] = [
      ...(req.images ?? []).map(
        (img): Anthropic.Beta.BetaImageBlockParam => ({
          type: 'image',
          source: { type: 'base64', media_type: img.mediaType, data: img.data },
        }),
      ),
      { type: 'text', text: req.text },
    ];
    let res: Anthropic.Beta.BetaMessage;
    try {
      res = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: req.maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: req.system,
        output_config: { effort: req.effort, format: { type: 'json_schema', schema: req.schema } },
        messages: [{ role: 'user', content }],
      });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) throw new AiError('ai-rate-limited');
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        throw new AiError('ai-auth');
      }
      if (e instanceof Anthropic.APIError) throw new AiError('ai-failed', `status ${e.status}`);
      throw new AiError('ai-failed');
    }
    if (res.stop_reason === 'refusal') throw new AiError('ai-refused');
    if (res.stop_reason === 'max_tokens') throw new AiError('ai-incomplete');
    const text = res.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new AiError('ai-failed', 'invalid JSON from model');
    }
  }
}

export function modelFromEnv(env: Env): AiModel | undefined {
  if (!env.AI_API_KEY) return undefined;
  return new ClaudeModel(env.AI_API_KEY, env.AI_MODEL || DEFAULT_AI_MODEL);
}
