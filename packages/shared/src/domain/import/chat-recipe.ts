import { cuisines } from '../../../config/cuisines';
import { mealTypes } from '../../../config/diets';
import type { ImportedRecipe } from '../../models';
import { foldForMatch } from '../classify/match';
import { groupIngredientLines } from '../ingredients/groups';
import { stripStepNumber } from './merge-steps';
import { collectRecipes, recipeCompleteness, recipeFieldsFromJsonLd } from './recipe-jsonld';

/**
 * Recipe from an AI-chat answer (ChatGPT, Gemini, Claude …) that was asked for schema.org/Recipe JSON
 * with a fixed prompt (decision 223). Chat answers are rarely clean JSON: text before and after,
 * a ```json fence or none, trailing commas, typographic quotes, comments. All of that is tolerated here.
 * Images and links from the answer are not used (decision 224).
 */

/** Extractor id of recipes imported from a pasted AI-chat answer. */
export const CHAT_EXTRACTOR = 'ai-chat';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Contents of ``` fences (any language tag); an unclosed last fence runs to the end of the text. */
function fencedBlocks(text: string): string[] {
  const out: string[] = [];
  const re = /(^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g;
  for (const m of text.matchAll(re)) if (m[3]?.trim()) out.push(m[3]);
  return out;
}

const OPEN_QUOTES = /[“”„‟″〝〞＂]/;

/**
 * The balanced {…} or […] that starts at `start`, honouring strings (also with typographic quotes)
 * and comments. Unbalanced (cut off when copying): the rest of the text.
 */
function balancedFrom(text: string, start: number): string {
  const stack: string[] = [];
  /** How the open string started: an ASCII quote ends only at an ASCII quote. */
  let inString: 'ascii' | 'typographic' | undefined;
  for (let i = start; i < text.length; i++) {
    const c = text[i]!;
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"' || (inString === 'typographic' && OPEN_QUOTES.test(c))) inString = undefined;
      continue;
    }
    if (c === '"') inString = 'ascii';
    else if (OPEN_QUOTES.test(c)) inString = 'typographic';
    else if (c === '/' && text[i + 1] === '/') i = text.indexOf('\n', i) < 0 ? text.length : text.indexOf('\n', i);
    else if (c === '/' && text[i + 1] === '*') i = text.indexOf('*/', i + 2) < 0 ? text.length : text.indexOf('*/', i + 2) + 1;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') {
      if (stack.pop() !== c) return text.slice(start, i + 1);
      if (!stack.length) return text.slice(start, i + 1);
    }
  }
  return text.slice(start);
}

/** JSON-looking parts of a pasted text, most likely first: fences, then every top-level {…}/[…]. */
export function jsonCandidates(text: string): string[] {
  const out = fencedBlocks(text);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c !== '{' && c !== '[') continue;
    const block = balancedFrom(text, i);
    // "[" in normal text ("[1]", "[Foto]") is no JSON start unless an object or string follows
    if (c === '[' && !/^\[\s*[{"“„]/.test(block)) continue;
    out.push(block);
    i += block.length - 1;
  }
  return [...new Set(out.map((s) => s.trim()))].filter(Boolean);
}

/**
 * Typographic quotes used as JSON quotes (next to `{ [ , :` or before `: , } ]`) become ASCII quotes.
 * Quotes inside a text („Teig“) stay as they are.
 */
function asciiStructuralQuotes(s: string): string {
  const q = '[“”„‟″〝〞＂]';
  return s
    .replace(new RegExp(`([{\\[,:]\\s*)${q}`, 'g'), '$1"')
    .replace(new RegExp(`${q}(?=\\s*[:,}\\]])`, 'g'), '"')
    .replace(new RegExp(`^(\\s*)${q}`, 'gm'), '$1"');
}

/**
 * Removes what JSON does not allow but chat answers contain: // and /* *\/ comments, trailing commas,
 * raw line breaks inside strings. String contents stay untouched.
 */
function stripJsonNoise(s: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (inString) {
      if (c === '\\') {
        out += c + (s[i + 1] ?? '');
        i++;
      } else if (c === '"') {
        inString = false;
        out += c;
      } else out += /\p{Cc}/u.test(c) ? ' ' : c;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && s[i + 1] === '/') {
      const end = s.indexOf('\n', i);
      i = end < 0 ? s.length : end - 1;
    } else if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 1;
    } else if (c === '#' && /(^|\n)\s*$/.test(out)) {
      // "# comment" lines (YAML/Python habit)
      const end = s.indexOf('\n', i);
      i = end < 0 ? s.length : end - 1;
    } else if (c === ',') {
      // a comma before } or ] (comments in between count as space)
      const rest = /^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*[}\]]/.exec(s.slice(i + 1));
      if (!rest) out += c;
    } else out += c;
  }
  return out;
}

/** Parses one candidate: as is, then without comments/trailing commas, then with ASCII quotes. */
function parseLenient(candidate: string): unknown {
  const attempts = [candidate, stripJsonNoise(candidate), stripJsonNoise(asciiStructuralQuotes(candidate))];
  for (const a of attempts) {
    try {
      return JSON.parse(a);
    } catch {
      /* next attempt */
    }
  }
  return undefined;
}

/** Objects that are recipes without saying so (`@type` missing): they have ingredients or instructions. */
function untypedRecipes(node: unknown, out: Json[] = [], depth = 0): Json[] {
  if (depth > 6) return out;
  if (Array.isArray(node)) node.forEach((n) => untypedRecipes(n, out, depth + 1));
  else if (isObj(node)) {
    if (('recipeIngredient' in node || 'recipeInstructions' in node) && ('name' in node || 'recipeIngredient' in node)) out.push(node);
    else Object.values(node).forEach((v) => untypedRecipes(v, out, depth + 1));
  }
  return out;
}

/** Recipe nodes in a pasted text, best candidate's nodes first. Empty: no recipe JSON in the text. */
export function recipeNodesInText(text: string): Json[] {
  const nodes: Json[] = [];
  for (const candidate of jsonCandidates(text)) {
    const parsed = parseLenient(candidate);
    if (parsed === undefined) continue;
    const typed = collectRecipes(parsed);
    nodes.push(...(typed.length ? typed : untypedRecipes(parsed)));
  }
  return nodes;
}

/** The text without its JSON parts (to look for a link next to the recipe, decision 225). */
export function textOutsideJson(text: string): string {
  let rest = text;
  for (const candidate of jsonCandidates(text)) rest = rest.split(candidate).join(' ');
  return rest.replace(/(`{3,}|~{3,})[^\n]*/g, ' ');
}

/** True when the text holds a schema.org Recipe in JSON (used to route shared text, decision 225). */
export function containsRecipeJson(text: string): boolean {
  return /recipe/i.test(text) && recipeNodesInText(text).some((n) => recipeFieldsFromJsonLd(n, undefined, CHAT_EXTRACTOR));
}


/** One instruction string with inline numbering ("1. … 2. … 3. …") → its steps. */
function splitInlineNumbering(step: string): string[] {
  if (!/^\s*1\s*[.)]\s/.test(step) || !/\s2\s*[.)]\s/.test(step)) return [step];
  const parts = step.split(/\s(?=\d{1,2}\s*[.)]\s)/);
  return parts.length > 1 ? parts : [step];
}

function cleanStep(step: string): string {
  return stripStepNumber(step).replace(/^\*\*(.*)\*\*$/, '$1').trim();
}

/**
 * The id behind the one label of a reciP list that the answer names ("Suppe" → soup). The prompt asks for exactly
 * one (decision 282); none or several (answers to an older prompt) → undefined, the classifiers decide as before.
 */
function namedId(hints: string[] | undefined, list: readonly { id: string; label: string }[]): string | undefined {
  const named = new Set((hints ?? []).map(foldForMatch));
  const hits = list.filter((o) => named.has(foldForMatch(o.label)));
  return hits.length === 1 ? hits[0]!.id : undefined;
}

/**
 * The recipe in a pasted AI-chat answer, or undefined when it holds no recipe JSON. The most complete
 * Recipe wins when there are several. Image URLs and step photos of the answer are dropped
 * (decision 224); the answer has no source URL.
 */
export function recipeFromChatText(text: string): ImportedRecipe | undefined {
  let best: ImportedRecipe | undefined;
  for (const node of recipeNodesInText(text)) {
    const fields = recipeFieldsFromJsonLd(node, undefined, CHAT_EXTRACTOR);
    if (!fields) continue;
    const { imageUrl: _imageUrl, stepImages: _stepImages, ...rest } = fields;
    const cuisine = namedId(fields.cuisineHints, cuisines);
    const mealType = namedId(fields.categoryHints, mealTypes);
    const recipe: ImportedRecipe = {
      ...rest,
      ...(cuisine ? { cuisine } : {}),
      ...(mealType ? { mealType: [mealType] } : {}),
      ingredients: groupIngredientLines(fields.ingredients),
      steps: fields.steps.flatMap(splitInlineNumbering).map(cleanStep).filter(Boolean),
    };
    if (!best || recipeCompleteness(recipe) > recipeCompleteness(best)) best = recipe;
  }
  return best;
}
