import { describe, expect, it } from 'vitest';
import { findDuplicate, findImportMatch, isUnfinishedImport, normalizeUrl, sourceKey, stripInvisible, titleSimilarity } from '../src';

// Only invented addresses and titles (CLAUDE.md, KPTNCOOK.md).
const SHORT_1 = 'https://mobile.kptncook.com/r/invented-1';
const SHORT_2 = 'https://mobile.kptncook.com/r/invented-2';
const PAGE_DE = 'https://app.kptncook.com/de/recipes/invented-bowl/invented-uid';

describe('sourceKey', () => {
  it('gives the KptnCook recipe id, whatever language, slug or share parameters', () => {
    expect(sourceKey(PAGE_DE)).toBe('kptncook:invented-uid');
    expect(sourceKey('https://app.kptncook.com/en/recipes/invented-bowl-en/invented-uid?_branch_match_id=1')).toBe('kptncook:invented-uid');
    expect(sourceKey('https://mobile.kptncook.com/recipe/invented-bowl/INVENTED-UID/')).toBe('kptncook:invented-uid');
    expect(sourceKey('https://share.kptncook.com/x?recipe_uid=invented-uid')).toBe('kptncook:invented-uid');
  });

  it('falls back to the normalised URL (short links carry no recipe id)', () => {
    expect(sourceKey(SHORT_1)).toBe(normalizeUrl(SHORT_1));
    expect(sourceKey(SHORT_1)).not.toBe(sourceKey(SHORT_2));
    expect(sourceKey('https://www.example.org/suppe/?utm_source=x')).toBe('https://example.org/suppe');
  });

  it('drops Branch share parameters in normalizeUrl', () => {
    expect(normalizeUrl(`${PAGE_DE}?_branch_match_id=7&_branch_referrer=abc`)).toBe(PAGE_DE);
  });
});

describe('titles with invisible characters', () => {
  it('stripInvisible removes soft hyphen and zero-width characters, NBSP becomes a space', () => {
    expect(stripInvisible('Linsen­Curry​ mit Reis')).toBe('LinsenCurry mit Reis');
  });

  it('a soft hyphen or zero-width space no longer pushes a short title below the threshold', () => {
    // before: foldText turned U+00AD into a space, "Linsen-Curry" vs "Linsen­Curry" scored 0.85
    expect(titleSimilarity('LinsenCurry', 'Linsen­Curry')).toBe(1);
    expect(titleSimilarity('Ofengemüse mit Feta', 'Ofen​gemüse mit Feta')).toBe(1);
  });
});

describe('cause of F13 (third import found nothing)', () => {
  const stored = { id: 'r1', title: 'Linsen-Ofenbowl', sourceUrl: `${PAGE_DE}?_branch_match_id=first` };

  it('the old check missed: new short link, and a page URL with other share parameters', () => {
    // check before loading: only the short link is known
    expect(findDuplicate({ sourceUrl: SHORT_2 }, [{ ...stored, sourceUrl: SHORT_1 }])).toBeUndefined();
    // the title of the loaded page no longer fits once the stored one was edited in the review
    expect(findDuplicate({ title: 'Linsen-Ofenbowl' }, [{ ...stored, title: 'Ofenbowl mit Linsen und Gurke' }])).toBeUndefined();
  });

  it('now matches the same recipe through the recipe id, even with an edited title', () => {
    const hit = findImportMatch({ title: 'Ganz anderer Titel', sourceUrl: `${PAGE_DE}?_branch_match_id=second` }, [stored]);
    expect(hit?.match.id).toBe('r1');
    expect(hit?.reason).toBe('url');
  });
});

describe('findImportMatch: finished recipe or unfinished import', () => {
  const finished = { id: 'done', title: 'Linsen-Ofenbowl', sourceUrl: PAGE_DE, inbox: false };
  const inbox = { id: 'inbox', title: 'Linsen-Ofenbowl', sourceUrl: PAGE_DE, inbox: true };
  const partial = { id: 'partial', title: 'Linsen-Ofenbowl', issues: ['steps-incomplete'] };

  it('isUnfinishedImport: inbox or "Schritte unvollständig"', () => {
    expect(isUnfinishedImport(finished)).toBe(false);
    expect(isUnfinishedImport(inbox)).toBe(true);
    expect(isUnfinishedImport(partial)).toBe(true);
    expect(isUnfinishedImport({ issues: ['ocr-unchecked'] })).toBe(false);
  });

  it('a finished recipe is a warning (draft: false)', () => {
    expect(findImportMatch({ sourceUrl: PAGE_DE }, [finished])).toMatchObject({ match: finished, draft: false });
  });

  it('only an unfinished import → draft: true (replace it)', () => {
    expect(findImportMatch({ sourceUrl: PAGE_DE }, [inbox])).toMatchObject({ match: inbox, draft: true });
    expect(findImportMatch({ title: 'Linsen­Ofenbowl' }, [partial])).toMatchObject({ match: partial, draft: true, reason: 'title' });
  });

  it('a finished recipe wins over a draft of the same recipe, whatever the order', () => {
    expect(findImportMatch({ sourceUrl: PAGE_DE }, [inbox, finished])?.match.id).toBe('done');
    expect(findImportMatch({ title: 'Linsen-Ofenbowl' }, [partial, finished])?.match.id).toBe('done');
  });

  it('nothing similar → undefined', () => {
    expect(findImportMatch({ title: 'Tomatensuppe', sourceUrl: 'https://example.org/x' }, [finished, inbox])).toBeUndefined();
  });
});
