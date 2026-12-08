# Kattegat Privateer

English Kattegat sailing and privateering game inspired by Peter Ole Frederiksen's Kaptajn Kaper i Kattegat.

## Run and test

Buildless HTML, Canvas 2D and plain JavaScript. Node 24 is used for the tests. No dependency installation or build step is required.

- Preview in the managed Sites environment with `sites-preview start <absolute-checkout>`.
- Outside that environment, serve `dist` through a static HTTP server.
- Run `node --test tests/acceptance.cjs tests/audio.cjs tests/edge-cases.cjs tests/balance.cjs`.
- Run `node tests/baseline.cjs` for the original baseline probes against the current source.
- Or run both suites with `npm test`, and run browser E2E tests with Playwright via `npm ci && npx playwright install chromium && npm run test:e2e`.

The source belongs to Sites project `appgprj_6b05f94a4cb881919ee104408bd63b20`. Preserve `.openai/hosting.json` and this identity.

## State and controls

One canonical `s` state contains the brig, wallet, inventory, world clock and ledgers. `save.js` validates schema 4 and migrates supported earlier unversioned saves. Damaged saves are retained in browser storage under `kattegat.recovery`. Audio settings have separate keys. Saves are browser-local.

Arrow left/right steer, up/down raise/lower sails, and space fires. Touch controls and chart waypoints offer the same actions. The Help ledger explains navigation, wind, ammunition, boarding and the world clock.

`rules.js` centralizes skill curves, transaction guards, wind, combat, prizes and royal service. `random()` advances a saved seeded generator. Tests use the normal game scripts in a minimal DOM/Canvas harness. The harness implements polygon hit-testing for the geographic chart and substitutes audio for game simulation tests. `tests/audio.cjs` separately exercises the audio engine with a controlled Web Audio context.

## Review evidence

See `docs/BASELINE.md`, `docs/RELEASE-CANDIDATE.md` and `docs/test-results.txt`. Soundtrack provenance and licences are in `dist/music/CREDITS.md` and linked from in-game Credits.


## Next development milestones

All contributors should follow the [Living World & Exploration roadmap](docs/LIVING-WORLD-ROADMAP.md) for P0/P1 priorities, dependencies, architectural contracts and release gates. Preserve the scene-first GUI baseline; develop gameplay changes in separate reviewed PRs.
