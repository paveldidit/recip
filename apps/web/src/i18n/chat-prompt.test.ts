import { describe, expect, it } from 'vitest';
import { t } from './index';

describe('AI chat prompt (decisions 223, 251)', () => {
  it('always asks for the three times and says what each one means', () => {
    const lines = t.import.chat.prompt.split('\n').filter((l) => l.startsWith('- prepTime'));
    expect(lines).toEqual([
      '- prepTime, cookTime, totalTime: Dauer im Format ISO 8601, z. B. PT30M, immer angeben. Nennt das Gespräch eine Zeit, diese übernehmen. Fehlt eine Zeit, realistisch schätzen. prepTime ist die aktive Arbeitszeit, cookTime die Zeit auf dem Herd oder im Ofen, totalTime die gesamte Dauer mit Ruhe- und Wartezeiten.',
    ]);
    expect(t.import.chat.prompt).not.toContain('nur wenn bekannt');
  });
});
