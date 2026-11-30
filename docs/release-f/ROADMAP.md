# Release F — The Living Kattegat: prioritised roadmap

Owner direction: competing opening opportunities, distinctive harbours and stakeholder favour, mission variety, useful naval contributions and individual officers; recover damaged rigging at sea. Baseline main 27dcbd94418d8174ef7662a5e125762d47cdc5db; GUI draft PR #16 remains separate, reconcile its eventual merge rather than overwrite it. Existing independent E release gate stays open.

| Order | Milestone | Scope and acceptance |
|---|---|---|
| 0 | M21A / M21B | Baseline independent validation remains required; implement field repairs immediately. |
| 1 | M23.1–3 + M24 + M25 + M26 vertical slice | Fresh commission offers storm relief Helsingør (grain/timber) versus authorised gold shipment to Aarhus (mission cargo, not free wallet money). Both reachable from the opening: remove existing Helsingør-first gating only for lawful early opportunities; no ordinary docking bypass. Actual travel, costs, deadline and stakeholder/harbour effects; late/partial outcomes, save/reload, no duplicate payouts. |
| 2 | M28 first delegation slice | Use one already settled and operational donated supply ship or funded charter for the other opening objective; actual resources, timing, exclusive reservation, risk and bounded rewards. No fleet requirement for early progress. |
| 3 | M23–M26 | Expand event chains, harbour profiles, local stakeholders and mission templates: rescue, escort, intelligence, salvage, resistance funding, reconstruction; six mechanically distinct local campaigns, different valid orders. |
| 4 | M27 | Individual officers with graded ability, wage, perk and situational drawback (rats/fog), actual effects, experience and cabin tradeoffs. |
| 5 | M28–M29 | Regional naval missions, visible allied vessels, finite British response and differentiated legacy. |
| 6 | M30 | Independent fresh-save contrasting playthroughs, balance, GUI, provenance, migration and regression approval. |

## M21B implementation
Passive rigging recovers to 35% in unpaused open water. Crew order repairs to 60%, and spending one actual canvas crate raises the target to 80%. Rates 1.6 and up to 3.2 percentage points per simulated sailing second, active rate scaled by crew and navigator bonus. These are provisional pacing values. Orders cannot start or progress in battle, smuggling, or harbour approaches, and clear at battle entry, defeat or docking; already-spent canvas is not refunded. Current damage remains meaningful and full repairs require port. Time acceleration uses the same fixed-step simulation. No free hull repair or combat healing. Test module plus one game-harness test are included in npm test. Manual browser review and balance pending.

## Dependencies and safeguards
Use one existing wallet/cargo/prize/war-map ledger. A sealed gold consignment must reserve real hold space, have a unique ID, and not be convertible into spendable funds. Stakeholder favour and local milestone contributions must be traceable and bounded. Mission deadlines use actual game days, not wall time; no automatic unrecoverable failure. Each choice changes the world, not just rewards. Keep GUI chart-first; show opportunities, due dates, requirements, consequences, assistance and outcomes. Keep M21A/C11 independent review open; no merge or deployment without approval.
