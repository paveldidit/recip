import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { plural, t } from '../../../i18n';
import { Button, Section, toast } from '../../../ui';
import { BackupError, exportBackup, importBackup, saveFile } from '../../../services/backup';

const T = t.settings.backup;

export default function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function doExport() {
    setBusy(true);
    try {
      const { blob, filename } = await exportBackup();
      saveFile(blob, filename);
      toast(T.exported);
    } finally {
      setBusy(false);
    }
  }

  async function doImport(file: File) {
    setBusy(true);
    try {
      const n = await importBackup(await file.text());
      toast(plural(T.imported, n));
    } catch (e) {
      toast(e instanceof BackupError && e.kind === 'newer-schema' ? T.newerSchema : T.invalid, { tone: 'error' });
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
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void doImport(f);
          }}
        />
      </div>
    </Section>
  );
}
