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