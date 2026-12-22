import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isOnboardingDone, useOnboardingDone } from '../../services/setup';

export const WELCOME_PATH = '/welcome';

/** Escape hatch for automated tests: localStorage "recip:skipOnboarding" = "1". */
export function onboardingSkipped(): boolean {
  try {
    return localStorage.getItem('recip:skipOnboarding') === '1';
  } catch {
    return false;
  }
}

/** First start (onboardingDone = false) → redirect to /welcome, remembering where we came from. */
export function OnboardingGuard() {
  const done = useOnboardingDone();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (done !== false || pathname === WELCOME_PATH || onboardingSkipped()) return;
    let cancelled = false;
    void isOnboardingDone().then((really) => {
      if (!really && !cancelled) navigate(WELCOME_PATH, { replace: true, state: { from: pathname + search } });
    });
    return () => {
      cancelled = true;
    };
  }, [done, pathname, search, navigate]);
  return null;
}
