import { Suspense, useEffect } from 'react';
import { createHashRouter, Outlet, RouterProvider, useNavigate, type RouteObject } from 'react-router-dom';
import { features } from '../features';
import { BottomNav } from './BottomNav';
import { TimerBar } from './TimerBar';
import { useScrollRestoration } from './scroll';
import { UpdatePrompt } from './UpdatePrompt';
import { ToastHost } from '../ui';
import { NotFound } from './NotFound';
import { consumeShareTarget } from './share-target';
import { OnboardingGuard } from '../features/onboarding/OnboardingGuard';
import { ChangelogPrompt } from '../features/changelog/ChangelogPrompt';

function Loading() {
  return <div className="min-h-dvh" aria-busy="true" />;
}

function Shell({ fullscreen }: { fullscreen?: boolean }) {
  const navigate = useNavigate();
  useScrollRestoration();
  useEffect(() => {
    const target = consumeShareTarget();
    if (target) navigate(target, { replace: true });
  }, [navigate]);
  return (
    <>
      <OnboardingGuard />
      <TimerBar />
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
      {!fullscreen && <BottomNav />}
      <ToastHost />
      <UpdatePrompt />
      <ChangelogPrompt />
    </>
  );
}

/** Routes are generated from the feature manifests. Hash routing → works under the GitHub Pages sub path. */
export function buildRoutes(): RouteObject[] {
  const all = features.flatMap((f) => f.routes);
  const toRoute = (r: (typeof all)[number]): RouteObject => {
    const C = r.component;
    return { path: r.path, element: <C /> };
  };
  return [
    { element: <Shell />, children: [...all.filter((r) => !r.fullscreen).map(toRoute), { path: '*', element: <NotFound /> }] },
    { element: <Shell fullscreen />, children: all.filter((r) => r.fullscreen).map(toRoute) },
  ];
}

const router = createHashRouter(buildRoutes());

export function App() {
  return <RouterProvider router={router} />;
}
