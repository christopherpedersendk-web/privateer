# Regression stabilization and code cleanup review

Baseline: main 9f97c98; CI 48160343472: 121 browser passes, 23 failures; Node job passed. Reviewed ten core files (4,689 lines, 278 column-zero named functions; no duplicate names detected in that subset). This is a targeted static review, not a complete dead-code analysis.

## Regression corrections
- Restore compact port commands in service workspaces; keep chart hidden. Prior display:none on .deck concealed departure, dock work, destination and harbour return.
- Keep route weather visible; expose mobile ammunition locker through Ship info.
- Overlay encounter drawer rather than shrinking chart on disclosure. Verify pointer and keyboard reachability, close controls, small landscape and scrolling.
- Update E2E expectations to exercise explicit planning map and covert-start buttons, mobile disclosure, desktop sidebar geometry; do not remove checks for original functionality. Rerun exact head. 23 failures are not yet certified resolved.

## Cleanup register (ordered)
| ID | Priority | Finding | Action and acceptance |
|---|---|---|---|
| C01 | P0 | Responsive overrides accumulated in scene-workspaces.css; hidden parent can invalidate otherwise reachable controls | Consolidate by mode and breakpoint after regression is green; single canonical layout per workspace; pixel and interaction regression at 360/390/1280/1440/1920. |
| C02 | P0 | Citizen relief has multiple entry paths: new citizenReliefPanel, harbourGoalsPanel donation, existing harbourReliefPanel | Inventory existing relief effects and economics; share validated contribution transaction where semantics agree; preserve contract settlement and paid blockade deliveries; no duplicated cargo or payouts. |
| C03 | P0 | Campaign badge, crownAlerts and command reports derive overlapping notifications independently | Separate unread receipts from unresolved actionable work; shared selectors for badge and alert lists; one canonical action resolver; expiry and completed state tested. |
| C04 | P1 | HUD DOM builder has duplicated fallback HTML, gauges and locker markup | Extract common markup factory and explicit lightweight harness adapter; preserve live node updates and accessibility. |
| C05 | P1 | Docked/away predicates duplicated across render, orders, HUD, campaign handlers | Canonical scene selector distinguishing port, sailing, approach, fog, combat and result; preserve authoritative action guards; test invalid simultaneous states and migration. |
| C06 | P1 | Ocean module mixes navigation, UI assembly, effects, rendering, frame loop, battle/prize transition | Extract narrowly scoped scene controllers, pure camera transforms and renderers incrementally. Avoid changing script load order until module dependency tests exist. |
| C07 | P1 | Multiple E2E helpers repeated across tier files | Shared disclosure, sailing fixtures and screenshot utilities; use real UI for user actions; preserve independent assertions. |
| C08 | P1 | Navigation camera unused fill variable and legacy combat boundary help | Removed variable and updated help in stabilization branch. Verify no remaining fixed-boundary text in other screens. |
| C09 | P1 | Battle escape thresholds and UI countdown string partly duplicated | Read from BattleEscapeRules; verify both flee, pursuit, reload, rigging and projectile expiry. |
| C10 | P1 | Browser coverage currently Chromium only; source snapshot skipped on push | Add WebKit/iPhone coverage and exact-head test evidence. Physical iOS testing remains separate. |

## Guardrails
Do not remove legacy/noncommissioned behavior, saved fields, action guards or test coverage simply because current commissioned UI hides it. Use structural refactors only after a green baseline; separate behavior changes from cleanup. Before F1-F4: full Node and browser pass, real harbour route and combat playtests, review of save migration and no new deadlock. No claims of completed comprehensive audit or release readiness until verified.
