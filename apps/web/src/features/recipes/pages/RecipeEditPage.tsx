import { useEffect, useMemo, useRef, useState } from 'react';
import { Crop, List, Sparkles, Trash2, TriangleAlert, Type } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  carryOverIngredients,
  deriveDietInfo,
  diets,
  mealTypes,
  recipeImageNames,
  uuid,
  type Diet,
  type IngredientCatalog,
  type Recipe,
  type StepImage,
} from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { ai, aiErrorCode, useAiCapability } from '../../../services/ai';
import { useCatalog } from '../../../services/catalog';
import { usePastedImages } from '../../../services/clipboard';
import { images, loadImage, type RecipeImageFields } from '../../../services/images';
import { useLeaveGuard } from '../../../services/leave-guard';
import { deleteRecipe, saveRecipe, useRecipe } from '../../../services/recipes';
import { setLocal, useCuisines, useLocalSetting } from '../../../services/settings';
import { BottomBar } from '../../../ui/BottomBar';
import { Select } from '../../../ui/Select';
import { Button, Chip, ConfirmDialog, EmptyState, Page, PageHeader, RecipeImage, Section, Sheet, TextArea, TextField, toast } from '../../../ui';
import { IngredientPreview } from '../components/IngredientEditor';
import { IngredientList } from '../components/IngredientList';
import { PhotoCropSheet } from '../components/PhotoCropSheet';
import { PhotoSourceButtons } from '../components/PhotoSource';
import { StepPhotosEditor } from '../components/StepPhotosEditor';
import { applyManualMatches } from '../lib/ingredient-rows';
import { applyFixedImport, buildDraft, fixImportInput, initialForm, initialStepPhotos, realignStepPhotos as realignedStepPhotos, validateForm, type FormState } from '../lib/recipe-form';
import { importedToText, parseIngredientText } from '../lib/recipe-text';

export default function RecipeEditPage() {
  const { id } = useParams();
  const recipe = useRecipe(id);
  const catalog = useCatalog();
  if (!catalog || (id && recipe === undefined)) return <Page><div aria-busy="true" /></Page>;
  if (id && recipe === null) {
    return (
      <Page>
        <PageHeader title={t.recipes.editTitleEdit} back="/" />
        <EmptyState icon={TriangleAlert} title={t.recipes.notFound} />
      </Page>
    );
  }
  return <RecipeForm existing={recipe ?? null} catalog={catalog} />;
}

function RecipeForm({ existing, catalog }: { existing: Recipe | null; catalog: IngredientCatalog }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const review = params.get('review') === '1';
  /** Opened from "Angaben ergänzen" (decision 258): scroll to the photo or the ingredients once. */
  const focus = params.get('focus');
  const cuisines = useCuisines();
  const [recipeId] = useState(() => existing?.id ?? uuid());
  const [form, setForm] = useState(() => initialForm(existing));
  const [img, setImg] = useState<RecipeImageFields | undefined>(
    existing?.image && existing.imageThumb ? { image: existing.image, imageThumb: existing.imageThumb, imagePlaceholder: existing.imagePlaceholder ?? '' } : undefined,
  );
  const [stepPhotos, setStepPhotos] = useState(() => initialStepPhotos(existing));
  const [initialStepPhotosJson] = useState(() => JSON.stringify([stepPhotos.list, stepPhotos.orphans]));
  /** Assignments chosen by hand in this session: line (`raw`) → catalog id (decision 230). */
  const [manual, setManual] = useState<ReadonlyMap<string, string>>(() => new Map());
  /** List or text view of the ingredients, remembered on this device; undefined while it loads. */
  const ingredientMode = useLocalSetting('ingredientEditor');
  const created = useRef<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [discardAsk, setDiscardAsk] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const canFix = useAiCapability('fix-import');
  const [initial] = useState(() => initialForm(existing));
  const [initialImage] = useState(() => img?.image);
  const dirty =
    (Object.keys(initial) as (keyof FormState)[]).some((k) => JSON.stringify(initial[k]) !== JSON.stringify(form[k])) ||
    img?.image !== initialImage ||
    manual.size > 0 ||
    JSON.stringify([stepPhotos.list, stepPhotos.orphans]) !== initialStepPhotosJson;
  // back gesture, arrow and other pages ask first while something changed (decisions 58, 249)
  const guard = useLeaveGuard({ active: dirty, fallbackPath: '/' });
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !focus || ingredientMode === undefined) return;
    focused.current = true;
    const el = document.getElementById(focus === 'image' ? 'editor-section-image' : 'editor-section-ingredients');
    el?.scrollIntoView({ block: 'start' });
  }, [focus, ingredientMode]);
  /** The step whose photo source sheet is open (camera, gallery, clipboard); a pasted image goes there. */
  const [stepTarget, setStepTarget] = useState<number>();
  /** An image in the crop sheet and where it goes (decision 231): the recipe photo or a step. */
  const [cropping, setCropping] = useState<{ image: Blob; target: PhotoTarget; again: boolean }>();

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));
  };
  /** The ingredient list changes single lines of the text (decision 229). */
  const updateIngredientsText = (fn: (text: string) => string) => {
    setForm((f) => ({ ...f, ingredientsText: fn(f.ingredientsText) }));
    setErrors((e) => (e.ingredientsText ? { ...e, ingredientsText: '' } : e));
  };
  const setManualMatch = (raw: string, id: string) => setManual((cur) => new Map(cur).set(raw.trim(), id));

  // Unchanged lines keep fields of the stored version (e.g. "Menge geraten", an assignment by hand); a changed
  // line counts as corrected. Assignments made in this session win (decision 230).
  const ingredients = useMemo(
    () => applyManualMatches(carryOverIngredients(parseIngredientText(form.ingredientsText, catalog, form.language), existing?.ingredients ?? []), manual),
    [form.ingredientsText, form.language, catalog, existing, manual],
  );
  const dietInfo = useMemo(
    () =>
      deriveDietInfo(
        ingredients,
        (i) => catalog.get(i),
        (name) => {
          const m = catalog.match(name);
          return m && m.score >= 0.8 ? m.ingredient : undefined;
        },
      ),
    [ingredients, catalog],
  );
  const derivedDiet = dietInfo.diet;
  const dietLabel = (d: Diet) => t.diet[d];

  /** Steps changed in the text field: photos move along with their steps (decision 140). */
  const realignStepPhotos = (text: string) => setStepPhotos((cur) => realignedStepPhotos(cur, text, existing));
  const setStepsText = (text: string) => {
    set('stepsText', text);
    realignStepPhotos(text);
  };

  const removeStepPhoto = (step: number) => setStepPhotos((cur) => ({ ...cur, list: cur.list.filter((p) => p.step !== step) }));
  const assignOrphan = (index: number, step: number) =>
    setStepPhotos((cur) => {
      const o = cur.orphans[index];
      if (!o || cur.list.some((p) => p.step === step)) return cur;
      return {
        ...cur,
        list: [...cur.list, { ...o, step }].sort((a, b) => a.step - b.step),
        orphans: cur.orphans.filter((_, i) => i !== index),
      };
    });
  const removeOrphan = (index: number) => setStepPhotos((cur) => ({ ...cur, orphans: cur.orphans.filter((_, i) => i !== index) }));

  /** Stores the (cut) image as a new file – images are immutable – and sets it; the old one goes on save (discardUnused). */
  const savePhoto = async (target: PhotoTarget, blob: Blob) => {
    setBusy(true);
    try {
      const fields = await images().saveRecipeImage(recipeId, blob);
      created.current.push(fields.image, fields.imageThumb);
      if (target === 'recipe') setImg(fields);
      else {
        const photo: StepImage = { step: target, image: fields.image, imageThumb: fields.imageThumb };
        setStepPhotos((cur) => ({ ...cur, list: [...cur.list.filter((p) => p.step !== target), photo].sort((a, b) => a.step - b.step) }));
      }
      setCropping(undefined);
    } catch {
      toast(t.recipes.imageSaveFailed, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  /** Every new image first goes through the crop sheet. */
  const chosePhoto = (target: PhotoTarget, image: Blob) => {
    setStepTarget(undefined);
    setCropping({ image, target, again: false });
  };
  /** "Zuschneiden" on an existing photo: its stored large file goes into the crop sheet. */
  const cropAgain = async (target: PhotoTarget) => {
    const name = target === 'recipe' ? img?.image : stepPhotos.list.find((p) => p.step === target)?.image;
    if (!name) return;
    setBusy(true);
    const blob = await loadImage(name);
    setBusy(false);
    if (blob) setCropping({ image: blob, target, again: true });
    else toast(t.recipes.imageNotLoaded, { tone: 'error' });
  };
  usePastedImages((files) => {
    if (files[0]) chosePhoto(stepTarget ?? 'recipe', files[0]);
  }, !cropping && !busy);

  const fixWithAi = async () => {
    const before = form;
    const input = fixImportInput(form, existing);
    setAiBusy(true);
    try {
      const fixed = await ai.fixImport(input);
      setForm((f) => applyFixedImport(f, fixed));
      realignStepPhotos(importedToText(fixed).stepsText);
      setErrors({});
      toast(t.ai.fixImportDone, {
        action: {
          label: t.ai.undo,
          onClick: () => {
            setForm(before);
            realignStepPhotos(before.stepsText);
          },
        },
        durationMs: 8000,
      });
    } catch (e) {
      toast(t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed!, { tone: 'error' });
    } finally {
      setAiBusy(false);
    }
  };

  const originalNames = existing ? recipeImageNames(existing) : [];
  const discardUnused = async (keep: (string | undefined)[]) => {
    const names = [...originalNames, ...created.current].filter((n): n is string => !!n && !keep.includes(n));
    if (names.length) await images().discardImages([...new Set(names)]);
  };

  const submit = async (inbox?: boolean) => {
    const e = validateForm(form, ingredients);
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      const el = document.getElementById(`field-${first}`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
      return;
    }
    setBusy(true);
    try {
      const draft = buildDraft({ id: recipeId, form, ingredients, derivedDiet, image: img, stepPhotos, existing });
      const saved = await saveRecipe(draft, inbox === undefined ? {} : { inbox });
      await discardUnused(recipeImageNames(saved));
      toast(review ? t.recipes.reviewAccepted : t.recipes.saved);
      // opened from the recipe page or from "Angaben ergänzen": go back to it, so "Zurück" does not show it twice (U26)
      const fromDetail = (location.state as { fromDetail?: boolean } | null)?.fromDetail;
      guard.pass(() => (fromDetail ? navigate(-1) : navigate(`/recipes/${saved.id}`, { replace: true })));
    } catch {
      toast(t.recipes.saveFailed, { tone: 'error' });
      setBusy(false);
    }
  };

  // Leaving (cancel, back, nav) asks first when something changed; see `guard`.
  const cancel = () => navigate(-1);

  const discardImported = async () => {
    if (existing) await deleteRecipe(existing.id);
    await discardUnused([]);
    toast(t.recipes.reviewDiscarded);
    guard.pass(() => navigate('/', { replace: true }));
  };

  const err = (k: string) => errors[k] || undefined;
  const issues = (existing?.issues ?? []).map((i) => t.recipes.issues[i]).filter(Boolean);
  const cuisineList = cuisines ?? [];

  return (
    <Page className="pb-44">
      <PageHeader title={existing ? t.recipes.editTitleEdit : t.recipes.editTitleNew} back />

      {review && (
        <div className="mb-3 rounded-card bg-warning-soft p-4 text-warning" role="status">
          <p className="flex items-center gap-2 font-bold">
            <TriangleAlert size={20} aria-hidden />
            {t.recipes.reviewNotice}
          </p>
          <p className="mt-1 text-sm">{t.recipes.reviewText}</p>
          {issues.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-sm">
              {issues.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {review && canFix && (
        <div className="mb-3 rounded-card bg-accent-soft p-4">
          <Button variant="secondary" icon={Sparkles} className="bg-bg" disabled={aiBusy || busy} onClick={() => void fixWithAi()}>
            {aiBusy ? t.ai.working : t.ai.fixImport}
          </Button>
          <p className="meta mt-2">{t.ai.fixImportHint}</p>
        </div>
      )}

      <form
        className="space-y-1"
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit(review ? false : undefined);
        }}
        noValidate
      >
        <Section id="editor-section-image" title={t.recipes.fieldImage}>
          {/* the buttons move below the photo when there is too little room beside it (large text) */}
          <div className="flex flex-wrap items-start gap-4">
            <div className="shrink-0" data-testid="editor-recipe-photo">
              <RecipeImage
                recipe={{ id: recipeId, title: form.title, cuisine: form.cuisine, ...(img ? { image: img.image, imageThumb: img.imageThumb, imagePlaceholder: img.imagePlaceholder } : {}) }}
                className="h-24 w-24"
              />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <PhotoSourceButtons testId="recipe-photo" disabled={busy} onImage={(f) => chosePhoto('recipe', f)}>
                {img && (
                  <>
                    <Button type="button" variant="secondary" size="sm" icon={Crop} disabled={busy} onClick={() => void cropAgain('recipe')}>
                      {t.recipes.imageCrop}
                    </Button>
                    <Button type="button" variant="ghost" size="sm" icon={Trash2} disabled={busy} onClick={() => setImg(undefined)}>
                      {t.recipes.imageRemove}
                    </Button>
                  </>
                )}
              </PhotoSourceButtons>
            </div>
          </div>
        </Section>

        <Section title={t.recipes.sectionBasics}>
          <div className="space-y-5">
            <Field error={err('title')}>
              <TextArea
                id="field-title"
                label={t.recipes.fieldTitle}
                placeholder={t.recipes.fieldTitlePlaceholder}
                rows={2}
                className="min-h-12! resize-none [field-sizing:content]"
                enterKeyHint="next"
                value={form.title}
                onChange={(e) => set('title', e.target.value.replace(/\s*\n\s*/g, ' '))}
                aria-invalid={!!err('title')}
              />
            </Field>
            <TextArea label={t.recipes.fieldDescription} rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
            {/* three columns on every phone at normal text size; with large text fewer, as many as fit (decision 247) */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] items-start gap-3 [&_label>span:first-child]:hyphens-auto">
              <Field error={err('servings')}>
                <TextField id="field-servings" label={t.recipes.fieldServings} inputMode="numeric" value={form.servings} onChange={(e) => set('servings', e.target.value)} aria-invalid={!!err('servings')} />
              </Field>
              <Field error={err('prepTime')}>
                <TextField id="field-prepTime" label={t.recipes.fieldPrepTime} hint={t.recipes.fieldMinutesHint} inputMode="numeric" value={form.prepTime} onChange={(e) => set('prepTime', e.target.value)} />
              </Field>
              <Field error={err('totalTime')}>
                <TextField id="field-totalTime" label={t.recipes.fieldTotalTime} hint={t.recipes.fieldMinutesHint} inputMode="numeric" value={form.totalTime} onChange={(e) => set('totalTime', e.target.value)} />
              </Field>
            </div>
          </div>
        </Section>

        <Section id="editor-section-ingredients" title={t.recipes.fieldIngredients} className="scroll-mt-4">
          {/* list by default, the whole text on demand; the text stays the source (decision 229) */}
          {ingredientMode === undefined ? (
            <div className="min-h-24" aria-busy="true" />
          ) : (
            <div className="-mt-1 mb-2 flex justify-end">
              <Button variant="ghost" size="sm" icon={ingredientMode === 'list' ? Type : List} onClick={() => void setLocal('ingredientEditor', ingredientMode === 'list' ? 'text' : 'list')}>
                {ingredientMode === 'list' ? t.recipes.ingredientsAsText : t.recipes.ingredientsAsList}
              </Button>
            </div>
          )}
          {ingredientMode === 'list' && (
            <Field error={err('ingredientsText')}>
              <IngredientList
                text={form.ingredientsText}
                update={updateIngredientsText}
                ingredients={ingredients}
                catalog={catalog}
                language={form.language}
                onManual={setManualMatch}
                addId="field-ingredientsText"
              />
            </Field>
          )}
          {ingredientMode === 'text' && (
            <>
              <Field error={err('ingredientsText')}>
                <TextArea
                  id="field-ingredientsText"
                  aria-label={t.recipes.fieldIngredients}
                  rows={8}
                  placeholder={t.recipes.fieldIngredientsPlaceholder}
                  hint={t.recipes.fieldIngredientsHint}
                  value={form.ingredientsText}
                  onChange={(e) => set('ingredientsText', e.target.value)}
                  autoCapitalize="sentences"
                />
              </Field>
              <IngredientPreview ingredients={ingredients} catalog={catalog} language={form.language} onManual={setManualMatch} />
            </>
          )}
        </Section>

        <Section title={t.recipes.fieldSteps}>
          <Field error={err('stepsText')}>
            <TextArea
              id="field-stepsText"
              aria-label={t.recipes.fieldSteps}
              rows={8}
              placeholder={t.recipes.fieldStepsPlaceholder}
              hint={t.recipes.fieldStepsHint}
              value={form.stepsText}
              onChange={(e) => setStepsText(e.target.value)}
            />
          </Field>
          <StepPhotosEditor
            steps={stepPhotos.steps}
            photos={stepPhotos.list}
            orphans={stepPhotos.orphans}
            busy={busy}
            onChoose={setStepTarget}
            onCrop={(step) => void cropAgain(step)}
            onRemove={removeStepPhoto}
            onAssignOrphan={assignOrphan}
            onRemoveOrphan={removeOrphan}
          />
        </Section>

        <Section title={t.recipes.sectionDetails}>
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t.recipes.fieldDiet}</legend>
              <div className="flex flex-wrap gap-2">
                <Chip className="min-h-11" active={!form.dietManual} onClick={() => set('dietManual', false)}>
                  {t.recipes.fieldDietAuto}
                </Chip>
                {diets.map((d) => (
                  <Chip key={d.id} className="min-h-11" active={form.dietManual && form.diet === d.id} onClick={() => setForm((f) => ({ ...f, dietManual: true, diet: d.id }))}>
                    {dietLabel(d.id)}
                  </Chip>
                ))}
              </div>
              {!form.dietManual && !dietInfo.unsure && <p className="meta mt-1.5">{fmt(t.recipes.fieldDietAutoHint, { diet: dietLabel(derivedDiet) })}</p>}
              {!form.dietManual && dietInfo.unsure && (
                <p className="mt-1.5 text-sm font-semibold text-warning">{fmt(t.recipes.fieldDietUnsureHint, { names: dietInfo.unknown.join(', ') })}</p>
              )}
            </fieldset>

            <Select label={t.recipes.fieldCuisine} value={form.cuisine} onChange={(e) => set('cuisine', e.target.value)}>
              <option value="">{t.recipes.fieldCuisineNone}</option>
              {cuisineList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>

            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t.recipes.fieldTemperature}</legend>
              <div className="flex gap-2">
                <Chip className="min-h-11" active={form.temperature === 'hot'} onClick={() => set('temperature', 'hot')}>{t.recipes.tempHot}</Chip>
                <Chip className="min-h-11" active={form.temperature === 'cold'} onClick={() => set('temperature', 'cold')}>{t.recipes.tempCold}</Chip>
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t.recipes.fieldMealTypes}</legend>
              <div className="flex flex-wrap gap-2">
                {mealTypes.map((m) => (
                  <Chip
                    key={m.id}
                    className="min-h-11"
                    active={form.mealType.includes(m.id)}
                    onClick={() => set('mealType', form.mealType.includes(m.id) ? form.mealType.filter((x) => x !== m.id) : [...form.mealType, m.id])}
                  >
                    {m.label}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <TextField label={t.recipes.fieldTags} hint={t.recipes.fieldTagsHint} value={form.tagsText} onChange={(e) => set('tagsText', e.target.value)} />
          </div>
        </Section>

        <Section title={t.recipes.sectionSource}>
          <div className="space-y-4">
            <TextField label={t.recipes.fieldSourceName} value={form.sourceName} onChange={(e) => set('sourceName', e.target.value)} />
            <Field error={err('sourceUrl')}>
              <TextField id="field-sourceUrl" label={t.recipes.fieldSourceUrl} inputMode="url" autoCapitalize="none" value={form.sourceUrl} onChange={(e) => set('sourceUrl', e.target.value)} aria-invalid={!!err('sourceUrl')} />
            </Field>
            <Select label={t.recipes.fieldLanguage} value={form.language} onChange={(e) => set('language', e.target.value as 'de' | 'en')}>
              <option value="de">{t.recipes.languageDe}</option>
              <option value="en">{t.recipes.languageEn}</option>
            </Select>
          </div>
        </Section>
      </form>

      <BottomBar bare>
        {review ? (
          <>
            <Button variant="danger" size="lg" className="shadow-lg shadow-black/10" disabled={busy} onClick={() => setDiscardAsk(true)}>
              {t.recipes.reviewDiscard}
            </Button>
            <Button size="lg" block className="shadow-lg shadow-black/10" disabled={busy} onClick={() => void submit(false)}>
              {t.recipes.reviewAccept}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="lg" className="bg-bg shadow-lg shadow-black/10 ring-1 ring-border" disabled={busy} onClick={cancel}>
              {t.common.cancel}
            </Button>
            <Button size="lg" block className="shadow-lg shadow-black/10" disabled={busy} onClick={() => void submit()}>
              {t.common.save}
            </Button>
          </>
        )}
      </BottomBar>

      <Sheet
        open={stepTarget !== undefined}
        onClose={() => setStepTarget(undefined)}
        title={fmt(t.recipes.stepPhotoSourceTitle, { n: (stepTarget ?? 0) + 1 })}
      >
        <p className="meta mb-3">{t.recipes.stepPhotoSourceHint}</p>
        {stepTarget !== undefined && (
          <PhotoSourceButtons testId="step-photo" disabled={busy} onImage={(f) => chosePhoto(stepTarget, f)} />
        )}
      </Sheet>
      {cropping && (
        <PhotoCropSheet
          image={cropping.image}
          title={cropping.target === 'recipe' ? t.recipes.cropSheetTitle : fmt(t.recipes.cropSheetTitleStep, { n: cropping.target + 1 })}
          allowWhole={!cropping.again}
          busy={busy}
          onDone={(blob) => void savePhoto(cropping.target, blob)}
          onClose={() => setCropping(undefined)}
        />
      )}
      <ConfirmDialog
        open={discardAsk}
        danger
        title={t.recipes.reviewDiscardTitle}
        text={t.recipes.reviewDiscardText}
        confirmLabel={t.recipes.reviewDiscard}
        onClose={() => setDiscardAsk(false)}
        onConfirm={() => void discardImported()}
      />
      <ConfirmDialog
        open={guard.asking}
        danger
        title={t.recipes.unsavedTitle}
        text={t.recipes.unsavedText}
        confirmLabel={t.recipes.unsavedDiscard}
        cancelLabel={t.recipes.unsavedKeep}
        // ConfirmDialog also calls onClose after onConfirm; `stay` does nothing once leaving
        onClose={guard.stay}
        onConfirm={() => guard.leave(() => void discardUnused(originalNames))}
      />
    </Page>
  );
}

/** Where an image in the editor goes: the recipe photo or the photo of a step (index). */
type PhotoTarget = 'recipe' | number;

function Field({ error, children }: { error: string | undefined; children: React.ReactNode }) {
  return (
    <div>
      {children}
      {error && (
        <p className="mt-1 text-sm font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
