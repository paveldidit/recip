import type { ImportErrorCode } from '@recip/shared';

export class ImportError extends Error {
  constructor(
    readonly code: ImportErrorCode,
    message?: string,
    readonly redirect?: 'screenshot',
  ) {
    super(message ?? code);
  }
}

export const STATUS_FOR: Record<ImportErrorCode, number> = {
  'invalid-url': 400,
  'blocked-host': 403,
  'fetch-failed': 502,
  'not-html': 415,
  'no-recipe-found': 422,
  unauthorized: 401,
  'rate-limited': 429,
  'unsupported-source': 422,
};
