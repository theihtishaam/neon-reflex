// An anonymous challenge lives only on this station, for one minute.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.NeonDuel = make(root.Reflex);
})(globalThis, R => {
  'use strict';
  // Both players must hit the same approach target before the measured split.
  function offer(run, key, now) {
    if (!run || run.drill || run.index !== R.COUNT || run.attempts.length !== R.COUNT ||
        !Number.isInteger(key) || key < 0 || key >= R.COUNT || !Number.isFinite(now)) return null;
    const incoming = run.attempts;
    const candidates = [];
    for (let start = 1; start + R.SPAN <= R.COUNT; start++) {
      if (key < start || key >= start + R.SPAN || !incoming[start-1].hit) continue;
      const part = incoming.slice(start, start + R.SPAN);
      if (!part.every((a,i) => a.index === start+i && a.hit && Number.isInteger(a.ms) &&
          a.ms >= 0 && a.ms <= R.limit(a.index) && Number.isInteger(a.misses) && a.misses >= 0)) continue;
      candidates.push({start, distance: Math.abs(start + 2.5 - key)});
    }
    const best = candidates.sort((a,b) => a.distance-b.distance || a.start-b.start)[0];
    if (!best) return null;
    const {start} = best;
    const {clean, ms} = R.measure(incoming.slice(start, start + R.SPAN));
    return Object.freeze({day:run.day,start,end:start+R.SPAN,key,clean,ms,expires:now+60000});
  }
  function active(ticket, day, now) {
    return !!ticket && ticket.day === day && now < ticket.expires;
  }
  function begin(ticket, day, wallClock, opening) {
    if (!active(ticket, day, wallClock)) return null;
    return {...R.create(day,opening),index:ticket.start-1,end:ticket.end,drill:ticket,duel:true};
  }
  function compare(target, score) {
    const swing = score.clean - target.clean;
    if (swing !== 0) return swing > 0 ? 'Beaten' : 'Defended';
    if (score.ms === target.ms) return 'Draw';
    return score.ms < target.ms ? 'Beaten' : 'Defended';
  }
  function result(run) {
    if (!run?.duel || run.index !== run.end || run.attempts.length !== R.SPAN+1) return null;
    if (!run.attempts[0].hit) return {outcome:'No warm-up'};
    const score = R.measure(run.attempts.slice(1));
    if (score.late) return {outcome:'Incomplete',score};
    return {outcome:compare(run.drill,score),score};
  }
  return {offer,active,begin,result,compare};
});
