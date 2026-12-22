import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { mainColorNotes, MAX_PALETTE_NAME, MAX_PALETTES, suggestPaletteColors, type PaletteLightMode } from '@recip/shared';
import { NotFound } from '../../app/NotFound';
import { fmt, t } from '../../i18n';
import { Button, Chip, ConfirmDialog, Page, PageHeader, Section, TextField, toast } from '../../ui';
import { useLeaveGuard } from '../../services/leave-guard';
import { choosePalette, deletePalette, derivePalette, getPalette, PaletteLimitError, restorePalette, savePalette, startColor, type PaletteInput } from '../../services/palettes';
import { PALETTE_CODE_ID, PaletteColorField } from './components/PaletteColorField';
import { PalettePreview } from './components/PalettePreview';
import { formToPalette, paletteFields, paletteToForm, pickColor, type PaletteFieldId, type PaletteForm } from './lib/palette-form';

const T = t.settings.palette;
const DISPLAY = '/settings/display';
const lightModes: PaletteLightMode[] = ['darken', 'surface'];

/** Creates (`/settings/palette/new`) or changes (`/settings/palette/:id`) a custom palette (decisions 271–274). */
export default function PaletteEditPage() {
  const { id } = useParams();
  /** Read once: a change arriving by sync must not replace what is being edited. */
  const [start, setStart] = useState<PaletteInput | null>();
  useEffect(() => {
    let cancelled = false;
    const load = id ? getPalette(id).then((p) => p ?? null) : startColor().then((main) => ({ name: T.defaultName, main }));
    void load.catch(() => null).then((p) => !cancelled && setStart(p));
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (start === undefined) return <div className="min-h-dvh" aria-busy="true" />;
  if (!start) return <NotFound />;
  return <Editor id={id} start={start} />;
}

function Editor({ id, start }: { id: string | undefined; start: PaletteInput }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [initial] = useState(() => paletteToForm(start));
  const [form, setForm] = useState<PaletteForm>(initial);
  const [open, setOpen] = useState<PaletteFieldId | undefined>('main');
  const [codeOk, setCodeOk] = useState(true);
  const [nameError, setNameError] = useState(false);
  const [busy, setBusy] = useState(false);

  const palette = useMemo(() => formToPalette(form), [form]);
  const scheme = useMemo(() => derivePalette(palette), [palette]);
  const suggested = useMemo(() => suggestPaletteColors(palette.main), [palette.main]);
  const notes = mainColorNotes(palette, scheme);
  const asSurface = notes.bright && form.lightMode === 'surface';
  const dirty = JSON.stringify(palette) !== JSON.stringify(formToPalette(initial));
  const guard = useLeaveGuard({ active: dirty, fallbackPath: DISPLAY });

  /** Back to the page this was opened from, so that "back" does not show the editor again. */
  const close = () =>
    guard.pass(() => {
      if ((location.state as { fromDisplay?: boolean } | null)?.fromDisplay) navigate(-1);
      else navigate(DISPLAY, { replace: true });
    });

  const save = async () => {
    if (busy) return;
    if (!palette.name) {
      setNameError(true);
      document.getElementById('palette-name')?.focus();
      return;
    }
    if (!codeOk) {
      // the message stands at the colour code field
      document.getElementById(PALETTE_CODE_ID)?.focus();
      return;
    }
    setBusy(true);
    try {
      const saved = await savePalette(palette, id);
      choosePalette(saved);
      toast(fmt(T.saved, { name: saved.name }));
      close();
    } catch (e) {
      setBusy(false);
      toast(e instanceof PaletteLimitError ? fmt(T.full, { n: MAX_PALETTES }) : T.saveFailed, { tone: 'error' });
    }
  };

  const remove = async () => {
    if (!id || busy) return;
    setBusy(true);
    await deletePalette(id);
    toast(fmt(T.deleted, { name: start.name }), { durationMs: 8000, action: { label: t.common.undo, onClick: () => void restorePalette(id) } });
    close();
  };

  const note = asSurface ? T.notes.surface : notes.changedInLight ? T.notes.darker : notes.changedInDark ? T.notes.lighterInDark : T.notes.same;
  const tiles = [
    { label: T.chosen, background: palette.main },
    { label: T.buttonLight, background: scheme.light.accent, color: scheme.light.onAccent },
    { label: T.buttonDark, background: scheme.dark.accent, color: scheme.dark.onAccent },
  ];

  return (
    <Page>
      <PageHeader title={id ? T.titleEdit : T.titleNew} back={DISPLAY} />
      <PalettePreview scheme={scheme} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Section>
          <TextField
            id="palette-name"
            className="scroll-mt-[210px]" // not under the preview when it gets the focus
            label={T.name}
            value={form.name}
            maxLength={MAX_PALETTE_NAME}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={nameError}
            aria-describedby={nameError ? 'palette-name-error' : undefined}
            onChange={(e) => {
              const name = e.target.value;
              setForm((f) => ({ ...f, name }));
              setNameError(false);
            }}
          />
          {nameError && (
            <p id="palette-name-error" role="alert" className="mt-1.5 text-sm font-semibold text-danger">
              {T.nameRequired}
            </p>
          )}
        </Section>

        <Section title={T.colors}>
          <p className="meta mb-2">{T.colorsHint}</p>
          <div className="divide-y divide-divider">
            {paletteFields.map((field) => (
              <PaletteColorField
                key={field}
                field={field}
                color={form[field] ?? pickColor(suggested[field as keyof typeof suggested])}
                own={!!form[field]}
                open={open === field}
                onToggle={() => {
                  setOpen(open === field ? undefined : field);
                  setCodeOk(true); // the open field with its typed code is gone
                }}
                onChange={(color) => setForm((f) => ({ ...f, [field]: color }))}
                onReset={field === 'main' ? undefined : () => setForm((f) => ({ ...f, [field]: undefined }))}
                onCodeValid={setCodeOk}
              />
            ))}
          </div>
        </Section>

        <Section>
          <div className="rounded-card bg-surface p-4" data-testid="palette-notes">
            <h2 className="mb-3 font-semibold break-words hyphens-auto">{T.result}</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2">
              {tiles.map((x) => (
                <div key={x.label} className="min-w-0 text-sm">
                  <span aria-hidden className="mb-1 flex min-h-12 items-center justify-center rounded-chip font-bold ring-1 ring-border ring-inset" style={{ background: x.background, color: x.color }}>
                    {x.color && T.button}
                  </span>
                  {x.label}
                </div>
              ))}
            </div>
            <p className="meta mt-3" aria-live="polite">
              {note}
            </p>
            {notes.bright && (
              <div role="radiogroup" aria-label={T.lightMode} className="mt-3 flex flex-wrap gap-2">
                {lightModes.map((m) => (
                  <Chip
                    key={m}
                    role="radio"
                    aria-checked={form.lightMode === m}
                    aria-pressed={undefined}
                    active={form.lightMode === m}
                    className="max-w-full shrink! py-1 text-left whitespace-normal!"
                    onClick={() => setForm((f) => ({ ...f, lightMode: m }))}
                  >
                    {T.lightModes[m]}
                  </Chip>
                ))}
              </div>
            )}
            {notes.likeDanger && <p className="meta mt-3">{T.notes.likeDanger}</p>}
          </div>
        </Section>

        <div className="space-y-3 py-3">
          <Button type="submit" size="lg" block disabled={busy}>
            {t.common.save}
          </Button>
          {id && (
            <Button variant="danger" block icon={Trash2} disabled={busy} onClick={() => void remove()}>
              {T.delete}
            </Button>
          )}
        </div>
      </form>
      <ConfirmDialog
        open={guard.asking}
        title={T.discardTitle}
        text={T.discardText}
        confirmLabel={T.discard}
        cancelLabel={T.keepEditing}
        danger
        onConfirm={() => guard.leave()}
        onClose={guard.stay}
      />
    </Page>
  );
}
