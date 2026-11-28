# M0 baseline audit

Inspected 25 November 2026. Existing Site version 8, source commit `3f122419aaf9532155bdd52786626020ea0a0738`. Source recovered through the existing Sites repository. The first helper invocation failed before checkout creation; retry with diagnostic error output successfully restored the same source.

## Inventory and architecture

Fourteen game files in `dist`, plus hosting manifest. No package dependencies, test runner, build step or existing automated tests. Canvas 2D draws sailing, harbour and battle scenes. `denmark.js` contains original geographic chart geometry and ten actual ports. `harbour-art.js` draws original harbour art. `campaign.js`, `progression.js`, `game.js` and `ocean.js` share one global canonical state. `camera.js`, `hud.js`, `restart.js` and `audio.js` provide presentation and controls.

## Feature baseline

| Area | Existing functionality | Gaps identified |
| --- | --- | --- |
| M1 | Free sailing, chart camera, plotted routes, coast blocking | No wind response or grounding damage |
| M2 | Random harbour gate, moorings, collision recovery, safe-speed berth | No explicit port availability metadata |
| M3 | Integer one-crate trades, repairs, recruitment, hails and purchase history | Handler trusted disabled buttons; no transaction ledger; missing rigging/gun repair; potential narrow-spread local arbitrage |
| M4 | Moving merchants and pursuing warships | No privateer class; endpoint rejoin direction defect |
| M5 | Four ammunition types, moving projectiles, boarding, sinking, retreat | Invalid arcs/ranges spent ammo; enemy ammo unlimited; no rigging state or escape/surrender morale logic |
| M6 | Prize crew, transit and collection | No unique prize identity; fixed one-day travel and flat loss risk; minimal ledger |
| M7 | Honour thresholds, intelligence and training | Low-value scuttles earned service; every surrender generated intelligence; paid practice bypassed royal progression |
| M8 | Hull, rigging, hold and gun upgrades | Full broadside ignored crew and damaged guns |
| M9 | Three level 1–10 skill paths | No centralized curves; training primarily paid from routine practice |
| M10 | Restart dialog, compact HUD, procedural score, credits | No save schema/validation; recordings only listed as recommendations |

## Baseline evidence

`node tests/baseline.cjs` initially passed new state and randomized harbour creation. It failed schema version, invalid broadside inventory preservation and unique prize identity. Those probes now pass. Baseline browser inspection confirmed the sailing HUD, contacts and controls.

## Decisions

- Retain all ten existing ports, satisfying the earlier user request for more actual ports. The roadmap's seven-port baseline becomes a minimum, and ten-port tests cover the retained roster.
- Keep the current buildless engine and original map/art. Extract shared simulation rules without replacing the renderer or interaction model.
- Preserve four ammunition choices, including the existing signal shot. The three required damage profiles remain distinct.
- World days advance per 85 chart distance or a dock-work day. Harbour handling, combat, pause and ledger interaction freeze the calendar. This preserves the existing clock model and makes prize due dates deterministic.
- Keep normal single-player local saves. No server economy or multiplayer is introduced.
