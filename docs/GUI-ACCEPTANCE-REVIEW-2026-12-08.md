# Scene-first GUI acceptance review — 2026-12-08

**Verdict: FAIL / NOT VERIFIED — do not merge.** This is a skeptical source and CI review of the GUI branch, not an independent human playthrough or independent release certification. The same assistant contributed to implementation. Main at comparison: ed8d181e1d83d05b503a629f96d79ac908a9525d. Reviewed implementation head: afc403ba0d40f176edeca391808b66ff904e4ae9. PR #19 remains draft.

## Evidence and scope

Reviewed the branch changes to the scene styles, harbour, ship configuration, sailing, combat, victory, command receipts, campaign dashboard, navigation and browser tests. Local GitHub clone/ls-remote failed because github.com could not be resolved in the execution environment. No local browser execution, physical touch testing, screenshot inspection or complete ordinary-player campaign was performed. Do not equate committed code or added tests with passing acceptance.

Completed CI for the previous tactical-console iteration (48078759541): Node job passed; browser 138 passed, 1 failed. Completed CI for victory iteration (48079507451, beabc50): Node unit/simulation and baseline job passed; Playwright 139 passed, 1 flaky, 1 failed. These results precede the campaign overview and latest fixes. The later workflow 48081060595 was in progress when checked at head 8ef2dfa; it is not evidence for afc403b. No acceptance result for the final head is asserted.

## Acceptance matrix

| GUI phase | Assessment | Evidence / remaining checks |
| --- | --- | --- |
| 1 Scene separation | NOT VERIFIED | Source has separate scene layouts and outcome state; validate screen transitions, keyboard and touch on final head. |
| 2 Harbour hub | NOT VERIFIED | Six service links, existing artwork, service views; default remains Market, normal arrival and closed-port behaviour need visual checks. |
| 3 Market | NOT VERIFIED | Standard trades first and custom quantities disclosed; rerun quantity, insufficient funds, stock/capacity and focus checks. |
| 4 Unified shipyard | NOT VERIFIED | Combined repair action and existing rules; verify all repair paths, occupied harbour restrictions and actual price. |
| 5 Brig workshop | NOT VERIFIED | Capacity and confirmation use existing refit validation; check 100/130/160 SSU, loaded ship, locked reserve, invalid proposal, fee, save/reload and skill/gun limits. |
| 6 Sailing | NOT VERIFIED | Grouped contacts and priority dock actions; legacy distance regression corrected; check crowded encounters, emergency repairs and available map area. |
| 7 Combat | FAIL on prior head; fix unverified | Mobile real-world scenario fails canvas width; 168.9375 px vs >200 required. |
| 8 Victory | NOT VERIFIED | Prior CI has flaky secured-reward test. Verify pending vs secured, no payment until settlement, salvage, repeat resolution and save/reload. |
| 9 Campaign | NOT VERIFIED | New dedicated dashboard; canonical harbour/national/royal state; new E2E test not yet verified. |
| 10 Final acceptance | NOT VERIFIED | Current head complete regression, visual/manual review and campaign playthrough outstanding. |

## Prioritized findings

P0-01 — Mobile combat canvas too small. Prior CI T4-S2 (tests/e2e/tier4-scenarios.spec.js, assertCanvasDrawn, line 97, called at 426) consistently returned width 168.9375 at 390x844, violating width >200 and leaving height threshold >150 to verify. Reproduce by running the existing mobile-390 scenario through the night-run and warship combat. Latest CSS reduces the mobile tactical console max-height to 30dvh. Verify both canvas bounds and all ammunition, brace, boarding, retreat and helm controls; do not lower existing assertions. Status: correction committed, verification pending.

P0-02 — No fully green CI evidence for exact release head. Re-run all unit/simulation/baseline and browser jobs for exact commit; retain full logs and screenshots. Resolve any regressions before changing draft status. Status: open.

P1-01 — Victory receipt test was flaky on beabc50. In the seeded victory test, the secured reward locator temporarily disappeared at the negative assertion for Brass Sextant. Reproduce repeated isolated and suite runs, inspect traces and stabilize the state transition without relaxing the requirement that the item remains unclaimed until explicitly taken. Status: open; root cause not established.

P1-02 — Campaign navigation changed intentionally. Campaign now opens CampaignOverview; Missions and navy remains one explicit action away. Existing mission tests updated to use the new path, preserving transaction assertions. Added coverage for six cards, current objective, selecting a tracked harbour, no resource changes from navigation and opening the ledger at sea. Verify actual advancing campaign, endgame, promotion and allied assignments on current head. Status: committed, not verified.

P1-03 — The dock is bounded but not guaranteed scroll-free. With multiple ships, blockade entry, maritime encounters, emergency repairs and escorts at once, important actions may be below the scroll area. Reproduce a crowded voyage at 360x740 and 390x844; prioritize docking and escape, ensure all actions reachable without hiding map. Consider expandable encounter rows or selected contact detail. Status: open.

P1-04 — Harbour overview remains opt-in: Market is still default for compatibility. Reproduce fresh commission and subsequent harbour arrival; compare task steps with an overview-first approach. Make a deliberate owner/design decision after usability testing. Status: open.

P1-05 — Actual visual acceptance is outstanding. Review desktop 1280x800 / 1440x900 / 1920x1080, mobile 360x740 / 390x844 and landscape. Check dynamic viewport changes, text clipping, focus order, touch, scroll, map visibility and no blocking receipt. A screenshot artifact generated by an automated run is not proof of visual inspection. Status: open.

P2-01 — Operational Crown workspace still contains several long legacy mission and navy sections. Dashboard avoids adding those to its own page, but further subdivision may improve readability. Only do so after the baseline is green and task testing establishes need.

## Merge gate

1. Exact-head green CI, no unexplained flaky tests, no weakened assertions.
2. Independent normal-player usability test: start commission, choose each opening priority in separate saves, trade, refit, sail, dock, fight, resolve rewards, inspect campaign, save/reload, and recover from damaged rigging. Compare to main. Test keyboard and touch.
3. Test the nine MVP pillars and verify economy, prize settlement idempotence, save/restart, ammunition/crew/gun/skill caps and asset distribution rights for release. Existing asset artwork reused; no new art rights claimed.
4. Record results with exact SHA and actual evidence; only then consider owner approval and merge. No fixes beyond the documented UI iteration, deployment or release approval are implied by this review.
