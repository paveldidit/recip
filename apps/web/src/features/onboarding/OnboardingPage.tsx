import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Cloud, QrCode, Smartphone, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { t } from '../../i18n';
import { Button, IconButton, Wordmark } from '../../ui';
import { completeOnboarding } from '../../services/setup';
import { useCurrentProfile, useProfiles } from '../../services/settings';
import { useSyncState } from '../../services/sync';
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

export default function OnboardingPage() {
  const [step, setStep] = useState<Step>('welcome');
  const [viaSync, setViaSync] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const profiles = useProfiles();
  const current = useCurrentProfile();
  const sync = useSyncState();

  // Joined an existing setup and both profiles came with the data → straight to "who".
  useEffect(() => {
    if (step === 'profiles' && viaSync && (profiles?.length ?? 0) >= 2) setStep('who');
  }, [step, viaSync, profiles]);

  async function finish() {
    await completeOnboarding();
    const from = (location.state as { from?: string } | null)?.from;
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
            <Button size="lg" block onClick={() => setStep('connect')}>
              {T.start}
            </Button>
          </div>
        </Screen>
      );
    case 'connect':
      return (
        <Screen title={T.connectTitle} onBack={() => setStep('welcome')}>
          <div className="space-y-3">
            <Option icon={QrCode} title={T.options.join} hint={T.options.joinHint} onClick={() => setStep('join')} />
            <Option icon={Cloud} title={T.options.setup} hint={T.options.setupHint} onClick={() => setStep('setup')} />
            <Option
              icon={Smartphone}
              title={T.options.local}
              hint={T.options.localHint}
              onClick={() => {
                setViaSync(false);
                setStep('profiles');
              }}
            />
          </div>
        </Screen>
      );
    case 'join':
      return (
        <Screen title={t.settings.pair.joinTitle} onBack={() => setStep('connect')}>
          <JoinWithSetupString onJoined={afterSync} />
        </Screen>
      );
    case 'setup':
      return (
        <Screen title={t.settings.sections.sync} onBack={() => setStep('connect')}>
          <p className="mb-4 text-muted">{t.settings.sync.intro}</p>
          <SyncForm onSaved={afterSync} saveLabel={t.common.next} />
        </Screen>
      );
    case 'profiles':
      return (
        <Screen title={T.profilesTitle} onBack={() => setStep('connect')}>
          <p className="mb-4 text-muted">{T.profilesText}</p>
          {viaSync && sync.status === 'syncing' && <Notice>{T.syncing}</Notice>}
          {viaSync && (sync.status === 'error' || sync.status === 'offline') && <Notice tone="warn">{T.syncFailed}</Notice>}
          {profiles !== undefined && sync.status !== 'syncing' && (
            <div className="mt-4">
              <ProfileNames key={profiles.map((p) => p.id).join('|')} onSaved={() => setStep('who')} submitLabel={t.common.next} />
            </div>
          )}
        </Screen>
      );
    case 'who':
      return (
        <Screen title={T.whoTitle} onBack={() => setStep('profiles')}>
          <DeviceProfilePicker />
          <Button size="lg" block className="mt-8" disabled={!current} onClick={() => void finish()}>
            {T.finish}
          </Button>
        </Screen>
      );
  }
}
