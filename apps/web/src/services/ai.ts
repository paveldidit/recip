import type { AiCapability, AiService } from '@recip/shared';
import { UnavailableAiService } from '../adapters/ai/unavailable';
import { useEffect, useState } from 'react';

/** Swap in a worker-backed implementation once /ai routes are configured (docs/extending/enable-ai.md). */
export let ai: AiService = new UnavailableAiService();

export function setAiService(s: AiService) {
  ai = s;
}

/** true if the capability is available – use to show/hide AI buttons. */
export function useAiCapability(cap: AiCapability): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    void ai.capabilities().then((caps) => alive && setOk(caps.includes(cap)));
    return () => {
      alive = false;
    };
  }, [cap]);
  return ok;
}
