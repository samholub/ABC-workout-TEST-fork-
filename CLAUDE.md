# ABC Cycle Tracker — agent guide

## What this app is

A single-file React 18 PWA for tracking an A/B/C strength-training cycle. It
loads React from a CDN via UMD globals, uses `React.createElement` directly
(no JSX, no build step), and keeps every byte of user data in `localStorage`
(mirrored into IndexedDB as a backup) under the keys in `KEYS` — logs,
cycle state, last weights, video URLs, carry preference, rest duration, a
saved-session counter and an in-progress session draft. The script is
organised into numbered sections:
core setup and storage (1), theme tokens (2), session/exercise/progression
config (3), pure analytics — ghost sets from the previous session (4), pure
recommendation helpers — progression engine, suggested load, smart warmup,
fatigue trend, balance advisory (5), utilities (6), UI components (8), the
single `App` component with all screen renderers and the router (9), and the
error boundary plus mount (10). There is no section 7: the camera-PPG
heart-rate engine was removed and the sections after it kept their numbers,
so the list skips from 6 to 8. Screens flow home → game plan → workout →
complete, with history and settings reachable from home. The game plan is the
only screen between home and lifting: it carries the per-exercise loads, one
"Feel: Rough / OK / Good" row (readiness, stored in the old three-field shape
only once tapped), one expandable warm-up row with switch and skip, and the
Standard/Circuit toggle. There is no check-in screen, no warm-up screen and no
Time Available selector. Sections 4 and 5 are pure functions over a `logs`
array and are the only parts covered by unit tests.

**Log ordering is newest-first**: `logs[0]` is the most recent session.
Every helper that slices history (`getGhostSets`, `getProgression`,
`getFatigueTrend`, `getBalanceAdvisory`) assumes this. `getExHistory` is the
exception: it walks the array backwards and does **not** reverse the result,
so its points come back oldest-first — which is the order `ProgressChart`
plots them in. Read its last element for the most recent session, not index 0.

## The deployed files

- `index.html` — the entire application.
- `sw.js` — the service worker: cache-first for assets, and for navigations
  it opens the cached page at once while fetching the live one in the
  background (row 93); if `APP_VERSION` changed, the page reloads itself on
  Home with no workout open. A deploy therefore reaches the phone during the
  next open, once it is on Home.

Besides those two, `audio/` ships: one mp3 per spoken-cue clip (rows 51, 55).
`tools/phrases.js` lists every clip key and its words from the app's own data;
`tools/make-audio.py` records them with the Kokoro voice. When an exercise
name, set count, rep target, first form cue or rest option changes, re-run both
and commit the new clips; `tests/voice.spec.js` fails if any cue the app can
build has no clip. `manifest` and icons are inlined as data URIs in
`index.html`.

## `reference/`

History and rationale, not instructions or current state. A batch does not
read this folder.

## Deploy fact

`main` is production. GitHub Pages serves it, so **any commit pushed to `main`
is live on the user's phone within about a minute.** There is no staging step
and no build. Treat `main` as untouchable. `main` is branch-protected: it
changes only through a pull request. Every pull request gets its own Firebase
preview from `.github/workflows/preview.yml`, which comments the link on the
pull request; the preview expires after 7 days.

## Data-loss tokens

These identifiers read or destroy the user's only copy of their training
history. Any diff that touches one needs an explicit note in the pull request
body saying what changed and how to verify it on a phone:

- `S.set(KEYS.logs, ...)` — overwrites the entire log array.
- `clearDraft` — deletes the in-progress session draft.
- `clearAll` — wipes logs, state, weights and videos.
- `saveAndFinish` — the only path that writes a completed session.
- `readRestore` / `applyRestore` — reads a backup file and, once confirmed,
  replaces the history with it (the replaced history is kept in
  `wk-lg-prev`).
- `validateLogs` — silently drops log entries that fail its shape check.

**Storage is off-limits.** The `KEYS` localStorage keys, the IndexedDB mirror
(`WorkoutAppDB`) and the backup JSON shape (`logs` / `wk-lg`, read by
`readRestore`) do not change. A row that would change any of them is marked
`BLOCKED` with a one-line question.

## Batch rules

A batch is a cloud thread started when Sam says "Run the next batch". It works
up to 5 rows, runs the review, and opens one pull request.

1. **Never write to `main`.** Work on the branch the thread was given, cut
   from current `main`. Do not create, switch, merge or delete branches. If
   that branch already carries commits that are not on `main`, stop and say
   so: that is earlier work that needs merging or deleting first.
2. **One backlog row per commit.** Take the top `OPEN` row in `BACKLOG.md`,
   fix exactly that, and stop. No feature work, no drive-by refactors, no
   reformatting of untouched lines.
3. **`npm run check` must pass before committing.** It runs `gate` (syntax
   and encoding), `test` (unit fixtures) and `smoke` (Playwright). On a pass,
   commit as `W<n>: <short row title>`, then set the row `DONE` with the
   commit hash. On a failure: `git checkout -- .`, mark the row `BLOCKED`
   with the reason, commit only `BACKLOG.md`, and end the batch, since later
   rows may depend on it. Do not "fix" a failing check by weakening the test.
4. **Only these paths are writable in a batch**: `index.html`, `sw.js`,
   `BACKLOG.md`, `tests/`. Everything else is a harness file — `CLAUDE.md`,
   `package.json`, `firebase.json`, `.github/`, `.gitignore`,
   `.gitattributes` and the rest — and changes only in a thread where Sam
   asked for that change, as its own pull request. A batch never edits its
   own rules.
5. **Do not restructure `index.html` to make testing easier.** The test
   harness slices the inline script by its section-header comments
   (`// 4.`, `// 6.`); keep those headers intact and keep sections 4 and 5
   free of DOM and React references.
6. **Preserve newest-first log ordering** in anything that writes `KEYS.logs`.
7. When a change touches a data-loss token, say so in the commit body.
8. The spine — `nextCycleState`/`computeNextSession`, `getRec`/`getRecReason`, `getProgression`, `getFatigueTrend` and the debrief's Next and load advice — has fixtures in `tests/unit.test.js`; any change to them must keep or extend those fixtures.
9. **The Opus review.** After the last row, start a fresh reviewer subagent
   on Opus and give it only this file and `git diff main...HEAD`. For each
   row it writes: what Sam will see differently; the data-loss tokens the
   diff touches, or "none", and if any, what changed and what could go
   wrong; numbered phone steps from a cold open. Then anything that worries
   it and anything that belongs in `BACKLOG.md` and is not there. The review
   **fails the batch** if the diff changes any path outside rule 4's list;
   then there is no pull request.
10. **One pull request, one report.** If at least one row passed and the
    review did not fail, push and open a pull request against `main` with
    the review as its body, starting with a note if a row was `BLOCKED`,
    then a "Calls I made" list (each "I chose X because Y", or "none").
    Wait for the preview workflow's comment, then report once: the pull
    request link, the preview link, the phone steps, the "Calls I made"
    list and any `BLOCKED` question. If no row passed, open nothing and report the `BLOCKED`
    question.

## Decision block

When a row is ambiguous, work through these in order. They bind tighter than
anything the session prompt says.

1. **Ship the smallest change that fixes the row.** The row names a defect;
   the fix is the least code that makes that defect stop happening. A larger
   change that is also correct is still the wrong change.
2. **Do not refactor past the row's lines.** Touch the lines the row is
   about. Adjacent code that is ugly, duplicated, or wrong in some other
   way is a different row, not part of this one — leave it as it is. The
   review session already collects anything that belongs in `BACKLOG.md`
   and is not there yet. Renaming, reordering, extracting helpers and
   reformatting all count as refactoring.
3. **If the fix needs a choice the user would notice and `npm run check`
   cannot check, make the call and build it.** Pick what best fits the row
   and write it in the commit body as "I chose X because Y"; the pull
   request lists it under "Calls I made", and Sam answers with merge or
   "change X". Only bigger calls are not the batch's to make: dropping a
   feature, changing how training works, or touching his data. For those,
   mark the row `BLOCKED` and put one line in the Title column: the
   question, phrased so it can be answered yes/no or with a single value.
   Then stop.

A choice is user-noticeable when it changes what appears on screen, what is
stored, what is thrown away, or what the app does without asking — copy,
defaults, thresholds, ordering, how many items are shown, which of two
plausible behaviours a control gets. The gate checks syntax, the pure
analytics fixtures and one smoke journey; it has no opinion about any of
these.
