/* Neon Reflex | engine and tournament rules. No DOM, I/O or global game state. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Reflex = factory();
})(globalThis, () => {
  'use strict';
  const STAGE_SIZE = 12;
  const COUNT = 3 * STAGE_SIZE;
  const dayKey = (d = new Date()) =>
    [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  function sequence(day) {
    let seed = Number(day.replace(/-/g, '')) || 1;
    const random = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
    let out = [{x:.5,y:.5}];
    while(out.length < COUNT) {
      const x = .08 + random()*.84, y = .08 + random()*.84, last = out.at(-1);
      const distance = Math.hypot(x-last.x, y-last.y);
      if (distance >= .275 && distance <= .75) out.push({x,y});
    }
    return out;
  }
  function create(day, now) {
    return { day, path: sequence(day), start: now, opened: now, index: 0, end:COUNT, attempts:[], misses:0,
      hits: 0, late: 0, stray: 0, points: 0, chain: 0, best: 0, times: [], trace: [], last: null };
  }
  function limit(index) { return 1550 - Math.floor(index/STAGE_SIZE)*250; }
  function tick(s, now) {
    while(s.index < s.end && now >= s.opened + limit(s.index)) {
      s.attempts.push({index:s.index,hit:false,ms:limit(s.index),misses:s.misses});
      s.misses=0;
      s.opened += limit(s.index);
      s.index++;
      s.late++;
      s.trace.push(s.points);
      s.chain = 0;
      s.last = {kind:'late', at:s.opened};
    }
  }
  function strike(s,now,inside) {
    const before = s.index;
    tick(s, now);
    if (s.index >= s.end || s.index !== before || now < s.opened) return null;
    if (!inside) {
      s.stray++;
      s.misses++;
      s.chain=0;
      s.last={kind:'stray',at:now};
    } else {
      const elapsed = Math.round(now - s.opened);
      s.attempts.push({index:s.index,hit:true,ms:elapsed,misses:s.misses});
      s.misses=0;
      const speed = Math.max(0,Math.round(100*(1-elapsed/limit(s.index))));
      const bonus = Math.min(10,s.chain)*5;
      const award = 100 + speed + bonus;
      s.hits++; s.chain++;
      s.best=Math.max(s.best,s.chain);
      s.times.push(elapsed);
      s.points += award;
      s.trace.push(s.points);
      s.index++;
      s.opened=now;
      s.last={kind:'hit',at:now,award,elapsed};
    }
    return s.last;
  }
  // Replay a real six-ring sequence with the preceding target as a lead-in.
  // A catch-up timeout is charged the full deadline. Do not drop slow rings.
  const SPAN=6;
  function measure(attempts) {
    const start=attempts[0].index;
    return {start,end:start+attempts.length,
      clean:attempts.filter(x=>x.hit&&!x.misses).length,
      late:attempts.filter(x=>!x.hit).length,
      stray:attempts.reduce((v,x)=>v+x.misses,0),
      ms:attempts.reduce((v,x)=>v+x.ms,0)};
  }
  function focus(s) {
    if(s.drill||s.index!==COUNT||s.hits<SPAN)return null;
    const options=[];
    for(let start=1;start+SPAN<=COUNT;start++){
      if(limit(start)!==limit(start+SPAN-1))continue;
      const group=s.attempts.slice(start,start+SPAN);
      // Require some participation, and a later input for any timeout.
      if(!s.attempts.slice(start+SPAN-1).some(a=>a.hit||a.misses)||
          group.filter(a=>a.hit||a.misses).length<3)continue;
      options.push(measure(group));
    }
    return options.sort((a,b)=>a.clean-b.clean||b.late-a.late||b.stray-a.stray||
      b.ms/limit(b.start)-a.ms/limit(a.start)||a.start-b.start)[0]||null;
  }
  function practice(run,now) {
    const drill=focus(run);
    if(!drill)return null;
    return {...create(run.day,now),index:drill.start-1,end:drill.end,drill};
  }
  function summarize(s) {
    const median = [...s.times].sort((a,b)=>a-b);
    const m = Math.floor(median.length/2);
    const time = !median.length ? null : median.length%2 ? median[m] :
      Math.round((median[m]+median[m-1])/2);
    return {points:s.points, hits:s.hits, best:s.best, stray:s.stray, late:s.late, trace:[...s.trace],
      accuracy:Math.round(100*s.hits / (Math.max(1,s.index+s.stray))), time};
  }

  // Each entry is the cumulative score after a resolved ring, including timeouts.
  // A previous release stored only totals. Never fabricate a pace for those runs.
  function validTrace(row) {
    const trace = row?.trace;
    if (!Array.isArray(trace) || trace.length !== COUNT || trace.at(-1) !== row.points) return false;
    let hits = 0;
    for (let i = 0; i < COUNT; i++) {
      const award = trace[i] - (i ? trace[i - 1] : 0);
      if (!Number.isInteger(trace[i]) || (award !== 0 && (award < 100 || award > 250))) return false;
      if (award) hits++;
    }
    return hits === row.hits;
  }
  function validRow(row) {
    const inRange = (n,min,max) => Number.isInteger(n) && n >= min && n <= max;
    return !!row && typeof row.id === 'string' && /^[a-z0-9-]{2,32}$/.test(row.id) &&
      typeof row.name === 'string' && /^[A-Z]{4}-[A-Z0-9]{3}$/.test(row.name) &&
      inRange(row.at,1,Number.MAX_SAFE_INTEGER) && inRange(row.hits,1,COUNT) &&
      inRange(row.best,1,row.hits) && inRange(row.points,100*row.hits,250*row.hits) &&
      inRange(row.accuracy,0,100) && inRange(row.time,0,limit(0)) &&
      (row.trace === undefined || validTrace(row));
  }
  function difference(trace, reference) {
    if (!trace.length || !validTrace(reference)) return null;
    return trace.at(-1) - reference.trace[trace.length-1];
  }
  // A tie is neutral. Leading, tying and leading again is not a lead change.
  // Ring numbers are one-based so they match the HUD and the caller's recap.
  function race(trace, reference) {
    if (!Array.isArray(trace) || !trace.length || trace.length > COUNT ||
        !trace.every(Number.isInteger) || !validTrace(reference)) return null;
    const gaps = trace.map((score,i) => score-reference.trace[i]);
    let side = 0, leadChanges = 0, lastChange = 0;
    let lowest = 0, highest = 0, largestLoss = 0, lossRing = 0;
    gaps.forEach((gap,i) => {
      const next = Math.sign(gap);
      if (next && side && next !== side) { leadChanges++; lastChange = i+1; }
      if (next) side = next;
      lowest = Math.min(lowest,gap);
      highest = Math.max(highest,gap);
      const loss = (gaps[i-1] ?? 0) - gap;
      if (loss > largestLoss) { largestLoss = loss; lossRing = i+1; }
    });
    return {gaps,leadChanges,lastChange,lowest,highest,largestLoss,lossRing};
  }
  function stages(trace) {
    return Array.from({length:COUNT/STAGE_SIZE},(_,i) => {
      const start = i * STAGE_SIZE;
      const group = trace.slice(start,start+STAGE_SIZE);
      const prior = trace[start-1] ?? 0;
      const hits = group.filter((n,j) => n > (group[j-1] ?? prior)).length;
      return {hits,points:(group.at(-1) ?? prior)-prior};
    });
  }
  function ranked(rows) {
    return rows.filter(r=>r && Number.isFinite(r.points) && r.points>0 && typeof r.name==='string')
      .sort((a,b)=>b.points-a.points || b.accuracy-a.accuracy || a.time-b.time || a.at-b.at)
      .slice(0,10);
  }
  return {COUNT,STAGE_SIZE,dayKey,sequence,create,limit,tick,strike,summarize,ranked,
    validTrace,validRow,difference,race,stages,SPAN,measure,focus,practice};
});
