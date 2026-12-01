# Port 80s Control Panel + futterman.js into popup.html

## Objective & Scope

Adopt the live 80s control-panel UI from `https://testudoq-org.github.io/futterman-js/`
into the extension's `popup.html`, and **swap the engine from `gremlins.js` 2.2.0 to
`futterman.js` 3.5.1** so all 9 species (Clicker, Toucher, Form Filler, Scroller,
Typer, Stripe, Mohawk, Electric, Daffy), 3 mogwais (Alert, Fps, Gizmo) and 3
strategies (Distribution, All Together, By Species) are selectable and actually run.

In scope: branch creation, `AGENTS.md`, popup markup/CSS, engine swap across build +
content + tests, local asset/font bundling, manifest cleanup.
Out of scope: new permissions, remote code, bookmarklet drag/drop (replaced by Start/Stop).

## Verified Current State (baseline)

- Branch `main`, clean except untracked `.clinerules`, `.kilo/`.
- Engine: `gremlins.js` `^2.2.0` (devDep). Copied by `prebuild.js` and
  `webpack.common.js` CopyWebpackPlugin from `node_modules/gremlins.js/dist/gremlins.min.js`.
  `content-index.js` does `import './gremlins.min.js'` and uses global `gremlins`.
- `content-index.js` relies on `gremlins.strategies.timeLimit({milliseconds})` for
  `attackDuration`; already has a `setTimeout` + `horde.stop()` fallback.
- `popup.html` has a manual `<script src="popup.bundle.js"></script>` in `<head>`
  **and** HtmlWebpackPlugin injects the chunk → latent double-load; remove the manual tag.
- `manifest.json` wrongly lists `popup.bundle.js` in `content_scripts` (DOM script
  injected into every page) → remove.
- `popup.css` `@import`s normalize.css from cdnjs (remote; fails offline) → drop.
- Tests: `jest.config.js` maps `gremlins.min.js` → `test/gremlinsMock.js`;
  `test/context-index.spec.js` sets `global.gremlins` and asserts `timeLimit`;
  `test/popup.spec.js` asserts the current form/message payloads.
- Assets present: `src/icons/gremlin-{16,48,128}.png` (toolbar icon — keep).

## Verified futterman.js 3.5.1 API (from source `src/index.js`)

- UMD global: **`futterman`** (NOT `gremlins`). `main: dist/futterman.min.js`. MIT.
- `futterman.createHorde({ species, mogwais, strategies, logger, randomizer, window })`
  → `{ unleash():Promise, stop() }`.
- `futterman.species.{clicker,toucher,formFiller,scroller,typer,stripe,mohawk,electric,daffy}`
  — each is a factory; pass `futterman.species.clicker()` into `species: [...]`.
- `futterman.mogwais.{alert,fps,gizmo}` — pass `futterman.mogwais.fps()` into `mogwais: [...]`.
- `futterman.strategies.{distribution,bySpecies,allTogether}` — pass
  `futterman.strategies.distribution({ delay })` into `strategies: [...]`.
- `futterman.Chance` (seeded randomizer), `futterman.allSpecies`, `futterman.allMogwais`.
- **No `timeLimit` strategy exists.** Duration is enforced by the existing
  `attackTimeout` + `horde.stop()`; drop the `timeLimit` branch entirely.

## Assumptions & Decisions

- Engine swap is in scope (user chose full parity). `gremlins.js` is fully removed.
- `futterman.js` is bundled locally (pinned `3.5.1`), never loaded from a CDN.
- Popup stays ≤ 800×600, single column, scrollable; footer icon shrunk to ~64px.
- VT323 bundled locally as woff2 (no Google Fonts request).
- Message contract carries a `config` object (species/mogwais/strategies name arrays).
- No new manifest permissions.

## Message Contract (popup ⇄ content)

- popup→content `{ command:'startGremlins', attackDuration, config:{species,mogwais,strategies} }`
- popup→content `{ command:'configureStrategy', config }` (stop existing, apply, start)
- popup→content `{ command:'stopGremlins' }`
- content→bg/popup `{ command:'updateToggleButtonText', attacking }`
- content→bg `{ command:'reloadExtension' }`

---

## Implementation Tasks (ordered)

### Task 1 — Create branch (mutating; run in Code Mode)
- `git checkout main && git pull` then `git checkout -b port-80s-and-futterman-js-style`.
- Acceptance: `git branch --show-current` → `port-80s-and-futterman-js-style`.

### Task 2 — Add `AGENTS.md` at repo root (mutating; Code Mode)
Create `AGENTS.md` with exactly this content:

```markdown
# AGENTS.md

## Project purpose

This repository contains a Chrome extension for running gremlins.js-style
monkey testing in web pages. Preserve the extension’s existing user-facing
behavior unless the task explicitly requests a behavior change.

## Before making changes

- Read the README, `package.json`, manifest, build configuration, and relevant
  source files before editing.
- Identify the actual entry points and build/test commands from the repository;
  do not assume paths or scripts.
- Trace how the popup, context menu, background/service worker, content scripts,
  and injected page scripts communicate before changing message handling.
- Check both source files and generated/package output for duplicate or stale
  implementations.
- Keep changes focused. Do not reformat or rewrite unrelated files.

## Manifest V3 requirements

- Keep the extension compatible with Manifest V3.
- Do not introduce remotely hosted executable code. Package executable
  JavaScript with the extension.
- Do not add a CDN host to `content_security_policy` as a workaround for loading
  remote code.
- Preserve the distinction between extension contexts and page contexts.
  Inject code only through mechanisms supported by the existing MV3 design.
- Request only the permissions and host permissions required for the feature.
  Explain any permission changes in the change summary.
- Do not place extension API calls in a page context or assume page scripts can
  access extension APIs.

## Library and dependency changes

- Verify the exact dependency version, artifact, license, and supported API
  before changing a library.
- Search the entire repository for old and new package names, globals, URLs,
  API calls, and generated references.
- Do not assume two libraries or versions are drop-in replacements. Verify
  every API used by the extension against the selected version.
- Prefer pinned, locally packaged dependencies for executable extension code.
- Preserve required license and attribution notices when vendoring files.
- Avoid committing minified or generated files unless the project’s existing
  build process requires them.

## Behavior to preserve

Unless a task says otherwise, retain the existing behavior for:

- Starting a run from every supported UI entry point.
- Applying user-selected options and configuration.
- Stopping or controlling a run, if supported.
- Displaying status, errors, and results.
- Communicating between extension contexts.
- Handling tabs or pages where the extension cannot run.

If behavior must change because of an API or platform constraint, document the
difference and update or add tests.

## Code quality

- Follow the repository’s existing language, style, formatting, and module
  conventions.
- Prefer small, readable changes over broad refactors.
- Handle rejected promises and runtime errors at appropriate boundaries.
- Avoid logging secrets, page contents, or unnecessary user data.
- Do not add permissions, dependencies, or network requests without a clear
  need.
- Keep user-visible text consistent with the project’s existing terminology.

## Testing and build verification

Before reporting a change as complete:

1. Run the repository’s documented lint, test, and build commands when
   available.
2. Load the built extension unpacked in Chrome and inspect
   `chrome://extensions` for manifest and service-worker errors.
3. Exercise the affected UI and page behavior on a controlled test page.
4. Check the extension and page consoles for errors, missing globals, and
   failed resource loads.
5. Inspect the final packaged output—not only the source—for stale dependency
   names, remote executable script URLs, and missing assets.
6. Report commands that were run and their results. Clearly identify checks
   that could not be run.

Do not claim that a test, build, or browser check passed unless it was actually
run.

## Changes to documentation

Update relevant documentation when changing setup, build commands, permissions,
supported options, library versions, or user-visible behavior. Keep instructions
consistent with the commands and files in the repository.
```

Acceptance: file exists at repo root; no other files changed in this task.

### Task 3 — Swap dependency & build wiring
- `package.json`: remove `"gremlins.js": "^2.2.0"`; add `"futterman.js": "3.5.1"`
  (pinned, in `devDependencies` to match current copy-bundling pattern). Update
  `package-lock.json` via install.
- `prebuild.js`: copy `node_modules/futterman.js/dist/futterman.min.js` →
  `src/content/futterman.min.js` (and `.map` if present). Update log text.
- `webpack.common.js`:
  - CopyWebpackPlugin: replace gremlins copy with
    `{ from:'node_modules/futterman.js/dist/futterman.min.js', to:'futterman.min.js' }`.
  - `resolve.alias`: `'futterman.js' → node_modules/futterman.js/dist/futterman.min.js`
    (remove gremlins alias).
  - Add asset copies (Task 6).
- Delete stale `src/content/gremlins.min.js` / `.map` if present after prebuild.
- Acceptance: `npm run build:dev` emits `dist/futterman.min.js`, no `gremlins.*` in `dist`.

### Task 4 — Rewrite `src/content/content-index.js`
- `import './futterman.min.js';` and use global `futterman`.
- Replace `buildStrategies(strategy)` with `buildConfig(config)`:
  - `species = (config.species||[]).map(n => futterman.species[n]?.()).filter(Boolean)`
  - `mogwais = (config.mogwais||[]).map(n => futterman.mogwais[n]?.()).filter(Boolean)`
  - `strategies = (config.strategies||['distribution']).map(n => futterman.strategies[n]?.({delay:100})).filter(Boolean)`
  - fall back to `futterman.strategies.distribution({delay:100})` if empty.
- `startGremlins(attackDuration, config)`: clear timeout; stop existing horde;
  `horde = futterman.createHorde(buildConfig(config)); horde.unleash();`
  set `attackTimeout` to `stopGremlins()` + `updateToggleButtonText(false)`.
  **Remove all `timeLimit` logic.**
- `configureStrategy(config)`: same as start but no duration (or reuse start).
- `stopGremlins()` unchanged in behavior.
- Message listener: read `message.config` for start/configure.
- Keep exports `startGremlins, stopGremlins, configureStrategy`.
- Acceptance: no `gremlins`/`timeLimit` references; `futterman.createHorde` used.

### Task 5 — Update `src/popup/popup.js` + `popup.html`
- `popup.html`: remove manual `<script>` tag (HtmlWebpackPlugin injects); new 80s
  structure: `<main class="panel">` with duration input, Start/Stop + Export buttons,
  `<form id="gremlin-form">` with three `<section>`s (Species 9 / Mogwais 3 /
  Strategies 3) using `id` + `<label for>` + optional `.species-desc`; footer
  `.spike-footer` with `<img class="footer-icon" src="assets/gizmo.svg" alt="">`
  and `.glitch`. No bookmarklet/code/copy areas.
- `popup.js`: add `collectConfig()` reading checked ids per group; send `config` in
  `startGremlins`/`configureStrategy` messages; keep `exportLogs`, console capture,
  `updateButtonText`, runtime listener. Keep `handleStrategySubmit` but send config.
- Acceptance: form submit sends `{command:'configureStrategy', config:{...}}`;
  Start sends `{command:'startGremlins', attackDuration, config}`.

### Task 6 — Assets & font (local, CSP-safe)
- Add `src/popup/assets/gizmo.svg`, `src/popup/assets/mohawk.svg`,
  `src/popup/assets/stripe_gremlins_rendercentral.webp` (from the futterman-js repo
  `bookmarklet/icons/...`), and `src/popup/fonts/VT323-Regular.woff2`.
- `webpack.common.js` CopyWebpackPlugin: `{from:'src/popup/assets',to:'assets'}`,
  `{from:'src/popup/fonts',to:'fonts'}`.
- Keep `src/icons/gremlin-*.png` and manifest icon refs unchanged.
- Acceptance: `dist/assets/*` and `dist/fonts/*` present; no remote font/CDN refs.

### Task 7 — Rewrite `src/popup/popup.css` (80s theme, popup-tuned)
- Local `@font-face` VT323; `:root` palette
  (`--bg-midnight:#0a0a1f; --panel:#12122e; --neon-green:#0f0; --neon-amber:#ffcc00;
  --spike-yellow:#ffeb3b; --neon-cyan:#00ffff; --text:#e0e0e0; --border:#3a3a5f`).
- `body`: `width:360px; max-height:580px; overflow-y:auto; display:flex; column; gap:12px`;
  CRT `body::before` scanlines (`pointer-events:none`).
- Panels `border:2px solid var(--border); radius:6px; padding:12px;
  box-shadow:0 0 15px rgba(0,255,0,.15)`; `h2` green uppercase glow + underline;
  `label` amber; `input[type=checkbox]{accent-color:var(--neon-green)}`;
  neon buttons; `.species-desc` small grey; `.spike-footer` amber with 64px icon;
  `.glitch` keyframes; `prefers-reduced-motion` disables animation.
- Remove `@import normalize` and all `#bookmarklet`/`#code`/`.copy-code` rules.
- Acceptance: popup renders 80s theme offline; no remote requests.

### Task 8 — Manifest cleanup
- `manifest.json`: remove `popup.bundle.js` from `content_scripts.js` (keep
  `gremlins.min.js`→`futterman.min.js`, `content.bundle.js`). No permission changes.
- Acceptance: `content_scripts` lists only `futterman.min.js` + `content.bundle.js`.

### Task 9 — Tests
- `jest.config.js`: `moduleNameMapper` `futterman\.min\.js$` → `test/futtermanMock.js`;
  `collectCoverageFrom` exclude `!src/content/futterman.min.js`.
- Rename `test/gremlinsMock.js` → `test/futtermanMock.js` (`module.exports = {}`).
- `test/context-index.spec.js`: use `global.futterman` with
  `species/mogwais/strategies` factories + `createHorde`; **remove timeLimit tests**;
  add tests: builds species/mogwais/strategies from config; falls back to
  distribution when config empty; duration auto-stop still works.
- `test/popup.spec.js`: update `baseBody` to new form; assert `config` payload on
  start/configure; keep export-logs / button / stop tests.
- Acceptance: `npm test` green (coverage thresholds met).

### Task 10 — Docs
- `README.md`: update install (`npm i futterman.js@3.5.1`), engine name, and note
  the 9-species control panel. Keep terminology consistent.

### Task 11 — Validation
- `npm run build:dev` and `npm run build:prod` succeed.
- Load unpacked in Chrome; `chrome://extensions` shows no manifest/SW errors.
- Popup: select species/mogwais/strategy → Start → horde runs on a test page;
  Stop works; Export Logs downloads `gremlins-log.txt`.
- Inspect `dist`/`prod-dist`: no `gremlins.*`, no remote `http(s)` script/font URLs,
  assets/fonts present.
- Report exact commands run and results; note any check not run.

---

## Dependencies, Risks & Parallelisation

- Sequential: Tasks 1→2→3→(4,5,6,7 in parallel)→8→9→10→11.
- Task 3 blocks 4/5/6/7/9 (build wiring + dependency).
- Shared files: `webpack.common.js` (Tasks 3+6) and `package.json`/lock (Task 3) —
  do serially to avoid conflicts.
- Risks:
  - futterman.js has **no `timeLimit`** → duration now purely timeout-based
    (documented behavior change; tests updated).
  - Global rename `gremlins`→`futterman` must be exhaustive (grep whole repo).
  - Remote font/CDN removal is required for CSP + offline; verify no `@import`/`<link>`
    to external hosts remain.
  - Popup 800×600 limit → single-column scroll; verify no horizontal overflow.

## Readiness Checklist
- [ ] Branch `port-80s-and-futterman-js-style` created off `main`.
- [ ] `AGENTS.md` added at repo root.
- [ ] `gremlins.js` fully replaced by pinned `futterman.js@3.5.1`.
- [ ] Popup 80s UI + local assets/font in place; no remote code.
- [ ] Manifest `content_scripts` corrected; no new permissions.
- [ ] `npm test`, `build:dev`, `build:prod` pass; unpacked smoke test done.

**Ready to proceed when:** scope (full futterman.js parity) and the message/config
contract are agreed, and an implementation-capable (Code Mode) agent executes
Tasks 1–11. This Plan agent cannot create the branch, write `AGENTS.md`, or edit
source files.