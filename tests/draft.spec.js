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

test('a session left unsaved yesterday is saved on the next open', async function ({ page }) {
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();

  // A draft of Session A started yesterday at 18:00, last saved at 18:40,
  // with two sets logged (one rated 8, one rated 9) and one open.
  var startTs = await page.evaluate(function () {
    var d = new Date(); d.setDate(d.getDate() - 1); d.setHours(18, 0, 0, 0);
    var s = d.getTime();
    var row = function (c, rpe) { return { weight: 30, reps: 10, rpe: rpe, completed: c, touched: c }; };
    localStorage.setItem('wk-draft', JSON.stringify({
      session: 'A', start: s, ts: s + 40 * 60000, readiness: null, warmup: null,
      notes: { notes: '' }, sessionRPE: 0, activeEx: 'bss-a', circuitMode: false,
      exData: { 'bss-a': [row(true, 8), row(true, 9), row(false, '')] }
    }));
    return s;
  });
  await page.reload();
  await expect(page.getByText('Recommended')).toBeVisible();
  await expect(page.getByText(/ is still open$/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Recommended/ })).toContainText('Session B');
  // Row 113: that open says so once, naming the session and its day.
  var day = await page.evaluate(function (t) { return new Date(t).toLocaleDateString([], { weekday: 'short' }); }, startTs);
  await expect(page.getByText('Saved your unfinished Session A from ' + day + '.')).toBeVisible();

  var stored = await page.evaluate(function () {
    return { logs: JSON.parse(localStorage.getItem('wk-lg')), draft: localStorage.getItem('wk-draft') };
  });
  expect(stored.draft).toBeNull();
  expect(stored.logs.length).toBe(1);
  var log = stored.logs[0];
  expect(log.session).toBe('A');
  expect(new Date(log.date).getTime()).toBe(startTs);
  expect(log.duration).toBe(40);
  expect(log.sessionRPE).toBe(9);
  expect(log.exercises[0].sets.length).toBe(2);

  await page.reload();
  await expect(page.getByText('Recommended')).toBeVisible();
  await expect(page.getByText(/^Saved your unfinished/)).toHaveCount(0);
});

test('a session left open today is still offered to resume', async function ({ page }) {
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();
  await page.evaluate(function () {
    var s = Date.now() - 5 * 60000;
    localStorage.setItem('wk-draft', JSON.stringify({
      session: 'A', start: s, ts: Date.now(), readiness: null, warmup: null,
      notes: { notes: '' }, sessionRPE: 0, activeEx: 'bss-a', circuitMode: false,
      exData: { 'bss-a': [{ weight: 30, reps: 10, rpe: 8, completed: true, touched: true }] }
    }));
  });
  await page.reload();
  await expect(page.getByText(/ is still open$/)).toBeVisible();
  expect(await page.evaluate(function () { return (JSON.parse(localStorage.getItem('wk-lg')) || []).length; })).toBe(0);
});

test('a session run past midnight stays open until 3 hours after its last save', async function ({ page }) {
  await page.goto('/index.html');
  await expect(page.getByText('Recommended')).toBeVisible();
  // Row 114: started yesterday, last saved 20 minutes ago.
  var put = function (agoMin) {
    return page.evaluate(function (ago) {
      var y = new Date(); y.setDate(y.getDate() - 1); y.setHours(12, 0, 0, 0);
      localStorage.setItem('wk-draft', JSON.stringify({
        session: 'A', start: y.getTime(), ts: Date.now() - ago * 60000, readiness: null, warmup: null,
        notes: { notes: '' }, sessionRPE: 0, activeEx: 'bss-a', circuitMode: false,
        exData: { 'bss-a': [{ weight: 30, reps: 10, rpe: 8, completed: true, touched: true }] }
      }));
    }, agoMin);
  };
  await put(20);
  await page.reload();
  await expect(page.getByText(/ is still open$/)).toBeVisible();
  expect(await page.evaluate(function () { return (JSON.parse(localStorage.getItem('wk-lg')) || []).length; })).toBe(0);

  // Three hours after the last save it is saved on the next open.
  await put(181);
  await page.reload();
  await expect(page.getByText('Recommended')).toBeVisible();
  await expect(page.getByText(/ is still open$/)).toHaveCount(0);
  expect(await page.evaluate(function () { return (JSON.parse(localStorage.getItem('wk-lg')) || []).length; })).toBe(1);
});
