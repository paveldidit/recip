import { sideClauseActors, sideClausePhrases, sideClauseStarts, sideClauseTimes, sideClauseVerbs } from '../../../config/step-side-clauses';

const E = String.raw`(?!\p{L})`;
/** Text inside one clause: no comma or sentence end, but "1,5" and "ca. 20". */
const CHAR = String.raw`(?:[^,;:.!?\n]|,(?=\d)|\.(?=\s*\d))`;
/** "Kartoffeln, Möhren und …": the comma of a list of nouns does not end the clause. */
const LIST = String.raw`(?:${CHAR}*?\p{L},\s+(?=(?:(?:die|der|das)\s+)?\p{Lu}[\p{L}-]*(?:,|\s+und\s)))*`;
const alt = (words: string[]) => words.join('|');
const VERB_DE = String.raw`(?<!\p{L})(?:${sideClausePhrases.de}|${alt(sideClauseVerbs.de)})${E}`;
const VERB_EN = String.raw`(?<!\p{L})(?:${sideClausePhrases.en}|${alt(sideClauseVerbs.en)})${E}`;
/** Up to the first such verb: "die Kartoffeln im Ofen backen". */
const upTo = (verb: string) => String.raw`(?:(?!${verb})${CHAR})*?${verb}`;
const STARTS = new RegExp(String.raw`(?<!\p{L})(?:(${alt(sideClauseStarts.de)})|${alt(sideClauseStarts.en)})\s+`, 'giu');
/** The verb has to end the clause, else a missing comma would swallow the main clause. "und" may join a second one. */
const CLAUSE_DE = new RegExp(String.raw`^${LIST}${upTo(VERB_DE)}(?:\s+und\s+${upTo(VERB_DE)})*\s*(?=[,;.!?\n]|$)`, 'iu');
/** English allows a short addition after the verb ("while the rice cooks in the pot"). */
const TAIL_EN = String.raw`(?:\s+(?:in|on|for|over|until)(?:\s+[\p{L}\d-]+){1,3})?`;
const CLAUSE_EN = new RegExp(String.raw`^${upTo(VERB_EN)}${TAIL_EN}\s*(?=[,;.!?\n]|$)`, 'iu');
const ACTORS = new RegExp(String.raw`^(?:${alt(sideClauseActors)})${E}`, 'iu');

/**
 * The step text with clauses like "während die Kartoffeln backen" replaced by as many spaces (F66, decision 280), so
 * that positions stay valid. `mask` may keep all or some words of a clause (same length). For matching ingredients only, never for display.
 */
export function blankSideClauses(step: string, mask: (clause: string) => string = (clause) => ' '.repeat(clause.length)): string {
  let out = step;
  for (const m of step.matchAll(STARTS)) {
    const from = m.index + m[0].length;
    const rest = step.slice(from);
    if (ACTORS.test(rest) || sideClauseTimes.test(rest)) continue;
    const clause = (m[1] ? CLAUSE_DE : CLAUSE_EN).exec(rest)?.[0];
    if (!clause) continue;
    const next = rest.slice(clause.length);
    // at the start of a sentence only a comma tells the clause from the rest of the sentence
    const opens = /(?:^|[.!?:;\n])[\s–-]*$/.test(step.slice(0, m.index));
    if (opens && !next.startsWith(',')) continue;
    // "solange die Kartoffeln kochen, bis sie weich sind" is an instruction
    if (/^,?\s*bis(?!\p{L})/iu.test(next)) continue;
    const end = from + clause.length;
    out = out.slice(0, from) + mask(clause) + out.slice(end);
  }
  return out;
}
