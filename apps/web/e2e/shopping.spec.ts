import { expect, test, type Locator, type Page } from '@playwright/test';
import { addShoppingItems, createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const ITEMS = ['Milch', '2 Zwiebeln', 'Spülmittel', '200 g Mehl'];

/** A touch swipe to the left as the phone sends it: pointer events only, no click afterwards. */
async function swipeLeft(row: Locator) {
  const box = (await row.boundingBox())!;
  const x = box.x + box.width - 20;
  const ev = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientY: box.y + box.height / 2 };
  await row.dispatchEvent('pointerdown', { ...ev, clientX: x });
  for (const dx of [20, 40, 60, 80]) await row.dispatchEvent('pointermove', { ...ev, clientX: x - dx });
  await row.dispatchEvent('pointerup', { ...ev, clientX: x - 80 });
}

test('ticks show at once, stay in place, then move down together under a collapsed "Erledigt (3)" (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const headings = page.locator('main h2');
  const before = await headings.allTextContents();
  for (const name of [/Milch/, /Zwiebeln/, /Spülmittel/]) {
    const box = page.getByRole('checkbox', { name });
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true', { timeout: 500 });
  }
  const lastTap = Date.now();
  await expect(page.getByText('1 offen · 3 erledigt')).toBeVisible();
  await expect(headings).toHaveText(before);
  await page.waitForTimeout(2500 - (Date.now() - lastTap));
  await expect(headings).toHaveText(before);
  await expect(page.getByRole('checkbox')).toHaveCount(4);

  await expect(page.getByRole('heading', { name: 'Erledigt (3)' })).toBeVisible({ timeout: 4000 });
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: /Mehl/ })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('button', { name: 'Erledigte zeigen' })).toHaveAttribute('aria-expanded', 'false');
});

test('ticked entries keep their exact place in the group until they move down (decision 256)', async ({ page }) => {
  await addShoppingItems(page, ['2 Zwiebeln', '3 Karotten', '1 Lauch', '2 Zucchini']);
  const group = page.locator('main section').filter({ has: page.getByRole('heading', { name: /Gemüse/ }) });
  const boxes = group.getByRole('checkbox');
  await expect(boxes).toHaveCount(4);
  const names = () => boxes.allTextContents();
  const tops = () => boxes.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  const order = await names();
  const places = await tops();
  await boxes.nth(0).click();
  await boxes.nth(2).click();
  await expect(boxes.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(boxes.nth(2)).toHaveAttribute('aria-checked', 'true');
  const lastTap = Date.now();
  // a row is mounted anew when its stored tick arrives (new key); measure once it is laid out
  expect(await names()).toEqual(order);
  await expect.poll(tops, { timeout: 500 }).toEqual(places);
  // the stored ticks have arrived by now; nothing moved
  await page.waitForTimeout(2000 - (Date.now() - lastTap));
  expect(await names()).toEqual(order);
  await expect.poll(tops, { timeout: 500 }).toEqual(places);
  expect(await boxes.evaluateAll((els) => els.map((e) => e.getAttribute('aria-checked')))).toEqual(['true', 'false', 'true', 'false']);
  // then both go to "Erledigt" together
  await expect(page.getByRole('heading', { name: 'Erledigt (2)' })).toBeVisible({ timeout: 4000 });
  expect(await names()).toEqual([order[1], order[3]]);
});

test('"Erledigt" opens, a tap brings an entry back, and the phone remembers the section open (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  await page.getByRole('checkbox', { name: /Milch/ }).click();
  await page.getByRole('checkbox', { name: /Spülmittel/ }).click();
  const toggle = page.getByRole('button', { name: 'Erledigte zeigen' });
  await expect(toggle).toBeVisible({ timeout: 5000 });
  await toggle.click();
  const close = page.getByRole('button', { name: 'Erledigte ausblenden' });
  await expect(close).toHaveAttribute('aria-expanded', 'true');
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await milk.click();
  await expect(milk).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('heading', { name: 'Erledigt (1)' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Erledigte ausblenden' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Spülmittel/ })).toHaveAttribute('aria-checked', 'true');
});

test('a tap on a ticked entry that has not moved yet unticks it in place (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const headings = page.locator('main h2');
  const before = await headings.allTextContents();
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(400);
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'false');
  await page.waitForTimeout(3500);
  await expect(headings).toHaveText(before);
});

test('swipe to delete and "Rückgängig" still work (decision 19)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await swipeLeft(soap);
  await page.getByRole('listitem').filter({ has: soap }).getByRole('button', { name: 'Eintrag löschen' }).click();
  await expect(page.getByText('„Spülmittel“ entfernt')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('checkbox', { name: /Spülmittel/ })).toBeVisible();
});

test('a double tap leaves the entry ticked (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  await milk.dblclick();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(500);
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText(/3 offen · 1 erledigt/)).toBeVisible();
});

test('a tap with a small sideways movement ticks, and the next tap is not swallowed (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  const box = (await milk.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y, { steps: 2 });
  await page.mouse.move(x + 12, y, { steps: 2 });
  await page.mouse.up();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'true');
});

test('after a swipe that sends no click the next tap still ticks (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  const deleteButton = page.getByRole('listitem').filter({ has: milk }).getByRole('button', { name: 'Eintrag löschen' });
  await swipeLeft(milk);
  await expect(deleteButton).toHaveAttribute('tabindex', '0');
  // the first tap closes the revealed delete button, the second ticks
  await milk.click();
  await expect(deleteButton).toHaveAttribute('tabindex', '-1');
  await milk.click();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
});

/** Letters of the entry (amount and name) that can be seen, not cut off or covered. */
function visibleLetters(row: Locator) {
  return row.evaluate((el) => {
    const clip = el.parentElement!.getBoundingClientRect();
    const walker = document.createTreeWalker(el.querySelector('p')!, NodeFilter.SHOW_TEXT);
    let out = '';
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
      for (let i = 0; i < n.length; i++) {
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const b = range.getBoundingClientRect();
        const x = b.x + b.width / 2;
        const hit = document.elementFromPoint(x, b.y + b.height / 2);
        if (x > clip.left && x < clip.right && hit && el.contains(hit)) out += n.data[i];
      }
    }
    return out;
  });
}

for (const [width, font] of [[412, 100], [360, 200]] as const) {
  test(`after a swipe the name stays readable next to the delete button, ${width} px, font ${font} % (decision 287)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1400 });
    const long = 'Beispielkekse mit extra vielen Haselnüssen aus dem Regal ganz hinten';
    await addShoppingItems(page, ['Milch', '2 Zwiebeln', long]);
    await page.evaluate((f) => (document.documentElement.style.fontSize = `${f}%`), font);
    for (const [name, start] of [[/Milch/, 'Milch'], [/Zwiebeln/, '2 Zwie'], [/Beispielkekse/, 'Beispi']] as const) {
      const row = page.getByRole('checkbox', { name });
      const button = page.getByRole('listitem').filter({ has: row }).getByRole('button', { name: 'Eintrag löschen' });
      const before = (await row.boundingBox())!;
      await swipeLeft(row);
      await expect(button).toHaveAttribute('tabindex', '0');
      // the button is fully uncovered (it takes a tap at its left edge) and nothing moved
      await expect
        .poll(() => button.evaluate((b) => b.contains(document.elementFromPoint(b.getBoundingClientRect().left + 2, b.getBoundingClientRect().top + 20))))
        .toBe(true);
      expect(await visibleLetters(row)).toContain(start);
      expect(await row.boundingBox()).toEqual(before);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('a quick swipe, all in one go, opens the delete button (decision 287)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  await milk.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const fire = (type: string, dx: number) =>
      el.dispatchEvent(
        new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.right - 20 - dx, clientY: r.top + r.height / 2 }),
      );
    fire('pointerdown', 0);
    fire('pointermove', 30);
    fire('pointermove', 120);
    fire('pointerup', 120);
  });
  await expect(page.getByRole('listitem').filter({ has: milk }).getByRole('button', { name: 'Eintrag löschen' })).toHaveAttribute('tabindex', '0');
});

test('a deleted row is gone at once, before the database has answered (decision 287)', async ({ page }) => {
  // every write to the database starts 1.5 s late once the switch is on
  await page.addInitScript(() => {
    const w = window as unknown as { slowWrites?: boolean };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (w.slowWrites) {
        // keeps the transaction busy with reads, so its result arrives late
        const end = performance.now() + 1500;
        const spin = () => {
          if (performance.now() < end) this.count().onsuccess = spin;
        };
        spin();
      }
      return put.apply(this, args);
    };
  });
  await addShoppingItems(page, ITEMS);
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await swipeLeft(soap);
  await page.evaluate(() => ((window as unknown as { slowWrites?: boolean }).slowWrites = true));
  await page.getByRole('listitem').filter({ has: soap }).getByRole('button', { name: 'Eintrag löschen' }).click();
  await expect(soap).toHaveCount(0, { timeout: 500 });
  await expect(page.getByText('3 offen · 0 erledigt')).toBeVisible({ timeout: 500 });
  // undo right away, while the deletion is still being written: the row comes back once and stays
  await page.evaluate(() => {
    const w = window as unknown as { seen: boolean[] };
    w.seen = [];
    const look = () => {
      const there = [...document.querySelectorAll('[role=checkbox]')].some((e) => e.textContent?.includes('Spülmittel'));
      if (w.seen.at(-1) !== there) w.seen.push(there);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(soap).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as unknown as { seen: boolean[] }).seen)).toEqual([false, true]);
  await page.reload();
  await expect(soap).toBeVisible();
});

test('a double tap on the delete button does not tick the entry that moves up (decision 287)', async ({ page }) => {
  await addShoppingItems(page, ['2 Zwiebeln', '3 Karotten', '1 Lauch']);
  const first = page.getByRole('checkbox').first();
  const box = (await first.boundingBox())!;
  await swipeLeft(first);
  await page.waitForTimeout(300);
  const at = [box.x + box.width - 30, box.y + box.height / 2] as const;
  await page.mouse.click(...at);
  await expect(page.getByRole('checkbox')).toHaveCount(2, { timeout: 200 });
  await page.mouse.click(...at);
  await page.waitForTimeout(500);
  await expect(page.getByText('2 offen · 0 erledigt')).toBeVisible();
  // a later tap at the same place ticks as usual
  await page.mouse.click(...at);
  await expect(page.getByText('1 offen · 1 erledigt')).toBeVisible();
});

test('a double tap on the delete button is recognised while the phone is busy (decision 287)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'needs CDP to send taps while the page is blocked');
  await addShoppingItems(page, ['2 Zwiebeln', '3 Karotten', '1 Lauch']);
  const first = page.getByRole('checkbox').first();
  const box = (await first.boundingBox())!;
  await swipeLeft(first);
  await page.waitForTimeout(300);
  const cdp = await page.context().newCDPSession(page);
  const at = { x: box.x + box.width - 30, y: box.y + box.height / 2, button: 'left', clickCount: 1 } as const;
  // both halves are sent without waiting for the page, so they carry the time of the tap
  const tap = () =>
    Promise.all([cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at }), cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at })]);
  await tap();
  await expect(page.getByRole('checkbox')).toHaveCount(2, { timeout: 200 });
  // the page is blocked for 700 ms; the second tap comes early in that time and is handled only afterwards
  const busy = page.evaluate(() => {
    const end = performance.now() + 700;
    while (performance.now() < end);
  });
  await page.waitForTimeout(50);
  await tap();
  await busy;
  await page.waitForTimeout(300);
  await expect(page.getByText('2 offen · 0 erledigt')).toBeVisible();
});

test('an entry that is back in the database right after its deletion is shown again (decision 287)', async ({ page }) => {
  // stands for a sync or a queued tick that revives the record before the list has been read again
  await page.addInitScript(() => {
    const w = window as unknown as { revive?: boolean };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      const value = args[0] as { deleted?: boolean } | undefined;
      if (w.revive && value?.deleted) args[0] = { ...value, deleted: undefined };
      return put.apply(this, args);
    };
  });
  await addShoppingItems(page, ITEMS);
  await page.evaluate(() => ((window as unknown as { revive?: boolean }).revive = true));
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await swipeLeft(soap);
  await page.getByRole('listitem').filter({ has: soap }).getByRole('button', { name: 'Eintrag löschen' }).click();
  await expect(soap).toHaveCount(0, { timeout: 500 });
  await expect(soap).toBeVisible({ timeout: 4000 });
  await expect(page.getByText('4 offen · 0 erledigt')).toBeVisible();
});

test('deleted, undone and deleted again within a second, the entry stays away (decision 287)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { slowWrites?: boolean };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (w.slowWrites) {
        const end = performance.now() + 2500;
        const spin = () => {
          if (performance.now() < end) this.count().onsuccess = spin;
        };
        spin();
      }
      return put.apply(this, args);
    };
  });
  await addShoppingItems(page, ITEMS);
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await soap.press('Delete');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(soap).toBeVisible();
  await page.evaluate(() => ((window as unknown as { slowWrites?: boolean }).slowWrites = true));
  await soap.press('Delete');
  // the first deletion's time is over long before the second one is stored
  for (let i = 0; i < 15; i++) {
    await expect(soap).toHaveCount(0, { timeout: 50 });
    await page.waitForTimeout(100);
  }
});

test('phone check 90: sideways tap, swipe then tap another entry, double tap (decisions 232, 287)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const row = (name: RegExp) => page.getByRole('checkbox', { name });
  // 1. a tap with a small sideways movement
  const box = (await row(/Milch/).boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 110, box.y + 20, { steps: 3 });
  await page.mouse.up();
  await expect(row(/Milch/)).toHaveAttribute('aria-checked', 'true');
  // 2. swipe one entry, tap another right after
  await swipeLeft(row(/Zwiebeln/));
  await row(/Spülmittel/).click();
  await expect(row(/Spülmittel/)).toHaveAttribute('aria-checked', 'true');
  await expect(row(/Zwiebeln/)).toHaveAttribute('aria-checked', 'false');
  expect(await visibleLetters(row(/Zwiebeln/))).toContain('2 Zwie');
  // 3. a double tap ticks once
  await row(/Mehl/).dblclick();
  await expect(row(/Mehl/)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('1 offen · 3 erledigt')).toBeVisible();
});

test('compact rows are still at least 44 px high, also the "Erledigt" toggle (decision 234)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  for (const row of await page.getByRole('checkbox').all()) {
    const h = (await row.boundingBox())!.height;
    expect(h).toBeGreaterThanOrEqual(44);
    expect(h).toBeLessThan(56);
  }
  await expect(page.locator('main h2').first()).toHaveText(/^[A-ZÄÖÜ][a-zäöüß& ,]+ · 1$/);
  await page.getByRole('checkbox', { name: /Milch/ }).click();
  const toggle = page.getByRole('button', { name: 'Erledigte zeigen' });
  await expect(toggle).toBeVisible({ timeout: 5000 });
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

/** A touch long press as the phone sends it: pointer events only, no click afterwards. */
async function longPress(row: Locator) {
  const box = (await row.boundingBox())!;
  const ev = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  await row.dispatchEvent('pointerdown', ev);
  await row.page().waitForTimeout(650);
  await row.dispatchEvent('pointerup', ev);
}

test('the quantity stands in front of the entry in the same line (decision 243)', async ({ page }) => {
  await addShoppingItems(page, ['4 große Kartoffeln', '2–3 Eier', '500 g Mehl', 'Spülmittel']);
  await expect(page.getByRole('checkbox', { name: '4 große Kartoffeln' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '2–3 Eier' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '500 g Mehl' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Spülmittel' })).toBeVisible();
  // the potatoes are sorted under vegetables
  const veg = page.locator('section').filter({ has: page.getByRole('heading', { name: /Gemüse/ }) });
  await expect(veg.getByRole('checkbox', { name: '4 große Kartoffeln' })).toBeVisible();
});

test('a long press opens "Eintrag bearbeiten", and the next tap still ticks (decision 242)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  await longPress(page.getByRole('checkbox', { name: /Zwiebeln/ }));
  const sheet = page.getByRole('dialog', { name: 'Eintrag bearbeiten' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel('Menge')).toHaveValue('2');
  await expect(sheet.getByLabel(/^Name/)).toHaveValue('Zwiebeln');
  await sheet.getByLabel('Menge').fill('3');
  await sheet.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(sheet).toBeHidden();
  const onions = page.getByRole('checkbox', { name: '3 Zwiebeln' });
  await expect(onions).toBeVisible();
  await expect(onions).toHaveAttribute('aria-checked', 'false');
  await onions.click();
  await expect(onions).toHaveAttribute('aria-checked', 'true');
});

test('the name can change with the amount, and "Löschen" in the sheet can be undone (decision 242)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  await longPress(page.getByRole('checkbox', { name: /Spülmittel/ }));
  const sheet = page.getByRole('dialog', { name: 'Eintrag bearbeiten' });
  await sheet.getByLabel('Menge').fill('2');
  await sheet.getByLabel(/^Name/).fill('Flaschen Spülmittel');
  await sheet.getByLabel(/^Name/).press('Enter');
  await expect(page.getByRole('checkbox', { name: '2 Flaschen Spülmittel' })).toBeVisible();

  await longPress(page.getByRole('checkbox', { name: /Zwiebeln/ }));
  await sheet.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByText('„Zwiebeln“ entfernt')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('checkbox', { name: '2 Zwiebeln' })).toBeVisible();
});

test('an unreadable amount is not saved (decision 242)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  await longPress(page.getByRole('checkbox', { name: /Mehl/ }));
  const sheet = page.getByRole('dialog', { name: 'Eintrag bearbeiten' });
  await sheet.getByLabel('Menge').fill('etwas');
  await sheet.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(sheet.getByRole('alert')).toHaveText(/Menge ist nicht lesbar/);
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByRole('checkbox', { name: '200 g Mehl' })).toBeVisible();
});

test('shops as tabs: typed in a shop, moved by long press, deleted to "Ohne Laden" (decision 244)', async ({ page }) => {
  await addShoppingItems(page, ['Brot']);
  const tabs = page.getByRole('tablist', { name: 'Läden' });
  // without shops only "Alle" and "+"
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Läden' });
  for (const name of ['Laden A', 'Laden B']) {
    await sheet.getByLabel('Neuer Laden').fill(name);
    await sheet.getByRole('button', { name: 'Laden hinzufügen' }).click();
    await expect(sheet.getByRole('textbox', { name: 'Name des Ladens' }).last()).toHaveValue(name);
  }
  await page.keyboard.press('Escape');
  // shops added while the list is open stand at the end (decision 278)
  await expect(tabs.getByRole('tab')).toHaveText(['Alle1', 'Ohne Laden1', 'Laden A0', 'Laden B0']);

  // typed in the tab "Laden A": only there and under "Alle"
  await tabs.getByRole('tab', { name: /Laden A/ }).click();
  await expect(tabs.getByRole('tab', { name: /Laden A/ })).toHaveAttribute('aria-selected', 'true');
  const input = page.getByLabel('Artikel hinzufügen');
  await input.fill('Milch');
  await input.press('Enter');
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: /Milch/ })).toBeVisible();
  await tabs.getByRole('tab', { name: /Laden B/ }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await tabs.getByRole('tab', { name: /Ohne Laden/ }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: /Brot/ })).toBeVisible();
  await tabs.getByRole('tab', { name: /Alle/ }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /Milch/ })).toContainText('Laden A');

  // the phone remembers the tab
  await tabs.getByRole('tab', { name: /Laden A/ }).click();
  await expect(tabs.getByRole('tab', { name: /Laden A/ })).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(page.getByRole('tab', { name: /Laden A/ })).toHaveAttribute('aria-selected', 'true');

  // long press → "Laden B"
  await longPress(page.getByRole('checkbox', { name: /Milch/ }));
  const edit = page.getByRole('dialog', { name: 'Eintrag bearbeiten' });
  await expect(edit.getByRole('button', { name: 'Laden A' })).toHaveAttribute('aria-pressed', 'true');
  await edit.getByRole('button', { name: 'Laden B' }).click();
  await edit.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await tabs.getByRole('tab', { name: /Laden B/ }).click();
  await expect(page.getByRole('checkbox', { name: /Milch/ })).toBeVisible();

  // delete "Laden B": the entry goes to "Ohne Laden", the open tab falls back to "Alle"
  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  await sheet.getByRole('button', { name: '„Laden B“ löschen' }).click();
  const confirm = page.getByRole('dialog', { name: '„Laden B“ löschen?' });
  await expect(confirm).toContainText('1 Eintrag');
  await confirm.getByRole('button', { name: 'Löschen' }).click();
  await page.keyboard.press('Escape');
  await expect(tabs.getByRole('tab')).toHaveText(['Alle2', 'Laden A0', 'Ohne Laden2']);
  await expect(tabs.getByRole('tab', { name: /Alle/ })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: /Ohne Laden/ }).click();
  await expect(page.getByRole('checkbox', { name: /Milch/ })).toBeVisible();
});

test('lemon juice and zest from a recipe are bought as one organic lemon; "Wie im Rezept" shows them again (decision 253)', async ({ page }) => {
  await createRecipe(page, { title: 'Zitronenkuchen', ingredients: '2 EL Zitronensaft\n1 TL Zitronenschale', steps: 'Alles verrühren.' });
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Zutaten hinzufügen/ }).click();
  await expect(page.getByText(/auf die Einkaufsliste gesetzt/)).toBeVisible();
  await page.goto('./#/shopping');
  const lemon = page.getByRole('checkbox', { name: /1 Bio-Zitrone/ });
  await expect(lemon).toBeVisible();
  await expect(lemon).toContainText('für Schale, 2 EL Saft');
  await expect(lemon).toContainText('Aus: Zitronenkuchen');
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  // tick and bring back: still one row
  await lemon.click();
  await expect(page.getByText(/0 offen · 1 erledigt/)).toBeVisible();
  await page.waitForTimeout(400); // past the double-tap guard (decision 232)
  await lemon.click();
  await expect(page.getByText(/1 offen · 0 erledigt/)).toBeVisible();

  for (const name of ['Zitronensaft', 'Zitronenschale']) {
    await page.goto('./#/settings/catalog');
    await page.getByPlaceholder('Zutat suchen').fill(name);
    await page.locator('main li').getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Wie im Rezept' }).click();
    await sheet.getByRole('button', { name: 'Speichern' }).click();
    await expect(sheet).toBeHidden();
  }
  await page.goto('./#/shopping');
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /2 EL Zitronensaft/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /1 TL Zitronenschale/ })).toBeVisible();
});

test('"Eintrag bearbeiten" leads to the recipe of the entry, and back returns to the same tab (decision 257)', async ({ page }) => {
  await createRecipe(page, { title: 'Zwiebelkuchen', ingredients: '3 Zwiebeln\n200 g Mehl', steps: 'Alles backen.' });
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Zutat(en)? hinzufügen/ }).click();
  await expect(page.getByText(/auf die Einkaufsliste gesetzt/)).toBeVisible();
  await page.goto('./#/shopping');
  await expect(page.getByRole('checkbox', { name: /Zwiebeln/ })).toBeVisible();
  const input = page.getByLabel('Artikel hinzufügen');
  for (const x of ['Spülmittel', 'Brot']) {
    await input.fill(x);
    await input.press('Enter');
    await expect(page.getByRole('checkbox', { name: new RegExp(x) })).toBeVisible();
  }
  // a shop, so that there is a tab besides "Alle"
  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  const stores = page.getByRole('dialog', { name: 'Läden' });
  await stores.getByLabel('Neuer Laden').fill('Laden A');
  await stores.getByRole('button', { name: 'Laden hinzufügen' }).click();
  await page.keyboard.press('Escape');
  const tabs = page.getByRole('tablist', { name: 'Läden' });
  await tabs.getByRole('tab', { name: /Ohne Laden/ }).click();
  await expect(tabs.getByRole('tab', { name: /Ohne Laden/ })).toHaveAttribute('aria-selected', 'true');

  // a typed entry has no recipe section
  await longPress(page.getByRole('checkbox', { name: /Spülmittel/ }));
  const sheet = page.getByRole('dialog', { name: 'Eintrag bearbeiten' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: /Aus de[mn] Rezept/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  await longPress(page.getByRole('checkbox', { name: /Zwiebeln/ }));
  await expect(sheet.getByRole('heading', { name: 'Aus dem Rezept' })).toBeVisible();
  const link = sheet.getByRole('button', { name: 'Zwiebelkuchen' });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL(/#\/recipes\/[^/]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Zwiebelkuchen' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/shopping$/);
  await expect(tabs.getByRole('tab', { name: /Ohne Laden/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('dialog', { name: 'Eintrag bearbeiten' })).toBeHidden();
  await expect(page.getByRole('checkbox', { name: /Zwiebeln/ })).toBeVisible();
});

test('new entries stand on top of their group; a recipe adds its ingredients in its order (decision 256)', async ({ page }) => {
  const group = page.locator('main section').filter({ has: page.getByRole('heading', { name: /Gemüse/ }) });
  const names = () => group.getByRole('checkbox').allTextContents();
  await addShoppingItems(page, ['2 Zwiebeln', '1 Lauch', '2 Zucchini']);
  await expect.poll(names).toEqual(['2 Zucchini', '1 Lauch', '2 Zwiebeln']);

  await createRecipe(page, { title: 'Gemüsepfanne', ingredients: '3 Karotten\n1 Brokkoli\n2 Paprika', steps: 'Alles braten.' });
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Zutat(en)? hinzufügen/ }).click();
  await expect(page.getByText(/auf die Einkaufsliste gesetzt/)).toBeVisible();
  await page.goto('./#/shopping');
  await expect.poll(async () => (await names()).map((n) => n.replace(/Aus: .*/, '').trim())).toEqual([
    '3 Karotten',
    '1 Brokkoli',
    '2 Paprika',
    '2 Zucchini',
    '1 Lauch',
    '2 Zwiebeln',
  ]);
});

/** Adds shops through the sheet "Läden" and closes it. */
async function addStores(page: Page, names: string[]) {
  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Läden' });
  for (const name of names) {
    await sheet.getByLabel('Neuer Laden').fill(name);
    await sheet.getByRole('button', { name: 'Laden hinzufügen' }).click();
    await expect(sheet.getByRole('textbox', { name: 'Name des Ladens' }).last()).toHaveValue(name);
  }
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
}

/** Selects a tab and types entries there. */
async function typeInTab(page: Page, tab: RegExp, items: string[]) {
  const button = page.getByRole('tablist', { name: 'Läden' }).getByRole('tab', { name: tab });
  await button.click();
  await expect(button).toHaveAttribute('aria-selected', 'true');
  const input = page.getByLabel('Artikel hinzufügen');
  for (const x of items) {
    await input.fill(x);
    await input.press('Enter');
    await expect(page.getByRole('checkbox', { name: new RegExp(x) })).toBeVisible();
  }
}

/** Leaves the shopping list and opens it again through the bar at the bottom. */
async function reopenList(page: Page, whileAway?: () => Promise<void>) {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await nav.getByRole('link', { name: 'Plan' }).click();
  await expect(page).toHaveURL(/#\/plan/);
  await expect(page.getByLabel('Artikel hinzufügen')).toHaveCount(0);
  await whileAway?.();
  await nav.getByRole('link', { name: 'Einkauf' }).click();
  await expect(page.getByLabel('Artikel hinzufügen')).toBeVisible();
}

test('shops with the most open entries come first when the list opens; ticking keeps the places (decision 278)', async ({ page }) => {
  await page.goto('./#/shopping');
  await addStores(page, ['Laden A', 'Laden B', 'Laden C']);
  await typeInTab(page, /Laden C/, ['Milch', 'Brot']);
  await typeInTab(page, /Ohne Laden/, ['Reis']);
  const tabs = page.getByRole('tablist', { name: 'Läden' }).getByRole('tab');
  // nothing moves while the list is open
  await expect(tabs).toHaveText(['Alle3', 'Ohne Laden1', 'Laden A0', 'Laden B0', 'Laden C2']);
  await tabs.filter({ hasText: 'Alle' }).click();

  // every order that is ever in the page: "Alle" alone while loading, then the final one
  await reopenList(page, () =>
    page.evaluate(() => {
      const seen = new Set<string>();
      (window as unknown as { seenTabs: Set<string> }).seenTabs = seen;
      new MutationObserver(() => {
        const names = [...document.querySelectorAll('[id^="shop-tab-"]')].map((e) => e.firstElementChild?.textContent);
        if (names.length > 1) seen.add(names.join(','));
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }),
  );
  await expect(tabs).toHaveText(['Alle3', 'Laden C2', 'Ohne Laden1', 'Laden A0', 'Laden B0']);
  expect(await page.evaluate(() => [...(window as unknown as { seenTabs: Set<string> }).seenTabs])).toEqual([
    'Alle,Laden C,Ohne Laden,Laden A,Laden B',
  ]);

  // ticked down to 0 and moved to "Erledigt": still the same place
  await page.getByRole('checkbox', { name: /Milch/ }).click();
  await page.getByRole('checkbox', { name: /Brot/ }).click();
  await expect(page.getByRole('heading', { name: 'Erledigt (2)' })).toBeVisible({ timeout: 5000 });
  await expect(tabs).toHaveText(['Alle1', 'Laden C0', 'Ohne Laden1', 'Laden A0', 'Laden B0']);
  await reopenList(page);
  await expect(tabs).toHaveText(['Alle1', 'Ohne Laden1', 'Laden A0', 'Laden B0', 'Laden C0']);

  // sorting in the sheet counts for equal numbers, from the next opening on
  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Läden' });
  await sheet.getByRole('button', { name: '„Laden B“ nach vorn' }).click();
  await expect(sheet.getByRole('textbox', { name: 'Name des Ladens' }).first()).toHaveValue('Laden B');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(tabs).toHaveText(['Alle1', 'Ohne Laden1', 'Laden A0', 'Laden B0', 'Laden C0']);
  await reopenList(page);
  await expect(tabs).toHaveText(['Alle1', 'Ohne Laden1', 'Laden B0', 'Laden A0', 'Laden C0']);
});

test('"Rückgängig" puts a deleted shop back in its place among the tabs (decision 278)', async ({ page }) => {
  await page.goto('./#/shopping');
  await addStores(page, ['Laden A', 'Laden B', 'Laden C']);
  await typeInTab(page, /Laden B/, ['Milch', 'Brot']);
  await typeInTab(page, /Laden C/, ['Reis']);
  await reopenList(page);
  const tabs = page.getByRole('tablist', { name: 'Läden' }).getByRole('tab');
  await expect(tabs).toHaveText(['Alle3', 'Laden B2', 'Laden C1', 'Laden A0', 'Ohne Laden0']);

  await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Läden' });
  await sheet.getByRole('button', { name: '„Laden B“ löschen' }).click();
  await page.getByRole('dialog', { name: '„Laden B“ löschen?' }).getByRole('button', { name: 'Löschen' }).click();
  await expect(tabs).toHaveText(['Alle3', 'Laden C1', 'Laden A0', 'Ohne Laden2']);
  // the message stands in the open sheet, below "Laden hinzufügen", and can be tapped there
  const undo = sheet.getByRole('button', { name: 'Rückgängig' });
  await expect(undo).toBeInViewport({ ratio: 1 });
  const add = (await sheet.getByRole('button', { name: 'Laden hinzufügen' }).boundingBox())!;
  expect((await undo.boundingBox())!.y).toBeGreaterThanOrEqual(add.y + add.height);
  await undo.click();
  await expect(sheet.getByRole('button', { name: '„Laden B“ löschen' })).toBeVisible();
  await expect(tabs).toHaveText(['Alle3', 'Laden B2', 'Laden C1', 'Laden A0', 'Ohne Laden0']);

  // with the sheet closed the message is still there, above the navigation
  await sheet.getByRole('button', { name: '„Laden B“ löschen' }).click();
  await page.getByRole('dialog', { name: '„Laden B“ löschen?' }).getByRole('button', { name: 'Löschen' }).click();
  await expect(undo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(tabs).toHaveText(['Alle3', 'Laden B2', 'Laden C1', 'Laden A0', 'Ohne Laden0']);
});

test('the remembered tab stays selected and in view, wherever it stands (decision 278)', async ({ page }) => {
  await page.goto('./#/shopping');
  const names = ['Laden A', 'Laden B', 'Laden C', 'Laden D', 'Laden E', 'Laden F'];
  await addStores(page, names);
  await typeInTab(page, /Laden A/, ['Milch']);
  // "Laden F" has no entries, so it ends up far right
  const last = page.getByRole('tab', { name: /Laden F/ });
  await last.click();
  await expect(last).toHaveAttribute('aria-selected', 'true');
  const reopen = [() => reopenList(page), () => page.reload()];
  for (const open of reopen) {
    await open();
    await expect(page.getByRole('tab')).toHaveText(['Alle1', 'Laden A1', ...names.slice(1).map((n) => `${n}0`), 'Ohne Laden0']);
    await expect(last).toHaveAttribute('aria-selected', 'true');
    await expect(last).toBeInViewport({ ratio: 0.99 });
  }
});

for (const width of [360, 412]) {
  test(`font 200 %, ${width} px: "Rückgängig" in the sheet "Läden" is fully visible and nothing overflows (decision 278)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./#/shopping');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const name = 'Supermarkt Beispielstadt';
    await addStores(page, ['Laden A', name]);
    await page.getByRole('button', { name: 'Läden bearbeiten' }).click();
    const sheet = page.getByRole('dialog', { name: 'Läden', exact: true });
    await sheet.getByRole('button', { name: `„${name}“ löschen` }).click();
    await page.getByRole('dialog', { name: `„${name}“ löschen?` }).getByRole('button', { name: 'Löschen' }).click();
    const undo = sheet.getByRole('button', { name: 'Rückgängig' });
    await expect(undo).toBeInViewport({ ratio: 1 });
    const over = await sheet.evaluate((el) => [...el.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > window.innerWidth + 1).length);
    expect(over).toBe(0);
    await undo.click();
    await expect(sheet.getByRole('textbox', { name: 'Name des Ladens' })).toHaveCount(2);
  });
}
