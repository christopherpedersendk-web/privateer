# Scene-first GUI development — phase 1

Base: main ed8d181e1d83d05b503a629f96d79ac908a9525d. This is a draft UI iteration, not an accepted release.

## Design contract

Each scene owns the available workspace. Do not change simulation rules, balance, campaign state, save format, or action authorization to simplify rendering.

| Scene | Primary workspace | Supporting controls |
| --- | --- | --- |
| Docked | Selected harbour service, trade, ship, or campaign workspace | Compact harbour identity, departure controls and active objective |
| Chart planning | Large navigational chart | Destination, embarkation and a smaller planning ledger |
| Under way | Full-width, unobstructed chart | Fixed-height action dock, helm, contacts, dock prompt; optional intelligence disclosure |
| Harbour approach / covert landing | Maneuvering canvas | Berth/stealth status and relevant controls |
| Combat | Tactical battlefield | Two ship status cards, ammo, reload, tactical actions, helm |
| Surrender | Prize decision and immediate reward information | Dispatch, salvage or release; no inactive battlefield |

The legacy noncommissioned HUD retains its existing instrumentation. Essential sailing actions remain accessible even when voyage intelligence details are collapsed. Campaign progress is accessible via a disclosure and the Campaign workspace.

## Evidence required before merge

Run npm test and npm ci / npx playwright install chromium / npm run test:e2e. The new scene-first test exercises desktop 1440x900 and mobile 390x844, captures each scene, and checks canvas separation, actions and mode transitions. The existing suite still covers legacy gameplay and persistence. Inspect screenshots at 1280x800, 1440x900, 1920x1080, 360x740 and 390x844; manually play an ordinary voyage, docking, market trade, encounter, surrender and return to sea. Test keyboard and touch, long localized ship/port labels, and narrow or landscape viewports. Do not claim tests passed until results are available.

## Next slices

1. Harbour services: turn primary navigation into visual service destinations; remove duplicated introductions; put one clear transaction panel first; make maintenance/refit a unified workshop. Preserve locked-port guards and all current actions.
2. Sailing: improve encounter/dock prioritization, compact route and risk readings, and give alerts a stable non-obscuring slot. Check touch controls and severe damage recovery.
3. Combat: optimize tactical console density; verify minimum usable canvas area and immediate readiness/disabled reasons; refine prize-resolution receipts.
4. Objective and report flows: actionable short-term goal plus explicit optional campaign overview; concise result summaries and historical log; no loss of important feedback.
5. Independent UX review: compare task completion steps, scroll distances, canvas area, interaction accessibility, normal gameplay and regression results against main.

No deployment, merge, or release approval is implied.
