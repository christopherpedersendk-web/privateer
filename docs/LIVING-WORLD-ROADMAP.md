# Living World & Exploration — development roadmap

Owner direction, 8 December 2026. Baseline: GUI redevelopment PR #19, merge 9d8a8b6. The public release remains stable while gameplay changes are developed in reviewed PRs. This is the forward plan, not a claim that the features exist.

## Product goals
Make sailing itself the game: exploit the larger chart for navigation, reconnaissance, exploration and stealth. A changing war must be visible and causally connected to the player and independent faction activity. Discovery opens alternatives to occupied ports; liberation and reconstruction unlock better equipment, officers, crew and eventually specialized hulls. Preserve free sailing, trading and multiple viable careers. Avoid new permanent menus; use selected chart objects, temporary context and optional intelligence. Target 80–85% chart within the active sailing workspace where practical; measure actual usable pixels, not just CSS percentages, and preserve reachable controls on mobile.

## Thursday — chart, exploration and stealth
| ID | Priority | Scope | Dependencies | Acceptance |
|---|---|---|---|---|
| T1 | P0 | Regional detail, zoom-dependent coastal features, chart selection | GUI baseline | Existing chart routes remain navigable; useful detail appears at close zoom without shrinking map or revealing secrets |
| T2 | P0 | Visibility, line of sight, weather/light/trim and bounded detection | Existing weather, geometry | Island blocks direct detection; low profile, darkness and fog reduce detection; no through-land pursuit |
| T3 | P0 | Shadow, investigate, pursue, search last sighting, resume assignment | T2 | Enemy loses contact and searches recorded position, not actual player position; search bounded; normal patrol resumes |
| T4 | P0 | Fog hunting and evasion encounter, directional intermittent sound, hazards | T2/T3 | Both modes have meaningful success/failure/withdrawal; reefs and debris; no deadlocks; return to real voyage with consequences |
| T5 | P0 | Discovery model: unknown, rumour, sighted, confirmed; age intelligence | T1/T2 | Unknown site absent from UI; observation/shadowing reveals evidence, persistent knowledge; outdated report distinguished from live position |
| T6 | P1 | Contextual chart interactions, select ship/location | T1/T5 | Tap/click and keyboard alternatives; distinguish steering from selecting; no duplicate menus |
| T7 | P1 | Navigator, lookout gear and officers influence detection/discovery | T2/T5 | Existing bonuses applied once, capped and visible; no mandatory rare loot |

## Friday — intelligent enemy and operational world
| ID | Priority | Scope | Dependencies | Acceptance |
|---|---|---|---|---|
| F1 | P0 | Ship assignments patrol, blockade, escort, resupply, reinforce, hunt, intercept, retreat | T3 | Assignment has purpose, target and return state; no arbitrary spawning or immortal patrols |
| F2 | P0 | Local sightings and intelligence decay; last-known position and regional alert | T2/T3 | Only observed or reported sightings influence search; stale intelligence expires; save/reload does not grant omniscience |
| F3 | P0 | Discoverable British anchorages, depots, watch posts, encampments | T5/F1 | Bases have water approaches, finite stocks, assigned ships; reconnaissance reveals real routes and strengths |
| F4 | P0 | Smuggler havens/resistance hideouts | T5 | Early alternative shelter, limited supplies/repairs/recruitment; trust/exposure, no bypass of occupied-port controls |
| F5 | P0 | Actual supply and reinforcement routes; shadowing leads to destination discovery | F1/F3 | Convoys move and deliver once; interception reduces destination supply; player can follow routes without scripted quest |
| F6 | P0 | Resource-dependent British readiness, patrol replacement and repair | F5 | Losses reduce operational capacity; recovery consumes finite stocks and time |
| F7 | P0 | Strategic response and rerouting | F2/F6 | Repeated disruption changes escort/route/assignment; cooldowns and budgets prevent runaway difficulty |
| F8 | P1 | Commander personalities and capture/replacement effects | F1/F7 | Named commanders make distinct bounded choices |
| F9 | P1 | Visible allied/hostile operations and aftermath | F5/F6 | Map actors correspond to real world events, not decorative duplicates |
| F10 | P1 | Relocate exposed bases, stale intelligence | F3/F7 | Old site remains historical report, new site undiscovered until evidence |

## Saturday — liberation and progression
| ID | Priority | Scope | Dependencies | Acceptance |
|---|---|---|---|---|
| S1 | P0 | World Director on canonical day advancement, bounded event scheduling | F1–F7 | World evolves without player missions; deterministic replay; no double ticks or duplicate payouts |
| S2 | P0 | Multi-stage liberation: resistance, supply, intelligence, disruption, final operation | S1/F3/F4 | Multiple viable pathways including peaceful funding; existing local prerequisites preserved; no permanent deadlocks |
| S3 | P0 | Rebuild harbour via gold, goods, prizes; unlock services and equipment/personnel | S2 | Liberation materially changes access; reconstruction costs resources once and unlocks actual capabilities |
| S4 | P0 | Counterattacks and contested control, recovery paths | S1/S2 | Threat announced with time to respond; real British resources consumed; loss/recovery consistent with objectives, fleet and unlocks |
| S5 | P1 | Haven growth, trust, exposure, evacuation | F4/S1 | Overuse increases exposure; replacement path available |
| S6 | P1 | Specialist gear and rare loot tied to discoveries and workshops | S3/T7 | Acquisition changes capability; full locker choices and receipts preserved |
| S7 | P1 | Individual officers, traits, recruitment and progression | S3/T7 | Meaningful specialist trade-offs, actual availability and cabin costs |
| S8 | P1 | Faction reputation and competing objectives | S1/S2 | Crown, Navy, resistance, merchants, smugglers/neutral relations affect choices; no universal optimum |
| S9 | P1 | Experienced sailors and crew preservation | S3 | Veteran skills and loss matter, affordable recovery remains |
| S10 | P2 | Specialized schooner, brig-sloop, corvette, frigate | S3/S6/S7 | Distinct speed/draft/cost/visibility/crew; workshop supports hull-specific capacity; no dominant universal hull |

## Implementation sequence (dependencies override weekday labels)
A: T2/T3 detection and search foundation; T1/T5 discovery presentation and persistence. B: T4/T6 fog encounter and direct chart actions. C: F1–F4 assignments, intelligence, bases/havens. D: F5–F7 logistics and reaction. E: S1–S4 world director, liberation, reconstruction, counterattack. Then P1; defer multiple hull classes until foundations pass. These are milestones, not promises of calendar completion. Keep changes in narrow PRs. Parallel developers must agree interfaces before editing the same state or clock code.

## Architecture / developer contract
- Extend existing canonical s state, save hydration, regional campaign, harbour campaigns, officers, equipment, allied routes, maritime events and field rigging. Do not fork duplicate reputation, world clock, economy or reward ledgers.
- Deterministic pure rules for detection, search, discovery, assignments and world transitions; use saved RNG for simulation. World Director runs once per canonical elapsed day, never per render/frame. Real-time motion remains bounded by dt. Rendering never grants loot or changes strategic knowledge.
- Separate simulation truth from player knowledge and enemy observations. Player UI receives only disclosed intelligence; enemy targeting consumes sighting snapshots, never hidden live position. Define stable IDs, bounded numeric values and migration defaults; validate persisted route references and geometry. Currently traffic is reconstructed on load; explicitly migrate persistent assignment/intelligence state before claiming reload persistence.
- Preserve legacy non-commissioned saves, commissioned campaign progress, all existing transaction guards and prize adjudication. Every strategic mutation is idempotent and logged; no duplicate rewards, negative stock or bypassed access.
- Keep the chart dominant: use existing camera, coastline polygons and world-coordinate transforms. Distinguish rumour zones from confirmed sites; visibility and threat status conveyed through concise accessible labels, not colour alone. Use existing assets; licence new assets.
- Each PR includes tests for rules, integration, save migration, failure/recovery, keyboard/touch and desktop/mobile 360x740, 390x844, 1440x900. No weakening earlier assertions. Record exact SHA, CI evidence, actual rendered screenshots and remaining limitations.

## Sunday — release gate
Run npm test and full Playwright suite on exact head; no unexplained flakiness. Compare against PR #19 baseline (211 Node, 143 browser tests). Independent playthroughs: peaceful trader/resistance, stealth scout, aggressive privateer; both opening priorities, fog loss/recovery, follow convoy to hidden site, support haven, disrupt logistics, liberate/reconstruct, defend or recover lost harbour, save/reload and campaign conclusion. Verify visible causality, readable chart, actual new unlocks, bounded enemy pressure, no softlocks. Record human/device testing separately. Do not merge gameplay changes until review and owner approval.

## Current implementation status
Existing GUI is merged. Existing traffic already uses weather, daylight, low-profile and land line-of-sight for immediate chase, plus regional pressure; existing harbour campaigns and progression provide integration foundations. New systems above remain planned unless a specific PR records implementation and verification. First P0 slice: bounded last-known-position pursuit/search and coastal visibility. No new bases, fog minigame or persistent strategic AI are implied by that slice.
