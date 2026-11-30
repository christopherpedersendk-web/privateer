# Release A–E milestone follow-up

Gameplay and regression commit `74298df77d3ed9f0e37d40323cc943688e33cc42` on [draft PR #15](https://github.com/christopherpedersendk-web/privateer/pull/15). The [roadmap](https://chatgpt.com/space/page_ab5af854b308819180b6cb67f879732f) supplies the milestone scope. [Draft PR #14](https://github.com/christopherpedersendk-web/privateer/pull/14) remains the Release D review branch. Its evidence is tied to the commits identified in the [Release D record](../release-d/README.md).

| Release and milestones | Developer status | Evidence and remaining verification |
| --- | --- | --- |
| A · M0–M3 | Implemented | Baseline probes, T01–T04, port browser trade and reload, a continuous plotted approach, simulated harbour collisions and empty-purse recovery. [Baseline](../BASELINE.md) |
| B · M4–M6 | Implemented | T05–T08 cover contact identification, hail, gunfire, board/retreat, minimum crew, prize loss and one settlement across reload. Browser scenarios cover interception and combat controls. |
| C · M7–M9 | Implemented | T09–T11 cover lawful service, stale and duplicate intelligence, 8–32 legacy guns, spending and skill effects. Modular capacity and legacy migration have dedicated regressions. |
| MVP gate · M10.6 | Verification gap | T12–T15, keyboard and touch-emulated browser flows, audio lifecycle and the desktop performance sample below. Physical Safari and representative long sessions remain open. |
| D · M11/M12 · C01–C02 | Implemented | Browser regressions cover the historical commission, command deck, settings and touch viewport. Unfamiliar-player timings remain open. |
| D · M11A · C12 | Implemented | Refits are reversible and capacity checked. Desktop and touch-emulated tests cover rejection, successful refit and reload. Merchant, blockade runner and fighting privateer runs cover the same manifest. [Career evidence](../release-d/career-evaluation.md) |
| D · M13–M16 · C03–C06 | Implemented | Supply, retreat, relief, liberation and 130-SSU reconstruction run through ordinary inputs. The owner reported the combined playthrough and independent review complete. Neither draft has review submissions linking the Release D verdict or reviewed SHA. |
| E · M17 · C07 | Implementation gap fixed | Acceleration now drops to 1× at grounding, crew or hull loss, nearby traffic or port approach. Controls become available again in safe plotted water. Assisted berthing requires a recorded manual berth at that port and lawful access. Simulation compares equivalent 1×/4× steps across a sea day and covers grounding, pilot access and tactical override. The new browser regression uses the clock buttons with prepared open-water and approach positions. |
| E · M18 · C08 | Implementation gap fixed | Grenaa gradually stocks more grain after liberation, Skagen stocks more canvas, and Frederikshavn recruits at a lower rate. Regional shortages at covert-operation ports now request the local relief cargo. Stock and recruitment checks use ordinary restock, hiring and save rules. A fresh-save simulated commercial route covers all six recovery ports. Wider human testing of route variety, pacing and recovery remains open. |
| E · M19 · C09 | Verification gap reduced | Regressions cover convoy and patrol restocking, recurring commanders and fleet support. The new counteroffensive regression verifies the warning window, saved threat, defended and undefended outcomes and one-time resolution. Human counteroffensive balance remains open. |
| E · M20 · C10/C12 | Verification gap reduced | Fresh-save commercial simulation advances through six recoveries, buys both expansions with earned cash and market timber, accepts the colours, reaches Aarhus, reloads and casts off again, with zero prizes. This probe uses seed 111 and skips continuous ship steering. The separate browser finale starts from prepared national recovery and sails the final leg through ordinary inputs. A full human campaign and combat-led late-game balance remain open. |
| E · M21 · C11 | Externally blocked | Independent campaign and criterion verdicts, 5–8 unfamiliar-player sessions, physical iPhone/Safari and full redistribution evidence require reviewer, participants, hardware or source records. See the [independent review handoff](review-handoff.md) and [asset evidence gap](../release-d/README.md#remaining-release-evidence). |

## Reproduce the developer results

- `npm test` passed 94 Node tests and five baseline probes. This includes historical T01–T15.
- `npm run test:e2e -- --workers=4` passed 112 Playwright tests in 1.2 minutes. The local run used Microsoft Edge on Windows with desktop and 390-pixel touch emulation and a temporary localhost port override from 4173 to 4273. The normal project configuration passed both hosted Node and Chromium jobs. [Hosted CI](https://github.com/christopherpedersendk-web/privateer/actions/runs/46516702110)
- Run `npm run serve` on `development/release-e` and open `http://127.0.0.1:4173`. Choose **Start commission** on a fresh visit or use **New game** to start a modular campaign.

## Normal-control peaceful voyage

A fresh legacy voyage in Edge bought one timber crate in Copenhagen and sailed to Helsingør. Deliberately steering off the approach caused one collision, reducing hull from 100 to 96. Steering between the breakwaters and toward the berth recovered the approach. At Helsingør, selling the timber, buying six sacks, recruiting four sailors and repairing the hull left 262 rigsdaler, 28 sailors, 24 sacks, hull 100 and an empty hold. Reload preserved those values before departure back to Copenhagen. The browser driver used the regular buttons, destination selector and canvas steering and read state for measurement.

## Desktop performance sample

[Restored harbour services in the War map](screenshots/restored-harbours.png). The screenshot and run use a prepared late-campaign scene in headless Edge at 1280 × 800. The ordinary **Sail plotted course** control starts a passage from Copenhagen to Skagen. With traffic interactions suppressed for repeatability, the 45-second sailing sample advanced from day 115 to 119 and recorded 2,686 frames. The median frame interval was 16.7 ms and the 95th percentile was 16.8 ms. The game's measured 95th-percentile update/render cost was 0.8 ms. Two frame intervals exceeded 50 ms. Longer sessions with active combat, ordinary traffic and physical touch hardware remain open.

## Asset evidence

The tested build ships 48 WebP files and 18 MP3s. The [soundtrack credits](../../dist/music/CREDITS.md) list sources and terms for the three original recordings. The remaining 15 Flow tracks arrived with five in [PR #4](https://github.com/christopherpedersendk-web/privateer/pull/4) and ten in [PR #6](https://github.com/christopherpedersendk-web/privateer/pull/6). The same PR #4 introduced 26 WebP assets. [PR #5](https://github.com/christopherpedersendk-web/privateer/pull/5) added ten harbour backdrops, six captain portraits and six noble portraits. These records establish the import history. The upstream source files and redistribution permissions for these groups remain open.
