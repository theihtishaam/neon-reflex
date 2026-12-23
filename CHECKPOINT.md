# Neon Reflex · Test record

**23 December 2026** · Windows, Node 26.13.1, Playwright 1.62.1, headless Chrome 159.0.8154.113. The game ran from local files. The optional second screen was a second browser window. All controls below used automated inputs.

## Scoring and replay

All 45 Node tests passed. The checks include 10,000 simulated full runs and a separate sweep of 10,000 duel variations. The latter checks the live advantage against the independently computed verdict. The WebStorm Node.js test runner passed all eight tests in pace.test.js. Those eight are included in the 45.

## Two-window endurance

With both windows kept open and the network disabled, the standalone file completed 500 pairs. Each pair consisted of a 36-hit ranked run, an offer, a warm-up, six measured targets, a verdict and an automatic reset. The test dispatched synthetic pointer events on the playing canvas and accelerated both play and idle time. Audio was muted.

| Check | Observed |
| --- | --- |
| Completed play sessions | 500 ranked runs and 500 duels |
| Successful hits | 21,500 including 500 approaches |
| Extra off-target presses | 166 deliberate errors |
| Decisions | 167 wins, 333 defenses |
| Player and crowd | Matching six margins and verdict in every pair |
| Leaderboard | Stayed capped at ten, unchanged across every duel |
| Reset | No stale run, replay or challenge at the next start |
| Uncaught page errors | 0 |

This checks state transitions. It does not measure human throughput, monitor latency or an entire day of physical use. See booth-relay.cjs and the README for reproduction.

## Timing and recovery

- In a separate Chrome run, 250 accelerated resets alternated between unattended and partially played rounds. A fully untouched start through return to home took 69.215 seconds on the wall clock.
- Ten consecutive automated rounds at normal clock speed recorded 360 hits in 59.164 seconds. Across 8,267 animation callback intervals, the 95th percentile was 7.1 ms and the maximum was 41.7 ms. These values are from a single run on one machine. They are neither display refresh rates nor input latency.
- The first standalone run hit the test harness's five-second navigation limit during concurrent video encoding. The same test completed after encoding finished without changing that limit. No uncaught page errors appeared in the successful run.
- Blocked storage, blocked popups, mid-run quit, score retention, midnight rollover, practice isolation and idle closure passed. The actual keyboard and pointer paths were exercised with Playwright mouse and emulated touch.
- On the sample race, the browser test checked all six margins on both screens, finishing 220 ms ahead. A separate real handoff in the automated test finished 425 ms ahead. The video shows a third scripted sequence that finishes 360 ms ahead.
- The sample invitation, active offer and duel results were checked at 320 × 568, 390 × 844, 568 × 320, 844 × 390, 1366 × 768 and 1440 × 900. The independent suite also covers the full-run recap, leaderboard and replay.

## Remaining field checks

Use a clean browser profile on the actual booth PC. Check the physical mouse, touch calibration, sound, popup permissions, viewing distance, sustained thermal performance, and whether a new visitor can play and understand the result without prompting. No in-person playtest or event attendance is claimed.
