const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('./engine.js');
const {offset,highlight,review} = require('./replay.js');

function round(times,misses=[]) {
  const s=R.create('2026-12-23',0);
  for(let i=0;i<R.COUNT;i++) {
    const t=times[i] ?? 300;
    if(misses.includes(i)) R.strike(s,s.opened+50,false);
    if(t===false) R.tick(s,s.opened+R.limit(i));
    else R.strike(s,s.opened+t,true);
  }
  return s;
}
const prior=s=>({...R.summarize(s),name:'LIME-H2O'});

test('Hit offsets are relative to the radius and reject out-of-ring positions',()=>{
  assert.deepEqual(offset(12,-16,20),[60,-80]);
  assert.deepEqual(offset(3,-4,5),[60,-80]);
  for(const bad of [[3,-4,4],[NaN,0,5],[1,0,0],[1,0,-1],[1,0,Infinity]])
    assert.equal(offset(...bad),null);
});
test('A first visit opens at the earliest fastest hit, never a timeout',()=>{
  const result=review(round([false,250,111,111]));
  assert.deepEqual(result.key,{index:2,kind:'Fastest hit'});
  assert.equal(result.opponent,null);
  assert.equal(result.series[0].gap,null);
  assert.equal(result.series[0].swing,null);
});
test('An expiry costs exactly its stage deadline and preserves the number of stray presses',()=>{
  const times=Array(R.COUNT).fill(420);
  for(const i of [11,12,24]) times[i]=false;
  const result=review(round(times,[0,11,12]));
  for(const i of [11,12,24]) {
    const f=result.series[i];
    assert.equal(f.hit,false);
    assert.equal(f.ms,R.limit(i));
    assert.equal(f.award,0);
    assert.equal(f.misses,Number(i!==24));
    assert.equal(f.aim,null);
  }
  assert.equal(result.series[0].misses,1);
  assert.equal(result.series[0].hit,true);
});
test('A replay is independent of the scoreboard and copies only valid relative positions',()=>{
  const s=round([]);
  s.attempts[0].aim=[10,99];
  s.attempts[1].aim=[100,100];
  const result=review(s);
  s.attempts[0].aim[0]=44;
  assert.deepEqual(result.series[0].aim,[10,99]);
  assert.equal(result.series[1].aim,null);
  for(const forbidden of ['aim','attempts','opened','path']) assert.ok(!(forbidden in R.summarize(s)));
});
test('The final reversal wins over a tie or an earlier larger gain',()=>{
  const series=[-40,0,1,0,8,0,-1,0].map((gap,index)=>({
    gap,index,change:index===2||index===6,swing:index===1?40:1,ms:100,hit:true
  }));
  assert.deepEqual(highlight(series),{index:6,kind:'Lost the lead'});
  assert.deepEqual(highlight(series.slice(0,6)),{index:2,kind:'Took the lead'});
});
test('Lead changes, ties and cumulative score use the same reference as the stage recap',()=>{
  const s=round([800,200,100,900,200,200]);
  const leader=prior(round([200,800,900,100,700,100]));
  const result=review(s,leader),race=R.race(s.trace,leader);
  assert.equal(result.opponent,leader.name);
  assert.deepEqual(result.series.map(x=>x.gap),race.gaps);
  assert.equal(result.series.filter(x=>x.change).length,race.leadChanges);
  assert.ok(race.leadChanges>0);
  assert.equal(result.key.index+1,race.lastChange);
  assert.equal(result.series.reduce((n,f)=>n+f.award,0),s.points);
  assert.equal(result.series.reduce((n,f)=>n+f.swing,0),s.points-leader.points);
  assert.equal(result.series[1].gap,0);
  assert.equal(result.series[1].change,false);
});
test('Without a reversal the biggest score difference per ring identifies the key moment',()=>{
  const a=round([]), b=round([300,350,1150,400]);
  assert.deepEqual(review(a,prior(b)).key,{index:2,kind:'Biggest gain'});
  assert.deepEqual(review(b,prior(a)).key,{index:2,kind:'Biggest loss'});
  assert.equal(review(a,prior(a)).key.kind,'Fastest hit');
});
test('Incomplete, malformed, unattended and practice runs do not create a replay',()=>{
  const s=round([]);
  assert.ok(review(s));
  for(const invalid of [undefined, R.create('2026-12-23',0),{...s,index:35},{...s,drill:true},
    round(Array(R.COUNT).fill(false)),{...s,attempts:[]},{...s,points:-1}])
    assert.equal(review(invalid),null);
  for(const patch of [{ms:-1},{ms:9999},{misses:-1},{index:8},{hit:false}])
    assert.equal(review({...s,attempts:[{...s.attempts[0],...patch},...s.attempts.slice(1)]}),null);
});
test('Older leaderboard rows without recorded pace cannot produce a fictional comparison',()=>{
  const s=round([300,180]);
  const result=review(s,{name:'LIME-H2O',points:4200});
  assert.equal(result.opponent,null);
  assert.equal(result.series[0].gap,null);
  assert.deepEqual(result.key,{index:1,kind:'Fastest hit'});
});
test('Reproduce the three lead changes, decisive ring and selected practice segment in the demo',()=>{
  const first=round(Array(R.COUNT).fill(650));
  const times=Array.from({length:R.COUNT},(_,i)=>i<5?820:i===15?620:420);
  const second=round(times,[15]), race=R.race(second.trace,first);
  assert.deepEqual([first.points,second.points],[6877,7116]);
  assert.deepEqual([race.leadChanges,race.lowest,race.lastChange],[3,-55,26]);
  assert.deepEqual(review(second,prior(first)).key,{index:25,kind:'Took the lead'});
  assert.deepEqual(race.gaps.slice(24,26),[-3,19]);
  assert.deepEqual(R.focus(second),{start:12,end:18,clean:5,late:0,stray:1,ms:2720});
  const practice=R.practice(second,0);
  for(let i=0;i<=R.SPAN;i++) R.strike(practice,practice.opened+400,true);
  assert.deepEqual(R.measure(practice.attempts.slice(1)),{start:12,end:18,clean:6,late:0,stray:0,ms:2400});
});
