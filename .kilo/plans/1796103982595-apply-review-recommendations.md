# Port 80s Control Panel + futterman.js — Updated Plan (post-review)

## Objective & Scope

Adopt the 80s control-panel UI into `popup.html` and run the extension on a
pinned, locally-bundled `futterman.js` (3.5.1) instead of `gremlins.js` 2.2.0.
All 9 species, 3 mogwais and 3 strategies are selectable and actually run.

This revision applies the code-review recommendations. Tasks 1–10 were already
implemented in a prior session; the **remaining work is the delta** in
"Remaining Work (delta)" below. The updated task specs (4, 6, 9, 11, plus new
12–14 and Risks) are the source of truth.

Out of scope: new permissions, remote code, bookmarklet drag/drop.

## Current State (implemented)

- Branch `port-80s-and-futterman-js-style`; `AGENTS.md` at root.
- `futterman.js` `3.5.1` pinned; `gremlins.js` removed from `package.json`/lock/`node_modules`.
- `prebuild.js` + `webpack.common.js` copy/alias futterman; assets/fonts copied.
- `content-index.js` uses `futterman.createHorde(buildConfig(config))`, timeout-only duration.
- `popup.html`/`popup.js`/`popup.css` 80s UI; `collectConfig()` sends `config`.
- `manifest.json` `content_scripts` = `["futterman.min.js","content.bundle.js"]`.
- Tests green (48), coverage 96.25% stmts / 92.47% branch; `build:dev`/`build:prod` succeed.

## Updated Task Specifications

### Task 4 — `src/content/content-index.js` (spec corrected)
`buildConfig(config)` MUST use the behavior-preserving rule (NOT the earlier
literal "always set arrays" version):
- `species` key is set **only when** the mapped, filtered array is non-empty;
  otherwise the key is omitted so futterman falls back to its default (all species).
- `mogwais` key is set **only when** the mapped, filtered array is non-empty;
  otherwise omitted (futterman default = all mogwais).
- `strategies` defaults to `['distribution']` when none are requested; each
  strategy factory is called with `{ delay: 100 }`; empty result falls back to
  `[futterman.strategies.distribution({ delay: 100 })]`.
- **Required note (must appear in code comment):** omitting empty groups is
  required to keep the config-less context-menu launch working — `background-index.js`
  sends `{ command:'startGremlins', attackDuration:15 }` with no `config`, and an
  explicit empty `species: []` would produce an empty, no-op horde.
- Remove all `timeLimit` logic; duration enforced only by `attackTimeout` + `horde.stop()`.
- Message listener reads `message.config` for start/configure. Exports unchanged.

### Task 6 — Assets (dead assets resolved: REMOVE)
- **Remove** `src/popup/assets/mohawk.svg` and `src/popup/assets/stripe_gremlins_rendercentral.webp`
  (unreferenced; ~155 KB unused, attribution-bearing payload).
- Keep `src/popup/assets/gizmo.svg` (used by `.spike-footer .footer-icon`) and
  `src/popup/fonts/VT323-Regular.woff2`.
- Update `src/popup/assets/ATTRIBUTIONS.md`: drop the "Mohawk" and "rendercentral
  Stripe" sections; keep Gizmo (Yoolk), VT323, and futterman.js attributions.
- `webpack.common.js` `assets`/`fonts` copy patterns stay (now copy only used files).
- Acceptance: `dist/assets/*` and `dist/fonts/*` present; no remote font/CDN refs;
  no unused asset files in `dist`.

### Task 9 — Tests (add regression guards)
Keep existing config/fallback/auto-stop tests, and ADD:
- **"absent config ⇒ default full horde"**: `startGremlins(5)` (no config) ⇒
  `createHorde` called with **only** `{ strategies: [...] }` — assert
  `expect(callArg).not.toHaveProperty('species')` and `not.toHaveProperty('mogwais')`.
- **"all groups empty ⇒ default full horde"**: `startGremlins(5, { species:[], mogwais:[], strategies:[] })`
  ⇒ same assertion (no `species`/`mogwais` keys; strategies = distribution).
- These guard gap #1 (empty horde regression). Acceptance: `npm test` green, coverage ≥80%.

### Task 11 — Validation (BLOCKING checklist; paste results)
Do not mark complete without pasting observed results for every step:
1. `npm run build:dev`; load `dist/` unpacked via `chrome://extensions` (Developer mode → Load unpacked).
2. Confirm **no manifest or service-worker errors** on `chrome://extensions`; open the service-worker console and confirm no errors.
3. On a controlled test page: open popup, select species/mogwais/strategy, set duration, **Start** (horde runs) → **Stop** (stops) → **Export Logs** (`gremlins-log.txt` downloads).
4. At **800×600** window size, confirm the popup has **no horizontal scroll** (content fits, wraps).
5. Inspect `dist` and `prod-dist`: no `gremlins.*`, no remote `http(s)` script/font URLs, assets/fonts present.
6. Paste commands run + pass/fail per step + any console errors.

### Task 12 — Webpack dev clean (new)
Add `CleanWebpackPlugin` to `webpack.dev.js` so "no `gremlins.*` in `dist`" is
reproducible from a clean checkout (dev build currently leaves stale artifacts):
```js
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
module.exports = merge(common, {
  mode: 'development',
  devtool: 'inline-source-map',
  plugins: [new CleanWebpackPlugin()]
});
```
Acceptance: after `npm run build:dev` from clean `dist`, only futterman assets remain.

### Task 13 — Drop duplicate engine import (new)
Remove `import './futterman.min.js';` from `src/content/content-index.js`.
- Rationale: the manifest already loads `futterman.min.js` as a standalone content
  script (same isolated world) that sets `window.futterman`; the `import` only
  bundled a second ~288 KB copy whose UMD `exports` assignment was unused.
- Keep the jest `moduleNameMapper` (`futterman\.min\.js$` → mock) — harmless and
  still used if any import is reintroduced.
- Document the trade-off in a code comment: content.bundle.js relies on the
  manifest-loaded global; the popup reloads the tab before injecting, so the global exists.
Acceptance: `dist/content.bundle.js` shrinks by ~288 KB; tests still green.

### Task 14 — Rename sweep (new)
- `.vscode/launch.json`: remove the two `"webpack:///src/gremlins/*": "${webRoot}/src/gremlins/*"` source-map entries.
- Delete empty `src/gremlins/gremlins-loader.js` and the `src/gremlins/` directory.
- Acceptance: `git grep -iE "gremlins\.js|gremlins\.min"` (excluding `node_modules`,
  `dist`, `prod-dist`, `.kilo`, `package-lock.json`) returns **no** engine/build/loader
  references. Allowed remaining matches are product-name strings only:
  `manifest.json` name/description, `popup.html` `<title>`, `README.md` title/overview,
  and intentional identifiers (`startGremlins`, `gremlinsButton`, `gremlins-log.txt`,
  package name `gremlins2-chrome-ext`).

## Risks

- **No `timeLimit` in futterman** ⇒ duration is timeout-only (documented behavior change; tests updated).
- **Double-injection (pre-existing) — DECISION: ACCEPT as preserved behavior.**
  `content.bundle.js` is injected by the manifest on load AND re-injected via
  `executeScript` from popup/background, so `chrome.runtime.onMessage` is registered
  twice. A duplicate `startGremlins` message runs `startGremlins` twice; the second
  call stops the first horde and starts one new horde (net: one horde, redundant
  create/stop). A duplicate `stopGremlins` is a no-op the second time. This matches
  the original gremlins behavior and is left unchanged. (A `window.__futtermanContentLoaded`
  guard is a possible future fix but is rejected now because a `window`-scoped guard
  persists across `jest.resetModules()` and would break the per-test listener assertions.)
- **Global reliance:** dropping the import (Task 13) keeps the existing reliance on
  the manifest-loaded `window.futterman`; the popup reloads the tab before injecting.
- **CSP/offline:** no CDN script, no remote font, no `@import`; verify none remain.
- **Popup 800×600:** single-column scroll; verify no horizontal overflow (Task 11 step 4).

## Remaining Work (delta) — apply in order

1. Task 4: confirm `buildConfig` matches the corrected rule + add the required comment (already shipped; verify).
2. Task 6: delete `mohawk.svg`, `stripe_gremlins_rendercentral.webp`; trim `ATTRIBUTIONS.md`.
3. Task 9: add the two regression-guard tests.
4. Task 12: add `CleanWebpackPlugin` to `webpack.dev.js`.
5. Task 13: remove `import './futterman.min.js'`; add trade-off comment.
6. Task 14: clean `.vscode/launch.json`; delete `src/gremlins/`; run grep acceptance.
7. Task 11: run the blocking checklist and paste results.
8. Re-run `npm test`, `npm run build:dev`, `npm run build:prod`; confirm clean `dist`/`prod-dist`.

## Readiness Checklist
- [ ] `buildConfig` uses non-empty-only species/mogwais + distribution default, with required comment.
- [ ] `mohawk.svg` / `stripe_*.webp` removed; `ATTRIBUTIONS.md` trimmed.
- [ ] Regression-guard tests added; `npm test` green.
- [ ] `CleanWebpackPlugin` in `webpack.dev.js`; clean `dist` reproducible.
- [ ] Duplicate engine import removed; documented; bundle shrinks.
- [ ] `.vscode/launch.json` cleaned; `src/gremlins/` deleted; grep acceptance passes.
- [ ] Task 11 blocking checklist executed and results pasted.
- [ ] `build:dev` + `build:prod` succeed; no `gremlins.*` / remote URLs in outputs.

**Ready to proceed when:** the delta above is applied by a Code Mode agent and the
Task 11 checklist results are pasted. This Plan agent cannot edit source or run builds.