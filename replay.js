/* Score replay for the local, offline arena. Only the current round is retained. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./engine.js'));
  else root.NeonReplay = factory(root.Reflex);
})(globalThis, R => {
  'use strict';

  // Record hits relative to the inside of a ring. No cursor paths, absolute
  // coordinates, timestamps, or miss positions leave the canvas.
  function offset(dx, dy, radius) {
    if (![dx,dy,radius].every(Number.isFinite) || radius <= 0 ||
        Math.hypot(dx,dy) > radius) return null;
    return [Math.round(dx / radius * 100), Math.round(dy / radius * 100)];
  }
  function validOffset(p) {
    return Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) &&
      Math.hypot(p[0],p[1]) <= 101;
  }
  function frames(run, reference) {
    if (!run || run.drill || run.index !== R.COUNT || !R.validTrace(run) || !run.hits ||
        !Array.isArray(run.attempts) || run.attempts.length !== R.COUNT) return null;
    const other = R.validTrace(reference) ? reference : null;
    const series = [];
    let previous = 0, previousOther = 0, side = 0;
    for (let i=0; i<R.COUNT; i++) {
      const a=run.attempts[i], points=run.trace[i], award=points-previous;
      if (!a || a.index!==i || a.hit!==(award>0) ||
          !Number.isInteger(a.ms) || a.ms<0 || a.ms>R.limit(i) ||
          (!a.hit && a.ms!==R.limit(i)) || !Number.isInteger(a.misses) || a.misses<0) return null;
      const opponent = other ? other.trace[i] : null;
      const gap = other ? points-opponent : null;
      const swing = other ? award-(opponent-previousOther) : null;
      const direction = Math.sign(gap);
      const change = !!(direction && side && direction!==side);
      if (direction) side = direction;
      const aim = a.hit && validOffset(a.aim) ? a.aim.slice() : null;
      series.push({index:i,award,points,opponent,gap,swing,change,aim,
        ms:a.ms,misses:a.misses,hit:a.hit,deadline:R.limit(i)});
      previous=points;
      previousOther=opponent;
    }
    return series;
  }

  // Use the last reversal across ties. With no reversal, find the biggest
  // change in points. A first player gets a measurable personal highlight.
  function highlight(series) {
    if (!series?.length) return null;
    let focus=null;
    for (const f of series) if (f.change) focus=f;
    if (focus) return {index:focus.index,kind:focus.gap>0?'Took the lead':'Lost the lead'};
    if (series[0].gap!==null) {
      for (const f of series) if (Math.abs(f.swing)>Math.abs(focus?.swing || 0)) focus=f;
      if (focus) return {index:focus.index,kind:focus.swing>0?'Biggest gain':'Biggest loss'};
    }
    for (const f of series) if (f.hit && (!focus || f.ms < focus.ms)) focus=f;
    return focus ? {index:focus.index,kind:'Fastest hit'} : null;
  }

  // Use the leader captured before play. The just-finished run can itself
  // be first in the saved leaderboard by the time this is called.
  function review(run,reference) {
    const series=frames(run,reference), key=highlight(series);
    return key ? {series,key,opponent:series[0].gap===null?null:reference.name} : null;
  }
  return {offset,frames,highlight,review};
});
