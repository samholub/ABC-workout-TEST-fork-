// Smoke journeys for leftover drafts (BACKLOG rows 95 and 96).
'use strict';
var pw = require('@playwright/test');
var test = pw.test;
var expect = pw.expect;

test('a game plan opened and left with no logged set is not shown as open', async function ({ page }) {
  var dialogs = 0;
  page.on('dialog', function (d) { dialogs++; d.dismiss(); });
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();

  // Open A's game plan, then leave the app (cold reload) without lifting.
  await page.getByRole('button', { name: /^Session A/ }).last().click();
  await expect(page.getByRole('button', { name: /Start lifting/i })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Recommended')).toBeVisible();
  await expect(page.getByText(/ is still open$/)).toHaveCount(0);

  // Starting again asks nothing and opens a fresh game plan.
  var oldStart = await page.evaluate(function () { return JSON.parse(localStorage.getItem('wk-draft')).start; });
  await page.waitForTimeout(20);
  await page.getByRole('button', { name: /^Session A/ }).last().click();
  await expect(page.getByRole('button', { name: /Start lifting/i })).toBeVisible();
  expect(dialogs).toBe(0);
  var newStart = await page.evaluate(function () { return JSON.parse(localStorage.getItem('wk-draft')).start; });
  expect(newStart).toBeGreaterThan(oldStart);
});
