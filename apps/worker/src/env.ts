export interface Env {
  /** Shared secret the app sends as `x-recip-key` (worker secret RECIP_KEY). */
  RECIP_KEY?: string;
  /** Comma-separated allowed origins, e.g. "https://user.github.io". */
  ALLOWED_ORIGINS?: string;
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  /** Separate, stricter limiter for /ai/* (10 / 60 s). */
  AI_RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  /** Anthropic API key (worker secret). Without it all AI features stay hidden. */
  AI_API_KEY?: string;
  /** Optional model override (worker var), default see src/ai/claude.ts. */
  AI_MODEL?: string;
}
