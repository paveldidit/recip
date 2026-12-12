import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Cloud, QrCode, Smartphone, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { t } from '../../i18n';
import { Button, IconButton, Wordmark } from '../../ui';
import { completeOnboarding, disableSync } from '../../services/setup';
import { useCurrentProfile, useProfiles } from '../../services/settings';
import { requestSync, useSyncState } from '../../services/sync';
import { JoinWithSetupString } from '../settings/components/JoinWithSetupString';
import { SyncForm } from '../settings/components/SyncForm';
import { DeviceProfilePicker, ProfileNames } from '../settings/components/ProfileEditor';
import { Notice } from '../settings/components/Notice';

const T = t.onboarding;

type Step = 'welcome' | 'connect' | 'join' | 'setup' | 'profiles' | 'who';

function Screen({ title, children, onBack }: { title?: ReactNode; children: ReactNode; onBack?: () => void }) {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5">
      <div className="flex min-h-14 items-center pt-3">
        {onBack && <IconButton icon={ArrowLeft} label={t.common.back} variant="secondary" onClick={onBack} />}
      </div>
      {title && <h1 className="page-title mb-5">{title}</h1>}
      <div className="flex-1 pb-6">{children}</div>
    </main>
  );
}

function Option({ icon: Icon, title, hint, onClick }: { icon: LucideIcon; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-card bg-surface p-4 text-left active:brightness-95">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
        <Icon size={24} aria-hidden />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="meta block">{hint}</span>
      </span>
    </button>
  );
}

interface OnboardingState {
  from?: string;
  step?: Step;
}

export default function OnboardingPage() {
  const [viaSync, setViaSync] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as OnboardingState | null) ?? {};
  const step = state.step ?? 'welcome';
  // Every step is a history entry, so the system back gesture goes one step back
  // instead of leaving the app (U29).
  const setStep = (next: Step, replace = false) => navigate(location.pathname, { replace, state: { ...state, step: next } });
  const profiles = useProfiles();
  const current = useCurrentProfile();
  const sync = useSyncState();

  // Joined an existing setup and both profiles came with the data → straight to "who".
  useEffect(() => {
    if (step === 'profiles' && viaSync && (profiles?.length ?? 0) >= 2) setStep('who', true);
  }, [step, viaSync, profiles]); // eslint-disable-line react-hooks/exhaustive-deps -- setStep changes every render

  async function finish() {
    await completeOnboarding();
    const from = state.from;
    navigate(from && from !== '/welcome' ? from : '/', { replace: true });
  }

  const afterSync = () => {
    setViaSync(true);
    setStep('profiles');
  };

  switch (step) {
    case 'welcome':
      return (
        <Screen>
          <div className="flex min-h-[70dvh] flex-col justify-center gap-6 text-center">
            <p className="section-title text-muted">{T.welcomeTitle}</p>
            <Wordmark className="text-6xl" />
            <p className="mx-auto max-w-xs text-lg text-muted">{T.welcomeText}</p>
            <Button size="lg" block once onClick={() => setStep('connect')}>
              {T.start}
            </Button>
          </div>
        </Screen>
      );
    case 'connect':
      return (
        <Screen title={<span className="select-none">{T.connectTitle}</span>} onBack={() => navigate(-1)}>
          <p className="mb-4 text-muted select-none">{T.connectIntro}</p>
          <div className="space-y-3 select-none">
            <Option icon={QrCode} title={T.options.join} hint={T.options.joinHint} onClick={() => setStep('join')} />
            <Option
              icon={Smartphone}
              title={T.options.local}
              hint={T.options.localHint}
              onClick={() => {
                // Leaves no half-finished sync configuration behind (U1).
                void disableSync().then(() => {
                  setViaSync(false);
                  setStep('profiles');
                });
              }}
            />
            <Option icon={Cloud} title={T.options.setup} hint={T.options.setupHint} onClick={() => setStep('setup')} />
          </div>
        </Screen>
      );
    case 'join':
      return (
        <Screen title={t.settings.pair.joinTitle} onBack={() => navigate(-1)}>
          <JoinWithSetupString onJoined={afterSync} />
        </Screen>
      );
    case 'setup':
      return (
        <Screen title={t.settings.sections.sync} onBack={() => navigate(-1)}>
          <p className="mb-4 text-muted">{t.settings.sync.intro}</p>
          <SyncForm onSaved={afterSync} saveLabel={t.common.next} />
        </Screen>
      );
    case 'profiles': {
      // A device that joins an existing sync never creates profiles of its own:
      // it waits until the shared data is loaded (decision 72, U2).
      const loaded = !viaSync || sync.status === 'idle';
      const failed = viaSync && (sync.status === 'error' || sync.status === 'offline' || sync.status === 'disabled');
      return (
        <Screen title={T.profilesTitle} onBack={() => navigate(-1)}>
          {viaSync && sync.status === 'syncing' && <Notice>{T.syncing}</Notice>}
          {failed && (
            <div className="space-y-4">
              <Notice tone="warn">
                {T.syncFailed}
                {sync.status === 'error' && ` ${sync.message}`}
              </Notice>
              <Button block onClick={() => void requestSync('manual')}>
                {t.common.retry}
              </Button>
            </div>
          )}
          {loaded && profiles !== undefined && (
            <>
              <p className="mb-4 text-muted">{T.profilesText}</p>
              <ProfileNames key={profiles.map((p) => p.id).join('|')} onSaved={() => setStep('who')} submitLabel={t.common.next} />
            </>
          )}
        </Screen>
      );
    }
    case 'who':
      return (
        <Screen title={T.whoTitle} onBack={() => navigate(-1)}>
          <DeviceProfilePicker />
          <Button size="lg" block once className="mt-8" disabled={!current} onClick={() => void finish()}>
            {T.finish}
          </Button>
          {!current && <p className="meta mt-2 text-center">{T.pickFirst}</p>}
        </Screen>
      );
  }
}
