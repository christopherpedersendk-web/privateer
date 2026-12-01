# Captain’s command deck review

The review candidate is [implementation commit `510a371bd7e43ad34a531122179bd5d6a48f25c6`](https://github.com/christopherpedersendk-web/privateer/commit/510a371bd7e43ad34a531122179bd5d6a48f25c6) from [baseline `27dcbd94418d8174ef7662a5e125762d47cdc5db`](https://github.com/christopherpedersendk-web/privateer/commit/27dcbd94418d8174ef7662a5e125762d47cdc5db). It is isolated in [draft PR #16](https://github.com/christopherpedersendk-web/privateer/pull/16). The [roadmap](https://chatgpt.com/space/page_ab5af854b308819180b6cb67f879732f) tracks implementation and coverage. The [independent review gate](https://chatgpt.com/space/page_11869dc7f9908191bf6a2441310a035a) governs release approval.

## Run the candidate

Check out the implementation commit and run `node tests/serve-dist.cjs` from the checkout root. The downloadable candidate archive has the same `dist` and server files. No install or build is needed for play. Open `http://127.0.0.1:4173/`, choose **Start commission**, and accept command. For a separate sample save, set `PORT` to an unused local port before starting the server.

## Audit and design choices

The visible public build and baseline browser runs showed that the five destinations and core simulation were in place. The problems were mainly at the seams. The docked Chart showed planning text without an interactive chart. Common readiness checks were separated from harbour decisions. The Shipyard schematic showed only installed space even when a proposal was selected. Blockade and engagement outcomes had to be reconstructed from notices and journals.

Sid Meier’s Pirates! uses the ship-centred chart to bring navigation and threats into one view. Patrician III and Port Royale 4 make trading and town services contextual, and Sunless Sea ties readiness to the risks of leaving port. Kattegat Privateer retains its own chart, naval-blue surfaces and existing regional artwork. The historical Kaptajn Kaper remains a source of design context for local geography and privateering. [Pirates! manual](https://cdn.steamstatic.com/steam/apps/3920/manuals/manual.pdf) · [Patrician III manual](https://cdn.akamai.steamstatic.com/steam/apps/33570/manuals/manual-patrician3.pdf) · [Port Royale 4 developer notes](https://store.steampowered.com/news/posts/?appids=1024650&enddate=1603465245&feed=steam_community_announcements) · [Sunless Sea](https://store.steampowered.com/app/304650/SUNLESS_SEA/) · [Royal Danish Library archive](https://github.com/kb-dk/KaptajnKaper)

## Implemented and exercised

| Area | Working change and evidence |
| --- | --- |
| GUI-02–04 · Shell and Chart | A compact commissioned HUD, context-specific warnings, a dockside planning canvas, switchable chart information, collapsible sailing orders, and a docked side panel or mobile sheet for the ledger. Automated checks exercised the painted chart and width constraints at 1280×800, 1920×1080, 360×740 and 390×844. |
| GUI-05 · Harbour and market | Port-specific existing artwork, control and an initial supply lead. Preparation shows real hull, crew, provisions, battery and hold readings and links to the existing services. Full repairs and bulk provisions use the same quote and settlement rules as before. Market quantity quotes show hold space and recorded last purchase price. |
| GUI-06–07 · Ship and crew | Named brig, proportional compartments, installed and proposed plans, cost and timing, refit validation, crew and officer capacity, and locked versus authorised expansion. Browser tests rejected a loaded blockade-runner preset without mutating the installed state, then paid for a valid refit and observed the resulting capacity. Existing officer hiring and dismissal were exercised by regression tests. |
| GUI-08–09 · Encounters and blockade | The existing tactical controls remain available. The new engagement report reads ending condition and actual prize settlement state. Blockade briefing and outcome show cargo, payment and actual local campaign changes. Tests used a prepared surrender for the prize report and ordinary input for a separate successful liberation. |
| GUI-10–11 · Admiralty and Journal | The Admiralty surfaces the war map alongside its existing fleet, commissions and advancement. The chart and sailing orders expose the active expedition. Journal retains persistent expeditions, chapter progression and career history. The Helsingør browser run exercised delivery, liberation, normal entry, relief, optional expansion and an expedition report. |
| GUI-12–13 · Opening and access | Skippable historical text with existing harbour artwork, naming and guidance. All four specified viewport sizes were exercised in Edge. Existing keyboard helm controls and H/I/D shortcuts were exercised. |

## Comparison screenshots

| Screen | Before | Candidate |
| --- | --- | --- |
| Commission | [Text opening](screenshots/before-commission.png) | [Illustrated opening](screenshots/after-commission.png) |
| Friendly harbour | [Port and ledger](screenshots/before-harbour.png) | [Readiness and local opportunity](screenshots/after-harbour.png) |
| Passage planning | [Planning text](screenshots/before-chart.png) | [Canvas, layer and planner](screenshots/after-chart.png) |
| Shipyard | [Installed-only schematic](screenshots/before-ship.png) | [Installed and proposed layouts](screenshots/after-ship.png) |
| Campaign result | | [Liberated Helsingør](screenshots/after-liberation.png) |
| Mobile | | [390×844 planning layout](screenshots/after-mobile.png) |

The full screenshot archive adds market, crew, encounters, combat, blockade briefing and reports, Admiralty, expedition report, Journal and the other viewport samples. The combat-result capture starts from a prepared surrender and uses the ordinary take-prize command. The first-harbour success comes from a fresh commissioned browser run with ordinary navigation and game controls.

## Verification and release limits

- Baseline sample. Five selected browser gameplay scenarios passed before redesign work, including trade and reload, refitting, interception, blockade retreat and the Copenhagen-to-Helsingør liberation route.
- Candidate. 94 Node tests, five baseline probes and 117 Playwright tests passed. The browser run used Edge on Windows with four workers, no retries and a separate local server port. [Hosted CI](https://github.com/christopherpedersendk-web/privateer/actions/runs/46524640999)
- Performance sample. In a 15-second plotted voyage from Copenhagen toward Aarhus at 1280×800 in headless Edge 158, both revisions recorded a 16.8 ms 95th-percentile frame interval and 0.9 ms 95th-percentile game frame cost. One baseline interval exceeded 50 ms, compared with zero in the candidate. Both samples stayed in sailing mode. This is a short check of one scene.
- GUI-14 remains open for unfamiliar-player timing, route comprehension, current two-step task coverage, physical Safari, sustained play and an independent fresh-save campaign. Automated viewport results cover emulation.
- The candidate uses one illustration and skippable narrative for the opening. The full historical illustration sequence and configuration-specific vessel art remain open. The follow-up archives the latest 50 engagement and blockade summaries in Journal. The immediate report can be dismissed independently of its archive entry. The archive retains outcome summaries and measured consequences, with detailed action-by-action battle history outside its scope.
- Information layers use current chart knowledge. The game has no detailed disguise, estimated cargo manifests for undiscovered ships, or full enemy confidence model to expose. Additional command and crew features depend on corresponding simulation rules.
- Existing art and soundtrack permissions still need the independent gate’s evidence. The branch is a review candidate awaiting release approval.
