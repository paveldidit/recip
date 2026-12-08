export interface Env {
  /** Shared secret the app sends as `x-recip-key` (worker secret RECIP_KEY). */
  RECIP_KEY?: string;
  /** Comma-separated allowed origins, e.g. "https://user.github.io". */
  ALLOWED_ORIGINS?: string;
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  /** Later: AI provider key (worker secret). */
  AI_API_KEY?: string;
}
