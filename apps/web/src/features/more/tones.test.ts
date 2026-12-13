import { describe, expect, it } from 'vitest';
import { navToneTokens } from '@recip/shared';
import { navToneClass } from './tones';

const kebab = (token: string) => token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

describe('"Mehr" symbol colours', () => {
  it('use exactly the token pairs whose contrast is tested in brand.test.ts', () => {
    expect(Object.keys(navToneClass).sort()).toEqual(Object.keys(navToneTokens).sort());
    for (const [tone, { bg, fg }] of Object.entries(navToneTokens)) {
      expect(navToneClass[tone as keyof typeof navToneClass]).toBe(`bg-${kebab(bg)} text-${kebab(fg)}`);
    }
  });
});
