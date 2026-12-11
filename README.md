# SokeriPlate

**Remember the 4th hour of your meal.**

A local-first meal, bolus and delayed-rise journal for people with type 1 diabetes. Log a meal once,
add its 2-hour and 4-hour result, and the app turns repeated pairs into a personal pattern — "this
meal rises at hour three *for me*". No account, no server, no analytics.

[![Deploy to GitHub Pages](https://github.com/ErdalBirinci/SokeriPlate/actions/workflows/deploy.yml/badge.svg)](https://github.com/ErdalBirinci/SokeriPlate/actions/workflows/deploy.yml)
![No account](https://img.shields.io/badge/account-none-2f6f5e)
![Data stays local](https://img.shields.io/badge/data-stays%20on%20device-2f6f5e)
![Offline ready](https://img.shields.io/badge/PWA-offline%20ready-2f6f5e)

**[Open the live app →](https://erdalbirinci.github.io/SokeriPlate/)** · The landing page explains
the idea; `/app/` is the journal itself.

![SokeriPlate landing page](docs/screenshots/landing.jpg)

---

## The problem it solves

High-fat, high-protein meals often look fine at two hours and rise at three or four, after a
standard bolus has worn off. A single 2-hour reading cannot show that — the useful signal is the
**pair of labels for the same meal**.

Most logs and apps stop at the first reading, so the delayed rise is never recorded and the next
plate repeats the surprise. SokeriPlate is built around closing that loop:

- the journal **derives pending checks from the logs themselves** — nothing has to be scheduled;
- a **saved reminder opt-in** covers every log that is waiting, while a one-tap `.ics` file covers
  the closed-tab case;
- personal patterns are only claimed when there are **paired labels**, and the confidence is shown
  as `4/5 delayed · n=5`, never as a guessed score.

## Screens

### Journal — the daily loop

The dashboard answers three questions at once: what is waiting, what happened today, and what the
last week looked like. Pending checks carry the minutes/hours late, a quick label bar, and a
calendar button.

![Journal dashboard](docs/screenshots/journal.png)

### Analytics — patterns from your own pairs

The delayed-rise map places every 4-hour label on a 7-day × 4-hour grid. Ranking, time-of-day split,
bolus strategy and context cards appear only when there are enough paired labels to say anything.

![Analytics view](docs/screenshots/analytics.png)

### History — one place for every log

Search, filter by meal, range, label state and context, then relabel a row in one tap without
opening the full sheet. CSV export lives here too.

![History view](docs/screenshots/history.png)

### Reminders and settings

The check-in reminder is a **saved setting**, not a toast action: it survives a reload, and the
same switch appears in the log sheet and in Settings. Notifications need the journal tab to be
open; calendar files cover the rest.

![Check-in reminder settings](docs/screenshots/settings-reminders.png)

Everything else that touches your data — profile and target range, encrypted backups, app lock,
recovery points, CGM import and storage — lives on the same page.

![Settings page](docs/screenshots/settings.png)

### On a phone

The journal is installable as a PWA and keeps the same one-thumb layout at 390 px.

<img src="docs/screenshots/journal-mobile.png" alt="Journal on a 390 px phone viewport" width="320">

### Keeping the screenshots current

Every image above is generated, not hand-cropped. `npm run screenshots` starts Vite on
`127.0.0.1:5198`, opens a fresh Chromium context (no profile, no device data), loads the built-in
sample week and rewrites all seven files in `docs/screenshots/` with the names this README uses.
Run it whenever the UI changes and review the image diff before committing. It needs the Playwright
Chromium install (`npx playwright install chromium`).

## How the memory works

Everything below is computed on the device from your own logs. There is no model, no server and no
"AI" guess.

| Concept | Rule |
| --- | --- |
| **Pending check** | A log between 2 and 96 hours old with a missing 2-hour label, or a missing 4-hour label once 4 hours have passed. A snooze (`snoozedUntil`) hides it for an hour without touching the log. |
| **Delayed rise** | Both labels exist, the 2-hour is *not* red and the 4-hour is *not* green. That is the "looked fine, rose later" case. |
| **Latest result** | The 4-hour label wins over the 2-hour label when both exist. |
| **Risk score (0–100)** | `0.6 × delayed rate + 0.4 × out-of-range rate`, shrunk toward a macro-only estimate with weight `pairs / (pairs + 4)`, capped at 0.8. Early on the meal's macros dominate; your labels take over as pairs accumulate. |
| **Confidence** | 2–3 paired logs = low, 4–7 = medium, 8+ = high. Below two pairs the app says "no data" instead of inventing a pattern. |
| **Portion effect** | Shown only when there are at least two low-portion and two high-portion pairs to compare. |
| **Time, context, bolus type** | Described, never prescribed. Context cards require at least two paired labels; bolus strategies are compared as counts, not advice. |

The one macro-only number in the app is the **delayed-rise tendency** on the log sheet: carbs make
the rise possible, fat and protein make it late (`clamp(carbs/60) × clamp((fat + 0.6 × protein)/40)`,
both clamped to 0–1.15). It is a prior for meals you have never logged, and it is labelled as such.

## Features

### Journal and labels

- Meal library with macros per portion, categories, notes and saved portion presets.
- Import a SokeriMenu estimate: the carbohydrate range and its confidence stay in the meal notes, and the stored single value is labelled as the midpoint of that range.
- Log sheet: meal, time, portion, bolus (standard / extended / dual wave), pre-bolus minutes,
  context tags, free-text notes.
- Traffic-light labels (`green` / `yellow` / `red`) plus optional glucose readings; readings are
  stored in mg/dL and displayed in mg/dL or mmol/L.
- Suggested labels from your target range; you can always override them.
- Duplicate detection within a 45-minute window, quick labels in Today and History, and one-tap
  undo for deletes.

### Check-in reminders

- **Saved opt-in** in Settings and in the log sheet; the choice is stored with the journal settings
  and survives a reload. Turning it on asks for the browser notification permission once.
- A local notification fires for each unlabeled check while the journal tab is open, at most once
  per log and check hour (deduplicated in local storage).
- **Closed tab?** Every pending row and the "next check in" strip can download a `.ics` file with a
  5-minute alarm that links back to the exact log (`/app/?entry=…`).
- Snoozing pauses the reminder for an hour; the log stays in the journal.

> Browser notifications cannot be delivered by a closed tab: there is no push service and no
> account. That limit is deliberate and is why the calendar export exists.

### CGM label import

A wizard for **labels**, not a live CGM graph. It reads Nightscout JSON, Libre/Dexcom CSV exports or
a generic CSV, auto-detects delimiter, header and time format, guesses the vendor from the columns,
lets you map the time and value columns, and previews duplicates and the exact labels that will
change before anything is written. Matching is an estimate; the summary screen is the review step.

### Backups and recovery

| Tool | What it does |
| --- | --- |
| **Encrypted backup** | JSON encrypted with AES-GCM 256. The key comes from PBKDF2-SHA-256 with 310,000 iterations and a random salt; the password is never stored. Old 150k-iteration files remain readable. |
| **Plain JSON** | For moving between your own browsers. Includes an FNV checksum for accidental corruption, not a signature. |
| **Save to a folder** | Uses the File System Access API where available, otherwise falls back to a download. |
| **Restore preview** | Shows new / changed / same / removed counts before merging or replacing. |
| **Recovery points** | One automatic snapshot per day (last seven kept) plus a safety snapshot before every restore, import or wipe. Restorable from Settings. |

### Privacy screen and display

- **App lock**: a passcode (PBKDF2, 150k iterations) hides the journal after a reload; an optional
  auto-lock covers a hidden tab or ten idle minutes. It is a screen lock, not disk encryption.
- **Hide labels while browsing**: blurs 2/4-hour labels and readings in Journal and History until a
  log is opened.
- Nothing is uploaded; the Content-Security-Policy in `index.html` blocks external scripts, frames
  and objects.

### Clinical summary

A printable summary of the last 30, 90 or 365 days — meal patterns, paired labels, delayed rises,
bolus strategies — for a conversation with a diabetes team. "Print / PDF" uses the browser's print
dialog; if popups are blocked, it downloads the same report as an HTML file.

### Offline PWA

The service worker (`sokeriplate-shell-<build hash>`) caches the app shell, the hashed JS/CSS it
finds in `index.html` and the fonts referenced by the CSS. The cache name is stamped by the Vite
build from a hash of `dist/`, so a new build always lands in a new cache. Navigations are network-first with a cached shell
fallback; assets are cache-first with a background refresh.

## Architecture

```mermaid
flowchart LR
  L["/ landing page<br/>66 kB gzip"] -->|lazy import| A["AppRoute chunk<br/>47 kB gzip"]
  A --> W[AppWorkspace]
  W --> V[Journal · History · Meals · Analytics · Settings]
  W --> S[(AppProvider<br/>state + IndexedDB)]
  S --> DB[(meals · entries · settings · snapshots)]
  W --> R[reminders.ts]
  R --> N[Notification API / .ics]
  V --> SW[Service worker shell · build hash]
```

| Layer | Choice |
| --- | --- |
| UI | React 18 + TypeScript, hand-written CSS (no UI framework) |
| Build | Vite 5 with the `/SokeriPlate/` base path for project Pages |
| Storage | IndexedDB via a small typed wrapper, no ORM |
| State | One `AppProvider` with IndexedDB as the source of truth |
| Shell | Service worker + web manifest, installable on desktop and mobile |
| Tests | Vitest for pure logic, Playwright for browser behaviour |

The landing page and the journal are separate bundles: opening `/` does not download the journal,
its state layer or the database code. Only visiting `/app/` loads the `AppRoute` chunk.

## Data model

Everything lives in the `sokeriplate` IndexedDB database, one store per concern:

| Store | Contents |
| --- | --- |
| `meals` | Meal library: macros per portion, category, emoji, notes, optional portion variants |
| `entries` | Logs: meal snapshot (id + name), eaten time, portion, carbs, bolus + kind, extended %, 2h/4h labels and readings, pre-bolus minutes, context tags, notes, `snoozedUntil` |
| `settings` | Single `app` record: name, unit, target range, onboarding, reminder opt-in, schema version |
| `snapshots` | Recovery points: one `latest` safety copy plus up to seven daily automatic copies |

Labels are stored as `green | yellow | red`; readings are always mg/dL and converted for display.
Backups keep the same shape, are schema-validated on import, and older formats are migrated before
they reach storage.

## Privacy and safety posture

- **No network calls at runtime.** The app works with the tab offline; fonts and icons are local.
- **Data leaves only through a file you download** — plain JSON, or an encrypted backup whose
  password never touches storage.
- **No accounts, no telemetry, no third-party scripts.** The CSP blocks external code.
- **Recovery points** exist because a cleared browser or a bad import is otherwise unrecoverable.
- **Not a medical device.** The app records what happened and never suggests a dose, a bolus
  calculation or a treatment decision. Make treatment decisions with your diabetes team; in an
  emergency, contact local emergency services.

## Local development

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm test             # Vitest, 15 files
npm run test:e2e     # Playwright, starts its own dev server on :5199
npm run build        # tsc --noEmit + vite build into dist/
npm run preview      # serve dist at /SokeriPlate/ on :4173
npm run screenshots  # regenerate the README images (Vite on :5198)
```

Requirements: Node 20.19+ or 22.12+ (Vite 8's floor) and a Chromium install for Playwright (`npx playwright install chromium`).

## Testing

| Suite | What it covers |
| --- | --- |
| `npm test` | 67 unit tests: delayed-rise rules, risk/confidence maths, reminders, calendar files, backup validation and migration, AES-GCM backups, snapshot ring, app lock, CGM parsing, CSV export |
| `npm run test:e2e` | 22 browser tests (20 run, 2 intentionally skipped): onboarding, logging, quick labels, filters, app lock, recovery points, reminder dispatch and persistence, plus landing-page layout at 390 / 1024 / 1440 px |

The landing page is pinned at three reference widths: no horizontal overflow, the hero phrase stays
on one line, curve labels stay legible and the marquee fades under its label.

The reminder test records the real `Notification` constructor call (and
`ServiceWorkerRegistration.showNotification` when a worker is active), then asserts the title and
body of the dispatch and that the choice survives a reload. Headless Chromium reports
`Notification.permission` as `denied` even after `grantPermissions` (Chromium issue 40674256), so
the test presents the granted state; running the same flow headed shows `granted` and the same
dispatch.

## Deploy

Pushing to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. `npm ci`, unit tests, `playwright install --with-deps chromium`, browser tests;
2. `npm run build` with the `/SokeriPlate/` base path;
3. `dist/index.html` is copied to `dist/app/index.html` and `dist/404.html` so deep links resolve;
4. the artifact is published to GitHub Pages.

## Limits and non-goals

- **Single device, no sync.** Moving data means an encrypted backup, not an account.
- **No live CGM.** The app imports labels from CGM exports; it does not stream sensor data.
- **Reminders are local.** They fire only while the journal tab is open, and the browser can block
  them; the calendar export is the closed-tab path.
- **No dose advice.** Scores and tendencies describe past logs; they are not a dosing calculator.
- **Not a regulated medical device.** It is a personal memory aid.

---

<sub>Built with React, TypeScript and a lot of 4-hour labels. Screenshots show the built-in sample
week, not a real person's data.</sub>

## License

MIT — see [LICENSE](LICENSE).
