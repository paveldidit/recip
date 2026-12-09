import { useState } from 'react';
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import type { Recipe } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { aiErrorCode, substitutionsFor } from '../../../services/ai';
import { Button, Sheet } from '../../../ui';
import { displayIngredient } from '../lib/ingredient-display';

type State = { name: string; status: 'loading' } | { name: string; status: 'done'; suggestions: string[] } | { name: string; status: 'error'; message: string };

/** AI substitutions: pick an ingredient of the recipe, get 2–4 replacements. */
export function SubstituteSheet({ open, onClose, recipe }: { open: boolean; onClose: () => void; recipe: Recipe }) {
  const [state, setState] = useState<State>();
  const names = [...new Set(recipe.ingredients.map((i) => displayIngredient(i, 1).name))];

  const ask = async (name: string) => {
    setState({ name, status: 'loading' });
    try {
      setState({ name, status: 'done', suggestions: await substitutionsFor(name, recipe.title) });
    } catch (e) {
      setState({ name, status: 'error', message: t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed! });
    }
  };

  const close = () => {
    setState(undefined);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={state ? fmt(t.ai.substituteTitle, { name: state.name }) : t.ai.substitute}>
      {!state ? (
        <ul className="divide-y divide-divider pb-4">
          {names.map((n) => (
            <li key={n}>
              <button type="button" className="flex min-h-12 w-full items-center gap-3 text-left font-semibold" onClick={() => void ask(n)}>
                <Sparkles size={18} className="shrink-0 text-accent" aria-hidden />
                {n}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3 pb-4" aria-live="polite">
          {state.status === 'loading' && (
            <p className="flex items-center gap-2 font-semibold">
              <Loader2 size={18} className="animate-spin" aria-hidden />
              {t.ai.working}
            </p>
          )}
          {state.status === 'error' && <p className="rounded-control bg-danger-soft p-3 text-danger">{state.message}</p>}
          {state.status === 'done' &&
            (state.suggestions.length ? (
              <ul className="space-y-2">
                {state.suggestions.map((s) => (
                  <li key={s} className="rounded-control bg-surface p-3">
                    {s}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{t.ai.substituteEmpty}</p>
            ))}
          {state.status === 'done' && <p className="meta">{t.ai.hint}</p>}
          <Button variant="ghost" icon={ArrowLeft} onClick={() => setState(undefined)}>
            {t.common.back}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
