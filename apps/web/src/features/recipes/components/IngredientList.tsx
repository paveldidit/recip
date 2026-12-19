import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Heading, Plus, Trash2 } from 'lucide-react';
import type { IngredientCatalog, RecipeIngredient } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { Button, Sheet, TextField, Toggle, cx, toast } from '../../../ui';
import { Select } from '../../../ui/Select';
import { displayIngredient } from '../lib/ingredient-display';
import {
  appendLine,
  editorUnits,
  emptyFields,
  exactCatalogId,
  fieldsToLine,
  groupHeaderLine,
  ingredientRows,
  insertLine,
  isListedUnit,
  lineToFields,
  moveLine,
  removeLine,
  replaceLine,
  sameFields,
  type IngredientFields,
  type IngredientRow,
} from '../lib/ingredient-rows';
import { groupName } from '../lib/recipe-text';
import { AssignSheet, storePick, useAssignedToast, type AssignPick } from './IngredientEditor';
import { GuessedMark } from './GuessedMark';

type Update = (fn: (text: string) => string) => void;

/** What the open sheet edits: a row, or a new ingredient / heading at the end. */
type Editing =
  | { kind: 'item'; row?: Extract<IngredientRow, { kind: 'item' }> }
  | { kind: 'group'; row?: Extract<IngredientRow, { kind: 'group' }> };

/**
 * The ingredients in the editor as rows (decision 229): a tap opens a sheet with the fields of one
 * line. Every change rewrites that line of `text`, which stays the source of truth.
 */
export function IngredientList({
  text,
  update,
  ingredients,
  catalog,
  language,
  onManual,
  addId,
}: {
  text: string;
  update: Update;
  /** Parsed ingredients of `text` (with carried-over and hand-made assignments). */
  ingredients: RecipeIngredient[];
  catalog: IngredientCatalog;
  language: 'de' | 'en';
  onManual: (raw: string, id: string) => void;
  /** id of the add button (the form focuses it when the list is empty). */
  addId?: string;
}) {
  const rows = useMemo(() => ingredientRows(text, catalog), [text, catalog]);
  const [editing, setEditing] = useState<Editing>();
  const assigned = useAssignedToast();

  const move = (line: number, dir: -1 | 1) => update((cur) => moveLine(cur, line, dir).text);

  const remove = (line: number, label: string, group: boolean) => {
    const { removed } = removeLine(text, line);
    update((cur) => removeLine(cur, line).text);
    setEditing(undefined);
    toast(fmt(group ? t.recipes.groupDeleted : t.recipes.ingredientDeleted, { name: label }), {
      durationMs: 8000,
      action: {
        label: t.common.undo,
        onClick: () => update((cur) => insertLine(cur, line, removed)),
      },
    });
  };

  const applyItem = async (
    row: Extract<IngredientRow, { kind: 'item' }> | undefined,
    line: string,
    pick: AssignPick | undefined,
    name: string,
  ) => {
    if (row) {
      if (line !== row.text) update((cur) => replaceLine(cur, row.line, line));
    } else update((cur) => appendLine(cur, line));
    setEditing(undefined);
    if (pick) {
      onManual(line, pick.id);
      assigned.show(pick.id, await storePick(name, pick, catalog));
    }
  };

  const applyGroup = (row: Extract<IngredientRow, { kind: 'group' }> | undefined, name: string) => {
    const line = groupHeaderLine(name);
    if (row) update((cur) => replaceLine(cur, row.line, line));
    else update((cur) => appendLine(cur, line));
    setEditing(undefined);
  };

  const firstLine = rows[0]?.line;
  const lastLine = rows[rows.length - 1]?.line;

  return (
    <div>
      {rows.length === 0 && <p className="meta mb-2">{t.recipes.ingredientsListEmpty}</p>}
      <ul className="space-y-1.5" data-testid="ingredient-rows">
        {rows.map((row) => {
          const isGroup = row.kind === 'group';
          const own =
            row.kind === 'item' ? ingredients.slice(row.first, row.first + row.count) : [];
          const label = isGroup
            ? row.name
            : own.length === 1
              ? (own[0]!.name ?? row.text)
              : row.text;
          return (
            // the move buttons stack when the row is narrow for the text size (rem-based container query)
            <li
              key={row.line}
              className={cx('@container flex items-stretch gap-1', isGroup && 'pt-2')}
            >
              <button
                type="button"
                className={cx(
                  'min-h-12 min-w-0 flex-1 rounded-control px-3 py-1.5 text-left break-words hyphens-auto',
                  isGroup ? 'bg-transparent' : 'bg-surface',
                )}
                onClick={() =>
                  setEditing(row.kind === 'group' ? { kind: 'group', row } : { kind: 'item', row })
                }
              >
                {row.kind === 'group' ? (
                  <span className="font-bold">{row.name}</span>
                ) : (
                  <ItemRowContent text={row.text} own={own} catalog={catalog} />
                )}
              </button>
              <div className="flex shrink-0 @max-[22rem]:flex-col @max-[22rem]:justify-center">
                <MoveButton
                  icon={ArrowUp}
                  label={fmt(t.recipes.ingredientMoveUp, { name: label })}
                  disabled={row.line === firstLine}
                  onClick={() => move(row.line, -1)}
                />
                <MoveButton
                  icon={ArrowDown}
                  label={fmt(t.recipes.ingredientMoveDown, { name: label })}
                  disabled={row.line === lastLine}
                  onClick={() => move(row.line, 1)}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          id={addId}
          variant="secondary"
          size="sm"
          icon={Plus}
          onClick={() => setEditing({ kind: 'item' })}
        >
          {t.recipes.ingredientAdd}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon={Heading}
          onClick={() => setEditing({ kind: 'group' })}
        >
          {t.recipes.groupAdd}
        </Button>
      </div>

      {editing?.kind === 'item' && (
        <IngredientSheet
          key={editing.row?.line ?? 'new'}
          row={editing.row}
          own={
            editing.row
              ? ingredients.slice(editing.row.first, editing.row.first + editing.row.count)
              : []
          }
          catalog={catalog}
          language={language}
          onApply={(line, pick, name) => void applyItem(editing.row, line, pick, name)}
          onDelete={editing.row ? (label) => remove(editing.row!.line, label, false) : undefined}
          onClose={() => setEditing(undefined)}
        />
      )}
      {editing?.kind === 'group' && (
        <GroupSheet
          key={editing.row?.line ?? 'new'}
          name={editing.row?.name ?? ''}
          isNew={!editing.row}
          onApply={(name) => applyGroup(editing.row, name)}
          onDelete={
            editing.row ? () => remove(editing.row!.line, editing.row!.name, true) : undefined
          }
          onClose={() => setEditing(undefined)}
        />
      )}
      {assigned.sheet}
    </div>
  );
}

function MoveButton({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: typeof ArrowUp;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted active:bg-surface disabled:opacity-30"
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}

/** "200 g Champignons, geviertelt" and below it the catalog ingredient or "Nicht zugeordnet". */
function ItemRowContent({
  text,
  own,
  catalog,
}: {
  text: string;
  own: RecipeIngredient[];
  catalog: IngredientCatalog;
}) {
  const one = own.length === 1 ? own[0]! : undefined;
  const d = one ? displayIngredient(one) : undefined;
  const names = own.map((i) => (i.ingredientId ? catalog.get(i.ingredientId)?.name : undefined));
  const missing = names.some((n) => !n);
  return (
    <>
      <span className="block text-[0.95rem]">
        {d ? (
          <>
            {d.quantity && <span className="font-bold tabular-nums">{d.quantity} </span>}
            {d.name}
            {d.guessed && <GuessedMark />}
            {d.note && <span className="text-muted">, {d.note}</span>}
            {d.optional && <span className="text-muted"> ({t.common.optional})</span>}
          </>
        ) : (
          text
        )}
      </span>
      <span className={cx('meta block', missing && 'font-semibold text-warning')}>
        {missing ? t.recipes.ingredientMatchNone : `→ ${names.join(', ')}`}
      </span>
    </>
  );
}

const OTHER_UNIT = '__other';

/** Sheet for one ingredient: amount, unit, name, note, optional, assignment, delete. */
function IngredientSheet({
  row,
  own,
  catalog,
  language,
  onApply,
  onDelete,
  onClose,
}: {
  row: Extract<IngredientRow, { kind: 'item' }> | undefined;
  own: RecipeIngredient[];
  catalog: IngredientCatalog;
  language: 'de' | 'en';
  onApply: (line: string, pick: AssignPick | undefined, name: string) => void;
  onDelete: ((label: string) => void) | undefined;
  onClose: () => void;
}) {
  const [initial] = useState<IngredientFields>(() =>
    row ? lineToFields(row.text, language) : emptyFields,
  );
  const [f, setF] = useState(initial);
  const [freeUnit, setFreeUnit] = useState(() => !!initial.unit && !isListedUnit(initial.unit));
  const [pick, setPick] = useState<AssignPick>();
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof IngredientFields>(k: K, v: IngredientFields[K]) =>
    setF((cur) => ({ ...cur, [k]: v }));

  const combined = own.length > 1;
  const current = own.length === 1 ? own[0]! : undefined;
  const assignedName = pick
    ? pick.label
    : current?.ingredientId
      ? catalog.get(current.ingredientId)?.name
      : undefined;
  const exact = pick ? exactCatalogId(f.name, catalog) : undefined;
  const recipeOnly = !!pick && !pick.created && !!exact && exact !== pick.id;

  const apply = () => {
    if (!f.name.trim()) {
      setError(t.recipes.ingredientNameMissing);
      return;
    }
    // unchanged fields keep the line as written (and what it carries, e.g. "Menge geraten")
    const line = row && sameFields(f, initial) ? row.text : fieldsToLine(f);
    onApply(line, pick, f.name.trim());
  };

  return (
    <>
      {/* "Zuordnung ändern" opens the search on top of this sheet */}
      <Sheet
        open
        onClose={onClose}
        title={row ? t.recipes.ingredientEditTitle : t.recipes.ingredientNewTitle}
        footer={
          <div className="flex flex-wrap gap-2 pb-3">
            <Button size="md" className="min-w-0 flex-1 basis-40" onClick={apply}>
              {row ? t.recipes.ingredientApply : t.common.add}
            </Button>
            {onDelete && (
              <Button
                size="md"
                variant="danger"
                icon={Trash2}
                className="min-w-0 flex-1 basis-32"
                onClick={() => onDelete(f.name.trim() || row?.text || '')}
              >
                {t.common.delete}
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <div className="flex flex-wrap gap-3">
            <div className="min-w-0 flex-1 basis-28">
              <TextField
                label={t.recipes.ingredientAmount}
                hint={t.recipes.ingredientAmountHint}
                value={f.amount}
                onChange={(e) => set('amount', e.target.value)}
              />
            </div>
            <div className="min-w-0 flex-1 basis-36">
              <Select
                label={t.recipes.ingredientUnit}
                value={freeUnit ? OTHER_UNIT : f.unit}
                onChange={(e) => {
                  const v = e.target.value;
                  setFreeUnit(v === OTHER_UNIT);
                  set('unit', v === OTHER_UNIT ? '' : v);
                }}
              >
                <option value="">{t.recipes.ingredientUnitNone}</option>
                {editorUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label.one}
                  </option>
                ))}
                <option value={OTHER_UNIT}>{t.recipes.ingredientUnitOther}</option>
              </Select>
            </div>
          </div>
          {freeUnit && (
            <TextField
              label={t.recipes.ingredientUnitFree}
              value={f.unit}
              onChange={(e) => set('unit', e.target.value)}
            />
          )}
          <div>
            <TextField
              label={t.recipes.ingredientName}
              value={f.name}
              onChange={(e) => {
                set('name', e.target.value);
                setError('');
              }}
              aria-invalid={!!error}
              autoCapitalize="sentences"
            />
            {error && (
              <p className="mt-1 text-sm font-semibold text-danger" role="alert">
                {error}
              </p>
            )}
          </div>
          <TextField
            label={t.recipes.ingredientNote}
            hint={t.recipes.ingredientNoteHint}
            value={f.note}
            onChange={(e) => set('note', e.target.value)}
          />
          <Toggle
            checked={f.optional}
            onChange={(v) => set('optional', v)}
            label={t.recipes.ingredientOptional}
          />

          <div className="rounded-card bg-surface p-3">
            <p className="text-sm font-semibold">{t.recipes.ingredientMatch}</p>
            {combined ? (
              <p className="meta mt-1">
                {fmt(t.recipes.ingredientMatchCombined, {
                  names: own.map((i) => i.name ?? i.raw).join(', '),
                })}
              </p>
            ) : (
              <>
                <p
                  className={cx('mt-0.5 font-bold', !assignedName && 'text-warning')}
                  data-testid="ingredient-match"
                >
                  {assignedName ?? t.recipes.ingredientMatchNone}
                </p>
                {recipeOnly && (
                  <p className="meta mt-1">
                    {fmt(t.recipes.ingredientMatchRecipeOnly, { name: f.name.trim() })}
                  </p>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2 bg-bg ring-1 ring-border ring-inset"
                  disabled={!f.name.trim()}
                  onClick={() => setAssigning(true)}
                >
                  {t.recipes.ingredientMatchChange}
                </Button>
              </>
            )}
          </div>
        </div>
      </Sheet>
      {assigning && (
        <AssignSheet
          name={f.name.trim()}
          catalog={catalog}
          onPick={setPick}
          onClose={() => setAssigning(false)}
        />
      )}
    </>
  );
}

/** Sheet for a group heading ("Für den Teig"). */
function GroupSheet({
  name: initial,
  isNew,
  onApply,
  onDelete,
  onClose,
}: {
  name: string;
  isNew: boolean;
  onApply: (name: string) => void;
  onDelete: (() => void) | undefined;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const ok = !!groupName(name);
  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? t.recipes.groupNewTitle : t.recipes.groupEditTitle}
      footer={
        <div className="flex flex-wrap gap-2 pb-3">
          <Button
            size="md"
            className="min-w-0 flex-1 basis-40"
            disabled={!ok}
            onClick={() => onApply(name)}
          >
            {isNew ? t.common.add : t.recipes.ingredientApply}
          </Button>
          {onDelete && (
            <Button
              size="md"
              variant="danger"
              icon={Trash2}
              className="min-w-0 flex-1 basis-32"
              onClick={onDelete}
            >
              {t.common.delete}
            </Button>
          )}
        </div>
      }
    >
      <div className="pb-2">
        <TextField
          label={t.recipes.groupName}
          hint={t.recipes.groupNameHint}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoCapitalize="sentences"
        />
      </div>
    </Sheet>
  );
}
