import { useEffect, useMemo, useRef, useState } from 'react';
import { Crop, ImagePlus, Merge, Scissors, Trash2, X } from 'lucide-react';
import { fmt, plural, t } from '../../i18n';
import { enqueueScreenshotGroups } from '../../services/import-queue';
import { DEFAULT_GROUP_GAP_MS, groupScreenshots, mergeWithPrevious, moveImage, splitGroup } from '../../services/import-lib/grouping';
import { useAiCapability } from '../../services/ai';
import { Button, IconButton, Page, PageHeader, Sheet, toast } from '../../ui';
import { Toggle } from '../../ui/Field';
import { CropTool, type CropToolHandle } from './components/CropTool';
import { JobList } from './components/JobList';
import { CameraButton } from './components/CameraButton';
import { PasteImagesButton } from './components/PasteImagesButton';
import { usePastedImages } from '../../services/clipboard';

interface Shot {
  id: string;
  file: File;
  url: string;
  name: string;
  lastModified: number;
}

const GAPS = [30, 60, 90, 180, 300];
let seq = 0;

export default function ScreenshotBatchPage() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [groups, setGroups] = useState<Shot[][]>([]);
  const [gapSec, setGapSec] = useState(DEFAULT_GROUP_GAP_MS / 1000);
  const [busy, setBusy] = useState(false);
  /** Cut-out dish photos, remembered by the screenshot they come from (survives regrouping). */
  const [photos, setPhotos] = useState<Record<string, Blob>>({});
  const [cropFor, setCropFor] = useState<number>();
  const canAi = useAiCapability('recipe-from-images');
  const [useAi, setUseAi] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const crop = useRef<CropToolHandle>(null);
  const urls = useRef<string[]>([]);
  const photoUrls = useMemo(() => Object.fromEntries(Object.entries(photos).map(([id, b]) => [id, URL.createObjectURL(b)])), [photos]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  useEffect(() => () => Object.values(photoUrls).forEach((u) => URL.revokeObjectURL(u)), [photoUrls]);

  /** Photo for a group: the first cut-out whose source screenshot is in the group. */
  const photoOf = (group: Shot[]) => group.map((s) => s.id).find((id) => photos[id]);
  const setGroupPhoto = (group: Shot[], blob: Blob | undefined, sourceId?: string) =>
    setPhotos((p) => {
      const next = { ...p };
      for (const s of group) delete next[s.id];
      if (blob && sourceId) next[sourceId] = blob;
      return next;
    });

  usePastedImages((files) => addFiles(files));

  function addFiles(list: FileList | File[] | null) {
    if (!list?.length) return;
    const added: Shot[] = Array.from(list)
      .filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name))
      .map((file) => {
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        return { id: `b${++seq}`, file, url, name: file.name, lastModified: file.lastModified };
      });
    const all = [...shots, ...added];
    setShots(all);
    setGroups(groupScreenshots(all, gapSec * 1000));
    if (input.current) input.current.value = '';
  }

  function regroup(sec: number) {
    setGapSec(sec);
    setGroups(groupScreenshots(shots, sec * 1000));
  }

  function removeShot(id: string) {
    setShots((p) => p.filter((s) => s.id !== id));
    setGroups((g) => g.map((x) => x.filter((s) => s.id !== id)).filter((x) => x.length > 0));
  }

  const total = useMemo(() => groups.reduce((n, g) => n + g.length, 0), [groups]);

  async function start() {
    setBusy(true);
    try {
      await enqueueScreenshotGroups(
        groups.map((g) => {
          const photoId = photoOf(g);
          return { blobs: g.map((s) => s.file), ...(photoId ? { photo: photos[photoId] } : {}), ...(canAi && useAi ? { useAi: true } : {}) };
        }),
      );
      toast(t.import.batch.started);
      setShots([]);
      setGroups([]);
      setPhotos({});
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHeader title={t.import.batch.title} back="/import" />
      <p className="mb-4 text-muted">{t.import.batch.intro}</p>
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => addFiles(e.target.files)} />

      {groups.length === 0 ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border bg-surface text-accent-strong"
          >
            <ImagePlus size={32} aria-hidden />
            <span className="font-bold">{t.import.batch.pick}</span>
          </button>
          <CameraButton block onImages={addFiles} />
          <PasteImagesButton block onImages={addFiles} />
        </div>
      ) : (
        <div className="space-y-4">
          <p className="meta">{fmt(t.import.batch.suggestion, { images: total, groups: groups.length })}</p>
          <label className="flex items-center gap-2 text-sm">
            <span className="flex-1 font-semibold">{t.import.batch.gapLabel}</span>
            <select
              value={gapSec}
              onChange={(e) => regroup(Number(e.target.value))}
              className="min-h-11 rounded-control bg-surface px-3 text-base"
              aria-label={t.import.batch.gapLabel}
            >
              {[...new Set([...GAPS, gapSec])].sort((a, b) => a - b).map((s) => (
                <option key={s} value={s}>
                  {fmt(t.import.batch.gapSeconds, { n: s })}
                </option>
              ))}
            </select>
          </label>

          {groups.map((group, gi) => (
            <section key={group[0]!.id} className="rounded-card bg-surface p-3" aria-label={fmt(t.import.batch.groupN, { n: gi + 1 })}>
              <div className="mb-2 flex items-center gap-2">
                <h2 className="flex-1 font-bold">
                  {fmt(t.import.batch.groupN, { n: gi + 1 })} <span className="meta font-normal">· {plural(t.import.batch.groupCount, group.length)}</span>
                </h2>
                {gi > 0 && <IconButton icon={Merge} label={t.import.batch.mergeUp} onClick={() => setGroups((g) => mergeWithPrevious(g, gi))} />}
              </div>
              <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {group.map((shot, si) => (
                  <li key={shot.id} className="w-24 shrink-0">
                    <div className="relative">
                      <img src={shot.url} alt="" className="h-40 w-24 rounded-control object-cover object-top" />
                      <IconButton
                        icon={X}
                        label={t.import.batch.removeImage}
                        variant="overlay"
                        size={36}
                        className="absolute top-1 right-1"
                        onClick={() => removeShot(shot.id)}
                      />
                      {si > 0 && (
                        <IconButton
                          icon={Scissors}
                          label={t.import.batch.splitHere}
                          variant="overlay"
                          size={36}
                          className="absolute bottom-1 left-1"
                          onClick={() => setGroups((g) => splitGroup(g, gi, si))}
                        />
                      )}
                    </div>
                    <select
                      aria-label={t.import.batch.moveTo}
                      value=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === '') return;
                        setGroups((g) => moveImage(g, shot.id, v === 'new' ? 'new' : Number(v)));
                      }}
                      className="mt-1 min-h-11 w-full rounded-control bg-bg px-1 text-sm"
                    >
                      <option value="">{t.import.batch.moveTo}</option>
                      {groups.map((_, i) =>
                        i === gi ? null : (
                          <option key={i} value={i}>
                            {fmt(t.import.batch.groupN, { n: i + 1 })}
                          </option>
                        ),
                      )}
                      <option value="new">{t.import.batch.moveToNew}</option>
                    </select>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center gap-2">
                {photoOf(group) ? (
                  <>
                    <img src={photoUrls[photoOf(group)!]} alt={t.import.batch.photoAlt} className="h-12 w-16 rounded-control object-cover" />
                    <Button variant="ghost" size="sm" icon={Crop} onClick={() => setCropFor(gi)}>
                      {t.import.batch.photoChange}
                    </Button>
                    <IconButton icon={Trash2} label={t.import.batch.photoRemove} onClick={() => setGroupPhoto(group, undefined)} />
                  </>
                ) : (
                  <Button variant="ghost" size="sm" icon={Crop} onClick={() => setCropFor(gi)}>
                    {t.import.batch.photo}
                  </Button>
                )}
              </div>
            </section>
          ))}

          {canAi && <Toggle checked={useAi} onChange={setUseAi} label={t.ai.fromImages} description={t.import.batch.aiHint} />}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={ImagePlus} onClick={() => input.current?.click()}>
              {t.import.screenshot.addMore}
            </Button>
            <CameraButton onImages={addFiles} />
            <PasteImagesButton onImages={addFiles} />
          </div>
          <p className="meta">{canAi && useAi ? t.import.batch.aiNote : t.import.batch.ocrNote}</p>
          <Button size="lg" block disabled={busy || groups.length === 0} onClick={() => void start()}>
            {plural(t.import.batch.start, groups.length)}
          </Button>
        </div>
      )}

      {cropFor !== undefined && groups[cropFor] && (
        <Sheet open onClose={() => setCropFor(undefined)} title={fmt(t.import.batch.photoTitle, { n: cropFor + 1 })}>
          <div className="pb-4">
            <CropTool
              ref={crop}
              images={groups[cropFor]!.map((s) => ({ id: s.id, file: s.file, url: s.url }))}
              value={(() => {
                const id = photoOf(groups[cropFor]!);
                return id ? photos[id] : undefined;
              })()}
              onChange={(blob, sourceId) => setGroupPhoto(groups[cropFor]!, blob, sourceId)}
            />
            <Button
              block
              className="mt-4"
              onClick={() => {
                void crop.current?.applyPending().finally(() => setCropFor(undefined));
              }}
            >
              {t.common.done}
            </Button>
          </div>
        </Sheet>
      )}

      <section className="mt-8" aria-label={t.import.batch.queueTitle}>
        <JobList kind="screenshots" />
      </section>
    </Page>
  );
}
