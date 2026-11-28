# Kattegat Privateer MVP release candidate

Candidate ID `KP-MVP-RC1-20261125`. Prepared for independent critical review. The developer does not approve this release. The saved Site version and exact source commit are recorded on the governing review gate after packaging.

## Scope

M0 audit and M1–M10 MVP implementation. Existing project, chart, ten actual ports, original harbour artwork and interaction model retained. Schema 4 validates local saves and migrates earlier saves. The shared rule layer adds wind, bounded grounding, atomic transactions, repairs to rigging/guns, privateer contacts, firing solutions, crew-limited cannons, tactical enemy ammunition/retreat, boarding restrictions, persistent prize identity/travel/risk, idempotent Crown service and royal skill training. The soundtrack now contains three licensed recordings with scene fades, danger-responsive combat level, independent mute and volume controls.

## Reproduce

From the source root run `node --test tests/acceptance.cjs tests/audio.cjs tests/edge-cases.cjs tests/balance.cjs`. Expected result is 28 tests passing. Run `node tests/baseline.cjs` for five repaired baseline probes. All shipped JavaScript files pass `node --check`.

`tests/harness.cjs` loads the normal game entry scripts. It mocks DOM rendering and audio for simulation tests and implements polygon hit testing. It does not replace simulation rules. `tests/audio.cjs` separately controls fetch/decode and audio node lifetime to test transitions, stale requests and mute. Saved randomness makes tests reproducible. Unit and simulation evidence is distinct from browser observations.

## Acceptance evidence

| Milestone | Evidence |
| --- | --- |
| M0 | `BASELINE.md`, exact version 8 baseline, normal entry-point harness and reproducible test commands |
| M1 | T01 wind and frame-rate independence, T02 all 90 inter-port route combinations, continuous plotted-voyage regression, grounding recovery |
| M2 | T02 all ten ports, safe docking speed, closed-port rejection, collision recovery, 20 seeds across ten ports sailed from entrance to berth |
| M3 | T03 trade journal and no same-port arbitrage across all ten trading levels and 69 stock levels, T04 services and capacity, empty-purse recovery |
| M4 | T05 moving contact classes and saved hail observations, route endpoint recovery |
| M5 | T06 distinct shot effects and exact ammo deduction, T07 sink/retreat/enemy escape/surrender, boarding restrictions and actual projectile-hit regression |
| M6 | T08 insufficient crew, transit, loss, arrival, settlement once after reload, sunk vessels excluded |
| M7 | T09 qualifying evidence, duplicate and stale-report rejection, routine merchant/scuttle farming regression |
| M8 | T10 8–32 gun tiers, capped spending, crew-limited broadsides and damaged-gun repair |
| M9 | T11 all levels and capped grant allocation, all 70 level/gun combinations checked for bounded effects and ammunition |
| M10 | T12 validated/migrated saves, T13 audio lifecycle, T14 integrated voyage/prize/reward/upgrade loop, T15 invalid state and clean reset; browser observations below |

## Browser observations

Chrome preview at 1363×936. Observed the restart confirmation, confirmed clean reset to Copenhagen with 300 rdl., 24 crew, 8 guns and 72/48/48/4 rounds. Bought grain for 14 rdl. and observed purse 286 and cargo 1/24. Cast off on a plotted course, saw moving contacts and Helsingør entry. Entered the randomized harbour, used pointer steering and pause, and inspected the entrance and berth. Recorded soundtrack decoded and displayed the active harbour recording after Music was enabled. Credits and independent sound switches were present. No application console errors were observed; browser extension metadata warnings were unrelated to the game.

A temporary responsive QA page rendered the actual game in 390×740, 320×568 and 1280×800 frames. HUD, map, helm and scrollable orders were inspected. Small-screen controls were shortened to keep the helm on one row and the header reorganized. The temporary page is excluded from the candidate. One observed harbour simulation/render frame cost was 0.60 ms. This is a sampled frame cost, not a sustained frame-rate or mobile-device benchmark.

## Balance and design decisions

Starter purse 300, crew 24, grain 18, 8 cannons and 72/48/48/4 rounds. Copenhagen coffee equilibrium stock increased from 22 to 28 after a peaceful-route benchmark lost 21 rdl. over three round trips. Gun tiers 8/12/16/20/24/28/32. Three sailors operate each available broadside gun. Gun purchases reduce sailing speed modestly through gun weight. Hold upgrade adds twelve crates and twelve crew berths. Fittings retain their existing 95/120/85 costs. Repairs charge 0.6 rdl. per hull/rigging point and 8 per damaged gun. A minimum spread of two rdl. prevents stock-rounding arbitrage. Royal service grants one training point per 50 service; qualifying warships give 55, senior captain prizes 40 and unique fresh verified English intelligence 15. Routine prizes give cash, and scuttles give no royal service. These are developer tuning choices for review.

## Controlled economy comparison

`tests/balance.cjs` runs three Copenhagen–Aarhus trading round trips, three standardized warship prize outcomes, or a combination. Trading uses four crates per leg, known destination quotes, route distance, normal stock regeneration and actual provision purchases. Privateering uses a fixed weakened-warship fixture, with normal ammunition purchases, repairs, prize loss rolls, settlement and service rules. It measures economy consistency and recovery, and does not model human battle win rates.

| Strategy | Ending cash | Cash change | Service | Grants |
| --- | --- | --- | --- | --- |
| Peaceful | 380 | +80 | 0 | 0 |
| Mixed | 1070 | +770 | 210 | 4 |
| Aggressive | 993 | +693 | 210 | 4 |

The peaceful route covers supplies after the coffee-stock adjustment. Privateering rewards reflect assumed successful battles. Independent campaign play should assess their risk-adjusted earning rate.

## Known limitations and review focus

- Physical iPhone/Safari and audible listening quality need independent device checks. Browser playback and mocked lifecycle tests do not certify every device's audio behaviour.
- The complete progression loop passed simulation tests. A full unaccelerated human campaign was not completed during this implementation round. Reviewer should assess difficulty, progression pace, harbour handling and long-session performance through play.
- The short harbour recording is mono from its original source. The two full-length artist MP3s are stereo 44.1 kHz. Track changes crossfade; each full recording loops at its natural ending.
- Saves remain local to a browser profile. There is no cloud save synchronization or multi-tab campaign merging.
- No known P0 failure remains in developer tests. Independent review is pending. Post-MVP commissions, additional ship classes, weather and multiplayer remain deferred.

## Asset register

Geographic chart, harbour illustration and SFX are original project assets. Original game credited as inspiration. Music attribution and conversion details are linked in-game and stored in `dist/music/CREDITS.md`. Artist pages for the two Alexander Nakarada recordings explicitly permit CC BY 4.0 use with attribution. The traditional Haul Away, Joe performance retains its recording's CC BY-SA 3.0 licence after Ogg-to-MP3 conversion. The licensed audio is distributed separately and linked for download.
