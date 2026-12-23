/* Six-ring duel comparison. No player names or pointer positions. */
(function (root, make) {
    if (typeof module === 'object' && module.exports)
        module.exports = make(require('./engine.js'), require('./replay.js'), require('./duel.js'));
    else root.NeonPace = make(root.Reflex, root.NeonReplay, root.NeonDuel);
})(globalThis, (R, Replay, Duel) => {
    'use strict';

    function attach(run, ticket, sample = false) {
        if (!ticket) return null;
        const legs = run.attempts.slice(ticket.start, ticket.end).map(a =>
            Object.freeze({ms: a.ms, clean: a.misses === 0}));
        return Object.freeze({...ticket, legs: Object.freeze(legs), sample});
    }

    // If the highlight timed out or started the course, find a genuine alternative.
    // Keep the replay highlight intact and identify the fallback as a different moment.
    function invite(run, key, now) {
        if (!Number.isInteger(key) || key < 0 || key >= R.COUNT) return null;
        const focus = Duel.offer(run, key, now);
        if (focus) return attach(run, focus);
        if (!run || run.index !== R.COUNT || run.drill || run.attempts.length !== R.COUNT) return null;
        const hits = run.attempts.filter(a => a.hit && a.index !== key && a.index > 0)
            .sort((a, b) => a.misses - b.misses || a.ms - b.ms || a.index - b.index);
        for (const hit of hits) {
            const other = Duel.offer(run, hit.index, now);
            if (other) return attach(run, {...other, alternate: true});
        }
        return null;
    }

    // Re-create the film's turning point on today's course with the real scoring rules.
    // Both players are examples and neither result is inserted in a scoreboard.
    function example(day, now) {
        const leader = R.create(day, 0), chaser = R.create(day, 0);
        for (let i = 0; i < R.COUNT; i++) {
            R.strike(leader, leader.opened + 650, true);
            if (i === 15) R.strike(chaser, chaser.opened + 310, false);
            R.strike(chaser, chaser.opened + (i < 5 ? 820 : i === 15 ? 620 : 420), true);
        }
        const review = Replay.review(chaser, leader);
        const key = review.key.index;
        const ticket = attach(chaser, Duel.offer(chaser, key, now), true);
        return {
            ticket, from: review.series[key - 1].gap, to: review.series[key].gap,
            gaps: review.series.slice(ticket.start, ticket.end).map(frame => frame.gap),
            path: chaser.path.slice(ticket.start - 1, ticket.end)
        };
    }

    function margins(ticket, attempts) {
        // Both the audience and the player see the same cumulative advantage.
        // The approach sets the origin. Its time never enters the result.
        if (!ticket?.legs || !attempts.length) return [];
        let clean = 0, ms = 0, valid = attempts[0].hit;
        return attempts.slice(1, R.SPAN + 1).map((shot, i) => {
            const target = ticket.legs[i];
            valid = valid && shot.hit;
            clean += Number(shot.hit && !shot.misses) - Number(target.clean);
            ms += target.ms - shot.ms;
            return {clean, ms, valid};
        });
    }

    return {invite, example, margins};
});
