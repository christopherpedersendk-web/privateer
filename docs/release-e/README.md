# Release E — Rise of the Danish Fleet

This development branch builds on the Release D draft. Review the changes in [draft PR #15](https://github.com/christopherpedersendk-web/privateer/pull/15). Gameplay and test commit `047b679116d661875afa828abe6db7547e418c80`. Suggested release version after approval: 0.17.0, following Release D's proposed 0.16.0. The package version remains 0.15.0.

The [A–E milestone follow-up](milestone-follow-up.md) records the current gameplay commit, fixes, regression results and remaining acceptance work. The results below cover the earlier commit named above.

## Play the branch

Check out `development/release-e`, run `npm run serve`, and open http://127.0.0.1:4173. Choose **Start commission** on a fresh visit or use **New game** to create a modular campaign. Existing modular saves carry forward, including Helsingør's liberation. Existing legacy equipment saves retain their old gameplay path.

Choose a destination in the harbour controls, then open **Chart** for readiness and the commission selector. Travel normally or plot a course. Expedition reports appear in **Journal** after berthing. Complete Helsingør's operation to open regional recovery. The War map shows each harbour's needs and thresholds. Aarhus calls for timber, Frederikshavn and Skagen need canvas, and the other recovery ports use grain. Recover all six eligible ports and enough stores and support to accept the final colours in Copenhagen and carry them to Aarhus.

- [Expedition planner](screenshots/expedition-planner.png)
- [National recovery](screenshots/national-recovery.png)
- [Release D evidence](../release-d/README.md)

## Developer evidence and limitations

| Milestone | Implemented and exercised | Still open for release |
| --- | --- | --- |
| M17 / C07 | Chart readiness and dated trade estimates, four basic commissions and a royal dispatch, custom-quantity quotes, durable voyage deltas, open-water time controls, contact shadow/evasion, assisted docking and optional battle intentions with manual override. The Helsingør browser run completes and reconciles a supply commission on reload. | Dedicated acceleration, tactical-intention and assisted-docking playtesting. |
| M18 / C08 | Profiles for six recoverable Danish harbours with local goods and thresholds. Neutral ports remain commercial. Simulation verified distinct Aarhus criteria, a timber-funded operation, saved approach and restored routine entry. | Complete fresh-save multi-harbour playthrough and long-run balance. Temporary shortages raise local contract rewards. Aarhus has cheaper repairs and Anholt has cheaper provisions when freed. Wider event and service variety remains open. |
| M19 / C09 | Regional patrol losses and periodic replacement, notoriety affecting chase range, autonomous fleet support, a chart marker for the reported support passage and telegraphed supply raids. Simulation verified loss retention, bounded replacement and supply assistance. | Merchant convoy reserves and recurring regional commanders are implemented. Broader enemy-response playtesting remains open. |
| M20 / C10 / C12 | Eight campaign chapters, named ship timeline, optional 160-SSU reconstruction, final colours and free sailing after victory. The endgame browser scenario seeds national recovery in a save, then uses normal inputs to buy the expansion, sail to Aarhus, berth, reload and depart again. | Full unseeded campaign run and independent balance checks. Royal dispatch unlocks at rank one, with honours and officer service recorded in the timeline. |
| M21 / C11 | Existing and new developer regressions and screenshots. | Independent campaign evaluation, 5–8 unfamiliar players, physical iPhone/Safari, long-run accessibility and performance, full asset provenance and release sign-off. |

On the candidate gameplay commit, all 90 Node tests, five baseline probes and 111 Playwright tests passed. Windows Edge was used for the desktop and emulated mobile browser runs. The full browser suite took 73.3 seconds. It included the 70.2-second Helsingør voyage with ordinary controls and the 31.8-second Aarhus finale using a prepared endgame save. An earlier ending-test failure came from the old page saving over the test fixture on navigation. The fixture now loads before the app starts.

These are developer results. The owner previously reported completion of the independent Release D review. That review remains evidence for its own scope and reviewed build.


## Commercial campaign balance probe

Starting from an ordinary modular save, a deterministic simulation bought manifests from the Copenhagen market and used normal settlement, port recovery and expedition rules. It skipped continuous ship steering. At the original canvas rate, the purse ran down before Frederikshavn. Increasing canvas contracts to 50 rigsdaler per crate allowed the same route to recover all six harbours without capturing a prize. It finished on game day 115 with 25 deliveries, 637 rigsdaler, 552 regional supplies and 360 regional support. This demonstrates feasibility for one commercial route. It does not establish enjoyable pacing or cover combat- and intelligence-led campaign balance.

[GitHub CI for the gameplay commit](https://github.com/christopherpedersendk-web/privateer/actions/runs/46511030479)


The [independent review handoff](review-handoff.md) contains the unfamiliar-player protocol, physical-device checks, full campaign route and reporting fields. No independent review result is claimed for this build.
[Helsingør operation screenshot from the candidate browser run](screenshots/helsingor-operation.png).


Hosted Chromium run 43 exposed a mobile header overlap: the first-commission button could intercept the Ledger target. The candidate lets audio controls wrap within the narrow grid and gives Settings its own slot. All 111 local browser tests then passed again, including the 390-pixel drawer scenario.
