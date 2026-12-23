'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('./engine.js'),D=require('./duel.js');
const today='2026-12-23';
function round(){
 const s=R.create(today,0);
 for(let i=0;i<36;i++)R.strike(s,s.opened+500,true);
 return s;
}
function against(ms,miss=-1,skip=-1){
 const ticket=D.offer(round(),25,0),s=D.begin(ticket,today,1,2000);
 for(let i=0;i<7;i++){
  if(i===miss)R.strike(s,s.opened+1,false);
  if(i===skip)R.tick(s,s.opened+R.limit(s.index));else R.strike(s,s.opened+ms,true);
 }
 return D.result(s);
}
test('Ring 26 sits within an anonymous six-ring challenge',()=>{
 const t=D.offer(round(),25,0);
 assert.deepEqual(t,{day:today,start:22,end:28,key:25,clean:6,ms:3000,expires:60000});
 assert(Object.isFrozen(t));
});
test('A first ring has no approach target and cannot be offered',()=>assert.equal(D.offer(round(),0,0),null));
test('Every other highlighted ring has a valid six-ring window, including the last',()=>{
 for(let i=1;i<36;i++){
  const t=D.offer(round(),i,0);
  assert(t.start>=1&&t.start<=i&&t.end>i&&t.end<=36&&t.end-t.start===6);
 }
});
test('A missing key target, incomplete run or practice cannot set the challenge',()=>{
 const s=round();s.attempts[25].hit=false;
 assert.equal(D.offer(s,25,0),null);assert.equal(D.offer({...round(),drill:true},10,0),null);
 assert.equal(D.offer(R.create(today,0),5,0),null);
});
test('Day rollover and the 60-second cutoff remove old invites',()=>{
 const t=D.offer(round(),25,0);
 assert(D.active(t,today,59999));assert.equal(D.begin(t,today,60000,0),null);
 assert.equal(D.begin(t,'2026-12-24',10,0),null);
});
test('A missing warm-up or any timeout prevents a victory',()=>{
 assert.equal(against(250,-1,0).outcome,'No warm-up');
 assert.equal(against(100,-1,6).outcome,'Incomplete');
});
test('A clean sweep wins before speed is considered',()=>{
 assert.equal(against(100,2).outcome,'Defended');
 assert.equal(D.compare({clean:4,ms:1000},{clean:5,ms:3000}),'Beaten');
});
test('Equal accuracy is broken by time, with exact ties allowed',()=>{
 assert.equal(against(400).outcome,'Beaten');assert.equal(against(500).outcome,'Draw');
 assert.equal(against(600).outcome,'Defended');
});
