# SokeriPlate

A local-first meal, bolus and delayed-rise memory journal for people with type 1 diabetes.
Log a meal once, record its 2-hour and 4-hour result, and the app turns repeated results into
personal patterns ("this meal rises at hour three for me").

Live: <https://erdalbirinci.github.io/SokeriPlate/> · no account, no server, no analytics.

## Why it works this way

High-fat, high-protein meals often look fine at two hours and rise at three or four, after a
standard bolus has worn off. The useful signal is the *pair* of labels for the *same* meal, so
the whole product is built around collecting them:

- the journal derives **pending checks** from the logs themselves, so nothing has to be scheduled;
- a **check-in reminder** (a saved opt-in: browser notification while the app is open, or a `.ics`
  file for a closed tab) covers every log that is waiting;
- confidence is shown as `4/5 delayed · n=5`, never as a guessed score.

## Stack

React 18 + TypeScript + Vite, hand-written CSS, IndexedDB for storage, a service worker for the
offline shell, Vitest for unit tests and Playwright for browser tests. No runtime dependencies
beyond React and two self-hosted variable fonts.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # Playwright, starts its own dev server on :5199
npm run build      # tsc --noEmit + vite build into dist/
```

## Data model

Everything lives in IndexedDB (`sokeriplate`), one store per concern:

| Store | Contents |
| --- | --- |
| `meals` | Meal library: macros per portion, category, notes, optional variants |
| `entries` | Logs: meal snapshot, eaten time, bolus (standard / extended / dual), 2h and 4h labels + readings, context tags, `snoozedUntil` |
| `settings` | Single `app` record: name, unit, target range, onboarding, reminder opt-in, schema version |
| `snapshots` | Recovery points: one `latest` safety copy plus up to seven daily automatic copies |

Labels are stored as `green | yellow | red`; readings are always stored in mg/dL and converted for
display. `entries.snoozedUntil` pauses a reminder without touching the log.

## Privacy and safety posture

- No network calls at runtime; the app works with the tab offline. The CSP in `index.html` blocks
  external scripts, frames and objects.
- Data leaves the device only through a file the user downloads: plain JSON, or an AES-GCM
  encrypted backup with a passphrase. Backups carry a checksum, not a signature.
- The app lock is a privacy screen (passcode-derived key in local storage), not disk encryption.
- Recovery points exist because a cleared browser or a bad import is otherwise unrecoverable.
- Nothing here is a medical device: the app records what happened and never suggests a dose.

## Landing page

`/` is the marketing page and `/app/` is the product. They are separate chunks: the landing page
does not download the journal. The three reference widths (390, 1024, 1440) are pinned by
`e2e/landing.e2e.ts`, which checks overflow, the hero highlight, curve label legibility and the
marquee fade.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: unit tests, Playwright, build, then GitHub
Pages. The build uses the `/SokeriPlate/` base path and copies `index.html` to `app/index.html`
and `404.html` so deep links resolve.
