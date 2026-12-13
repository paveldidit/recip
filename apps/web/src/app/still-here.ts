import { useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** Path of the address bar right now (hash routing: "#/import/url?url=…" → "/import/url"). */
function currentPath(): string {
  return window.location.hash.replace(/^#/, '').split('?')[0] || '/';
}

/**
 * For async work started on a page: the returned function says whether the app still shows this page.
 * It turns false as soon as the address changes, not only on unmount: React Router switches pages in a
 * transition and keeps the old page mounted while the code of the next page loads (U16, decision 204).
 */
export function useStillHere(): () => boolean {
  const own = useRef(useLocation().pathname);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return useCallback(() => mounted.current && currentPath() === own.current, []);
}
