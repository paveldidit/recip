import { describe, expect, it } from 'vitest';
import { convertImperialInText, detectTimers } from '../src';

describe('convertImperialInText', () => {
  it.each([
    ['Bake at 400°F for 20 minutes.', 'Bake at 200 °C for 20 minutes.'],
    ['Preheat to 400 °F.', 'Preheat to 200 °C.'],
    ['Preheat the oven to 350 degrees F.', 'Preheat the oven to 180 °C.'],
    ['Heat to 350 degrees Fahrenheit.', 'Heat to 180 °C.'],
    ['Bake at 375F until golden.', 'Bake at 190 °C until golden.'],
    ['Bake at 400°F (200°C) for 10 minutes.', 'Bake at 200 °C for 10 minutes.'],
    ['Bake at 400 °F/200 °C.', 'Bake at 200 °C.'],
    ['Bake at 200°C (400°F).', 'Bake at 200 °C.'],
    ['Bake at 350-375°F.', 'Bake at 180–190 °C.'],
    ['Use a 9-inch pan.', 'Use a 23-cm pan.'],
    ['Use a 9 inch pan.', 'Use a 23 cm pan.'],
    ['Cut into 2 inches pieces.', 'Cut into 5 cm pieces.'],
    ['Grease a 9 x 13 inch dish.', 'Grease a 23 x 33 cm dish.'],
    ['Roll to 1/2 inch thick.', 'Roll to 1,5 cm thick.'],
    ['Roll out to 12" diameter.', 'Roll out to 30 cm diameter.'],
    ['Add 1/2 cup of the pasta water.', 'Add 120 ml of the pasta water.'],
    ['Pour in 1 ½ cups broth.', 'Pour in 360 ml broth.'],
    ['Stir in 2 cups water.', 'Stir in 480 ml water.'],
    ['Use 8 oz pasta and 1 lb tomatoes.', 'Use 225 g pasta and 450 g tomatoes.'],
    ['Add 4 fl oz cream.', 'Add 120 ml cream.'],
    ['Simmer in 2 quarts water.', 'Simmer in 1,9 l water.'],
    ['Add 1-2 cups stock.', 'Add 240–480 ml stock.'],
    ['Cut 3 pounds potatoes.', 'Cut 1,4 kg potatoes.'],
  ])('%s', (input, expected) => {
    expect(convertImperialInText(input)).toBe(expected);
  });

  it('uses a decimal point for English output', () => {
    expect(convertImperialInText('Roll to 1/2 inch thick.', { language: 'en' })).toBe('Roll to 1.5 cm thick.');
  });

  it.each([
    'Bei 180 °C backen.',
    'Bei 200 Grad Umluft 25 Minuten backen.',
    'In eine 24-cm-Form füllen.',
    'Add 200 g flour and 2 tbsp sugar.',
    'Stir in 3 Eier.',
  ])('leaves metric text untouched: %s', (text) => {
    expect(convertImperialInText(text)).toBe(text);
  });
});

describe('detectTimers', () => {
  const one = (text: string) => {
    const r = detectTimers(text);
    expect(r).toHaveLength(1);
    return r[0]!;
  };

  it.each([
    ['10 Minuten köcheln lassen', 600],
    ['5 Min. braten', 300],
    ['1 Stunde backen', 3600],
    ['2 Stunden ruhen lassen', 7200],
    ['1,5 Stunden garen', 5400],
    ['1 1/2 Stunden garen', 5400],
    ['1½ Stunden garen', 5400],
    ['½ Stunde ziehen lassen', 1800],
    ['eine halbe Stunde ruhen', 1800],
    ['eine Stunde ruhen', 3600],
    ['eine Viertelstunde warten', 900],
    ['ca. 20 Minuten backen', 1200],
    ['etwa 45 Minuten', 2700],
    ['zwei Minuten rühren', 120],
    ['30 Sekunden anrösten', 30],
    ['20 Sek. mixen', 20],
    ['for 15 minutes', 900],
    ['cook 30 seconds', 30],
    ['simmer for 1 hour', 3600],
    ['rest for an hour', 3600],
    ['rest for half an hour', 1800],
    ['bake 2 hrs', 7200],
    ['wait 1 min', 60],
  ])('%s', (text, seconds) => {
    expect(one(text).seconds).toBe(seconds);
  });

  it('reads ranges', () => {
    const a = one('10-15 Min. köcheln');
    expect([a.seconds, a.secondsMax, a.text]).toEqual([600, 900, '10-15 Min.']);
    const b = one('1–2 Std. ruhen');
    expect([b.seconds, b.secondsMax]).toEqual([3600, 7200]);
    const c = one('10 bis 12 Minuten backen');
    expect([c.seconds, c.secondsMax]).toEqual([600, 720]);
    const d = one('bake 8 to 10 minutes');
    expect([d.seconds, d.secondsMax]).toEqual([480, 600]);
  });

  it('combines adjacent hours and minutes into one timer', () => {
    const a = one('Bake for 1 hour 20 minutes.');
    expect([a.seconds, a.text]).toEqual([4800, '1 hour 20 minutes']);
    expect(one('1 Stunde und 30 Minuten garen').seconds).toBe(5400);
    expect(one('1 Std. 15 Min. backen').seconds).toBe(4500);
    expect(one('2 hours, 10 minutes').seconds).toBe(7800);
  });

  it('keeps separate timers separate', () => {
    const r = detectTimers('5 Minuten anbraten, dann 20 Minuten köcheln.');
    expect(r.map((t) => t.seconds)).toEqual([300, 1200]);
  });

  it('reports the character range', () => {
    const text = 'Dann 10 Minuten köcheln.';
    const t = one(text);
    expect(text.slice(t.start, t.end)).toBe(t.text);
    expect(t.text).toBe('10 Minuten');
  });

  it.each(['2 EL Öl dazugeben', 'bei 180 Grad backen', '3 Eier verquirlen', '1 Minzzweig', '2 Stück Butter', '200 g Mehl', 'Rezept für 4 Personen', 'Step 3: mix'])(
    'no false positive: %s',
    (text) => {
      expect(detectTimers(text)).toEqual([]);
    },
  );
});
