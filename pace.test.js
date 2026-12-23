'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('./engine.js'),D=require('./duel.js'),P=require('./pace.js');
const today='2026-12-23';
const sample=P.example(today,0).ticket;
function shot(ms,misses=0,hit=true){return {ms,misses,hit}}
function run(late=[]){
  const s=R.create(today,0);
  for(let i=0;i<R.COUNT;i++){
    if(late.includes(i)) R.tick(s,s.opened+R.limit(i));
    else R.strike(s,s.opened+(i===12?253:500),true);
  }
  return s;
}
test('The instant duel is the example comeback on the current daily course',()=>{
  for (const d of [today,'2027-01-12','2028-02-29']){
    const {ticket:t,from,to,path}=P.example(d,5);
    assert.deepEqual([t.key,t.start,t.end,from,to,t.ms,t.clean],[25,22,28,-3,19,2520,6]);
    assert.deepEqual(path,R.sequence(d).slice(21,28));
    assert(t.sample && t.day===d);
  }
});
test('Invitations retain only anonymous per-ring times and clean flags',()=>{
  const s=run(),t=P.invite(s,12,4000);
  assert.deepEqual(t.legs[12-t.start],{ms:253,clean:true});
  assert(!t.sample&&!t.alternate);
  assert(Object.isFrozen(t)&&Object.isFrozen(t.legs)&&t.legs.every(Object.isFrozen));
  assert.doesNotMatch(JSON.stringify(t),/name|aim|trace|path|pointer|alias|attempts/);
});
test('First-ring highlights and expired highlights fall back to an actual completed segment',()=>{
  for(const key of [0,30]){
    const s=run([30]),t=P.invite(s,key,0);
    assert(t.alternate);assert.equal(t.key,12);
    assert(t.legs.every(a=>a.ms>0&&a.clean));
  }
});
test('No invented opponent for a sparse run, invalid highlight or drill',()=>{
  assert.equal(P.invite(run([3,9,15,21,27,33]),3,0),null);
  assert.equal(P.invite({...run(),drill:true},12,0),null);
  assert.equal(P.invite(run(),undefined,0),null);
});
test('Live pace ignores the approach, tracks cumulative milliseconds and can reverse twice',()=>{
  const a=[shot(900),shot(300),shot(650),shot(210)];
  assert.deepEqual(P.margins(sample,a),[
    {clean:0,ms:120,valid:true},{clean:0,ms:-110,valid:true},{clean:0,ms:100,valid:true}
  ]);
});
test('Strays cost a clean hit even with a faster press. A timeout invalidates all later comparisons',()=>{
  const a=[shot(100),shot(100,1),shot(1300,0,false),shot(190)];
  const rows=P.margins(sample,a);
  assert.deepEqual(rows[0],{clean:-1,ms:320,valid:true});
  assert.deepEqual(rows.map(x=>x.valid),[true,false,false]);
  assert.equal(P.margins(sample,[shot(1500,0,false),shot(420)])[0].valid,false);
});
test('The final margin agrees with the official duel across 10,000 variations',()=>{
  let seed=42;
  const draw=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0);
  for (let i=0;i<10000;i++){
    const s=D.begin(sample,today,1,0);
    for (let j=0;j<=R.SPAN;j++){
      if(draw()%11===0)R.strike(s,s.opened+10,false);
      R.strike(s,s.opened+100+draw()%850,true);
    }
    const v=P.margins(sample,s.attempts).at(-1);
    const sign=Math.sign(v.clean||v.ms);
    assert.equal(D.result(s).outcome,sign===0?'Draw':sign>0?'Beaten':'Defended');
  }
});
test('No marks before the first measured hit, and at most six marks',()=>{
  assert.deepEqual(P.margins(sample,[]),[]);
  assert.deepEqual(P.margins(sample,[shot(75)]),[]);
  assert.equal(P.margins(sample,Array(14).fill(shot(10))).length,6);
});
