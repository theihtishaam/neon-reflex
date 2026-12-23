# Neon Reflex

**Can the next person in line beat the six rings that changed the lead?**

In a ranked run, hit 36 gold rings. The white diamond shows where to go next. The game finds the shot that decided the lead and lets the next visitor take on that stretch in seconds, even after the first player has left.

## Try it with one player

Open **index.html** in Chrome with the source folder intact. Choose **Try a duel → Play six**. Hit one warm-up ring, then six measured targets. The sample challenger was three points behind at ring 25 and 19 ahead at ring 26. Beat six clean hits in 2.520 seconds. A clean hit means the first press lands inside the ring. The sample runs through the real scoring system on today's layout and never enters the leaderboard.

## Play with the people in line

No build step, sign-in, asset download or internet is needed.

1. Choose **Start run**, press Enter or press Space.
2. Click or tap inside each gold ring before its outer arc disappears. A miss breaks the streak, but you can retry until time runs out. The diamond previews where to move next.
3. Check your score, alias and rank. The three splits show how many rings you hit and points you earned at each speed. Select **Play again** to race the same course.

The second run unlocks the race chart if the first player scored. Each bar compares your cumulative points with the leader after the same ring. Above the line means you were ahead, below means behind, and a white tick means a tie. The chart rescales to the largest absolute gap in the race. Hover over a bar to inspect the exact margin. The final recap identifies a comeback or the single ring where you lost the most ground. A tie alone never counts as a lead change.

Use **M** for sound, **Esc** to leave a run, or the header buttons for those controls and full screen. The game honors the browser's reduced-motion preference for hit effects.

## Pass on a challenge

Choose **Pass on** after a qualifying finish, or let the result screen reset. On the welcome screen, the next visitor can choose **Beat the split** or start a normal ranked run. The single-use offer expires one minute after the original finish. A full new run replaces it. Without a live offer, the clearly marked sample is available.

The game finds six consecutive hits around the replay highlight with a successful hit immediately before them. If the highlight cannot anchor a fair race, the game looks for an alternate completed section and labels it **Fast split**. No qualifying section means no invitation from that player.

Both players approach the same first measured target from the previous ring. The approach must land but adds no time to the comparison. All six measured targets must land before their individual deadlines. More first-try hits wins. Equal clean counts go to the lower total time, with an exact tie scored as a draw.

The player and crowd see the challenger's cumulative advantage. When the clean counts match, +120 means the challenger has saved 120 milliseconds. When they differ, the clean-hit gap takes priority. The highlighted column marks the original key ring. Only the 36-ring race can change the rankings.

## See the deciding ring

Choose **Replay** after any scored round. It opens on the final lead change. If neither player overtook the other, it highlights the biggest single-ring gain or loss. Your first run, a tie on every ring or an opponent with no recorded pace opens on your fastest hit.

Use the slider, arrow buttons or keyboard to move through the 36 rings. **Home** and **End** jump to the first and last ring with the slider focused. **Key ring** returns to the highlight. **Results** or **Esc** closes the review. Moving through the replay resets the 20-second idle timer. An unattended replay automatically closes and the booth returns to the start screen.

The diagram shows the previous, current and next positions on a compact map. The lime dot marks the successful press relative to the ring, rounded to 1% of its radius. Each ring shows its deadline, time used, points, off-target count if any, and the gap to the starting leader when available. A timed-out ring has no hit dot. An off-target press counts against the streak. Its location is never recorded. The audience sees the highlight and the score chart. Only the player sees the shot diagram.

## Practice a specific sequence

Choose **Train 6** on a result to replay the six rings that most challenged you. Hit the warm-up ring first. The same six positions then appear with their original deadlines. The display counts first-try hits as **Clean**. A hit after a stray tap still advances the drill. An expired ring uses the full deadline. Compare your clean count and total time against the original sequence, then choose **Retry 6** or **Play again** for a ranked run.

The game picks a continuous six-ring section within one speed. It prioritizes fewer clean hits, then more timeouts, more stray taps, greater share of the available time used and finally the earliest section. Each candidate needs a preceding warm-up position and at least three rings with input. A run needs six hits overall. No segment extends past your last input. The drill stays hidden without enough observations.

The warm-up restores the approach to the first scored position and is excluded from the comparison. Times add per-ring durations rounded to milliseconds. Repeating a familiar pattern can affect the result. Compare on the same device with the same window size. This feedback describes one run only. Practice attempts stay in memory, never change the leaderboard and never appear as live competition. The audience sees the score to beat while you practice.

## Run a booth

- Use one station with the same display size, zoom, input device and browser throughout a competition. The board is local and intended for friendly play.
- Select **Leaderboard** and **Second display**. Allow the popup, move that window to the audience monitor, then choose **Back** on the player screen. Keep the player window visible. Reopen the audience window after reloading the player page.
- The audience sees the live score, streak, progress, result and top ten. During a duel the top three stay visible below the six-ring comparison. A new attempt starts with zero points. After both players have resolved the same number of rings, a signed gap shows the challenger's score minus the leader's score at that point. The comparison uses the leader captured at the start of the run. Older records without per-ring history still rank but do not produce estimates.
- An untouched game ends by itself. The result and the player-side leaderboard return to the invitation after 20 seconds. The audience window stays open. Each course and scoreboard use the station's calendar date at the start of play, even across midnight.
- Generated aliases, results and per-ring point totals stay in the browser. Hit offsets stay in the current run's memory. The leaderboard never stores shot diagrams, pointer paths or hit coordinates. No personal names or contact details are collected. File storage varies by browser. When storage is blocked, a notice appears and the current tab keeps scores until it closes or reloads.

For more predictable storage, serve this folder on the booth machine with `python -m http.server 8041 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8041/). This also works offline. Keep the same address, port and browser profile for the day. Use a separate profile for practice to keep test scores off the event board.

## Scoring

Every day has 36 positions. A deterministic generator starts at center, rejects short hops and limits jumps in normalized coordinates. The countdown takes 1.95 seconds. A fully unattended course then takes 46.8 seconds before results.

| Speed | Rings | Time per ring |
| --- | --- | --- |
| 01 | 1–12 | 1,550 ms |
| 02 | 13–24 | 1,300 ms |
| 03 | 25–36 | 1,050 ms |

Each hit earns 100 points, up to 100 more for speed and five per prior consecutive hit, capped at 50 bonus points. The mathematical maximum is 8,725. Accuracy is hits divided by (36 + off-target presses). Median hit time includes successful attempts only. Ties favor higher accuracy, then faster median time, then the earlier finish. The board keeps ten positive scores. The progress strip uses green for hits, pink for expirations and gold for the current ring.

## Development and verification

The app runs without third-party packages. The game uses original Canvas artwork and synthesizes its sound effects with Web Audio. The [MIT license](LICENSE) covers this project. See [how the comparison was built in WebStorm](AI_SHOWCASE.md).

| File | Role |
| --- | --- |
| engine.js | Daily course, deadlines, points, score trace, ranking and focus selection |
| replay.js | Highlight selection and relative hit locations |
| duel.js | Eligible windows, expiry and final duel verdict |
| pace.js | Sample race, anonymous six-ring reference and live margins |
| app.js | Pointer events, canvas, sound, storage, screens and audience updates |
| art.js, index.html and four CSS files | Original scene, controls, layouts and charts |

Run all 45 dependency-free checks in Node. The shared WebStorm configuration **Neon Reflex - live margins** runs the eight pace cases alone.

```sh
node --test engine.test.js replay.test.js duel.test.js pace.test.js
```

For browser verification, use an installed Chrome and Node 24 or newer. Only development requires Playwright. Install it in a development copy if absent.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
node booth-duel.cjs
node booth-check.cjs
node booth-relay.cjs
```

The first script tests a real two-window browser session with automated taps and a controlled clock. The second checks mouse, touch, practice, replay, storage failure, popup recovery, rollover and reset. The third alternates a complete score attempt and a six-ring challenge in the same two windows, with synthetic pointer events and accelerated time. The relay checks the result, all six display labels, the ranked board and the idle reset on every pair.

To repeat the extended checks in PowerShell, run the scripts separately. Avoid running a video encoder or capturing screenshots during the wall-clock test.

```powershell
$env:NEON_ROUNDS = '250'
$env:NEON_WALKAWAY = '1'
$env:NEON_ACTIVE_ROUNDS = '10'
node booth-check.cjs
$env:NEON_PAIRS = '500'
node booth-relay.cjs
```

If Chrome is in a custom location, set CHROMIUM_PATH to the executable. For the standalone file, set NEON_HTML to its absolute path. See [the test record](CHECKPOINT.md) for measured results and checks still needed at a physical event.
