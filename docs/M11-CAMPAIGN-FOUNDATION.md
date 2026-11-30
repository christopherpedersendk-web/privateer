# M11 / M11A — isolated campaign foundation prototype

Status: draft, not integrated, not approved for release. Base GitHub main 14e9f5ec1eaebea3e6810eedf82f68c193bac7a5 (v0.15.0). Existing GitHub CI and Pages deployment for that SHA reported success. The independent historic Site review has unresolved P0 browser-play/provenance/asset-rights work; this draft does not supersede that gate or claim baseline equivalence.

## Scope
- M11 opening narrative text and pure new-campaign metadata factory.
- M11A.1/.2/.4/.6/.7/.9 partial: fixed SSU budget, three presets, derived load limits, pure preview validation, achievement eligibility for sequential hull tiers and tests.
- Numbers are provisional design hypotheses: 100/130/160 SSU, provisional gunport/stock conversion limits. Magazine models total shot count; food uses 3 sacks per allocated unit. Existing 172 starter rounds and 18 sacks fit.
- No new campaign is exposed in the browser; this module is deliberately not loaded by index.html. No save schema, state, old market, combat, prize, refit, UI, assets or deployment changes. Existing playable version unaffected.
- The pure preview does not implement pricing, inventory resolution, port access, material consumption, time, persistence or atomic settlement. Broadside estimate is a conservative prototype, not a replacement for existing combat rules. Expansion eligibility is not authoritative until verified campaign events, transaction ledger and port rules are connected. Names are plain data and must be escaped/textContent-rendered in UI.
- Before integration: reconcile independent release gate; inventory all legacy capacity callers (campaign.js, rules.js, game.js, systems.js, loot-hazards.js, save.js and ocean.js), validate actual gun/crew rules, define costs, inventory resolution, legacy migration and atomic refit settlement, integrate new campaign separately, then build M12 GUI and independent C01/C12 playthrough.
- Tests: `node --test tests/campaign-foundation.cjs`; also added to npm test. Existing suite retained. No claim that browser acceptance or independent review is complete.

## Live modular brig checkpoint

The **New game** commission creates a versioned tier-one merchant layout. Saves created before this change and the initial first-visit session use legacy equipment rules. The two paths share the existing wallet, cargo, crew, officers, provisions, ammunition and damage state. The brig layout supplies the modular capacities and fitted equipment. An invalid or unsupported brig record falls back to legacy equipment rules so hydration preserves the voyage and contents.

The Shipyard lets players move space between modules, preview the resulting broadside and space budget, and confirm a priced, timed refit. Players can discharge sailors, unload consumables, sell cargo and dismiss officers before reducing capacity. The final confirmation checks the live load and wallet. The proposal is session-local. A successful refit is persisted and clears the proposal.

Focused tests cover rejection, transaction replay, reload, shared magazine limits, provision transfers and officer accommodation. The normal-control Playwright scenario refits and reloads the same brig on desktop and a touch-emulated viewport.

First-visit onboarding for the modular campaign, the Release D ship diagram, story-gated hull expansion and strategic campaign systems remain open.

## First Free Harbour development slice

Helsingør is the first liberation target. Its short existing chart leg from Copenhagen lets a merchant brig make supply voyages and recover from a failed run without a long detour. Its position on the Øresund makes reopened access consequential within the campaign's fictional blockade scenario.

The versioned war map uses the existing ten ports and tracks local presence, supplies, resistance and Danish support. Military strongholds reject entry. A blockaded berth launches the existing night-run scene with a bounded grain manifest. Retreat and failure return to the same offshore voyage. The ledger reports dated harbour conditions. Copenhagen retains legacy naval and market services for all save modes.

The prize court adjudicates delivered prizes in Copenhagen. A captain can sell or donate an adjudicated ship once. Donation adds Danish support, reduces British presence and registers the ship as refitting before it becomes active. Prize pickup, loss risk and dispatch time use the existing simulation.

Tribute and military victory are optional. A merchant can build liberation readiness with repeated grain deliveries. A final run with four or more grain crates reopens Helsingør for routine entry and allows a structural expansion there or in Copenhagen. Expansion costs cash, timber and time and preserves the installed layout. The later entitlement remains locked.

Developer coverage combines simulation fixtures for successful delivery, adjudication, liberation and expansion with normal-control browser evidence for the Shipyard and a recoverable blockade retreat. The full normal-control capture-to-liberation path, balance measurements, physical-device testing and independent acceptance remain open. Broader intelligence routes, fleet dispositions, strategic service and patrol variation, and the final visual treatment remain incomplete.

### Browser-verified merchant liberation

The coastal approach starts in the western shallows with fewer patrol lanterns and more time than the channel. Both routes use the same cargo-backed manifest and fail or retreat to the same chart position. A successful coastal voyage exercised all four supply runs, the liberation landing, ordinary entry, structural expansion, an additional cargo allocation, reload and departure through browser controls. The test read the vessel and harbour marker positions to time pointer input and never seeded or mutated the running state. It took approximately 68 seconds on Windows Edge. The resulting screenshots are developer evidence.

Strategic control also changes local repair, recruitment and provision rates, market pressure and patrol activity. Filing verified intelligence once can reduce British presence and strengthen resistance. The chart symbols share the legend in the campaign ledger.
