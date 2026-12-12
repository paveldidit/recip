import { useState } from 'react';
import { FileCode, Link2, Share2 } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import { Button, Section, TextArea, TextField, toast } from '../../../ui';
import { structureFromSource, structureFromUrl, type StructureResult } from '../../../services/page-structure';
import { shareText } from '../../../services/share';
import { Notice } from '../components/Notice';

const T = t.settings.developer;

/** Hidden settings page: structure report of a recipe page (names and types only, no content). */
export default function DeveloperSection() {
  const [url, setUrl] = useState('');
  const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StructureResult>();

  return (
    <Section>
      <div className="space-y-4">
        <p className="text-muted">{T.intro}</p>
        <TextField label={T.urlLabel} hint={T.urlHint} type="text" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="https://…" />
        <Button
          variant="secondary"
          icon={Link2}
          disabled={!url.trim() || busy}
          onClick={() => {
            setBusy(true);
            void structureFromUrl(url)
              .then(setResult)
              .finally(() => setBusy(false));
          }}
        >
          {T.fromUrl}
        </Button>
        <TextArea label={T.sourceLabel} hint={T.sourceHint} value={source} onChange={(e) => setSource(e.target.value)} rows={4} spellCheck={false} autoCapitalize="none" autoCorrect="off" />
        <Button variant="secondary" icon={FileCode} disabled={!source.trim()} onClick={() => setResult(structureFromSource(source))}>
          {T.fromSource}
        </Button>
        {result && !result.ok && <Notice tone="error">{fmt(T.errors[result.error], { detail: result.detail ?? '' })}</Notice>}
        {result?.ok && (
          <div className="space-y-3">
            <TextArea label={T.result} hint={T.resultHint} value={result.report} readOnly rows={14} className="font-mono text-xs" data-testid="structure-report" />
            <Button
              icon={Share2}
              onClick={() => {
                void shareText(T.result, result.report).then((r) => {
                  if (r === 'copied') toast(T.copied);
                  else if (r === 'failed') toast(T.shareFailed);
                });
              }}
            >
              {T.share}
            </Button>
          </div>
        )}
      </div>
    </Section>
  );
}
