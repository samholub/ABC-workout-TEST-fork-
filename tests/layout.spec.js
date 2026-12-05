// Layout checks for the iPhone bottom edge (BACKLOG rows 104 and 105).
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

test('a short home-screen viewport drops the bottom inset and colours the band under a sheet', async function ({ page }) {
  // iPhone 16 Pro (874pt screen) on iOS 26+: the viewport is short by the status bar twice over.
  await page.addInitScript(function () {
    Object.defineProperty(navigator, 'standalone', { get: function () { return true; } });
    Object.defineProperty(screen, 'height', { get: function () { return 874; } });
  });
  await page.setViewportSize({ width: 402, height: 750 });
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();
  expect(await page.evaluate(function () { return document.documentElement.classList.contains('vp-short'); })).toBe(true);
  var foot = await page.evaluate(function () { return getComputedStyle(document.querySelector('.foot')).paddingBottom; });
  expect(foot).toBe('8px');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Rest between sets')).toBeVisible();
  var bg = await page.evaluate(function () { return getComputedStyle(document.documentElement).backgroundColor; });
  expect(bg).toBe('rgb(29, 33, 37)');

  // A normal viewport (status bar only) keeps the inset.
  await page.setViewportSize({ width: 402, height: 812 });
  await expect.poll(function () { return page.evaluate(function () { return document.documentElement.classList.contains('vp-short'); }); }).toBe(false);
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
