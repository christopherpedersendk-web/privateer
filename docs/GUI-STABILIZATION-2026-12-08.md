# GUI stabilization follow-up — 2026-12-08

Review of the P0/P1 findings in GUI-ACCEPTANCE-REVIEW-2026-12-08.md. PR #19 remains draft. Implementation reviewed at eee3a8ea207053ba58b0a7eae4e92cc23fe2afe3; this document is a subsequent evidence-only update.

## Evidence reproduced

- Exact source archive from GitHub Actions run 48084851709, artifact 16176759365: REVIEW-COMMIT.txt identifies eee3a8ea207053ba58b0a7eae4e92cc23fe2afe3.
- Independently extracted and ran npm test on that source: 211/211 Node unit/simulation tests passed; all five baseline probes passed. Ran node --check on all dist/*.js and tests/e2e/game.spec.js: passed.
- Four additional independent VM-harness checks passed: default harbour on load and arrival, campaign overview/navy route without resource changes, dispatch quote and no immediate payment/duplicate resolution, and priority control markup before encounter scroll area. These are logic/markup checks, not browser geometry tests.
- Retrieved and visually inspected real desktop/mobile Playwright screenshots from runs 48081435348 and 48083589806, including harbour, sailing, shipyard, campaign, combat and victory. Earlier screenshots revealed excessive persistent report/header space; compact receipts, compact mobile port controls and non-shrinking encounter rows have been committed.
- Local browser attempts to load localhost and the local file both returned ERR_BLOCKED_BY_ADMINISTRATOR. Offline npm ci lacked cached Playwright packages. Do not describe the independent full browser playthrough as completed.
- The source snapshot and browser screenshot CI artifacts have been added to support repeatable review. Source snapshot contains tracked files only, exact PR head and commit reference; no runner credentials or environment files are collected. Retention is seven days.

## Findings

| ID | Status | Evidence / corrective action |
| --- | --- | --- |
| GUI-01 (P0) | PASS on prior complete CI; final regression pending | Mobile canvas minimum passed in completed 48081435348 and 48083589806; thresholds unchanged. |
| GUI-02 (P0) | OPEN | Exact code head Node 211/211 + five probes independently passed. Final browser CI 48084851709 still running when checked; no complete green result asserted. |
| GUI-03 (P1) | Corrected and passed in prior CI | Failure screenshot showed freshly reset harbour instead of seeded victory. Repeated viewport fixtures now await uniquely named commission before seeding. 48083589806 had no victory failure/flaky test. |
| GUI-04 (P1) | Corrected and passed in prior CI | Admiralty test uses Campaign > Missions and navy; no campaign-navigation failure in 48083589806. Resource-neutral navigation independently checked on current code. |
| GUI-05 (P1) | Correction committed; verification pending | Fixed priority area for docking, repairs, route. CI 48083589806 exposed two click failures: nested grid compressed contact rows, intercepting clicks. Replaced shrinking tracks with non-shrinking flex rows and retained original click assertions. Added crowded scenario at 1440x900, 390x844, 360x740 and compact receipt checks. |
| GUI-06 (P1) | Implemented; prior CI + independent logic evidence | New commission, docked save load, normal harbour arrival and return after defeat use HarbourHome. Market is explicit destination. At sea Harbour still shows market intelligence. Six service test passed in 48083589806; current-head load/arrival independently checked. |
| GUI-07 (P1) | PARTIAL / NOT VERIFIED | Real prior CI screenshots reviewed. Corrections for cramped mobile port workspace and reports made. Exact-head rendered screenshot review, physical touch/keyboard verification, independent normal-player campaign completion remain outstanding. |

## CI history

- 48081435348: Node pass; browser 140 passed, 1 flaky (victory), 1 failed (Admiralty navigation). Mobile canvas failure no longer reported.
- 48083589806 (5d66b45): Node pass; browser 140 passed, 2 failed, no flaky reported. Failures: commissioned encounter click and shadow merchant click; Playwright reported pointer events intercepted by secondary scroll region/priority row/adjacent event. Fix: prevent flex row shrink, allow complete contact cards to scroll, increase desktop dock height modestly. No assertions relaxed.
- 48084851709 (eee3a8e): Node job passed and exact source snapshot available; browser E2E was in progress at review time.

**Verdict: HOLD / NOT VERIFIED for merge.** Do not merge until the exact implementation passes the complete browser regression suite with no unexplained flakiness. Review latest screenshot artifact, particularly mobile harbour/services, crowded encounters and combat. Normal human campaign and physical-device acceptance are still separate release gates. No gameplay balance, save schema, asset licence or transaction-rule changes intended. No merge or deployment performed.
