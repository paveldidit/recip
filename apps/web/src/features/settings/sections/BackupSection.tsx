import { useRef, useState } from 'react';
import { Download, Share2, Upload } from 'lucide-react';
import { fmt, plural, t } from '../../../i18n';
import { Button, Section, toast } from '../../../ui';
import { Notice } from '../components/Notice';
import { BackupError, canShareFiles, exportBackup, importBackup, saveFile, shareFile } from '../../../services/backup';

const T = t.settings.backup;

export default function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  /** Result of the last import; replaced by the next one, so old errors do not stay (U27). */
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string }>();
  const [lastExport, setLastExport] = useState<{ blob: Blob; filename: string }>();

  async function doExport() {
    setBusy(true);
    setResult(undefined);
    try {
      const { blob, filename } = await exportBackup();
      saveFile(blob, filename);
      setLastExport({ blob, filename });
      setResult({ tone: 'ok', text: fmt(T.exported, { file: filename }) });
    } finally {
      setBusy(false);
    }
  }

  async function doImport(file: File) {
    setBusy(true);
    setResult(undefined);
    try {
      const n = await importBackup(await file.text());
      setResult({ tone: 'ok', text: n > 0 ? plural(T.imported, n) : T.importedNothing });
    } catch (e) {
      setResult({ tone: 'error', text: e instanceof BackupError && e.kind === 'newer-schema' ? T.newerSchema : T.invalid });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <Section>
      <p className="text-muted">{T.intro}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button icon={Download} onClick={() => void doExport()} disabled={busy}>
          {T.export}
        </Button>
        <Button variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()} disabled={busy}>
          {T.import}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void doImport(f);
          }}
        />
      </div>
      {(busy || result) && (
        <div className="mt-4">
          <Notice tone={result?.tone ?? 'info'}>{result?.text ?? T.importing}</Notice>
        </div>
      )}
      {lastExport && canShareFiles() && (
        <div className="mt-3">
          <Button
            variant="secondary"
            icon={Share2}
            onClick={() =>
              void shareFile(lastExport.blob, lastExport.filename).then((r) => {
                if (r === 'shared') toast(T.shared);
                if (r === 'failed') toast(T.shareFailed, { tone: 'error' });
              })
            }
          >
            {T.share}
          </Button>
          <p className="meta mt-1">{T.shareHint}</p>
        </div>
      )}
    </Section>
  );
}
