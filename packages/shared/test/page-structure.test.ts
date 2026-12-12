import { describe, expect, it } from 'vitest';
import { describeJson, embeddedJson, pageStructureReport } from '../src/domain/page/structure';
import sample from './fixtures/structure-sample.html?raw';

describe('page structure report', () => {
  const report = pageStructureReport(sample, { url: 'https://www.example.org/r/abc?utm_source=x', origin: 'test' });

  it('never contains values from the page', () => {
    expect(report).not.toMatch(/ZZSECRET/);
    expect(report).not.toMatch(/987654/);
    expect(report).not.toMatch(/Linsen|Anleitung|img\.example/);
    expect(report).not.toMatch(/5f2b9c0e/);
  });

  it('lists data blocks, field names and kinds', () => {
    expect(report).toContain('JSON-LD: 2 block(s), 1 not valid JSON');
    expect(report).toContain('types: Recipe, HowToStep');
    expect(report).toMatch(/recipeIngredient: array\(1\) of text/);
    expect(report).toMatch(/totalTime: duration/);
    expect(report).toContain('script#__NEXT_DATA__');
    expect(report).toMatch(/localizedTitle: object\n\s+de: text\n\s+en: text/);
    expect(report).toMatch(/ingredients: array\(2\) of object/);
    expect(report).toMatch(/quantity: number \(in 1 of 2\)/);
    expect(report).toMatch(/url: url-image/);
    expect(report).toMatch(/title: object/);
    expect(report).toMatch(/byId: map\(2 entries\)/);
    expect(report).toContain('window.__INITIAL_STATE__');
    expect(report).toMatch(/next-flight: 1 JSON rows/);
    expect(report).toMatch(/recipe-like field names: .*ingredients ×\d/);
    expect(report).toContain('frameworks: next.js');
    expect(report).toMatch(/Images: <img> ×2 \(srcset ×1, lazy ×1\), 2 different host\(s\), 2 on the page's own site/);
    expect(report).toMatch(/query parameters w, fit/);
    expect(report).toMatch(/text signals: app store links, asks to open or install the app/);
    expect(report).toMatch(/\.ingredient-list ×1/);
    expect(report).toMatch(/scripts: inline text\/javascript ×4, inline application\/json ×1|scripts: .*application\/json/);
    expect(report).toMatch(/og:image ×1/);
    expect(report).toMatch(/host www\.example\.org, 2 path segments, 1 query parameters \(utm_source\)/);
  });

  it('finds embedded JSON in its usual forms', () => {
    const html = [
      '<script>window.__A__ = JSON.parse("{\\"x\\":[1,2]}");</script>',
      `<script>window.__B__=JSON.parse('{"y":"z"}')</script>`,
      '<script type="application/json" id="data">{"k":true}</script>',
      '<script>var notData = 1; window.broken = {a: 1};</script>',
    ].join('');
    expect(embeddedJson(html).map((e) => e.source)).toEqual(['window.__A__', 'window.__B__', 'script#data']);
  });

  it('describes keys that are data as placeholders', () => {
    expect(describeJson({ 'Rote Linsen': 1, 'Mehl Typ 405': 2, Zucker: 3 })).toEqual(['map(3 entries) of number']);
    expect(describeJson({ a: 'https://x.test/p.jpg', b: '2026-01-02', 'c d': 1 })).toEqual(['<key>: number', 'a: url-image', 'b: date']);
  });
});
