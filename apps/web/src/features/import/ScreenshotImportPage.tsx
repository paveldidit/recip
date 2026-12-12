import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, ScanText, Sparkles, TriangleAlert, X } from 'lucide-react';
import { realignSteps, type ImportedRecipe } from '@recip/shared';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import { AI_ISSUE, ai, aiErrorCode, useAiCapability } from '../../services/ai';
import { assembleRecipe, recognizeScreenshots, saveScreenshotRecipe } from '../../services/import';
import { reorder } from '../../services/import-lib/grouping';
import type { ClassifiedLine, LineKind } from '../../services/import-lib/classify-lines';
import type { OcrProgress } from '../../services/ocr';
import { assignPhotosToSteps } from '../../services/import-lib/photo-regions';
import { findScreenshotPhotos, type ScreenshotPhoto } from '../../services/screenshot-photos';
import { Select } from '../../ui/Select';
import { Badge, Button, Chip, ConfirmDialog, IconButton, Page, PageHeader, Stepper, TextArea, TextField } from '../../ui';
import { ProgressBar } from '../../ui/ProgressBar';
import { cx } from '../../ui/cx';
import { CropTool, type CropToolHandle, type PickedImage } from './components/CropTool';
import { CameraButton } from './components/CameraButton';
import { PasteImagesButton } from './components/PasteImagesButton';
import { usePastedImages } from '../../services/clipboard';
import { takeSharedFiles } from '../../services/shared-files';

type Step = 'pick' | 'ocr' | 'ai' | 'assign';

const kinds: LineKind[] = ['title', 'ingredient', 'step', 'ignore'];
const kindStyle: Record<LineKind, string> = {
  title: 'bg-highlight text-on-highlight',
  ingredient: 'bg-accent-soft text-accent-strong',
  step: 'bg-surface text-text',
  ignore: 'bg-bg text-muted',
};

let seq = 0;

/** One step per line, as `create` reads the steps field. */
const splitSteps = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** A photo found inside the screenshots and the step it belongs to (index into `splitSteps`). */
interface FoundPhoto extends ScreenshotPhoto {
  id: string;
  url: string;
  step?: number;
}

export default function ScreenshotImportPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('pick');
  const [restartAsk, setRestartAsk] = useState(false);
  const [images, setImages] = useState<PickedImage[]>([]);
  const [progress, setProgress] = useState<OcrProgress>();
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<ClassifiedLine[]>([]);
  const [open, setOpen] = useState<number>();
  const [title, setTitle] = useState('');
  /** Title as assembled from the lines, while a title line looked misread (cleared once edited). */
  const [unsureTitle, setUnsureTitle] = useState<string>();
  const [servings, setServings] = useState(2);
  const [recognizedServings, setRecognizedServings] = useState<number>();
  const [ingredientsText, setIngredientsText] = useState('');
  /** Ingredient lines whose amount the OCR repair guessed; they keep "Menge geraten" while unchanged. */
  const [guessedLines, setGuessedLines] = useState<string[]>([]);
  const [stepsText, setStepsText] = useState('');
  const [photo, setPhoto] = useState<Blob>();
  const [found, setFound] = useState<FoundPhoto[]>([]);
  /** True when the photos were matched to the steps automatically (their number fitted). */
  const [foundAuto, setFoundAuto] = useState(false);
  /** The steps `found[].step` points into; kept in line while the steps are edited. */
  const foundSteps = useRef<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [aiRecipe, setAiRecipe] = useState<ImportedRecipe>();
  const canAi = useAiCapability('recipe-from-images');
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | undefined>(undefined);
  const crop = useRef<CropToolHandle>(null);
  const urls = useRef<string[]>([]);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  useEffect(
    () => () => {
      abort.current?.abort();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  usePastedImages((files) => addFiles(files), step === 'pick');

  // Images shared from another app ("Teilen → reciP" on Android).
  const [params, setParams] = useSearchParams();
  const shared = params.has('shared');
  const sharedTaken = useRef(false);
  useEffect(() => {
    if (!shared || sharedTaken.current) return;
    sharedTaken.current = true;
    setParams({}, { replace: true });
    void takeSharedFiles().then((files) => addFiles(files));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per share
  }, [shared]);

  function addFiles(list: FileList | File[] | null) {
    if (!list?.length) return;
    const added = Array.from(list)
      .filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name))
      .map((file) => {
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        return { id: `s${++seq}`, file, url };
      });
    setImages((prev) => [...prev, ...added]);
    if (input.current) input.current.value = '';
  }

  function removeImage(id: string) {
    setImages((prev) => prev.filter((i) => i.id !== id));
  }

  function applyLines(next: ClassifiedLine[]) {
    setLines(next);
    const asm = assembleRecipe(next);
    setTitle((prev) => asm.title || prev);
    setUnsureTitle(asm.titleUncertain && asm.title ? asm.title : undefined);
    setIngredientsText(asm.ingredients.join('\n'));
    setGuessedLines(asm.uncertainIngredients);
    updateSteps(asm.steps.join('\n'));
  }

  /** Steps changed: photos stay with their steps (decision 140). */
  function updateSteps(text: string) {
    setStepsText(text);
    const next = splitSteps(text);
    const map = realignSteps(foundSteps.current, next);
    foundSteps.current = next;
    setFound((prev) => prev.map((p) => ({ ...p, step: p.step === undefined ? undefined : map[p.step] })));
  }

  /** Takes over the photos found in the screenshots and matches them to `steps` when their number fits. */
  function takePhotos(photos: ScreenshotPhoto[], steps: string[]) {
    const target = assignPhotosToSteps(photos.length, steps.length);
    foundSteps.current = steps;
    setFoundAuto(target.some((x) => x !== undefined));
    setFound(
      photos.map((p, i) => {
        const url = URL.createObjectURL(p.blob);
        urls.current.push(url);
        return { ...p, id: `p${++seq}`, url, ...(target[i] !== undefined ? { step: target[i] } : {}) };
      }),
    );
  }

  function setPhotoStep(id: string, step: number | undefined) {
    // one photo per step: a photo that had this step loses it
    setFound((prev) => prev.map((p) => (p.id === id ? { ...p, step } : step !== undefined && p.step === step ? { ...p, step: undefined } : p)));
  }

  async function recognize() {
    setError(undefined);
    setStep('ocr');
    setProgress(undefined);
    abort.current = new AbortController();
    try {
      const blobs = images.map((i) => i.file);
      const [result, photos] = await Promise.all([recognizeScreenshots(blobs, setProgress, abort.current.signal), findScreenshotPhotos(blobs)]);
      if (result.lines.length === 0) {
        setError(t.import.screenshot.nothingRecognized);
        setStep('pick');
        return;
      }
      setRecognizedServings(result.servings);
      setServings(result.servings ?? 2);
      setOpen(undefined);
      foundSteps.current = [];
      setFound([]);
      applyLines(result.lines);
      takePhotos(photos, assembleRecipe(result.lines).steps);
      setStep('assign');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(t.import.screenshot.ocrFailed);
      setStep('pick');
    }
  }

  async function recognizeWithAi() {
    setError(undefined);
    setStep('ai');
    try {
      const blobs = images.map((i) => i.file);
      const [r, photos] = await Promise.all([ai.recipeFromImages(blobs), findScreenshotPhotos(blobs)]);
      setAiRecipe(r);
      setLines([]);
      setTitle(r.title);
      setUnsureTitle(undefined);
      setRecognizedServings(r.servings);
      setServings(r.servings ?? 2);
      setIngredientsText(r.ingredients.map((i) => i.text).join('\n'));
      setGuessedLines([]);
      setStepsText(r.steps.join('\n'));
      takePhotos(photos, splitSteps(r.steps.join('\n')));
      setStep('assign');
    } catch (e) {
      setError(t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed);
      setStep('pick');
    }
  }

  function setKind(index: number, kind: LineKind) {
    applyLines(lines.map((l, i) => (i === index ? { ...l, kind } : l)));
    setOpen(undefined);
  }

  async function create() {
    const ingredients = ingredientsText.split('\n').map((l) => l.trim()).filter(Boolean);
    const steps = splitSteps(stepsText);
    if (!title.trim()) return setFormError(t.import.screenshot.needTitle);
    if (ingredients.length === 0 && steps.length === 0) return setFormError(t.import.screenshot.needContent);
    setFormError(undefined);
    setSaving(true);
    try {
      // a frame that was placed but not applied is taken over, not dropped
      const image = (await crop.current?.applyPending()) ?? photo;
      const rec = await saveScreenshotRecipe({
        title,
        servings,
        ingredients: ingredients.map((text) => (guessedLines.includes(text) ? { text, amountUncertain: true } : text)),
        steps,
        ...(image ? { image } : {}),
        ...(aiRecipe ? { base: aiRecipe, extraIssues: [AI_ISSUE] } : {}),
        stepImages: found.flatMap((p) => (p.step !== undefined && p.step < steps.length ? [{ step: p.step, blob: p.blob }] : [])),
      });
      navigate(`/recipes/${rec.id}/edit?review=1`, { replace: true });
    } catch {
      setFormError(t.import.screenshot.createFailed);
      setSaving(false);
    }
  }

  return (
    <Page>
      <PageHeader title={t.import.screenshot.title} back="/import" />

      {step === 'pick' && (
        <div className="space-y-4">
          <p className="text-muted">{canAi ? t.import.screenshot.introAi : t.import.screenshot.intro}</p>
          {/* at the top: below the buttons it was hidden by the bottom bar (U14) */}
          {error && (
            <p ref={errorRef} role="alert" tabIndex={-1} className="scroll-mt-24 rounded-control bg-danger-soft p-3 text-danger">
              {error}
            </p>
          )}
          <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => addFiles(e.target.files)} />

          {images.length === 0 ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border bg-surface text-accent-strong"
              >
                <ImagePlus size={32} aria-hidden />
                <span className="font-bold">{t.import.screenshot.pick}</span>
              </button>
              <CameraButton block onImages={addFiles} />
              <PasteImagesButton block onImages={addFiles} />
            </div>
          ) : (
            <>
              <div>
                <h2 className="section-title">{t.import.screenshot.order}</h2>
                <p className="meta">{t.import.screenshot.orderHint}</p>
              </div>
              <ul className="space-y-2">
                {images.map((img, i) => (
                  <li key={img.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
                    <img src={img.url} alt="" className="h-20 w-14 shrink-0 rounded-control object-cover" />
                    <span className="min-w-0 flex-1 font-semibold">{fmt(t.import.screenshot.imageN, { n: i + 1 })}</span>
                    <IconButton icon={ArrowUp} label={t.import.screenshot.moveUp} disabled={i === 0} onClick={() => setImages((p) => reorder(p, i, i - 1))} />
                    <IconButton icon={ArrowDown} label={t.import.screenshot.moveDown} disabled={i === images.length - 1} onClick={() => setImages((p) => reorder(p, i, i + 1))} />
                    <IconButton icon={X} label={t.import.screenshot.remove} onClick={() => removeImage(img.id)} />
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={ImagePlus} onClick={() => input.current?.click()}>
                  {t.import.screenshot.addMore}
                </Button>
                <CameraButton onImages={addFiles} />
                <PasteImagesButton onImages={addFiles} />
              </div>
              {canAi && (
                <div className="space-y-2 rounded-card bg-accent-soft p-4">
                  <Button size="lg" block icon={Sparkles} onClick={() => void recognizeWithAi()}>
                    {t.ai.fromImages}
                  </Button>
                  <p className="meta">{t.ai.fromImagesHint}</p>
                </div>
              )}
              <p className="rounded-control bg-surface px-3 py-2 text-sm">{t.import.screenshot.firstTimeHint}</p>
              <Button size="lg" block variant={canAi ? 'secondary' : 'primary'} icon={ScanText} onClick={() => void recognize()}>
                {t.import.screenshot.recognize}
              </Button>
            </>
          )}
        </div>
      )}

      {step === 'ocr' && (
        <div className="space-y-3 py-6">
          <p className="flex items-center gap-2 font-bold">
            <Loader2 size={20} className="animate-spin" aria-hidden />
            {t.import.screenshot.recognizing}
          </p>
          <ProgressBar value={progress?.ratio ?? 0} label={t.import.screenshot.recognizing} />
          <p className="meta">
            {progress && progress.status !== 'loading' ? fmt(t.import.screenshot.progress, { i: progress.index + 1, n: progress.total }) : t.import.screenshot.progressLoading}
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              abort.current?.abort();
            }}
          >
            {t.common.cancel}
          </Button>
        </div>
      )}

      {step === 'ai' && (
        <div className="space-y-3 py-6" role="status">
          <p className="flex items-center gap-2 font-bold">
            <Loader2 size={20} className="animate-spin" aria-hidden />
            {t.ai.working}
          </p>
          <p className="meta">{t.ai.hint}</p>
        </div>
      )}

      {step === 'assign' && (
        <div className="space-y-6">
          <TextField
            label={t.import.screenshot.titleLabel}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={unsureTitle === title ? true : undefined}
            className={cx(unsureTitle === title && 'ring-2 ring-warning')}
            hint={
              unsureTitle === title ? (
                <span role="note" className="mt-1 flex items-start gap-1.5 rounded-control bg-warning-soft p-2 text-warning">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                  {t.import.screenshot.titleUncertain}
                </span>
              ) : undefined
            }
          />

          <div className="flex items-center gap-3">
            <span className="font-semibold">{t.import.screenshot.servingsLabel}</span>
            <Stepper value={servings} onChange={setServings} label={t.import.screenshot.servingsLabel} />
            {recognizedServings && <span className="meta">{plural(t.import.screenshot.servingsRecognized, recognizedServings)}</span>}
          </div>

          {lines.length > 0 && (
          <section>
            <h2 className="section-title">{t.import.screenshot.assignTitle}</h2>
            <p className="meta mb-2">{t.import.screenshot.assignHint}</p>
            {lines.some((l) => l.uncertain) && (
              <p role="note" className="mb-3 rounded-control bg-warning-soft p-3 text-sm text-warning">
                {plural(t.import.screenshot.uncertainHint, lines.filter((l) => l.uncertain).length)}
              </p>
            )}
            <ul className="space-y-1.5">
              {lines.map((line, i) => (
                <li key={i} className="rounded-control bg-surface">
                  <button
                    type="button"
                    aria-expanded={open === i}
                    onClick={() => setOpen(open === i ? undefined : i)}
                    className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left"
                  >
                    <span className={cx('shrink-0 rounded-chip px-2 py-0.5 text-xs font-bold', kindStyle[line.kind])}>{t.import.screenshot.kind[line.kind]}</span>
                    <span className={cx('min-w-0 flex-1 text-[0.95rem] break-words', line.kind === 'ignore' && 'text-muted line-through')}>{line.text}</span>
                    {line.uncertain && line.kind === 'ingredient' && <Badge tone="warning">{t.import.screenshot.uncertain}</Badge>}
                    {line.textUncertain && line.kind === 'title' && <Badge tone="warning">{t.import.screenshot.textUncertain}</Badge>}
                  </button>
                  {open === i && (
                    <div className="flex flex-wrap gap-2 px-3 pb-3" role="group" aria-label={t.import.screenshot.assignTitle}>
                      {kinds.map((k) => (
                        <Chip key={k} active={line.kind === k} aria-label={fmt(t.import.screenshot.setKind, { kind: t.import.screenshot.kind[k] })} onClick={() => setKind(i, k)}>
                          {t.import.screenshot.kind[k]}
                        </Chip>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
          )}
          {aiRecipe && <p className="meta rounded-control bg-accent-soft p-3 text-accent-strong">{t.ai.hint}</p>}

          <section className="space-y-4">
            <TextArea label={t.import.screenshot.ingredientsLabel} hint={t.import.screenshot.ingredientsHint} rows={7} value={ingredientsText} onChange={(e) => setIngredientsText(e.target.value)} />
            <TextArea label={t.import.screenshot.stepsLabel} hint={t.import.screenshot.stepsHint} rows={9} value={stepsText} onChange={(e) => updateSteps(e.target.value)} />
            <p className="meta">{t.import.screenshot.textsChanged}</p>
          </section>

          {found.length > 0 && (
            <section aria-labelledby="step-photos-title">
              <h2 id="step-photos-title" className="section-title">
                {t.import.screenshot.photosTitle}
              </h2>
              <p className="meta mb-3">{foundAuto ? t.import.screenshot.photosAuto : t.import.screenshot.photosManual}</p>
              <ul className="space-y-3">
                {found.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <img src={p.url} alt="" className="aspect-[4/3] w-28 shrink-0 rounded-control bg-surface object-cover" />
                    <div className="min-w-0 flex-1">
                      <Select
                        aria-label={fmt(t.import.screenshot.photoStep, { n: i + 1 })}
                        value={p.step === undefined ? '' : String(p.step)}
                        onChange={(e) => setPhotoStep(p.id, e.target.value === '' ? undefined : Number(e.target.value))}
                      >
                        <option value="">{t.import.screenshot.photoUnused}</option>
                        {splitSteps(stepsText).map((text, j) => (
                          <option key={j} value={j}>
                            {fmt(t.import.screenshot.photoStepOption, { n: j + 1, text: text.length > 32 ? `${text.slice(0, 30).trimEnd()}…` : text })}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <CropTool ref={crop} images={images} value={photo} onChange={setPhoto} />

          {formError && (
            <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">
              {formError}
            </p>
          )}
          <div className="space-y-2">
            <Button size="lg" block disabled={saving} onClick={() => void create()}>
              {saving ? t.import.screenshot.creating : t.import.screenshot.create}
            </Button>
            <Button variant="ghost" block className="mt-4" onClick={() => setRestartAsk(true)}>
              {t.import.screenshot.back}
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={restartAsk}
        title={t.import.screenshot.restartTitle}
        text={t.import.screenshot.restartText}
        confirmLabel={t.import.screenshot.back}
        onClose={() => setRestartAsk(false)}
        onConfirm={() => {
          setAiRecipe(undefined);
          setStep('pick');
        }}
      />
    </Page>
  );
}
