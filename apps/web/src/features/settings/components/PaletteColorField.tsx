import { useId, useState, type CSSProperties } from 'react';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import { oklchToHex, paletteSwatches, parseColorCode, swatchHues, type SwatchHue, type SwatchTone } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { Button, cx, TextField } from '../../../ui';
import { pickColor, slideColor, type PaletteFieldId, type PickedColor } from '../lib/palette-form';

const T = t.settings.palette;
/** Only one colour is open at a time, so there is one code field on the page. */
export const PALETTE_CODE_ID = 'palette-code';
const MAX_CHROMA = 0.3;
const MIN_LIGHTNESS = 0.05;
const STOPS = 12;

const gradient = (color: (x: number) => string) => `linear-gradient(90deg, ${Array.from({ length: STOPS + 1 }, (_, i) => color(i / STOPS)).join(', ')})`;
const swatchLabel = (tone: SwatchTone, hue: SwatchHue) => fmt(T.swatchTones[tone], { hue: T.swatchHues[hue] });

function ColorRange({ label, value, min, max, step, text, track, onChange }: { label: string; value: number; min: number; max: number; step: number; text: string; track: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="range"
        className="color-range"
        style={{ '--track': track } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/** Colour fields, sliders and the colour code for one colour (decision 274). `lightnessFixed`: reciP sets it, no slider. */
function ColorPicker({ color, onChange, onCodeValid, lightnessFixed }: { color: PickedColor; onChange: (c: PickedColor) => void; onCodeValid: (ok: boolean) => void; lightnessFixed: boolean }) {
  /** What is being typed; undefined = the field shows the colour. */
  const [code, setCode] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  const percent = (x: number) => `${Math.round(x * 100)} %`;

  const set = (next: PickedColor) => {
    setCode(undefined);
    setInvalid(false);
    onCodeValid(true);
    onChange(next);
  };
  const typeCode = (text: string) => {
    setCode(text);
    setInvalid(false);
    const hex = parseColorCode(text);
    onCodeValid(!!hex);
    if (hex) onChange(pickColor(hex, color));
  };
  const leaveCode = () => {
    if (code === undefined) return;
    if (parseColorCode(code)) setCode(undefined);
    else setInvalid(true);
  };

  return (
    <div className="space-y-2 pt-1 pb-4">
      {/* wider than the text, so that eight fields of 44 px fit on a 360 px screen */}
      <div role="group" aria-label={T.swatches} className="-mx-[calc(1.25rem-4px)] grid grid-cols-4 min-[360px]:grid-cols-8">
        {paletteSwatches.flatMap(({ tone, colors }) =>
          colors.map((hex, i) => {
            const active = color.hex === hex;
            return (
              <button key={hex} type="button" aria-label={swatchLabel(tone, swatchHues[i]!)} aria-pressed={active} className="flex h-[44px] p-[3px]" onClick={() => set(pickColor(hex))}>
                <span className="flex flex-1 items-center justify-center rounded-[10px] ring-1 ring-border ring-inset" style={{ background: hex }}>
                  {active && (
                    <span className="flex size-[22px] items-center justify-center rounded-full bg-bg text-text">
                      <Check size={15} strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
              </button>
            );
          }),
        )}
      </div>
      {lightnessFixed && <p className="meta">{T.lightnessFixed}</p>}
      <ColorRange label={T.hue} value={Math.round(color.h)} min={0} max={360} step={1} text={`${Math.round(color.h)}°`} track={gradient((x) => oklchToHex(0.65, 0.15, x * 360))} onChange={(h) => set(slideColor(color, { h }))} />
      <ColorRange
        label={T.chroma}
        value={color.c}
        min={0}
        max={MAX_CHROMA}
        step={0.005}
        text={percent(Math.min(1, color.c / MAX_CHROMA))}
        track={gradient((x) => oklchToHex(color.l, x * MAX_CHROMA, color.h))}
        onChange={(c) => set(slideColor(color, { c }))}
      />
      {!lightnessFixed && (
        <ColorRange
          label={T.lightness}
          value={color.l}
          min={MIN_LIGHTNESS}
          max={1}
          step={0.01}
          text={percent(color.l)}
          track={gradient((x) => oklchToHex(MIN_LIGHTNESS + x * (1 - MIN_LIGHTNESS), color.c, color.h))}
          onChange={(l) => set(slideColor(color, { l }))}
        />
      )}
      <TextField
        id={PALETTE_CODE_ID}
        className="scroll-mt-[210px]" // not under the preview when it gets the focus
        label={T.code}
        value={code ?? color.hex}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(e) => typeCode(e.target.value)}
        onBlur={leaveCode}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault(); // takes the colour, does not save the palette
          e.currentTarget.blur();
        }}
      />
      {invalid && (
        <p id={errorId} role="alert" className="text-sm font-semibold text-danger">
          {T.codeInvalid}
        </p>
      )}
    </div>
  );
}

/** One of the four colours: a row that opens its picker below. `own` = chosen, not the suggestion. */
export function PaletteColorField({
  field,
  color,
  own,
  open,
  onToggle,
  onChange,
  onReset,
  onCodeValid,
}: {
  field: PaletteFieldId;
  color: PickedColor;
  own: boolean;
  open: boolean;
  onToggle: () => void;
  onChange: (c: PickedColor) => void;
  onReset?: () => void;
  onCodeValid: (ok: boolean) => void;
}) {
  const panelId = useId();
  const { label, hint } = T.fields[field];
  return (
    <div data-testid={`palette-${field}`}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle} className="flex min-h-16 w-full items-center gap-[12px] py-2 text-left">
        <span aria-hidden className="size-[44px] shrink-0 rounded-chip ring-1 ring-border ring-inset" style={{ background: color.hex }} />
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-semibold">{label}</span>
          <span className="meta block">{own ? hint : `${T.suggestion} · ${hint}`}</span>
        </span>
        <ChevronDown size={20} className={cx('shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <div id={panelId} hidden={!open}>
        {open && (
          <>
            <ColorPicker color={color} onChange={onChange} onCodeValid={onCodeValid} lightnessFixed={field === 'second' || field === 'base'} />
            {own && onReset && (
              <Button variant="secondary" size="sm" icon={RotateCcw} className="mb-4" onClick={onReset}>
                {T.toSuggestion}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
