import { useEffect, useState } from 'react';
import { Code, PlugZap, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '../../../i18n';
import { Button, Section, TextField, toast } from '../../../ui';
import { cleanWorkerUrl, removeWorkerSettings, saveWorkerSettings, testWorker, useWorkerSettings, type WorkerTest } from '../../../services/setup';
import { useAiCapability } from '../../../services/ai';
import { Notice } from '../components/Notice';

const T = t.settings.worker;

export default function WorkerSection() {
  const stored = useWorkerSettings();
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<WorkerTest>();
  const [busy, setBusy] = useState(false);
  const aiActive = useAiCapability('recipe-from-images');

  useEffect(() => {
    if (stored === undefined || loaded) return;
    if (stored) setUrl(stored.url);
    setLoaded(true);
  }, [stored, loaded]);

  const canSave = !!url.trim() && (!!key.trim() || !!stored?.hasKey);

  return (
    <Section>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void saveWorkerSettings(url, key).then(() => {
            setUrl(cleanWorkerUrl(url));
            setKey('');
            toast(T.saved);
          });
        }}
      >
        <p className="text-muted break-words">{T.intro}</p>
        <TextField label={T.url} type="text" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="https://…" />
        <TextField
          label={T.key}
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          autoComplete="off"
          hint={stored?.hasKey ? t.settings.sync.tokenKeep : undefined}
        />
        {result && <Notice tone={result === 'ok' ? 'ok' : 'error'}>{result === 'ok' ? T.ok : result === 'unauthorized' ? T.unauthorized : T.failed}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon={PlugZap}
            disabled={!canSave || busy}
            onClick={() => {
              setBusy(true);
              void testWorker(url, key)
                .then(setResult)
                .finally(() => setBusy(false));
            }}
          >
            {T.test}
          </Button>
          <Button type="submit" disabled={!canSave}>
            {t.common.save}
          </Button>
          {stored && (
            <Button
              variant="ghost"
              icon={Trash2}
              onClick={() => {
                void removeWorkerSettings();
                setUrl('');
                setKey('');
                setResult(undefined);
              }}
            >
              {T.remove}
            </Button>
          )}
        </div>
        {stored && (
          <p className="meta flex items-start gap-2">
            <Sparkles size={16} className="mt-0.5 shrink-0" aria-hidden />
            {aiActive ? T.aiActive : T.aiInactive}
          </p>
        )}
        {stored && (
          <Link to="/settings/developer" className="meta flex min-h-11 items-center gap-2 underline">
            <Code size={16} className="shrink-0" aria-hidden />
            {T.developerLink}
          </Link>
        )}
      </form>
    </Section>
  );
}
