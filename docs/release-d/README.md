# Kattegat Privateer Release D checkpoint

Development preview at commit 51cf651afd1fe7696d5a009149968df1fbefc040. The preview comes from [draft PR #14](https://github.com/christopherpedersendk-web/privateer/pull/14), based on main at 14e9f5ec1eaebea3e6810eedf82f68c193bac7a5. The package still reports 0.15.0. Proposed version for the completed, approved Release D is 0.16.0.

## Run the preview

Check out the branch linked in PR #14, run `npm run serve` from its root and open http://127.0.0.1:4173. Choose **Start commission** on a first visit or **New game** to start a modular campaign from an existing session. The game has no build step. A separate local origin keeps this preview's saves apart from the hosted game.

## Current verification status

The project owner reports that the combined Release D playthrough and independent review are complete. The developer career comparison is complete and linked below. The playthrough record, reviewed commit and review verdict have yet to be linked here. The acceptance table below records the developer evidence currently available in this repository.

## Acceptance traceability

| Criterion | Status | Implementation and evidence | Remaining work |
| --- | --- | --- | --- |
| C01 | NOT VERIFIED | Historical commission, editable names, ambitions and optional Journal guidance in dist/campaign-foundation.js, dist/restart.js, dist/campaign.js and dist/save.js. Commission identity, legacy hydration and restart tests passed. | First visits now open the historical introduction from Start commission. The Journal tracks the first four chapters. Unfamiliar-player timing remains unverified. |
| C02 | NOT VERIFIED | Five command destinations and schematic Shipyard in dist/game.js, dist/brig.js and dist/style.css. The commissioned-brig browser test passes on desktop and a touch-emulated viewport. | Modular campaigns have a Settings & help dialog for audio, credits and controls. Usability evaluation and physical Safari remain unverified. |
| C03 | NOT VERIFIED | Versioned port control and dated conditions in dist/war-map.js, dist/campaign.js and dist/save.js. Simulated military closure, normal browser blockade approach and saved retreat pass. | Local repair, recruiting, provisions, market modifiers, strategic patrol pressure and chart markers are implemented. Helsingør now offers a dockside relief mission after liberation. |
| C04 | NOT VERIFIED | Cargo-backed grain manifests, success/retreat settlement and load effects. Normal-input voyage and retreat pass. Manifest persistence and one-time successful delivery pass in simulation. | Browser-verified coastal deliveries and channel retreat. Verified intelligence alters the blockade. A Copenhagen courier dispatch and revised grain payout are implemented. |
| C05 | NOT VERIFIED | Prize court adjudication and exclusive sale/donation in dist/rules.js and dist/war-map.js. Dispatch arrival and one-time donation pass in simulation. | A separate normal-input browser run captured, dispatched and donated Lark 1. Supply conversion, regional defence and recovery of captured ammunition are implemented. |
| C06 | NOT VERIFIED | Helsingør operation in dist/war-map.js. Merchant supply progression, liberation, normal entry and reload passed through browser controls. | Owner reports the combined playthrough complete. The merchant browser regression now completes post-liberation civilian relief before expansion. |
| C12 | NOT VERIFIED | Live shared capacities, timed refits and optional timber-funded expansion in dist/brig.js and dist/war-map.js. Desktop/touch refit and reload passed. Paid expansion and reconfiguration passed through browser controls. Duplicate prevention passed in simulation. | Three-build expedition comparison is recorded below. The preview now compares sailing fit, hull strength and surgery. Long-campaign balance remains unverified. |

## Developer evidence

- Baseline c689af6 passed 68 Node tests and five baseline probes. The current checkpoint passed 77 Node tests and five probes.
- All 105 Playwright tests passed on Edge for Windows in 72.4 seconds. Desktop and mobile emulation ran on an alternate local port because port 4173 was occupied. GitHub CI is [run 32](https://github.com/christopherpedersendk-web/privateer/actions/runs/46499005011).
- Browser tests used normal controls to name the captain and brig, reload the Journal, move one SSU from berths to cargo after discharging two sailors, pay 10 rdl. for a one-day refit, reload, sail to Helsingør and retreat with the grain manifest intact. The browser test runner reported 1.7 seconds for the refit test and 4.6 seconds for the blockade test. These are scripted timings.
- A separate normal-input browser voyage delivered 22 grain crates over four coastal crossings, liberated Helsingør, berthed through ordinary entry, expanded the named brig, moved space into cargo, saved and reloaded, and put to sea again. It took approximately 68 seconds in the recorded local run. Pointer timing read on-screen coordinates from the scene model. Inputs went through the normal controls and the test did not seed or alter game state directly. This browser run was separate from the combined playthrough that the owner subsequently reported complete.
- The prize walkthrough intercepted and boarded Lark 1, dispatched six prize sailors, returned to Copenhagen, waited for adjudication, then donated the vessel and saw it enter refit. It ran separately from the merchant liberation voyage.
- Screenshots show the implemented interface running in Edge. No physical iPhone/Safari testing was performed.

## Independent review

The project owner reports that independent review is complete. Add the verdict, exact reviewed commit and any findings to the release record before relying on the review for sign-off.


## Screenshots

- [Commission on desktop](screenshots/commission-desktop.png) and [mobile](screenshots/commission-mobile.png)
- [Shipyard on desktop](screenshots/shipyard-desktop.png) and [mobile](screenshots/shipyard-mobile.png)
- [War map](screenshots/war-map-desktop.png)
- [Helsingør after liberation](screenshots/helsingor-liberated.png) and [the expanded brig](screenshots/helsingor-expanded-brig.png)
- [Prize dispatch](screenshots/prize-dispatch.png) and [donation](screenshots/prize-donation.png)

## Chapter and fleet follow-up

The Journal checks existing campaign records for the first four chapters. A captain can adjudicate a prize before ever delivering blockade supplies. Liberation still depends on the harbour conditions.

The Shipyard offers merchant, blockade runner and privateer proposals. They reuse the existing space budget, live load validation and paid refit confirmation. The preview compares storage and accommodation capacities, as well as broadside strength. Verification of these choices in a balanced full voyage for each career remains open.

The Copenhagen prize court offers merchant conversion into supply ships and military assignment to regional defence, in addition to the existing sale and naval donation. Each disposition settles once. The registry distinguishes refitting, active supply and regional defence vessels. Type restrictions, save and reload, crew return, and different strategic effects are covered by Node tests. The earlier normal-input capture and donation screenshots remain evidence of that earlier gameplay checkpoint.

The developer evidence still has gaps for first-visit usability and physical iPhone/Safari. See the current verification status above for the combined voyage, review and career evaluation.

The follow-up gameplay commit was fcf9b9b30eb9632bd00d93017da3630d31accfc4. All 80 Node tests, five baseline checks and 105 Playwright tests passed locally. This run included the complete merchant liberation regression. The updated [campaign chapters](screenshots/campaign-chapters.png) and [privateer refit preview](screenshots/privateer-refit-preview.png) were captured from the running game. GitHub CI is [run 34](https://github.com/christopherpedersendk-web/privateer/actions/runs/46502709595).


## Career evaluation and courier objective

The [career evaluation](career-evaluation.md) records three normal-control blockade voyages on gameplay commit 9366725d699226ce01e2b7fd3d2057f3e2ce607c. It prompted a higher supply payout and clearer provisions estimates. The Admiralty also issues a sealed dispatch for the Helsingør resistance. The dispatch can be carried without cargo, survives retreat and reload, pays once, and changes local resistance, presence and support.

This gameplay commit passed 81 Node tests, five baseline checks and 108 Playwright tests locally on Windows with Edge, including mobile emulation and the complete merchant liberation regression. The full browser run took 74.4 seconds. [GitHub CI run 37](https://github.com/christopherpedersendk-web/privateer/actions/runs/46504250061) tracks the same gameplay commit. Physical iPhone/Safari and independent coverage of the follow-up gameplay commit are unverified.

The separate courier walkthrough accepted the dispatch, abandoned a first attempt, reloaded offshore, delivered it on a second crossing for 24 rigsdaler, berthed, and read the delivery confirmation in the Admiralty. [Courier delivery screenshot](screenshots/courier-delivery.png).

### Remaining release evidence

- The owner-reported combined playthrough and independent review need their evidence links and exact reviewed SHA on the release record. Follow-up review coverage of the newer gameplay changes is unverified.
- Physical iPhone/Safari and unfamiliar-player timing remain unverified. The current browser evidence covers Windows and emulated mobile viewports.
- The [soundtrack credit file](../../dist/music/CREDITS.md) identifies three recordings. The runtime also selects fifteen Flow tracks from dist/music. Git history identifies the artwork imports at f6f7bda and 4908da8 and part of the Flow soundtrack import at f6f7bda. The in-repository credits do not establish origin and redistribution permission for the full Flow and raster artwork inventory. Record the source and applicable permissions before release approval.


## Milestone implementation follow-up

Gameplay commit 1c5b7561a571142f9b2bc54a5186417e5c8ac715 passed 83 Node tests, five baseline checks and 109 Playwright tests locally in Edge on Windows. The browser suite checked the first-commission introduction, settings and audio persistence at a mobile viewport, and a dockside relief delivery following the ordinary entry into liberated Helsingør. Node tests checked magazine capacity and repeat settlement prevention for prize ammunition and verified that relief delivery requires liberation and only pays once. The Shipyard performance preview uses the same rigging and gun-weight factor as the sailing simulation.

- [First commission on mobile](screenshots/first-commission-mobile.png)
- [Settings and help on mobile](screenshots/settings-mobile.png)

The owner deferred further review. The acceptance status remains open for external evidence such as physical iPhone/Safari, long-campaign measurements and asset provenance.
