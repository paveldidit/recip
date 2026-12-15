import { describe, expect, it } from 'vitest';
import { extractLinks, isChatShareUrl, isKptnCookUrl, isSocialVideoUrl, parseCsv } from './links';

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

describe('isSocialVideoUrl', () => {
  it('knows video platforms, also on sub-domains, and nothing else', () => {
    expect(isSocialVideoUrl('https://www.tiktok.com/@someone/video/1')).toBe(true);
    expect(isSocialVideoUrl('https://vm.tiktok.com/abc/')).toBe(true);
    expect(isSocialVideoUrl('https://www.instagram.com/reel/abc/')).toBe(true);
    expect(isSocialVideoUrl('https://youtu.be/abc')).toBe(true);
    expect(isSocialVideoUrl('https://example.org/tiktok.com')).toBe(false);
    expect(isSocialVideoUrl('https://nottiktok.com/x')).toBe(false);
    expect(isSocialVideoUrl('kein link')).toBe(false);
  });
});

describe('isChatShareUrl', () => {
  it('detects links to AI-chat conversations (decision 227)', () => {
    expect(isChatShareUrl('https://chatgpt.com/share/abc-123')).toBe(true);
    expect(isChatShareUrl('https://chat.openai.com/share/abc')).toBe(true);
    expect(isChatShareUrl('https://gemini.google.com/share/abc')).toBe(true);
    expect(isChatShareUrl('https://g.co/gemini/share/abc')).toBe(true);
    expect(isChatShareUrl('https://claude.ai/share/abc')).toBe(true);
  });
  it('leaves recipe pages and other links alone', () => {
    expect(isChatShareUrl('https://example.org/rezept')).toBe(false);
    expect(isChatShareUrl('https://g.co/kgs/abc')).toBe(false);
    expect(isChatShareUrl('kein Link')).toBe(false);
  });
});
