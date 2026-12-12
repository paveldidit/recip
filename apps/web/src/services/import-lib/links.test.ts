import { describe, expect, it } from 'vitest';
import { extractLinks, isKptnCookUrl, parseCsv } from './links';

describe('extractLinks', () => {
  it('finds links in plain text mixed with other words', () => {
    const r = extractLinks('Schau mal https://example.org/a, und\nhttp://example.org/b?x=1.\nnochmal https://www.example.org/a');
    expect(r.urls).toEqual(['https://example.org/a', 'http://example.org/b?x=1']);
  });

  it('walks nested JSON string values and unescapes slashes', () => {
    const json = JSON.stringify({ user: { favorites: [{ id: 'a1', link: 'https://example.org/r/1' }, { note: 'siehe https://example.org/r/2 !' }] } });
    expect(extractLinks(json, 'export.json').urls).toEqual(['https://example.org/r/1', 'https://example.org/r/2']);
    expect(extractLinks('{"a":"https:\\/\\/example.org\\/x"}', 'a.json').urls).toEqual(['https://example.org/x']);
  });

  it('reports JSON entries that only have id/title', () => {
    const json = JSON.stringify([
      { recipeId: 'abc123def', title: 'Pasta Test' },
      { recipeId: 'x9y8z7w6', title: 'Mit Link', shareUrl: 'https://example.org/p' },
    ]);
    const r = extractLinks(json, 'recipes.json');
    expect(r.urls).toEqual(['https://example.org/p']);
    expect(r.unresolved).toEqual(['Pasta Test']);
  });

  it('parses CSV with quotes and semicolons', () => {
    const csv = 'title;url\n"Suppe; heiß";https://example.org/suppe\nSalat;\n';
    expect(parseCsv(csv)[1]).toEqual(['Suppe; heiß', 'https://example.org/suppe']);
    const r = extractLinks(csv, 'x.csv');
    expect(r.urls).toEqual(['https://example.org/suppe']);
    expect(r.unresolved).toEqual(['Salat']);
  });

  it('reads href attributes in html and decodes entities', () => {
    const html = '<ul><li><a href="https://example.org/a?x=1&amp;y=2">A</a></li></ul>';
    expect(extractLinks(html, 'bookmarks.html').urls).toContain('https://example.org/a?x=1&y=2');
  });

  it('reads markdown links', () => {
    expect(extractLinks('- [Kuchen](https://example.org/kuchen)\n- https://example.org/brot', 'x.md').urls).toEqual([
      'https://example.org/kuchen',
      'https://example.org/brot',
    ]);
  });
});

describe('isKptnCookUrl', () => {
  it('matches hosts and sub domains only', () => {
    expect(isKptnCookUrl('https://share.kptncook.com/invented-1')).toBe(true);
    expect(isKptnCookUrl('https://www.kptncook.com/invented')).toBe(true);
    expect(isKptnCookUrl('https://notkptncook.com/x')).toBe(false);
    expect(isKptnCookUrl('nonsense')).toBe(false);
  });
});
