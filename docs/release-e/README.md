# Release E — Rise of the Danish Fleet

This development branch builds on the Release D draft. Gameplay and test commit `48ddded17aba5cbbd8a340f1826f6e7f7b0a10ba`. Suggested release version after approval: 0.17.0, following Release D's proposed 0.16.0. The package version remains 0.15.0.

## Play the branch

Check out `development/release-e`, run `npm run serve`, and open http://127.0.0.1:4173. Choose **Start commission** on a fresh visit or use **New game** to create a modular campaign. Existing modular saves carry forward, including Helsingør's liberation. Existing legacy equipment saves retain their old gameplay path.

Choose a destination in the harbour controls, then open **Chart** for readiness and the commission selector. Travel normally or plot a course. Expedition reports appear in **Journal** after berthing. Complete Helsingør's operation to open regional recovery. The War map shows each harbour's needs and thresholds. Aarhus calls for timber, Frederikshavn and Skagen need canvas, and the other recovery ports use grain. Recover all six eligible ports and enough stores and support to accept the final colours in Copenhagen and carry them to Aarhus.

- [Expedition planner](screenshots/expedition-planner.png)
- [National recovery](screenshots/national-recovery.png)
- [Release D evidence](../release-d/README.md)

## Developer evidence and limitations

| Milestone | Implemented and exercised | Still open for release |
| --- | --- | --- |
| M17 / C07 | Chart readiness, four locally tracked commissions, custom-quantity market quotes, durable voyage deltas, open-water time controls and assisted docking after recorded manual entry. The Helsingør browser run completes and reconciles a supply commission on reload. | Broader contact intentions, richer estimated remote voyage profit and dedicated acceleration/assisted-docking playtesting. |
| M18 / C08 | Profiles for six recoverable Danish harbours with local goods and thresholds. Neutral ports remain commercial. Simulation verified distinct Aarhus criteria, a timber-funded operation, saved approach and restored routine entry. | Complete fresh-save multi-harbour playthrough and long-run balance. Event direction is basic and most port services still use shared menus. |
| M19 / C09 | Regional patrol losses and periodic replacement, notoriety affecting chase range, autonomous offscreen fleet support and telegraphed supply raids. Simulation verified loss retention, bounded replacement and supply assistance. | Convoy budgets, distinct persistent rivals, visible allied fleet travel and broader response playtesting. |
| M20 / C10 / C12 | Eight campaign chapters, named ship timeline, optional 160-SSU reconstruction, final colours and free sailing after victory. The endgame browser scenario seeds national recovery in a save, then uses normal inputs to buy the expansion, sail to Aarhus, berth, reload and depart again. | Full unseeded campaign run and independent balance checks. Rank-gated commission variety and richer officer history remain open. |
| M21 / C11 | Existing and new developer regressions and screenshots. | Independent campaign evaluation, 5–8 unfamiliar players, physical iPhone/Safari, long-run accessibility and performance, full asset provenance and release sign-off. |

The full Node suite and five baseline probes passed. In the first combined browser run, 110 scenarios passed and the ending scenario failed because the page's unload save overwrote its test fixture. The test now injects the prepared save after unload and before application load. Its targeted rerun passed in 34.8 seconds. The corrected suite is rerun against the exact gameplay commit.

These are developer results. The owner previously reported completion of the independent Release D review. That review remains evidence for its own scope and reviewed build.
