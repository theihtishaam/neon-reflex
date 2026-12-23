# How to keep two screens honest

At ring 26 the challenger goes from three points down to 19 ahead. A spectator wants to try that exact move. Their first three hits come in 190 milliseconds behind the previous player. What should the display say if the fourth hit is quick, but took two tries?

## The problem with a stopwatch

A fan can click wildly and still finish first. Our rule gives the win to the player with more first-try hits. Only a tie on clean hits lets speed decide. The risk was that the live screen could declare a time advantage while the final scorer awarded the duel to the other person.

## The workflow

We used OpenAI Codex for implementation, test design and repeatable browser inputs. The coding assistant also operated WebStorm. In JetBrains WebStorm we worked on the duel comparison and the cumulative margins in [pace.js](pace.js), formatted the implementation and ran [the eight margin tests](pace.test.js) through the IDE's Node.js test runner. We also made direct file edits and ran the larger suite from a terminal. The game itself runs locally without an AI service.

First we wrote concrete examples. One deliberately slow warm-up must have zero effect. A quick second try should count as a hit, but lose a clean hit. A late ring must invalidate later time comparisons. After correcting a mistaken expected offset in a test case, four tests still failed against the unfinished margin function.

Then we put the comparison into the live path. The function skips the warm-up, accumulates the clean-hit difference and subtracts the challenger's elapsed time from the prior player's. Both screens receive the same sequence of values. The final scorer still computes its verdict separately. All eight checks passed in the IDE.

One test generates 10,000 reproducible attempts against the sample. It asks whether the sign of the last live margin agrees with that separate verdict. Other cases cover invalid starts, expirations and missing opponents. Finally a browser test taps the rings, reads each display and checks that the leaderboard stays unchanged.

## What survived contact with the game

A first visitor has no opponent. A fabricated high score would make testing easy and undermine the competition. Instead the scoring engine plays out two labeled examples in memory on today's course. A fresh station can offer the comeback immediately. Once a real player leaves a qualifying split, their challenge takes that spot for a minute.

To reproduce, open this folder in WebStorm with Node configured and run **Neon Reflex - live margins**. For the independent two-window test, follow [the verification instructions](README.md#development-and-verification). All reported runs used automated input. A live audience test is still needed to learn whether visitors actually pass the challenge along.
