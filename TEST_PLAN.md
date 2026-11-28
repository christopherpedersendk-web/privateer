# Kattegat Privateer v15 — Test Plan

## Local Launch
1. Download `Kattegat_Privateer_v15_Test` from Google Drive (or extract `Kattegat_Privateer_v15_Test.zip` over `dist/`).
2. Run `python3 -m http.server 8000` inside the folder and open `http://localhost:8000`.

## New Mini-Game: Smuggler's Night Run
1. While docked in any port, click **Smuggler’s Night Run** in the Orders panel.
2. Steer with `ArrowLeft` / `ArrowRight` or tap/click the water to navigate around rocky reefs and sweeping British patrol lantern cones.
3. Collect golden contraband crates (`+18–33 rdl.` each) and reach the **Hidden Cove** before the 32s timer expires:
   - Verify cash payout (`25 + loot`), bonus contraband Coffee crate when hauling 3+ crates, and 1 world day advancing.
   - Verify hitting a reef deals 4 hull damage and aborts the run; lingering in a patrol lantern for >0.55s aborts the run with a warning bell.

## Music & Shanty Expansion (4+ New Shanties)
1. Enable Music and press `N` or click `Shanty ⏭` across all four scenes:
   - **Port:** *Haul Away, Joe* (MP3), *Copenhagen Quay Jig (6/8)*, *Elsinore Tavern Hornpipe (4/4)*
   - **Sailing:** *Leave Her, Johnny* (MP3), *Kattegat Wind (6/8)*, *Skagen Bound (4/4)*, *Sound of Kattegat (6/8)*
   - **Combat:** *Pirates of the Quarantine* (MP3), *Broadside Reel (6/8)*, *Cannonade Jig (6/8)*
   - **Smuggler's Night Run:** *Night Watch Shanty (6/8)*, *Moonlit Shoals (4/4)*
2. Verify harmony + bodhrán percussion layers play cleanly and respect volume sliders, `M` mute-all, and tab visibility.

## Graphics & Atmosphere Upgrades (5)
1. **Layered Ship Details:** Inspect player and enemy ships for inner deck planking, gunports, and bowsprit.
2. **Harbour Waterfront Lanterns:** Enter any harbour and verify warm glowing waterfront lanterns alongside gulls and bobbing buoys.
3. **Weather Lighting Mood:** Confirm warm sunlit haze on Calm days and darker storm tint on Squall days.
4. **Custom Moonlit Night Run Canvas:** Confirm moonlight water shimmer, sweeping lantern cones, rocky reefs, floating crates, and the glowing Hidden Cove.
5. **Restart & Save Hygiene:** Reload with a v4 save and click `New game` -> `Start new game` to verify `s.smuggle`, particles, and audio reset cleanly.
