import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Inbox, Loader2, Sparkles } from 'lucide-react';
import type { ImportedRecipe } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { aiErrorCode, leftoverIdeas, saveAiIdea, useAiCapability } from '../../services/ai';
import { Button, Section, toast } from '../../ui';

/** "Rezeptideen von der KI" – only rendered when the worker offers the capability. */
export function AiIdeas({ ingredients }: { ingredients: string[] }) {
  const enabled = useAiCapability('recipes-from-leftovers');
  const navigate = useNavigate();
  const [state, setState] = useState<{ for: string; ideas: ImportedRecipe[] } | 'loading'>();
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  if (!enabled || ingredients.length === 0) return null;

  const key = ingredients.join('|');
  const ideas = state && state !== 'loading' && state.for === key ? state.ideas : undefined;

  const ask = async () => {
    setState('loading');
    setSaved({});
    try {
      setState({ for: key, ideas: await leftoverIdeas(ingredients) });
    } catch (e) {
      setState(undefined);
      toast(t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed!, { tone: 'error' });
    }
  };

  const save = async (i: number, idea: ImportedRecipe) => {
    const rec = await saveAiIdea(idea);
    setSaved((s) => ({ ...s, [i]: true }));
    toast(fmt(t.ai.leftoverSaved, { title: rec.title }), {
      action: { label: t.ai.leftoverOpen, onClick: () => navigate(`/recipes/${rec.id}/edit?review=1`) },
      durationMs: 6000,
    });
  };

  return (
    <Section title={ideas ? t.ai.leftoverIdeasTitle : undefined} className="mt-2">
      {!ideas && (
        <div className="rounded-card bg-accent-soft p-4">
          <Button variant="secondary" className="bg-bg" icon={state === 'loading' ? Loader2 : Sparkles} disabled={state === 'loading'} onClick={() => void ask()}>
            {state === 'loading' ? t.ai.working : t.ai.leftoverIdeas}
          </Button>
          <p className="meta mt-2">{t.ai.leftoverIdeasHint}</p>
        </div>
      )}
      {ideas && ideas.length === 0 && <p className="meta">{t.ai.leftoverIdeasEmpty}</p>}
      {ideas && ideas.length > 0 && (
        <>
          <ul className="space-y-3">
            {ideas.map((idea, i) => (
              <li key={i}>
                <article className="rounded-card border border-border bg-bg p-4">
                  <h3 className="font-bold leading-snug">{idea.title}</h3>
                  {idea.description && <p className="meta mt-1">{idea.description}</p>}
                  <details className="mt-2">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent-strong">
                      {plural(t.ai.ingredientsCount, idea.ingredients.length)}
                    </summary>
                    <ul className="list-disc space-y-0.5 pl-5 text-[0.95rem]">
                      {idea.ingredients.map((ing, j) => (
                        <li key={j}>{ing.text}</li>
                      ))}
                    </ul>
                  </details>
                  <Button variant="secondary" size="sm" className="mt-2" icon={Inbox} disabled={saved[i]} onClick={() => void save(i, idea)}>
                    {t.ai.leftoverSave}
                  </Button>
                </article>
              </li>
            ))}
          </ul>
          <p className="meta mt-2">{t.ai.hint}</p>
        </>
      )}
    </Section>
  );
}
