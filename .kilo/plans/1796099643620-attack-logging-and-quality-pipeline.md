# Plan: Finish GCE-2 (attack logging) + quality pipeline + resolve uncommitted delta

## Objective
Treat branch `GCE-2-Build-up-config-of-attack-and-right-click-on-page` as done by:
1. Completing the "attack logging" feature (full configure-attack + log) now.
2. Getting the whole Jest suite green.
3. Adding `crap4js` and `dry-4-js` as devDependencies and wiring them into a quality pipeline (npm scripts + GitHub Actions).
4. Committing the `prod-dist/*` deletions and the `security-compatibility-analysis.md` rewrite.
No merge. No commit until tests are green (user has confirmed scope + disposition).

## Confirmed decisions
- Attack logging scope: **Full configure-attack + log** (implement `configureAttack(attackType)` + `Gremlins.js <type> attack configured and started`, the 3rd `open-popup` menu item, and the `configureAttack` message path).
- Timing: **Complete now** (on this branch).
- Uncommitted delta: **Commit deletions + doc** (stage `prod-dist/*` deletions to untrack; commit the analysis-doc rewrite).
- Quality pipeline: **npm scripts + CI workflow** (`.github/workflows/quality.yml`).

## Current state (evidence)
- `npx jest --coverage` = 3 suites / 7 tests failed:
  - `test/context-index.spec.js`: `Cannot find module './gremlins.min.js'` (targets non-existent `test/context.js`).
  - `test/background-index.spec.js`: `setupContextMenus` / `handleContextMenuClick` / `handleRuntimeMessages` are not exported functions.
  - `test/popup.spec.js`: `chrome.runtime` undefined in the spec's `chromeMock` (popup.js calls `chrome.runtime.onMessage.addListener` at import).
- `package.json` `test` script is a stub (`echo ... && exit 1`).
- `jest.config.js` already emits `lcov` to `coverage/` (crap4js-compatible) and enforces 80% global thresholds.
- No CI workflows exist (`.github/` only has `instructions/`).
- Packages verified on npm registry: `crap4js@1.0.1-beta.8` (CLI `crap4js`, Node ≥22.18, CC-BY-NC-4.0), `dry-4-js@0.5.0-alpha.5` (CLI `dry4js`, Node ≥20, CC-BY-NC-4.0).

## Tasks (ordered)

### Phase 1 — Attack logging (full configure-attack + log)
1. **`src/content/content-index.js`**
   - Add `configureAttack(attackType)`: clear existing `attackTimeout`; stop existing `horde`; build `strategies` from `attackType` (map to `gremlins.strategies.*`, fallback to `distribution`); `horde = gremlins.createHorde({ strategies }); horde.unleash();`
   - Log exactly: `` `Gremlins.js ${attackType} attack configured and started` ``.
   - In `chrome.runtime.onMessage` handler, handle `message.command === 'configureAttack'` → `configureAttack(message.attackType)`.
   - Export `startGremlins`, `stopGremlins`, `configureAttack` for tests.
2. **`src/background/background-index.js`**
   - Register a 3rd context menu item: `{ id: 'open-popup', title: 'Configure Gremlins', contexts: ['all'] }`.
   - Refactor into named exports `setupContextMenus`, `handleContextMenuClick`, `handleRuntimeMessages`; still wire the real listeners on load.
   - `handleContextMenuClick` for `open-popup` → `chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') })` (matches spec).
   - `handleRuntimeMessages` handles `startGremlins`, `configureAttack`, `stopGremlins`: `chrome.scripting.executeScript({ target:{tabId}, files:['content.bundle.js'], runAt:'document_start' }, cb)` then `chrome.tabs.sendMessage(tabId, message)`.
   - Keep `launch-gremlins` default `attackDuration: 15`.
3. **`src/popup/popup.js`**
   - Add `configureAttack(attackType)` and `startGremlins` (thin wrappers/aliases) and export them alongside existing exports.
4. **Tests**
   - `test/context-index.spec.js`: import from `../src/content/content-index`; mock `gremlins.min.js` via `jest.mock('../src/content/gremlins.min.js', () => ({...}))` or `moduleNameMapper`; drop the `./context.js` reference; keep the `configureAttack` log assertion.
   - `test/popup.spec.js`: add `runtime: { onMessage: { addListener: jest.fn() } }` to `chromeMock`.
   - `test/background-index.spec.js`: should pass once exports/3rd item exist; adjust only if behavior differs.
   - Remove any `test.only`/`test.skip`.
5. **`package.json`**: replace stub `test` with `jest --coverage` (or `jest`).

### Phase 2 — Quality pipeline
6. Add devDependencies: `crap4js@1.0.1-beta.8`, `dry-4-js@0.5.0-alpha.5`; run `npm install` to refresh `package-lock.json`.
7. Add `crap` config block to `package.json`:
   ```json
   "crap": {
     "coverageCommand": "npx jest --coverage",
     "coverageDir": "coverage",
     "sourceGlob": ["src/**/*.js", "!**/node_modules/**"]
   }
   ```
8. Add scripts: `"crap": "crap4js"`, `"dry": "dry4js src --threshold 0.9 --format json"`, `"quality": "npm test && npm run crap && npm run dry"`.
9. Add `.github/workflows/quality.yml`: on `push`/`pull_request`; `actions/checkout`, `actions/setup-node` (Node 22), `npm ci`, `npm run quality`.

### Phase 3 — Uncommitted delta (commit deletions + doc)
10. Stage `prod-dist/*` deletions (`git add -A prod-dist`) and `security-compatibility-analysis.md`.
11. Commit code + tests + pipeline + staged deletions/doc with a repo-style message. **Do not merge.** Do not push unless asked.

## Validation
- `npx jest --coverage` → all suites/tests pass; global thresholds met.
- `npx crap4js` → exit 0 (no function CRAP > 30).
- `npx dry4js src --threshold 0.9 --format json` → no duplicates above threshold.
- `npm run quality` → green end-to-end.
- Manual smoke: popup opens via `open-popup`; right-click `launch-gremlins` and popup `configureAttack` both start gremlins and log the attack line.

## Risks / open items
- **80% coverage threshold**: minimal tests may not reach it; add meaningful tests (do not weaken thresholds) or flag for a decision.
- **License**: both tools are CC-BY-NC-4.0 (non-commercial) — confirm acceptable for this repo.
- **Alpha tooling**: `dry-4-js` is pre-1.0 alpha; pin exact version.
- **Generated asset**: `src/content/gremlins.min.js` is produced by `prebuild`; tests must mock it.
- **Behavior change**: `open-popup` switches from `chrome.windows.create` to `chrome.tabs.create` per spec — verify popup UX.

## Out of scope
- Merging the branch, pushing, deployment, and any source changes beyond the above.