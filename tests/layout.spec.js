// Layout checks for the iPhone bottom edge (BACKLOG rows 104 and 106) and corners (103).
'use strict';
var pw = require('@playwright/test');
var test = pw.test;
var expect = pw.expect;

test('the workout bottom bar is solid behind the "Tap anywhere" hint', async function ({ page }) {
  await page.setViewportSize({ width: 402, height: 750 });
  await page.goto('/index.html');
  await page.getByRole('button', { name: /^Session A/ }).last().click();
  await page.getByRole('button', { name: /Start lifting/i }).click();
  var hint = page.getByText('Tap anywhere to log set 1 of 3');
  await expect(hint).toBeVisible();
  var bg = await hint.evaluate(function (el) { return getComputedStyle(el.closest('.foot')).backgroundImage; });
  // Opaque page colour from just above the hint to the bottom (row 104).
  expect(bg).toContain('rgb(20, 23, 26) calc(100% - 18px)');
});

test('cards, sheets and buttons ask for continuous corners (row 103)', async function ({ page }) {
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();
  var shape = await page.evaluate(function () {
    if (!CSS.supports('corner-shape', 'squircle')) return 'unsupported';
    return getComputedStyle(document.querySelector('.glass')).getPropertyValue('corner-shape');
  });
  expect(['squircle', 'superellipse(2)', 'unsupported']).toContain(shape);
});

test('the page scrolls as a whole, with the top row and bottom bar staying put (row 106)', async function ({ page }) {
  await page.setViewportSize({ width: 402, height: 750 });
  await page.goto('/index.html');
  await page.getByRole('button', { name: /^Session A/ }).last().click();
  await page.getByRole('button', { name: /Start lifting/i }).click();
  await expect(page.getByText('0/9 sets', { exact: true })).toBeVisible();
  var m = await page.evaluate(function () {
    window.scrollTo(0, document.documentElement.scrollHeight);
    var foot = document.querySelector('.foot').getBoundingClientRect();
    var head = document.querySelector('[aria-label="Leave session"]').getBoundingClientRect();
    return { scrolled: window.scrollY, footBottom: foot.bottom, vh: window.innerHeight, headTop: head.top };
  });
  expect(m.scrolled).toBeGreaterThan(0);
  expect(Math.round(m.footBottom)).toBe(m.vh);
  expect(m.headTop).toBeGreaterThanOrEqual(0);
  expect(m.headTop).toBeLessThan(80);
  // A new screen opens at its top.
  await page.getByRole('button', { name: /Finish session early/ }).click();
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBe(0);
});

test('the rest card pins below the top row, and Back to session keeps the place (row 106)', async function ({ page }) {
  await page.setViewportSize({ width: 402, height: 750 });
  await page.goto('/index.html');
  await page.getByRole('button', { name: /^Session A/ }).last().click();
  await page.getByRole('button', { name: /Start lifting/i }).click();
  await page.getByRole('button', { name: '8', exact: true }).first().click();
  await expect(page.getByText('1/9 sets', { exact: true })).toBeVisible();
  await page.evaluate(function () { window.scrollTo(0, 300); });
  await page.waitForTimeout(300);
  var pos = await page.evaluate(function () {
    var head = document.querySelector('[aria-label="Leave session"]');
    while (head && getComputedStyle(head).position !== 'sticky') head = head.parentElement;
    var card = Array.prototype.filter.call(document.querySelectorAll('*'), function (el) { var cs = getComputedStyle(el); return cs.position === 'sticky' && cs.zIndex === '50'; })[0];
    return { headBottom: head.getBoundingClientRect().bottom, cardTop: card.getBoundingClientRect().top, y: window.scrollY };
  });
  expect(pos.cardTop).toBeGreaterThanOrEqual(pos.headBottom - 1);
  await page.getByRole('button', { name: /Finish session early/ }).click();
  await page.getByRole('button', { name: /Back to session/ }).click();
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBe(pos.y);
});


test('Settings slides up to open, as in the ELIM app, and closes with the shared motion (rows 117, 120)', async function ({ page }) {
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Settings' }).click();
  var panel = page.locator('.sheet-in');
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(function (el) { return getComputedStyle(el).animationName; })).toBe('sheet-in');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.panel-out')).toHaveCount(1);
  await expect(panel).toHaveCount(0);
});

test('a closing overlay takes no taps (row 118)', async function ({ page }) {
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  var closing = page.locator('.panel-out');
  await expect(closing).toHaveCount(1);
  expect(await closing.evaluate(function (el) { return getComputedStyle(el).pointerEvents; })).toBe('none');
});
