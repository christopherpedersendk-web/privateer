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

## Phase 2 — harbour service navigation and market simplification (2026-12-08)

- Add the illustrated Harbour overview with direct Market, Shipyard, Crew, Tavern, Admiralty and Chart destinations using existing assets and tab handlers.
- Preserve the existing default Market and four primary ledger destinations for compatibility during this iteration. Harbour overview is available in one click from each docked workspace; making it the default arrival screen is a follow-up UX decision.
- Remove redundant static harbour and service artwork from active service workspaces; retain the artwork in the hub.
- Put market transactions first, keep single/bulk buy/sell visible, and disclose custom quantities on demand. Existing transaction and pricing functions are unchanged.
- Move the commissioned ship's ordinary maintenance panel into Shipyard alongside brig configuration; retain the existing combined voyage preparation shortcut. Redirect the critical hull warning and market repair link to Shipyard.
- Fix phase 1 CI findings: restore mobile port hit-area minimum to 36px, restore mobile combat canvas minimum, and reset voyage detail disclosure to collapsed on restart.

Phase 1 CI (run 48068465419): Node unit/simulation and baseline job passed; Playwright 132 passed, 3 failed. The failures were the detail-collapse reset, mobile port hit area and mobile combat canvas size. Corrections are committed; the revised branch must pass a new complete CI run before merge. Added harbour navigation, state preservation and market disclosure coverage, and retained the actual repair/quantity transaction assertions under the new layout. No new release or deployment is authorised by this document.

## Phase 3 — interactive Brig Workshop (2026-12-08)

The workshop is now the primary configuration workspace rather than a hidden adjustment table. Nine labelled module cards expose direct increment/decrement controls, installed-versus-proposed quantities and the resulting crew, cargo, provisions, ammunition and equipment capacities. The allocated-space meter and colour-coded hull schematics update with each proposal, including invalid proposals. A compact validation/cost panel provides reset and confirmation, with a separate performance comparison. Specialist settings, module locks and explicit unloading remain in an optional disclosure.

Existing presets, refit fee and duration, load checks, auto-balance reserve rules, expansion entitlement, save schema and transaction handlers are retained. The new presentation disables adjustments at the existing hard module limits. No sailors, stores or ammunition are automatically removed by a preview. The editor uses button controls, not drag-and-drop, so keyboard and touch can use the same actions.

The new browser test checks 1440x900 and 390x844 layouts: adding two guns automatically frees four SSU from cargo, preview does not change installed layout or resources, invalid blockade-runner preset cannot be confirmed, reset is free, a valid refit charges the quoted fee and advances the quoted days, and the installed layout survives reload. Updated the former hidden-editor assertion to reflect the now-visible editor while preserving the advanced-settings disclosure check.

Phase 2 run 48073754984: Node unit/simulation and baseline job passed when checked; browser E2E was still running. Phase 3 commits require their own complete CI and visual acceptance; no merge or release approval.

## Phase 4 — contextual sailing interface (2026-12-08)

- Place harbour entry, blockade/coastal approach and return-to-harbour controls ahead of routine voyage controls.
- Group each nearby vessel with its own intercept/hail, shadow and avoid controls, prioritize pursuing vessels, and keep the chart stable in a fixed-height action dock.
- Associate live distance and direction with the vessel's actual contact identifier instead of list position. Retain the established encounter eligibility and action handlers.
- Display current wind direction and sea conditions in the existing route strip. Keep the voyage intelligence disclosure separate from essential actions.
- Refresh the harbour-entry prompt when rendering or resuming a stationary voyage, including a paused save.
- Correct the mobile combat layout to use available viewport space instead of an oversized fixed canvas basis; preserve the battlefield aspect ratio. This correction still requires browser verification.
- Stabilize the harbour overview regression by waiting for new-commission initialization before reading the layout.

Previous complete CI run 48074361124: Node tests passed; Playwright reported 135 passed, one flaky harbour test and one failed mobile ammunition-position test. The changes above address these findings but have not yet been verified by the new complete run.

Added a desktop/mobile scenario checking visible harbour entry and encounter actions with voyage details collapsed, live distance, stable canvas bounds and transition into harbour approach. No new patrol/evasion gameplay or balance changes are included. Manual screenshot inspection and normal-player interaction remain required before release.

## Phase 5 — tactical combat console (2026-12-08)

- Place the reload/firing solution and four ammunition selectors above secondary ship condition and tactical details; maintain the existing action dispatchers and HUD identifiers.
- Add live range, relative speed and enemy intent readings, including incoming broadside warning and countdown. Keep existing brace warning and cooldown.
- Visually distinguish fire-ready and waiting states in the helm. Preserve existing firing guards and player feedback when firing is unavailable; the empty-ammunition button remains disabled.
- Use the exact existing boarding speed threshold for the UI, rather than a rounded speed difference. Do not change damage, range, cooldowns, surrender or retreat rules.
- Remove redundant prose repeating the ship bars; keep weather-gage and raking information.
- Restore legacy positional contact counters while retaining contact-ID distance updates for the commissioned campaign.

Previous CI run 48077560387: Node unit/simulation and baseline job passed; Playwright reported 137 passed, one failed (legacy contact counter). The compatibility correction is committed. The new tactical-console regression covers both desktop and mobile, ammunition bounds, firing readiness and reload, incoming chain-shot warning, pause and parley availability. The latest commit requires a complete CI run and visual review. No merge or deployment.

## Phase 6 — graphical victory and reward receipts (2026-12-08)

- Use a dedicated illustrated victory workspace with labelled reward cards and a separate disposition area. Reuse the existing victory artwork; no new art or licence dependency.
- Distinguish secured rewards, an unclaimed cabin find, and recorded loot decisions. Explicitly identify ransoms, equipment valuations and delivery rewards as not cash received.
- Present dispatch, scuttle and release as mutually exclusive choices. Show the dispatch estimate, required crew, remaining crew, arrival day and loss risk; the preview calls the same deterministic quote used by actual dispatch. Keep the existing settlement and random-loss rules.
- Show a capacity-limited salvage preview, and retain actual awarded quantities in the persistent engagement receipt. Do not promise that estimated prize payment or salvage is already received.
- Reuse the receipt-card layout for immediate and archived command reports, including emergency repairs and prize settlement.
- Add desktop/mobile coverage of pending loot replacement, secured rewards, exact dispatch quote, no immediate payout and reload persistence, plus a scuttle scenario asserting actual awarded hull/rigging and no second resolution.

Prior tactical-console CI run 48078759541: Node unit/simulation job passed when checked; browser job was still in progress. This phase is committed but has not yet been independently executed or visually inspected. A complete green regression run and screenshot/manual usability review are required before merge. Next: campaign overview, then consolidation and independent UX review.

## Phase 7 — campaign overview (2026-12-08)

- Campaign navigation opens a dedicated strategic dashboard: national milestones, liberation and supply/support thresholds, actual operational donated fleet, current tracked goal, six harbour cards, local readiness/favour, opening priorities, raid warnings and royal-career requirements.
- Detailed harbour ratings are optional disclosures. Missions and navy, results and career, and captain's log remain directly accessible from the campaign workspace; existing operational actions are unchanged.
- At-sea objective navigation opens the ledger explicitly. Preserve the campaign reward badge. Remove duplicate allied assignment rendering from the commissioned Crown workspace.
- Added desktop/mobile browser coverage for dashboard navigation and read-only state preservation; existing mission tests follow the new explicit operational destination.
- Further portrait combat layout correction: cap tactical console at 30dvh. Verify original minimum canvas and ammunition assertions.

## Phase 8 — acceptance review (2026-12-08)

See [GUI acceptance review](GUI-ACCEPTANCE-REVIEW-2026-12-08.md). Verdict **FAIL / NOT VERIFIED**. Prior completed CI reported 139 passed, one flaky and one failed browser test; Node unit/simulation job passed. Latest implementation is not certified. Local independent execution was blocked by GitHub DNS access. Keep PR #19 draft until exact-head CI and independent visual/gameplay acceptance are complete. No deployment.
