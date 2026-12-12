import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImagePlus, Sparkles, Trash2, TriangleAlert } from 'lucide-react';
import { useBlocker, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  carryOverIngredients,
  deriveDietInfo,
  diets,
  mealTypes,
  moveStepImages,
  recipeImageNames,
  resolveStepImages,
  uuid,
  withStepKeys,
  type Diet,
  type IngredientCatalog,
  type Recipe,
  type ImportedRecipe,
  type RecipeDraft,
  type StepImage,
} from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { ai, aiErrorCode, useAiCapability } from '../../../services/ai';
import { useCatalog } from '../../../services/catalog';
import { images, type RecipeImageFields } from '../../../services/images';
import { deleteRecipe, saveRecipe, useRecipe } from '../../../services/recipes';
import { useCuisines } from '../../../services/settings';
import { BottomBar } from '../../../ui/BottomBar';
import { Select } from '../../../ui/Select';
import { Button, Chip, ConfirmDialog, EmptyState, Page, PageHeader, RecipeImage, Section, TextArea, TextField, toast } from '../../../ui';
import { IngredientPreview } from '../components/IngredientEditor';
import { StepPhotosEditor } from '../components/StepPhotosEditor';
import { importedToText, ingredientsToText, isValidUrl, parseIngredientText, parseMinutesText, parseServingsText, parseSteps, parseTags, textToImportedLines } from '../lib/recipe-text';

interface FormState {
  title: string;
  description: string;
  servings: string;
  prepTime: string;
  totalTime: string;
  ingredientsText: string;
  stepsText: string;
  dietManual: boolean;
  diet: Diet;
  cuisine: string;
  temperature: 'hot' | 'cold';
  mealType: string[];
  tagsText: string;
  sourceName: string;
  sourceUrl: string;
  language: 'de' | 'en';
}

function initialForm(r: Recipe | null): FormState {
  return {
    title: r?.title ?? '',
    description: r?.description ?? '',
    servings: String(r?.servings ?? 2),
    prepTime: r?.prepTimeMin !== undefined ? String(r.prepTimeMin) : '',
    totalTime: r?.totalTimeMin !== undefined ? String(r.totalTimeMin) : '',
    ingredientsText: r ? ingredientsToText(r.ingredients) : '',
    stepsText: r ? r.steps.join('\n\n') : '',
    dietManual: !!r?.dietManual,
    diet: r?.diet ?? 'vegan',
    cuisine: r?.cuisine ?? '',
    temperature: r?.temperature ?? 'hot',
    mealType: r?.mealType ?? [],
    tagsText: r ? r.tags.join(', ') : '',
    sourceName: r?.sourceName ?? '',
    sourceUrl: r?.sourceUrl ?? '',
    language: r?.language ?? 'de',
  };
}

const parseMinutes = parseMinutesText;

/** Step photos while editing: `list` points into `steps` (the steps they were last aligned to). */
interface StepPhotoState {
  steps: string[];
  list: StepImage[];
  /** Photos whose step was deleted or rewritten; dropped on save unless assigned again. */
  orphans: StepImage[];
}

function initialStepPhotos(r: Recipe | null): StepPhotoState {
  if (!r) return { steps: [], list: [], orphans: [] };
  const list = resolveStepImages(r.steps, r.stepImages).flatMap((p, i) => (p ? [{ ...p, step: i }] : []));
  const used = new Set(list.map((p) => p.image));
  const orphans = (r.stepImages ?? []).filter((p) => p.image && p.imageThumb && !used.has(p.image));
  return { steps: r.steps, list, orphans };
}

const sameSteps = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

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
  const cuisines = useCuisines();
  const [recipeId] = useState(() => existing?.id ?? uuid());
  const [form, setForm] = useState(() => initialForm(existing));
  const [img, setImg] = useState<RecipeImageFields | undefined>(
    existing?.image && existing.imageThumb ? { image: existing.image, imageThumb: existing.imageThumb, imagePlaceholder: existing.imagePlaceholder ?? '' } : undefined,
  );
  const [stepPhotos, setStepPhotos] = useState(() => initialStepPhotos(existing));
  const [initialStepPhotosJson] = useState(() => JSON.stringify([stepPhotos.list, stepPhotos.orphans]));
  const created = useRef<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [discardAsk, setDiscardAsk] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const canFix = useAiCapability('fix-import');
  const [initial] = useState(() => initialForm(existing));
  const [initialImage] = useState(() => img?.image);
  /** Set right before an intended navigation (save, discard) so the guard lets it pass. */
  const leaving = useRef(false);
  const dirty =
    (Object.keys(initial) as (keyof FormState)[]).some((k) => JSON.stringify(initial[k]) !== JSON.stringify(form[k])) ||
    img?.image !== initialImage ||
    JSON.stringify([stepPhotos.list, stepPhotos.orphans]) !== initialStepPhotosJson;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));
  };

  // Unchanged lines keep fields of the stored version (e.g. "Menge geraten"); a changed line counts as corrected.
  const ingredients = useMemo(
    () => carryOverIngredients(parseIngredientText(form.ingredientsText, catalog, form.language), existing?.ingredients ?? []),
    [form.ingredientsText, form.language, catalog, existing],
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
  const realignStepPhotos = (text: string) => {
    const next = parseSteps(text);
    setStepPhotos((cur) => {
      if (sameSteps(cur.steps, next)) return cur;
      const { kept, orphaned } = moveStepImages(cur.list, cur.steps, next);
      return { steps: next, list: kept, orphans: [...cur.orphans, ...orphaned] };
    });
  };
  const setStepsText = (text: string) => {
    set('stepsText', text);
    realignStepPhotos(text);
  };

  const pickStepPhoto = async (step: number, file: File) => {
    setBusy(true);
    try {
      const fields = await images().saveRecipeImage(recipeId, file);
      created.current.push(fields.image, fields.imageThumb);
      const photo: StepImage = { step, image: fields.image, imageThumb: fields.imageThumb };
      setStepPhotos((cur) => ({ ...cur, list: [...cur.list.filter((p) => p.step !== step), photo].sort((a, b) => a.step - b.step) }));
    } catch {
      toast(t.recipes.imageSaveFailed, { tone: 'error' });
    } finally {
      setBusy(false);
    }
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

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const fields = await images().saveRecipeImage(recipeId, file);
      created.current.push(fields.image, fields.imageThumb);
      setImg(fields);
    } catch {
      toast(t.recipes.imageSaveFailed, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const fixWithAi = async () => {
    const before = form;
    const input: ImportedRecipe = {
      title: form.title.trim() || '?',
      language: form.language,
      ingredients: textToImportedLines(form.ingredientsText),
      steps: parseSteps(form.stepsText),
      extractor: existing?.sourceUrl ? 'url' : 'ocr',
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...((parseServingsText(form.servings) ?? 0) > 0 ? { servings: parseServingsText(form.servings)! } : {}),
      ...(parseMinutes(form.prepTime) ? { prepTimeMin: parseMinutes(form.prepTime)! } : {}),
      ...(parseMinutes(form.totalTime) ? { totalTimeMin: parseMinutes(form.totalTime)! } : {}),
    };
    setAiBusy(true);
    try {
      const fixed = await ai.fixImport(input);
      const text = importedToText(fixed);
      setForm((f) => ({
        ...f,
        title: fixed.title,
        description: fixed.description ?? f.description,
        servings: fixed.servings ? String(fixed.servings) : f.servings,
        prepTime: fixed.prepTimeMin ? String(fixed.prepTimeMin) : f.prepTime,
        totalTime: fixed.totalTimeMin ? String(fixed.totalTimeMin) : f.totalTime,
        ingredientsText: text.ingredientsText,
        stepsText: text.stepsText,
        ...(fixed.language ? { language: fixed.language } : {}),
      }));
      realignStepPhotos(text.stepsText);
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

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.title.trim()) e.title = t.recipes.errTitle;
    const servings = parseServingsText(form.servings);
    if (servings == null) e.servings = t.recipes.errServings;
    else if (servings < 1) e.servings = t.recipes.errServingsMin;
    if (parseMinutes(form.prepTime) === null) e.prepTime = t.recipes.errTime;
    if (parseMinutes(form.totalTime) === null) e.totalTime = t.recipes.errTime;
    if (ingredients.length === 0) e.ingredientsText = t.recipes.errIngredients;
    if (parseSteps(form.stepsText).length === 0) e.stepsText = t.recipes.errSteps;
    if (form.sourceUrl.trim() && !isValidUrl(form.sourceUrl.trim())) e.sourceUrl = t.recipes.errUrl;
    return e;
  };

  const buildDraft = (): RecipeDraft & { id: string } => {
    const prep = parseMinutes(form.prepTime);
    const total = parseMinutes(form.totalTime);
    const draft: RecipeDraft & { id: string } = {
      id: recipeId,
      title: form.title.trim(),
      language: form.language,
      servings: Math.round(parseServingsText(form.servings) ?? 1),
      ingredients,
      steps: parseSteps(form.stepsText),
      diet: form.dietManual ? form.diet : derivedDiet,
      temperature: form.temperature,
      tags: parseTags(form.tagsText),
    };
    const groups = [...new Set(ingredients.map((i) => i.group).filter((g): g is string => !!g))];
    // Optional fields: set when filled; explicitly cleared (undefined) when they existed before.
    const opt = draft as unknown as Record<string, unknown>;
    const setOpt = (key: string, value: unknown) => {
      if (value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) opt[key] = value;
      else if (existing && (existing as unknown as Record<string, unknown>)[key] !== undefined) opt[key] = undefined;
    };
    setOpt('description', form.description.trim());
    setOpt('prepTimeMin', prep ?? undefined);
    setOpt('totalTimeMin', total ?? undefined);
    setOpt('ingredientGroups', groups);
    setOpt('dietManual', form.dietManual ? true : undefined);
    setOpt('cuisine', form.cuisine);
    setOpt('mealType', form.mealType);
    setOpt('sourceName', form.sourceName.trim());
    setOpt('sourceUrl', form.sourceUrl.trim());
    setOpt('image', img?.image);
    setOpt('imageThumb', img?.imageThumb);
    setOpt('imagePlaceholder', img?.imagePlaceholder);
    setOpt('stepImages', withStepKeys(stepPhotos.list, draft.steps));
    return draft;
  };

  const originalNames = existing ? recipeImageNames(existing) : [];
  const discardUnused = async (keep: (string | undefined)[]) => {
    const names = [...originalNames, ...created.current].filter((n): n is string => !!n && !keep.includes(n));
    if (names.length) await images().discardImages([...new Set(names)]);
  };

  const submit = async (inbox?: boolean) => {
    const e = validate();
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
      const saved = await saveRecipe(buildDraft(), inbox === undefined ? {} : { inbox });
      await discardUnused(recipeImageNames(saved));
      toast(review ? t.recipes.reviewAccepted : t.recipes.saved);
      leaving.current = true;
      // opened from the recipe page: go back to it, so "Zurück" does not show it twice (U26)
      if ((location.state as { fromDetail?: boolean } | null)?.fromDetail) navigate(-1);
      else navigate(`/recipes/${saved.id}`, { replace: true });
    } catch {
      toast(t.recipes.saveFailed, { tone: 'error' });
      setBusy(false);
    }
  };

  // Leaving (cancel, back, nav) asks first when something changed; see `blocker`.
  const cancel = () => navigate(-1);

  const confirmLeave = () => {
    leaving.current = true;
    void discardUnused(originalNames);
    if (blocker.state === 'blocked') blocker.proceed();
  };

  const discardImported = async () => {
    if (existing) await deleteRecipe(existing.id);
    await discardUnused([]);
    toast(t.recipes.reviewDiscarded);
    leaving.current = true;
    navigate('/', { replace: true });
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
        <Section title={t.recipes.fieldImage}>
          <div className="flex items-center gap-4">
            <RecipeImage
              recipe={{ id: recipeId, title: form.title, cuisine: form.cuisine, ...(img ? { image: img.image, imageThumb: img.imageThumb, imagePlaceholder: img.imagePlaceholder } : {}) }}
              className="h-24 w-24 shrink-0"
            />
            <div className="flex min-w-0 flex-col gap-2">
              <Button type="button" variant="secondary" size="sm" icon={Camera} disabled={busy} onClick={() => cameraRef.current?.click()}>
                {t.recipes.imageCamera}
              </Button>
              <Button type="button" variant="secondary" size="sm" icon={ImagePlus} disabled={busy} onClick={() => galleryRef.current?.click()}>
                {t.recipes.imageGallery}
              </Button>
              {img && (
                <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => setImg(undefined)}>
                  {t.recipes.imageRemove}
                </Button>
              )}
            </div>
          </div>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ''; }} />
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
            <div className="grid grid-cols-3 items-start gap-3">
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

        <Section title={t.recipes.fieldIngredients}>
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
          <IngredientPreview ingredients={ingredients} catalog={catalog} />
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
            onPick={(step, file) => void pickStepPhoto(step, file)}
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
        open={blocker.state === 'blocked'}
        danger
        title={t.recipes.unsavedTitle}
        text={t.recipes.unsavedText}
        confirmLabel={t.recipes.unsavedDiscard}
        cancelLabel={t.recipes.unsavedKeep}
        // ConfirmDialog also calls onClose after onConfirm – don't cancel the navigation then.
        onClose={() => !leaving.current && blocker.state === 'blocked' && blocker.reset()}
        onConfirm={confirmLeave}
      />
    </Page>
  );
}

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
