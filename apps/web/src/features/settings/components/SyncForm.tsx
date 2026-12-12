import { useEffect, useState } from 'react';
import { Eye, EyeOff, PlugZap } from 'lucide-react';
import { t } from '../../../i18n';
import { Button, IconButton, TextField, toast } from '../../../ui';
import {
  DEFAULT_BRANCH,
  DEFAULT_REPO,
  isSyncInputComplete,
  saveSyncSettings,
  testSyncConnection,
  useSyncSettings,
  type ConnectionTest,
  type SyncSettingsInput,
} from '../../../services/setup';
import { Notice } from './Notice';

const T = t.settings.sync;

function testMessage(r: ConnectionTest): { tone: 'ok' | 'warn' | 'error'; text: string } {
  if (!r.ok) return { tone: 'error', text: r.kind === 'unauthorized' ? T.unauthorizedHelp : t.sync.errors[r.kind] };
  if (r.publicRepo) return { tone: 'warn', text: T.testResult.publicRepo };
  if (r.canPush === false) return { tone: 'warn', text: T.testResult.noPush };
  return { tone: 'ok', text: r.empty ? T.testResult.okEmpty : T.testResult.ok };
}

/** Owner / repo / branch / token form with "Verbindung testen" + save. */
export function SyncForm({ onSaved, saveLabel = T.save }: { onSaved?: () => void; saveLabel?: string }) {
  const stored = useSyncSettings();
  const [input, setInput] = useState<SyncSettingsInput>({ owner: '', repo: DEFAULT_REPO, branch: DEFAULT_BRANCH, token: '' });
  const [loaded, setLoaded] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState<'test' | 'save' | undefined>();
  const [result, setResult] = useState<ReturnType<typeof testMessage>>();

  useEffect(() => {
    if (stored === undefined || loaded) return;
    if (stored) setInput({ owner: stored.owner, repo: stored.repo, branch: stored.branch, token: '' });
    setLoaded(true);
  }, [stored, loaded]);

  const hasToken = !!stored?.hasToken;
  const complete = isSyncInputComplete(input, hasToken);
  const set = (k: keyof SyncSettingsInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput((s) => ({ ...s, [k]: e.target.value }));
    setResult(undefined);
  };

  async function test() {
    if (!complete) {
      setResult({ tone: 'error', text: T.missingFields });
      return;
    }
    setBusy('test');
    try {
      setResult(testMessage(await testSyncConnection(input)));
    } finally {
      setBusy(undefined);
    }
  }

  async function save() {
    if (!complete) {
      setResult({ tone: 'error', text: T.missingFields });
      return;
    }
    setBusy('save');
    try {
      // Only a working connection is saved (decision 71): a wrong token would otherwise
      // show up later as a permanent sync error.
      const r = await testSyncConnection(input);
      const msg = testMessage(r);
      if (!r.ok || r.canPush === false) {
        setResult(msg);
        return;
      }
      await saveSyncSettings(input);
      setInput((s) => ({ ...s, token: '' }));
      setResult(msg.tone === 'warn' ? msg : undefined);
      toast(T.saved);
      onSaved?.();
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <TextField label={T.owner} hint={T.ownerHint} value={input.owner} onChange={set('owner')} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" />
      <TextField label={T.repo} hint={T.repoHint} value={input.repo} onChange={set('repo')} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            label={T.token}
            hint={hasToken ? T.tokenKeep : T.tokenHint}
            type={showToken ? 'text' : 'password'}
            value={input.token}
            onChange={set('token')}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            placeholder={hasToken ? '••••••••' : 'github_pat_…'}
          />
        </div>
        <IconButton
          icon={showToken ? EyeOff : Eye}
          label={showToken ? T.hideToken : T.showToken}
          variant="secondary"
          className={hasToken ? 'mb-6' : 'mb-11'}
          onClick={() => setShowToken((v) => !v)}
        />
      </div>
      {/* The branch almost never changes; kept out of sight so the form has fewer technical words (U36). */}
      <details className="rounded-control">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-muted">{T.more}</summary>
        <div className="pt-2">
          <TextField label={T.branch} hint={T.branchHint} value={input.branch} onChange={set('branch')} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" />
        </div>
      </details>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      {result?.tone === 'error' && result.text === T.unauthorizedHelp && <RenewTokenLink />}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={PlugZap} onClick={() => void test()} disabled={!!busy}>
          {busy === 'test' ? T.testing : T.test}
        </Button>
        <Button type="submit" disabled={!!busy}>
          {busy === 'save' ? T.testing : saveLabel}
        </Button>
      </div>
    </form>
  );
}

export function RenewTokenLink() {
  return (
    <a href={T.renewTokenLink} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline">
      {t.sync.renewTokenHelp}
    </a>
  );
}
