import { useState } from 'react';
import { ChefHat, Trash2 } from 'lucide-react';
import { fmt, plural, t } from '../../../i18n';
import {
  addNote,
  deleteCookLogEntry,
  deleteNote,
  markCooked,
  rateRecipe,
  restoreCookLogEntry,
  restoreNote,
  useCookLog,
  useNotes,
  useRatings,
} from '../../../services/recipes';
import { useCurrentProfile, useProfiles } from '../../../services/settings';
import { Avatar, Button, IconButton, Section, Stars, TextArea, toast } from '../../../ui';

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });

/** One row per person: own rating editable, the other person's read-only. */
export function RatingsSection({ recipeId }: { recipeId: string }) {
  const ratings = useRatings(recipeId);
  const profiles = useProfiles() ?? [];
  const me = useCurrentProfile();
  const byProfile = new Map(ratings?.map((r) => [r.profileId, r.stars]));
  const rows = profiles.length > 0 ? profiles : me ? [me] : [];
  const own = me ? (byProfile.get(me.id) ?? 0) : 0;

  return (
    <Section title={t.recipes.ratings}>
      <ul className="space-y-1">
        {rows.length === 0 && (
          <li>
            <Stars value={own} size={30} onChange={(v) => void rateRecipe(recipeId, v)} />
          </li>
        )}
        {rows.map((p) => {
          const isMe = p.id === me?.id;
          const stars = byProfile.get(p.id) ?? 0;
          return (
            <li key={p.id} className="flex min-h-11 items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <Avatar profileId={p.id} size={32} />
                {p.name}
                {isMe && <span className="meta ml-1.5 font-normal">({t.recipes.ratingYou})</span>}
              </span>
              {isMe ? (
                <Stars value={stars} size={26} label={fmt(t.recipes.ratingOf, { name: p.name })} onChange={(v) => void rateRecipe(recipeId, v)} />
              ) : stars > 0 ? (
                <Stars value={stars} size={22} label={fmt(t.recipes.ratingOf, { name: p.name })} />
              ) : (
                <span className="meta">{t.recipes.ratingUnrated}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function NotesSection({ recipeId }: { recipeId: string }) {
  const notes = useNotes(recipeId);
  const profiles = useProfiles();
  const [text, setText] = useState('');
  const nameOf = (id?: string) => profiles?.find((p) => p.id === id)?.name;
  return (
    <Section title={t.recipes.notes}>
      <ul className="mb-3 space-y-2">
        {notes?.map((n) => (
          <li key={n.id} className="flex items-start gap-2 rounded-card bg-surface p-3">
            <div className="min-w-0 flex-1">
              <p className="break-words whitespace-pre-wrap">{n.text}</p>
              <p className="meta mt-1">{fmt(t.recipes.noteBy, { name: nameOf(n.profileId) ?? '–', date: formatDate(n.createdAt) })}</p>
            </div>
            <IconButton
              icon={Trash2}
              label={t.recipes.noteDelete}
              size={44}
              onClick={() => {
                void deleteNote(n.id);
                toast(t.recipes.noteDeleted, { durationMs: 6000, action: { label: t.common.undo, onClick: () => void restoreNote(n.id) } });
              }}
            />
          </li>
        ))}
      </ul>
      <form
        // with large text the button moves below the field instead of squeezing it (decision 275)
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          void addNote(recipeId, text);
          setText('');
        }}
      >
        <div className="min-w-[min(100%,9rem)] flex-1">
          <TextArea aria-label={t.recipes.noteAdd} placeholder={t.recipes.notePlaceholder} rows={2} className="min-h-12" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" disabled={!text.trim()} className="ml-auto min-h-12">
          {t.common.add}
        </Button>
      </form>
    </Section>
  );
}

export function CookedSection({ recipeId, servings }: { recipeId: string; servings: number }) {
  const log = useCookLog(recipeId);
  return (
    <Section title={t.recipes.cookHistory}>
      <Button
        variant="secondary"
        block
        once
        icon={ChefHat}
        onClick={() => {
          void markCooked(recipeId, { servings });
          toast(t.recipes.cookedDone);
        }}
      >
        {t.recipes.cooked}
      </Button>
      <p className="meta mt-3">{log && log.length > 0 ? plural(t.recipes.cookHistoryCount, log.length) : t.recipes.cookHistoryEmpty}</p>
      {log && log.length > 0 && (
        <ul className="mt-1 text-[0.95rem] text-muted">
          {log.slice(0, 5).map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2">
              {formatDate(c.cookedAt)}
              <IconButton
                icon={Trash2}
                label={fmt(t.recipes.cookedDelete, { date: formatDate(c.cookedAt) })}
                onClick={() => {
                  void deleteCookLogEntry(c.id);
                  toast(t.recipes.cookedDeleted, { durationMs: 6000, action: { label: t.common.undo, onClick: () => void restoreCookLogEntry(c.id) } });
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
