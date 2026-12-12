import { Smartphone } from 'lucide-react';
import { t } from '../../../i18n';
import { isAndroid, isIos, isStandalone } from '../../../services/storage';

const T = t.settings.homeScreen;

/** How to put reciP on the home screen (decision 79, U40). Nothing while it already runs as an app. */
export function HomeScreenHint({ className }: { className?: string }) {
  if (isStandalone()) return null;
  const ios = isIos();
  const android = !ios && isAndroid();
  return (
    <section className={className} aria-labelledby="home-screen-hint">
      <div className="rounded-card bg-accent-soft p-4 text-accent-strong">
        <h2 id="home-screen-hint" className="flex items-center gap-2 font-bold">
          <Smartphone size={20} aria-hidden className="shrink-0" />
          {T.title}
        </h2>
        <p className="mt-1 text-[0.95rem]">{T.text}</p>
        <ul className="mt-2 space-y-1 text-[0.95rem] font-semibold">
          {(ios || !android) && <li>{T.ios}</li>}
          {(android || !ios) && <li>{T.android}</li>}
        </ul>
      </div>
    </section>
  );
}
