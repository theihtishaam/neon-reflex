const {test} = require('node:test');
const assert = require('node:assert/strict');
const R = require('./engine.js');
const day = '2026-12-22';

function playCourse(actions={}){
  const run=R.create(day,0);
  for(let i=0;i<R.COUNT;i++){
    const action=actions[i]||'hit';
    if(action==='late')R.tick(run,run.opened+R.limit(i));
    else{
      if(action==='stray')R.strike(run,run.opened+10,false);
      R.strike(run,run.opened+(typeof action==='number'?action:200),true);
    }
  }
  return run;
}
test('One corrected miss and one timeout select the actual six-ring section',()=>{
  const s=playCourse({15:'stray',20:'late'});
  const f=R.focus(s);
  assert.deepEqual(f,{start:15,end:21,clean:4,late:1,stray:1,ms:2300});
  assert.equal(s.attempts[16].misses,0);
  const snapshot=JSON.stringify(s);
  const practice=R.practice(s,100);
  assert.equal(practice.index,14);
  assert.deepEqual(practice.path,s.path);
  R.tick(practice,1e6);
  assert.equal(practice.index,21);
  assert.equal(practice.attempts.length,7);
  assert.deepEqual(R.measure(practice.attempts.slice(1)),{start:15,end:21,clean:0,late:6,stray:0,ms:7800});
  assert.equal(R.focus(practice),null);
  assert.equal(JSON.stringify(s),snapshot);
});
test('A clean run compares fractions of available time within each speed',()=>{
  const f=R.focus(playCourse({6:1100,7:1100}));
  assert.equal(f.start,2);
  assert.equal(f.ms,3000);
  assert.equal(R.focus(playCourse()).start,24);
  assert.equal(R.focus(playCourse({11:'late',12:'stray'})).clean,5);
});
test('Suppress idle tails, unfinished attempts and abandoned runs',()=>{
  const s=R.create(day,0);
  for(let i=0;i<9;i++)R.strike(s,s.opened+90,true);
  assert.equal(R.focus(s),null);
  R.tick(s,1e6);
  assert.equal(R.focus(s).clean,6);
  const abandoned=R.create(day,0);
  R.strike(abandoned,150,true);
  R.tick(abandoned,1e6);
  assert.equal(R.practice(abandoned,0),null);
});
test('Late input never hits the next ring and a prep miss stays outside the replay',()=>{
  const p=R.practice(playCourse(),0);
  R.strike(p,30,false);
  assert.equal(R.strike(p,R.limit(23),true),null);
  for(let i=0;i<6;i++)R.strike(p,p.opened+130,true);
  assert.equal(R.strike(p,p.opened+1,true),null);
  assert.deepEqual(R.measure(p.attempts.slice(1)),{start:24,end:30,clean:6,late:0,stray:0,ms:780});
});

test('seed is tied to local calendar day',()=>{
  assert.equal(R.dayKey(new Date(2026, 0, 2, 23, 55)), '2026-01-02');
  assert.deepEqual(R.sequence(day),R.sequence(day));
  assert.notDeepEqual(R.sequence(day),R.sequence('2026-12-23'));
});
test('thirty-six separated targets stay inside the field',()=>{
  const path=R.sequence(day);
  assert.equal(path.length,36);
  for(let i=1;i<path.length;i++){
    const {x,y}=path[i],p=path[i-1];
    assert.ok(x>=.08 && x<=.92 && y>=.08 && y<=.92);
    assert.ok(Math.hypot(x-p.x,y-p.y)>=.275);
  }
});
test('no countdown or after-finish scoring',()=>{
  const s=R.create(day,600);
  assert.equal(R.strike(s,599,true),null);
  assert.equal(s.points,0);
  for(let i=0;i<R.COUNT;i++)R.strike(s,s.opened+240,true);
  const before=R.summarize(s);
  assert.equal(R.strike(s,s.opened+1,true),null);
  assert.deepEqual(before,R.summarize(s));
  assert.equal(before.accuracy,100);
  assert.equal(before.best,36);
  assert.equal(before.time,240);
});
test('expires without awarding a stale strike to the next ring',()=>{
  const s=R.create(day,0);
  assert.equal(R.strike(s,1550,true),null);
  assert.equal(s.late,1);
  assert.equal(s.index,1);
  assert.equal(s.points,0);
});
test('an abandoned run always ends by 46.8 seconds',()=>{
  const s=R.create(day,0);
  R.tick(s,46799);
  assert.equal(s.index,35);
  R.tick(s,46800);
  assert.equal(s.index,36);
  assert.equal(s.late,36);
  assert.equal(R.summarize(s).time,null);
});
test('streak, speed, miss and recovery scoring',()=>{
  const s=R.create(day,0);
  assert.equal(R.strike(s,775,true).award,150);
  assert.equal(R.strike(s,1550,true).award,155);
  R.strike(s,1700,false);
  assert.equal(s.chain,0);
  assert.equal(R.strike(s,2325,true).award,150);
  assert.equal(R.summarize(s).accuracy,75);
  assert.equal(s.best,2);
});
test('daily board orders ties, filters zero and caps at ten',()=>{
  const rows=Array.from({length:20},(_,i)=>({name:'A',points:i*10,accuracy:100,time:100,at:i}));
  rows.push({name:'B',points:190,accuracy:100,time:98,at:200});
  assert.equal(R.ranked(rows).length,10);
  assert.equal(R.ranked(rows)[0].name,'B');
  assert.deepEqual(R.ranked([{name:'X',points:0}]),[]);
});
test('10,000 consecutive unattended or rapid runs remain independent',()=>{
  for(let i=0;i<10000;i++){
    const s=R.create(day,0);
    if(i%2){for(let j=0;j<36;j++)R.strike(s,s.opened+175,true)}
    R.tick(s,60000);
    assert.equal(s.index,36);
    assert.equal(s.hits, i%2?36:0);
    assert.equal(s.best,s.hits);
    assert.equal(s.stray,0);
  }
});

test('a resolved ring gets exactly one checkpoint, even when a frame skips multiple deadlines',()=>{
  const s=R.create(day,100);
  R.strike(s,110,false);
  assert.deepEqual(s.trace,[]);
  R.strike(s,875,true);
  R.tick(s,875+2*1550);
  assert.deepEqual(s.trace,[150,150,150]);
  R.tick(s,60000);
  assert.equal(s.trace.length,R.COUNT);
  assert.deepEqual(R.stages(s.trace),[
    {hits:1,points:150},{hits:0,points:0},{hits:0,points:0}
  ]);
});

test('score comparison uses the same ring and never invents missing history',()=>{
  const s=R.create(day,0);
  for(let i=0;i<R.COUNT;i++)R.strike(s,s.opened+R.limit(i)/2,true);
  const leader=R.summarize(s);
  assert.equal(R.difference([],leader),null);
  assert.equal(R.difference([150],undefined),null);
  assert.equal(R.difference([151],{points:leader.points}),null);
  assert.equal(R.difference([150],leader),0);
  assert.equal(R.difference([180,328],leader),23);
  assert.equal(R.difference([180,180],leader),-125);
  assert.equal(R.stages(s.trace).reduce((sum,stage)=>sum+stage.points,0),s.points);
  assert.deepEqual(R.stages(s.trace).map(stage=>stage.hits),[12,12,12]);
  s.trace[0]=0;
  assert.equal(leader.trace[0],150);
});

test('the leaderboard accepts old totals and discards damaged records',()=>{
  const s=R.create(day,0);
  R.strike(s,775,true);R.tick(s,60000);
  const row={...R.summarize(s),id:'abcd-01234',name:'NOVA-234',at:123};
  assert.ok(R.validRow(row));
  assert.ok(R.validRow({...row,trace:undefined}));
  for(const invalid of [
    null,{}, {...row,accuracy:155}, {...row,at:'today'}, {...row,points:259},
    {...row,name:'unexpected text'}, {...row,time:null}, {...row,id:undefined},
    {...row,trace:[0]}, {...row,trace:Array(36).fill(110)}, {...row,trace:[true,...row.trace.slice(1)]}
  ])assert.equal(R.validRow(invalid),false);
});

test('the point ceiling is 8,725 with capped streak bonuses',()=>{
  const s=R.create(day,0);
  for(let i=0;i<R.COUNT;i++)R.strike(s,s.opened,true);
  assert.equal(s.points,8725);
  assert.equal(R.validTrace(s),true);
});

test('phase transitions tighten the deadline without moving a pending ring',()=>{
  const s=R.create(day,0);
  for(const [i,ms] of [[0,1550],[12,1300],[24,1050]]){
    assert.equal(s.index,i);
    assert.equal(R.limit(i),ms);
    R.tick(s,s.opened+ms*12-1);
    assert.equal(s.index,i+11);
    R.tick(s,s.opened+ms);
  }
  assert.equal(s.trace.length,R.COUNT);
  assert.ok(s.trace.every(value=>value===0));
});

test('the race recap counts reversals across ties and keeps a one-based loss ring',()=>{
  const leader=R.create(day,0);
  for(let i=0;i<R.COUNT;i++)R.strike(leader,leader.opened+R.limit(i)/2,true);
  const gaps=[0,5,0,10,0,-20,-4,0,6];
  const trace=gaps.map((gap,i)=>leader.trace[i]+gap);
  const race=R.race(trace,leader);
  assert.deepEqual(race,{gaps,leadChanges:2,lastChange:9,lowest:-20,highest:10,largestLoss:20,lossRing:6});
  assert.equal(race.gaps.at(-1),R.difference(trace,leader));
  assert.equal(R.race(leader.trace,leader).leadChanges,0);
  assert.equal(R.race(leader.trace,leader).lossRing,0);
});

test('the race chart hides until there is comparable history',()=>{
  const s=R.create(day,0);
  R.strike(s,775,true);R.tick(s,60000);
  for(const missing of [undefined,null,{}, {points:150}, {...s,trace:[150]}]){
    assert.equal(R.race([150],missing),null);
  }
  for(const trace of [[],undefined,[NaN],[true],Array(R.COUNT+1).fill(100)]){
    assert.equal(R.race(trace,s),null);
  }
  assert.deepEqual(R.race([0,0,120],s).gaps,[-150,-150,-30]);
});
