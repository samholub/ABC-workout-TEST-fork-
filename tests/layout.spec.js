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
