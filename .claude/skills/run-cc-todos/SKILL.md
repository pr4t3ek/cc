---
name: run-cc-todos
description: Build, run, screenshot, and drive the cc todo list app. Use when asked to start cc, run the todo app, take a screenshot of the UI, test the todo list, or interact with index.html.
---

Single-file vanilla HTML/JS todo app in `index.html`. There is no build,
no dev server, no package manifest — Chromium loads the file directly
over `file://`. Drive it with `.claude/skills/run-cc-todos/driver.mjs`,
which uses globally-installed Playwright against the prebuilt Chromium
at `/opt/pw-browsers/chromium-1194/`.

All paths below are relative to the repo root.

## Prerequisites

Already present in this container — no install needed:

- `node` at `/opt/node22/bin/node`
- Playwright at `/opt/node22/lib/node_modules/playwright`
- Chromium at `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`

If reproducing elsewhere on Ubuntu:

```bash
sudo npm install -g playwright
sudo npx playwright install --with-deps chromium
```

## Run (agent path)

Full smoke (loads page, adds items, toggles done, filters, flips theme,
removes an item, dumps state):

```bash
node .claude/skills/run-cc-todos/driver.mjs
```

Screenshots land in `/tmp/cc-shots/` (`01-empty.png` …
`08-after-remove.png`). The driver exits non-zero if any page error
fired.

Individual steps — pass commands as args, each takes its declared
arity of arguments. The page is loaded once, then each command runs
in order:

```bash
node .claude/skills/run-cc-todos/driver.mjs add "buy milk" theme shot dark dump
```

| command | args | what it does |
|---|---|---|
| `add <text>` | 1 | type text + click Add |
| `toggle <text>` | 1 | click checkbox on the matching item |
| `remove <text>` | 1 | hover + click × on the matching item |
| `filter <name>` | 1 | click `all` / `active` / `done` |
| `theme` | 0 | click the sun/moon button (waits 250ms for CSS transition) |
| `shot <name>` | 1 | screenshot to `/tmp/cc-shots/<name>.png` |
| `dump` | 0 | print `{items, count, theme}` as JSON |

The viewport is fixed at 700×800.

## Run (human path)

```bash
xdg-open index.html   # opens in your default browser
```

Useless headless.

## Test

No test suite exists. The smoke driver is the test. A clean run prints
8 screenshot paths, the final state dump, and `OK`.

## Gotchas

- **CSS transition swallows the theme screenshot.** `body, .app, button,
  input` have a `0.2s` transition on background/color/border. A
  screenshot taken immediately after clicking `#theme-toggle` captures
  mid-fade (or the previous frame). The `theme()` helper sleeps 250ms
  for this reason — if you call `page.click("#theme-toggle")` directly,
  add the wait yourself.
- **`file://` works fine; no server needed.** The app uses
  `localStorage` (allowed on `file://` in Chromium with no extra
  flags) and ships all JS/CSS inline. Don't waste time spinning up
  `python3 -m http.server`.
- **`localStorage` persists across `newContext()` calls in the same
  browser only if you reuse the context.** The driver creates a fresh
  context per run, so each invocation starts empty. That's intentional
  — tests shouldn't depend on prior runs.
- **Item-targeting is by text.** `toggle("buy milk")` matches via
  Playwright's `hasText`. Two items with the same text will break it.
  For the smoke that's fine; for new tests, use distinct strings.

## Troubleshooting

- **`Cannot find module 'playwright'`**: the driver imports from the
  absolute path `/opt/node22/lib/node_modules/playwright/index.mjs`.
  If your `node` install is elsewhere, edit that import or symlink the
  module into a path `node` resolves.
- **`browserType.launch: Executable doesn't exist at …`**: the prebuilt
  Chromium path is hardcoded. Update `executablePath` in `driver.mjs`,
  or set `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` and drop the
  override.
- **Screenshot shows mid-fade colors** after a `theme` step: you bypassed
  the helper. Sleep 250ms after the click.
