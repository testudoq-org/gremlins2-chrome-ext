# Plan: Wire configure-strategy + harden quality pipeline (G1–G11, W1–W5)

## Objective
Build on commit `fa988d9` (attack logging + green suite + quality pipeline already delivered). Close the review gaps so the "configure" feature is reachable and truthful, remove the async-injection race, make the quality gates real, and keep the suite/CRAP/DRY green. No merge, no push.

## Confirmed decisions
- **G1+G4:** Wire the feature to the existing popup `#gremlin-form` submit and **rename the feature to "strategy"** end-to-end (function, message command, log, UI). Strategies = `distribution | allTogether | bySpecies` (the real `gremlins.strategies.*`).
- **G2:** Send the tab message **inside** the `executeScript` callback (matches popup behavior); update specs to assert the callback shape.
- **G3:** Pass real options `{ delay: 100 }` to the strategy factory.
- **G6/G8/G9:** `--fail-on-duplicates` on dry; pin CI Node `22.18`; scope coverage to `src/**/*.js`.
- **G7 (license):** Treated as a **release gate**, not a code change (no public/commercial release in this branch).
- **G10/G11/W2/W5:** Optional cleanups included (dedupe helper, remove duplicate listener, stronger exportLogs assertions, cover remaining popup branches to protect the 80% threshold).

## Current state (evidence)
- `content-index.js` `configureAttack` + `buildStrategies` pass `{}` and log "attack" (lines 11-22, 54-71); species names fall through to distribution.
- `background-index.js` `injectAndSend` (25-35) and launch-gremlins path (40-47) call `sendMessage` synchronously after `executeScript` (race).
- `popup.js` has `configureAttack` (119-150) with no UI trigger; duplicate `onMessage` listener at 45-50 and 184-189.
- `background-index.spec.js:83-92` locks in the racy synchronous-send shape; `popup.spec.js:77` asserts 2 listeners.
- `package.json:12` dry has no `--fail-on-duplicates`; `quality.yml:17` uses `node-version: 22`; `jest.config.js` has no `collectCoverageFrom`.

## Tasks (ordered)

### Phase A — Source
1. **`src/content/content-index.js`**
   - Rename `configureAttack` → `configureStrategy(strategy)`; update message branch (`configureAttack` → `configureStrategy`) and exports.
   - `buildStrategies(strategy)`: return `[gremlins.strategies[strategy]({ delay: 100 })]`; fallback `distribution({ delay: 100 })`.
   - Log exactly: `` `Gremlins.js ${strategy} strategy configured and started` ``.
2. **`src/background/background-index.js`**
   - Rename `configureAttack` → `configureStrategy` in `handleRuntimeMessages`.
   - **G2:** `injectAndSend` nests `chrome.tabs.sendMessage(tabId, message)` inside the `executeScript(..., cb)` callback (keep `runAt: 'document_start'`).
   - **G2:** launch-gremlins context path passes a callback to `executeScript` and sends `startGremlins` inside it.
3. **`src/popup/popup.js`**
   - Rename `configureAttack` → `configureStrategy(strategy)`; export it (replace `configureAttack` export).
   - Add `#gremlin-form` submit handler (registered in `DOMContentLoaded`): `preventDefault()`, read checked `input[name="strategy"]`, call `configureStrategy(selected || 'distribution')`.
   - **G10:** remove the duplicate `onMessage` listener inside `DOMContentLoaded` (keep the module-load one).
   - **G11 (optional):** extract `sendCommand(message)` helper used by launch/start/configureStrategy/stop.
4. **`src/popup/popup.html`**
   - Add `<button type="submit">Configure Strategy</button>` inside `#gremlin-form`.

### Phase B — Tests
5. **`test/context-index.spec.js`**
   - Rename to `configureStrategy`; assert factory called with `{ delay: 100 }`; assert "strategy configured and started" log.
   - **W1/G5:** fake-timer auto-stop test — `jest.useFakeTimers()`, `startGremlins(1)`, `jest.advanceTimersByTime(1000)`, assert `horde.stop` + `sendMessage({command:'updateToggleButtonText',attacking:false})`; restore timers.
6. **`test/background-index.spec.js`**
   - Make `executeScript` mock invoke its callback; assert launch-gremlins `executeScript` called with `(…, expect.any(Function))`; assert `sendMessage` happens via the callback.
   - Rename `configureAttack` → `configureStrategy` in the runtime-message test.
7. **`test/popup.spec.js`**
   - Rename to `configureStrategy`; add form-submit test (dispatch `submit`, assert `configureStrategy` message with selected strategy).
   - **G10:** update listener-count assertions (1 at import; DOMContentLoaded adds 0).
   - **W2:** assert `anchor.download === 'gremlins-log.txt'` and the object URL is a `Blob`.
   - **W5:** add tests for element-not-found branches and `reloadActiveTab` no-tab branch to protect branch coverage.
8. Remove any `test.only`/`test.skip` (none expected).

### Phase C — Config / pipeline
9. **`package.json`:** dry script → `dry4js src --threshold 0.9 --format json --fail-on-duplicates`.
10. **`jest.config.js`:** add `collectCoverageFrom: ['src/**/*.js', '!src/content/gremlins.min.js']`.
11. **`.github/workflows/quality.yml`:** `node-version: 22.18`.

### Phase D — License gate (G7)
12. **Release gate (no code):** confirm CC-BY-NC-4.0 dev-only usage is acceptable, or replace the tools. Must be resolved before any public/commercial release; not a blocker for this branch.

### Phase E — Validation
13. `npx jest --coverage` → all suites/tests pass; global ≥80% on all four metrics (add W5 tests if branch dips; **do not weaken thresholds**).
14. `npm run crap` → exit 0, no function CRAP > 30.
15. `npm run dry` → exit 0 with `--fail-on-duplicates` (no duplicates).
16. `npm run quality` → green end-to-end.
17. Manual smoke: popup "Configure Strategy" starts gremlins and logs the strategy line; right-click launch/stop still work.

### Phase F — Commit
18. Stage code + tests + config; commit with a repo-style message. **Do not merge. Do not push.**

## Risks / notes
- **Branch coverage may dip** after scoping to `src` (popup branch ~76%). Mitigate with W5 tests; never lower thresholds.
- **Rename blast radius:** `configureAttack` → `configureStrategy` spans 3 source files + 3 specs; grep for leftovers before commit.
- **`src/content/gremlins.min.js` is generated** — excluded from coverage; tests mock it via `moduleNameMapper`.
- **Background spec must invoke the executeScript callback** for send assertions to hold.
- `manifest.json` lists `popup.bundle.js` as a content script (pre-existing oddity) — out of scope.

## Out of scope
- Merge, push, release, deployment, manifest changes, and the G7 license decision itself.

**Ready to proceed when:**
- Scope and the strategy-rename decision are agreed (done).
- The license gate (G7) is acknowledged as a release-time check.
- Acceptance criteria (Phase E) are met by the implementing agent.