# Release D career evaluation

Gameplay commit `9366725d699226ce01e2b7fd3d2057f3e2ce607c`. Three fresh modular campaigns used the normal Shipyard, Crew, Market and chart controls. Each carried six grain crates from Copenhagen to the same Helsingør coastal approach. Each captain retreated once, kept the cargo and tried again. The tests read the ship state and the position drawn by the game to capture evidence and time pointer input. They did not seed or write game state.

| Build | Outfit cost | Crew | Guns per broadside | Hold | Starting provisions | Sacks per sea day | Grain cost | Payout | Delivery margin | Crossing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Merchant | 0 | 24 | 4 | 32 | 18 | 3 | 91 | 108 | +17 | 10.74 s |
| Blockade runner | 40 | 20 | 2 | 26 | 18 | 2 | 83 | 108 | +25 | 9.56 s |
| Fighting privateer | 80 | 32 | 6 | 12 | 18 | 4 | 72 | 108 | +36 | 11.75 s |

Costs and payouts are in rigsdaler. Outfit cost includes 32 rigsdaler in privateer recruiting. Closing purses were 317, 285, and 256 rigsdaler. The merchant started on day 1, the blockade runner on day 3, and the privateer on day 4. Fitting time changes market prices, so the margins in this sample do not isolate the effect of ship design. The crossing times are scripted browser timings.

All three runs ended with undamaged hulls and retained their cargo and cash during retreat. Each retreat cost a day. The merchant had the largest hold, the blockade runner crossed fastest and had the lowest daily provision requirement, and the fighting privateer had the strongest available broadside and the smallest hold. The comparison used one route and did not measure relative combat success or long-campaign economy.

The original 84-rigsdaler reward left the starting merchant 7 rigsdaler short of the cargo price. The updated contract pays 18 rigsdaler per delivered crate and displays the expected payout in the approach. The Crew panel now shows the provision duration that actually fits the layout.

[Measured ship and voyage records](career-evaluation.json) · [Browser scenario](../../tests/e2e/game.spec.js)
