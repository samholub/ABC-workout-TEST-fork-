// Smoke journey (BACKLOG row 98): when the balance advisory fires, Home's
// Recommended card names that session itself and there is no separate line.
'use strict';
var pw = require('@playwright/test');
var test = pw.test;
var expect = pw.expect;

test('a neglected session becomes the recommendation, with the reason on the card', async function ({ page }) {
  // Six sessions alternating A and B (newest A): the cycle says B, and C is missing.
  await page.addInitScript(function () {
    if (localStorage.getItem('wk-lg')) return;
    var logs = [];
    for (var i = 0; i < 6; i++) {
      var d = new Date(); d.setDate(d.getDate() - 1 - i); d.setHours(18, 0, 0, 0);
      logs.push({ date: d.toISOString(), session: i % 2 === 0 ? 'A' : 'B', duration: 20, exercises: [] });
    }
    localStorage.setItem('wk-lg', JSON.stringify(logs));
  });
  await page.goto('/index.html');
  var card = page.getByRole('button', { name: /Recommended/ });
  await expect(card).toContainText('Session C');
  await expect(card).toContainText('No C session in your last 6 sessions');
  await expect(page.getByText(/Worth doing/)).toHaveCount(0);
  await card.click();
  await expect(page.getByRole('button', { name: /Start lifting/i })).toBeVisible();
  var draft = await page.evaluate(function () { return JSON.parse(localStorage.getItem('wk-draft')).session; });
  expect(draft).toBe('C');
});

test('after 4 or more days off, Home says Welcome back instead of counting the gap (row 108)', async function ({ page }) {
  await page.addInitScript(function () {
    if (localStorage.getItem('wk-lg')) return;
    var d = new Date(); d.setDate(d.getDate() - 5); d.setHours(18, 0, 0, 0);
    localStorage.setItem('wk-lg', JSON.stringify([{ date: d.toISOString(), session: 'A', duration: 20, exercises: [] }]));
  });
  await page.goto('/index.html');
  await expect(page.getByText('Welcome back.', { exact: true })).toBeVisible();
  await expect(page.getByText(/days ago/)).toHaveCount(0);
});
