'use strict';
const $=id=>document.getElementById(id), R=Reflex, field=$('field'), ctx=field.getContext('2d');
const bigDisplay=location.hash==='#display', targetOrigin=location.protocol==='file:'?'*':location.origin;
const RESET_SECONDS=20;
let rankedRun=null, replay=null;
let handoff=null,duelMessage='';
const splitTime=x=>(x.ms/1000).toFixed(3)+' s';
const splitGoal=x=>x.clean+'/'+R.SPAN+' clean · '+splitTime(x);
function syncInvite(){
  if(handoff&&!NeonDuel.active(handoff,R.dayKey(),Date.now()))handoff=null;
  $('menu').textContent=handoff?'Pass on':'Home';
  $('pass').hidden=!handoff;
  $('sample').hidden=!!handoff;
  if(!handoff) $('menu').removeAttribute('title');
  if(!handoff)return;
  $('menu').title='Leave a six-ring challenge for the next visitor';
  $('splitKey').textContent=(handoff.alternate?'Fast split':'Key ring '+(handoff.key+1))+' · unranked';
  $('splitGoal').textContent=splitGoal(handoff);
  $('passTime').textContent=Math.ceil((handoff.expires-Date.now())/1000)+'s';
  $('pass').setAttribute('aria-label','Beat the previous player. Hit one warm-up, then six rings. '+splitGoal(handoff));
}
let view='', lastView='home', state, leader, lastRun, boardWindow, memory={}, latest, muted=false, sound,
    daily=R.dayKey(), W,H,radius, animation, countEnd, trail=[], resetTime=0;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const format=n=>n.toLocaleString('en-US');
const isoDate=(day=daily)=>new Date(day+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const gap=n=>n===0?'TIED':(n>0?'+':'−')+format(Math.abs(n));
function marginText(m){
  if(!m)return 'Hit the warm-up';
  if(!m.valid)return 'Time out';
  if(m.clean)return gap(m.clean)+' clean';
  return m.ms?gap(m.ms)+' ms':'Tied';
}
function drawPace(id,first,rows,focus,story=false){
  const box=$(id),description=[];
  const numbers=rows.map(x=>story?x:!x.valid?0:x.clean||x.ms);
  const scale=Math.max(1,...numbers.map(Math.abs));
  const children=Array.from({length:R.SPAN},(_,i)=>{
    const item=document.createElement('div'),mark=document.createElement('span');
    const value=document.createElement('b'),ring=document.createElement('small');
    const row=rows[i],n=numbers[i],noTime=!story&&row&&!row.valid;
    item.className='leg '+(row==null?'waiting':noTime?'invalid':n>0?'faster':n<0?'slower':'level');
    if(first+i===focus)item.classList.add('decider');
    ring.textContent='R'+(first+i);
    value.textContent=row==null?'···':noTime?'OUT':story?gap(n):row.clean?gap(row.clean)+(Math.abs(row.clean)===1?' hit':' hits'):n?gap(n):'TIE';
    mark.style.setProperty('--height',row==null?'0%':noTime||(!story&&row.clean)?'0%':Math.max(4,Math.abs(n)*48/scale)+'%');
    item.append(ring,mark,value);
    description.push('Ring '+(first+i)+' '+(row==null?'pending':story?gap(n)+' points':marginText(row)));
    return item;
  });
  box.setAttribute('role','img');
  box.setAttribute('aria-label',description.join('. '));box.replaceChildren(...children);
}
function chartUnit(rows){
  return rows.some(x=>x.valid&&x.clean)?'Clean hits first · ties in ms':'Time saved · ms';
}
function sizeField(){
  const rect=field.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
  W=rect.width;H=rect.height;
  field.width=W*d; field.height=H*d;
  ctx.setTransform(d,0,0,d,0,0);
  radius=Math.min(55,Math.max(24,Math.min(W,H)*.062));
}
function resize(){
  drawVista($('vista'),view!=='playing');
  if(view==='playing')sizeField();
}
addEventListener('resize',resize);
resize();
function beep(freq,duration=.09,shape='sine'){
  if(muted||!sound||sound.state!=='running')return;
  const o=sound.createOscillator(),v=sound.createGain(),t=sound.currentTime;
  o.type=shape;o.frequency.value=freq;o.connect(v);v.connect(sound.destination);
  v.gain.setValueAtTime(.085,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.start(t);o.stop(t+duration);
}
function audioOn(){
  if(!window.AudioContext)return;
  try { sound ||=new AudioContext();sound.resume().catch(()=>{}); }catch{}
}
function mute(){
  muted=!muted;
  $('audio').querySelector('use').setAttribute('href',muted?'#mute':'#sound');
  $('audio').title=muted?'Enable audio (M)':'Mute audio (M)';
  $('audio').setAttribute('aria-label',$('audio').title);
  if(!muted){audioOn();beep(660)}
}
$('audio').onclick=mute;
$('full').onclick=async()=>{
  try {if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('warning').textContent='Full screen unavailable. Try F11.'}
};
function storageNotice(){ $('warning').textContent='Scores stored for this session only' }
function scores(day=daily) {
  if(bigDisplay&&latest?.day===day)return latest.rows;
  try {
    const saved=JSON.parse(localStorage.getItem('neon-reflex:'+day)||'[]');
    if(Array.isArray(saved))return R.ranked([...new Map([...saved,...(memory[day]||[])].filter(R.validRow).map(x=>[x.id,x])).values()]);
  } catch {storageNotice()}
  return memory[day]||[];
}
function store(row,day){
  const list=R.ranked([...scores(day),row]);
  memory[day]=list;
  try{
    localStorage.setItem('neon-reflex:'+day,JSON.stringify(list));
    if($('warning').textContent==='Scores stored for this session only')$('warning').textContent='';
  }catch{storageNotice()}
  return list.findIndex(r=>r.id===row.id)+1;
}
function send(){
  if(!boardWindow||boardWindow.closed)return;
  const active=view==='playing', final=view==='end'||(view==='board'&&lastView==='end');
  const live=(active||final)&&!state.drill ? {
    points:state.points,hits:state.hits,chain:state.chain,trace:state.trace,
    reference:leader,
    result:final?lastRun:null
  } : null;
  const challenge=state?.duel?(active?'DUEL · '+state.attempts.slice(1).filter(a=>a.hit&&!a.misses).length+
      ' CLEAN VS '+state.drill.clean:duelMessage):
    view==='home'&&handoff?'BEAT THE SPLIT · '+splitGoal(handoff):'';
  const target=state?.duel?state.drill:view==='home'?handoff:null;
  const split=target?{goal:splitGoal(target),key:target.key+1,
    clean:state?.duel?state.attempts.slice(1).filter(a=>a.hit&&!a.misses).length:null,
    first:target.start+1,margins:state?.duel?NeonPace.margins(target,state.attempts):[],
    status:target.sample?'Sample duel':active?'Live duel':state?.duel?'Duel result':target.alternate?'Fast split':'Next player',
    time:state?.duel&&!active?$('yourTime').textContent:''}:null;
  boardWindow.postMessage({type:'reflex:display',day:daily,rows:scores(),live,challenge,split},targetOrigin);
}
function drawTrack(element,trace,count=R.COUNT){
  if(element.children.length!==count){
    element.replaceChildren(...Array.from({length:count},()=>document.createElement('span')));
  }
  Array.from(element.children).forEach((el,i)=>{
    el.className=i===trace.length?'current':i>trace.length?'':trace[i]>(trace[i-1]||0)?'hit':'late';
  });
}
function drawRace(prefix,trace,reference) {
  const race=R.race(trace,reference);
  $(prefix+'Race').hidden=!race;
  if(!race)return null;
  const {gaps,highest,lowest,leadChanges,lastChange}=race;
  const chart=$(prefix+'Bars'),caption=$(prefix+'Caption');
  if(!chart.children.length){
    chart.replaceChildren(...Array.from({length:R.COUNT},()=>document.createElement('span')));
  }
  const scale=Math.max(1,highest,-lowest);
  Array.from(chart.children).forEach((bar,i)=>{
    const value=gaps[i];
    bar.className=value==null?'':value===0?'tie':value>0?'ahead':'behind';
    bar.style.height=value?Math.abs(value)/scale*50+'%':'';
    bar.title=value==null?'':'Ring '+(i+1)+' / '+gap(value);
  });
  caption.textContent=leadChanges?leadChanges+' lead change'+(leadChanges===1?'':'s'):
    highest?'Ahead by up to '+format(highest):lowest?'Behind by up to '+format(-lowest):'Level on points';
  chart.setAttribute('aria-label','Point gap against '+reference.name+' after '+gaps.length+
    ' rings, '+gap(gaps.at(-1))+'. '+caption.textContent+
    (lastChange?'. Last lead change at ring '+lastChange:'')+'.');
  return race;
}
function showLive(live,rows){
  $('live').hidden=!bigDisplay;
  if(!bigDisplay)return;
  const result=live?.result;
  $('liveLabel').textContent=result?result.name:live?'LIVE RUN':rows.length?'SCORE TO BEAT':'NEXT UP';
  $('livePoints').textContent=live?format(live.points):rows.length?format(rows[0].points):'36';
  const hits=live?live.hits+(live.hits===1?' HIT':' HITS'):'';
  $('liveDetail').textContent=result?(result.position?'RANK #'+result.position:'RUN COMPLETE')+' · '+hits:
    live?hits+' · ×'+live.chain+' STREAK':rows.length?rows[0].name:'TARGETS · 3 SPEEDS';
  $('liveTrack').hidden=!live;
  if(live)drawTrack($('liveTrack'),live.trace);
  const race=drawRace('live',live?.trace,live?.reference);
  $('liveMoment').hidden=!result?.moment;
  $('liveMoment').textContent=result?.moment||'';
  if(race && result?.moment && Number.isInteger(result.keyIndex))
    $('liveBars').children[result.keyIndex]?.classList.add('keyBar');
  $('liveGap').textContent=race?gap(race.gaps.at(-1))+' VS '+live.reference.name:
    live?(result?'FINAL SCORE':'RING '+Math.min(R.COUNT,live.trace.length+1)+' / '+R.COUNT):
    rows.length?'Can you take the lead?':'Set the first score';
  if(latest?.challenge)$('liveGap').textContent=latest.challenge;
  const split=latest?.split;
  $('cast').hidden=!split||split.clean===null;
  if(split){
    $('liveLabel').textContent=split.status+' · Ring '+split.key;
    $('livePoints').textContent=split.clean===null?'6':split.clean+'/6';
    $('liveDetail').textContent=split.clean===null?'RINGS TO CHALLENGE':split.time?'CLEAN · '+split.time:'CLEAN HITS';
    if(split.clean!==null){
      $('liveMoment').hidden=false;
      $('liveMoment').textContent='GOAL · '+split.goal;
      drawPace('crowdPace',split.first,split.margins,split.key);
      $('castUnit').textContent=chartUnit(split.margins);
      const now=split.margins.at(-1);
      $('castGap').textContent=!now?'One warm-up · six rings':!now.valid?'A ring expired':
        now.clean===0&&now.ms===0?'Level':marginText(now)+'  ·  '+((now.clean||now.ms)>0?'Ahead':'Behind');
    }
  }
}
function showBoard(){
  $('boardDate').textContent=isoDate()+(bigDisplay&&latest?.split&&latest.split.clean!==null?' / LOCAL TOP 3':' / LOCAL TOP 10');
  const tbody=$('rows'),rows=scores();
  tbody.replaceChildren();
  if(!rows.length){const td=tbody.insertRow().insertCell();td.colSpan=5;td.style.textAlign='center';td.textContent=latest?.live&&!latest.live.result?'First run in progress':'Play the first run of the day.'}
  rows.forEach((r,i)=>{
    const row=tbody.insertRow();
    if(r.id===(bigDisplay?latest?.live?.result?.id:lastRun?.id))row.className='recent';
    for(const text of [String(i+1).padStart(2,'0'),r.name,r.best,r.accuracy+'%',format(r.points)])row.insertCell().textContent=text;
  });
  showLive(latest?.live,rows);
}
addEventListener('message',event=>{
  // Chromium reports local file messages as an opaque "null" origin even
  // though location.origin is "file://". Always verify the WindowProxy too.
  if(event.origin!==location.origin&&!(location.protocol==='file:'&&event.origin==='null'))return;
  if(bigDisplay&&window.opener&&event.source===window.opener&&event.data?.type==='reflex:display'){
    const {day,rows,live}=event.data;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Array.isArray(rows))return;
    if(live&&(!Number.isFinite(live.points)||!Array.isArray(live.trace)||live.trace.length>R.COUNT))return;
    const challenge=typeof event.data.challenge==='string'?event.data.challenge.slice(0,72):'';
    const split=event.data.split;
    if(split&&(!Number.isInteger(split.key)||split.key<1||split.key>R.COUNT||
      (split.clean!==null&&(!Number.isInteger(split.clean)||split.clean<0||split.clean>R.SPAN))||
      !Number.isInteger(split.first)||split.first<2||split.first+R.SPAN-1>R.COUNT||
      !Array.isArray(split.margins)||split.margins.length>R.SPAN||
      !split.margins.every(x=>x&&Number.isInteger(x.clean)&&Math.abs(x.clean)<=R.SPAN&&
        Number.isInteger(x.ms)&&Math.abs(x.ms)<=R.SPAN*R.limit(0)&&typeof x.valid==='boolean')||
      ![split.goal,split.status,split.time].every(x=>typeof x==='string'&&x.length<=48)))return;
    latest={day,rows:R.ranked(rows.filter(R.validRow)),live,challenge,split};daily=day;showBoard();
  } else if(boardWindow&&event.source===boardWindow&&event.data==='reflex:ready')send();
});
function refresh() {
  syncInvite();
  // Keep the course, record and audience on the same date if a run crosses midnight.
  daily=state?.day||latest?.day||R.dayKey();
  if(view==='board')showBoard();
  const top=scores()[0]; $('best').textContent=top?format(top.points):'—';
  $('champ').textContent=top?.name||'';
  $('day').textContent='DAILY COURSE / '+isoDate();
}
addEventListener('storage',()=>{refresh();send()});
function screen(next){
  cancelAnimationFrame(animation);
  if($('replay').open)$('replay').close();
  if((view==='playing')!==(next==='playing'))drawVista($('vista'),next!=='playing');
  view=next;document.body.dataset.screen=view;
  $('run').hidden=view!=='playing';
  $('homeFoot').hidden=view!=='home';
  $('audio').hidden=bigDisplay;
  $('scores').hidden=bigDisplay||view==='playing'||view==='board'||view==='duelResult'||view==='briefing';
  $('quit').hidden=view!=='playing';
  $('boardActions').hidden=bigDisplay;
  for(const id of ['home','board','end','duelResult','briefing'])$(id).hidden=view!==id;
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(next==='home'){replay=null;rankedRun=null;state=null;leader=null;lastRun=null;resetTime=0;$('popupMessage').textContent='';
    $('drillLabel').textContent=$('drillTip').textContent='';$('coach').hidden=true;}
  if(next==='board'||next==='end'||next==='duelResult'||next==='briefing')$(next).scrollTop=0;
  if(next==='playing')sizeField();
  refresh();send();countReset();
}
$('pop').onclick=()=>{
  resetTime=Date.now()+RESET_SECONDS*1000;
  boardWindow=window.open(location.href.split('#')[0]+'#display','NeonReflexDisplay','popup,width=1000,height=850');
  $('popupMessage').textContent=boardWindow?'Move the leaderboard window to your other screen.':'Enable pop-ups for this page and try again.';
  send();
};
$('scores').onclick=()=>{lastView=view;resetTime=Date.now()+RESET_SECONDS*1000;screen('board')};
$('back').onclick=()=>screen(lastView);
$('quit').onclick=$('menu').onclick=()=>screen('home');
function xy(p){return [radius+p.x*(W-2*radius),radius+p.y*(H-2*radius)]}
function ring(x,y,r,color,width,a=-Math.PI/2,b=1.5*Math.PI) {
  ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function label(t,x,y,size,col='#fff'){
  ctx.fillStyle=col;ctx.font='italic 900 '+size+'px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,x,y);
}
function render(now) {
  ctx.clearRect(0,0,W,H);
  const [x,y]=xy(state.path[state.index]), next=state.index+1<state.end&&state.path[state.index+1], r=radius;
  const fraction=1-(now-state.opened)/R.limit(state.index);
  if(next) {
    const [a,b]=xy(next),s=.45*r;
    ctx.save();ctx.setLineDash([4,8]);ctx.strokeStyle='#eef1ff60';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(a,b);ctx.rotate(Math.PI/4);ctx.strokeStyle='white';ctx.lineWidth=2.5;ctx.shadowColor='#bcd9ff';ctx.shadowBlur=12;
    ctx.strokeRect(-s,-s,s*2,s*2);ctx.fillStyle='white';ctx.fillRect(-s*.3,-s*.3,s*.6,s*.6);ctx.restore();
  }
  ctx.save();ctx.shadowColor='#ffb213';ctx.shadowBlur=18;
  ring(x,y,r*.84,'#ffbf26',r*.32);
  ctx.shadowBlur=0;
  ctx.beginPath();ctx.arc(x,y,r*.7,0,2*Math.PI);ctx.fillStyle='#251735';ctx.fill();
  ring(x,y,r*.94,'#fff6ac',2);
  ring(x,y,r*.26,'#ffd644',2);
  ring(x,y,r*.06,'#fff',4);
  ring(x,y,r+6,'#ffffff40',3);
  ring(x,y,r+6,fraction<.2?'#ff526f':'#fff',3,-Math.PI/2,-Math.PI/2+2*Math.PI*fraction);
  ctx.restore();
  trail=trail.filter(e=>now-e.at<380);
  for (const e of trail){
    const t=Math.max(0,(now-e.at)/380);
    ctx.globalAlpha=1-t;
    if(e.hit&&!reduce)ring(e.x,e.y,r*(1+t*.95),'#edff70',3);
    label(e.msg,e.x,e.y-(reduce?0:t*36),Math.round(r*.68),e.hit?'#e7ff52':'#ff7894');
  }
  ctx.globalAlpha=1;
}
function updateHUD(){
  $('scoreTitle').textContent=state.drill?'Clean':'Score';
  $('streakTitle').textContent=state.drill?'Original':'Streak';
  if(state.drill){
    const seq=state.attempts.slice(1);
    const clean=seq.filter(a=>a.hit&&!a.misses).length;
    $('points').textContent=clean+'/'+R.SPAN;
    $('num').textContent=state.index<state.drill.start?'Prep':Math.min(R.SPAN,seq.length+1)+' / '+R.SPAN;
    $('chain').textContent=state.drill.clean+'/'+R.SPAN;
    $('gear').textContent=state.drill.sample?'SAMPLE':state.duel?'DUEL':'PRACTICE';
    $('guide').textContent=state.index<state.drill.start?'WARM-UP':'UNRANKED';
    $('guide').dataset.pace='';
    if(state.duel&&state.attempts.length){
      const margin=NeonPace.margins(state.drill,state.attempts).at(-1);
      $('guide').textContent=!state.attempts[0].hit?'NO START':margin?marginText(margin).toUpperCase():'GO';
      $('guide').dataset.pace=!state.attempts[0].hit||margin&&(!margin.valid||(margin.clean||margin.ms)<0)?'behind':'ahead';
    }
    let total=0;
    drawTrack($('track'),seq.map(a=>total+=Number(a.hit&&!a.misses)),R.SPAN);
    send();return;
  }
  $('num').textContent=Math.min(R.COUNT,state.index+1)+' / '+R.COUNT;
  $('chain').textContent='×'+state.chain;
  $('points').textContent=format(state.points);
  $('gear').textContent='SPEED 0'+Math.min(3,1+Math.floor(state.index/R.STAGE_SIZE));
  drawTrack($('track'),state.trace);
  const delta=R.difference(state.trace,leader);
  $('guide').textContent=delta==null?'◇ NEXT':gap(delta)+' VS #1';
  $('guide').dataset.pace=delta==null?'':delta<0?'behind':'ahead';
  send();
}
let lastCount;
function loop(now) {
  now=Math.max(now,performance.now());
  if(now<countEnd){
    const n=Math.ceil((countEnd-now)/650);
    if(lastCount!==n){beep(280,.14);lastCount=n}
    ctx.clearRect(0,0,W,H);
    label(n,W/2,H/2,Math.min(130,H*.31),'#e7ff52');
    label(state.drill?'1 WARM-UP + 6 RINGS':'HIT THE GOLD RING',W/2,H*.5+Math.min(102,H*.25),Math.min(21,W*.047));
    if(state.duel)label('CLEAN HITS FIRST  /  TIME BREAKS TIES',W/2,H*.5+Math.min(138,H*.39),Math.min(16,W*.038,H*.075),'#91ffe4');
  }else{
    const before=state.index;
    R.tick(state,now);
    if(state.index!==before){beep(112,.15,'triangle');updateHUD()}
    if(state.index===state.end){finish();return}
    render(now);
  }
  animation=requestAnimationFrame(loop);
}
function start() {
  handoff=null;
  replay=null;rankedRun=null;
  audioOn();lastCount=null;trail=[];resetTime=0;lastRun=null;
  countEnd=performance.now()+1950;
  state=R.create(R.dayKey(),countEnd);
  leader=scores(state.day)[0];
  screen('playing');
  updateHUD();animation=requestAnimationFrame(loop);
}
$('play').onclick=$('again').onclick=start;
$('duelRun').onclick=start;
$('duelHome').onclick=()=>screen('home');
$('sample').onclick=()=>{
  if(view!=='home'||handoff)return;
  const {ticket,from,to,gaps}=NeonPace.example(R.dayKey(),Date.now());
  $('turn').textContent='Ring '+(ticket.key+1)+' turned a '+Math.abs(from)+'-point deficit into a '+to+'-point lead.';
  $('beatTime').textContent=splitTime(ticket);
  drawPace('storyLine',ticket.start+1,gaps,ticket.key+1,true);
  resetTime=Date.now()+RESET_SECONDS*1000;
  screen('briefing');$('accept').focus({preventScroll:true});
};
$('leave').onclick=()=>screen('home');
$('pass').onclick=()=>{if(view==='home')beginDuel(handoff)};
$('accept').onclick=()=>{if(view==='briefing')beginDuel(NeonPace.example(R.dayKey(),Date.now()).ticket)};
function beginDuel(ticket){
  countEnd=performance.now()+1950;
  const next=NeonDuel.begin(ticket,R.dayKey(),Date.now(),countEnd);
  handoff=null;
  if(!next){refresh();send();return}
  state=next;duelMessage='';lastCount=null;trail=[];audioOn();
  screen('playing');updateHUD();animation=requestAnimationFrame(loop);
}
function finishDuel(){
  const {outcome,score}=NeonDuel.result(state);
  const target=state.drill;
  const other=target.sample?'the sample':'the previous player';
  $('rivalName').textContent=target.sample?'Sample split':'Previous player';
  $('duelKind').textContent=target.sample?'SAMPLE DUEL':'SIX-RING DUEL';
  const rows=NeonPace.margins(target,state.attempts);
  $('paceCard').hidden=false;
  $('paceUnit').textContent=chartUnit(rows);
  drawPace('duelPace',target.start+1,rows,target.key+1);
  const title={Beaten:'You win',Defended:'Split held',Draw:'Dead heat',Incomplete:'Time out','No warm-up':'No start'}[outcome];
  const hits=x=>x.clean+'/'+R.SPAN+' clean';
  $('verdict').textContent=title;
  $('rivalHits').textContent=hits(target);$('rivalTime').textContent=splitTime(target);
  $('yourHits').textContent=score?hits(score):'—';$('yourTime').textContent=score&&!score.late?splitTime(score):'—';
  const diff=score?score.clean-target.clean:0;
  $('reason').textContent=!score?'Hit the warm-up ring to qualify.':
    score.late?'All six rings must be hit before they expire.':
    diff?Math.abs(diff)+' more clean hit'+(Math.abs(diff)===1?'':'s')+' for '+(diff>0?'you':other)+'.':
    score.ms===target.ms?'Identical clean hits and time.':
    'Same accuracy. '+(score.ms<target.ms?'You were ':target.sample?'The sample was ':'The previous player was ')+Math.abs(score.ms-target.ms)+' ms faster.';
  duelMessage='DUEL · '+({Beaten:'CHALLENGER WINS',Defended:'SPLIT HELD'}[outcome]||title.toUpperCase());
  beep(outcome==='Beaten'?880:440,.25);resetTime=Date.now()+RESET_SECONDS*1000;screen('duelResult');
}
function coach(segment,replay){
  $('coach').hidden=!segment;
  if(!segment)return;
  const seconds=x=>(x.ms/1000).toFixed(2)+' s';
  const stat=x=>x.clean+'/'+R.SPAN+' clean · '+seconds(x);
  const current=replay||segment;
  const tip=current.late?current.late+' expired. Look for the diamond sooner.':
    current.stray?current.stray+' off target. Settle before tapping.':
    'Keep all six clean. Try a faster transition.';
  const range='Rings '+(segment.start+1)+'–'+segment.end;
  $('drillLabel').textContent=replay?'Retry · '+stat(replay):range+' · '+stat(segment);
  $('drillTip').textContent=replay?'Original · '+stat(segment):tip;
  $('practice').textContent=replay?'Retry 6':'Train 6';
}
$('practice').onclick=()=>{
  if(view!=='end'||!state||state.drill)return;
  const next=R.practice(state,performance.now()+1950);
  if(!next)return;
  rankedRun=state;state=next;
  countEnd=state.opened;trail=[];lastCount=null;resetTime=0;audioOn();
  screen('playing');updateHUD();animation=requestAnimationFrame(loop);
};
// A touch on the last ring can synthesize a click on a result button after
// the field disappears. Only a new press (or keyboard activation) may act.
let fieldPress=false;
document.addEventListener('pointerdown',()=>{fieldPress=false},true);
document.addEventListener('click',event=>{
  if(fieldPress&&event.detail>0){event.stopPropagation();event.preventDefault()}
  fieldPress=false;
},true);
field.addEventListener('pointerdown',e=>{
  if(view!=='playing'||e.button!==0||!e.isPrimary||state.index>=state.end)return;
  fieldPress=true;
  e.preventDefault();
  const now=performance.now();if(now<countEnd)return;
  const [x,y]=xy(state.path[state.index]),rect=field.getBoundingClientRect();
  const px=e.clientX-rect.left,py=e.clientY-rect.top;
  const inside=Math.hypot(px-x,py-y)<=radius;
  const strike=R.strike(state,now,inside);
  if(strike) {
    if(inside&&!state.drill)state.attempts.at(-1).aim=NeonReplay.offset(px-x,py-y,radius);
    if(inside)beep(490+Math.min(state.chain,12)*36,.14);else beep(120,.18,'triangle');
    trail.push({at:now,x:px,y:py,hit:inside,msg:inside?
      (state.drill?(state.attempts.length===1?'GO':state.attempts.at(-1).misses?'HIT':'CLEAN'):'+'+strike.award):'MISS'});
    if(trail.length>12)trail.shift();
  }
  updateHUD();
  if(state.index===state.end)finish();else render(now);
});
function finish(){
  if(state.duel){finishDuel();return}
  if(state.drill){
    coach(state.drill,R.measure(state.attempts.slice(1)));
    state=rankedRun;rankedRun=null;
    beep(660,.3);resetTime=Date.now()+RESET_SECONDS*1000;screen('end');return;
  }
  coach(R.focus(state));
  const at=Date.now(),id=at.toString(36)+'-'+Math.random().toString(36).slice(2,7).padEnd(5,'0'),summary=R.summarize(state);
  const name=['NOVA','VOLT','ECHO','IRIS','LUMA','JADE','APEX','HALO'][at%8]+'-'+id.slice(-3).toUpperCase();
  const position=summary.hits?store({...summary,at,id,name},state.day):0;
  replay=NeonReplay.review(state,leader);
  $('film').hidden=!replay;
  const keyIndex=replay?.key.index;
  handoff=NeonPace.invite(state,keyIndex,at);
  const momentText=replay ? replay.key.kind+' · Ring '+(keyIndex+1) : '';
  lastRun={id,name,position,moment:momentText,keyIndex};
  $('result').textContent=position===1?'NEW DAILY BEST':'RUN COMPLETE';
  $('total').textContent=format(summary.points);
  $('rank').textContent=name+' / '+(position?'RANK #'+position:summary.hits?'OUTSIDE TOP 10':'NO SCORE');
  $('stats').replaceChildren();
  for(const [label,value] of [['Targets',summary.hits+'/'+R.COUNT],['Accuracy',summary.accuracy+'%'],['Best streak',summary.best],['Median hit',summary.time===null?'—':summary.time+' ms']]){
    const el=document.createElement('div'),title=document.createElement('small'),val=document.createElement('strong');
    title.textContent=label;val.textContent=value;el.append(title,val);$('stats').append(el);
  }
  $('review').replaceChildren();
  R.stages(summary.trace).forEach(({hits,points},i)=>{
    const part=document.createElement('div'),title=document.createElement('small'),value=document.createElement('strong');
    title.textContent='Speed 0'+(i+1);
    value.textContent=hits+'/'+R.STAGE_SIZE+' · '+format(points)+' pts';
    part.append(title,value);$('review').append(part);
  });
  const race=drawRace('finish',summary.trace,leader);
  if(race&&replay)$('finishBars').children[keyIndex].classList.add('keyBar');
  const delta=race?.gaps.at(-1);
  const moment=race&&delta>0&&race.lowest<0?'Came back from '+format(-race.lowest)+' down':
    race&&delta<0?'Lost '+format(race.largestLoss)+' pts on ring '+race.lossRing:
    race&&race.lastChange?'Last lead change on ring '+race.lastChange:'At the finish';
  $('insight').textContent=race?moment+' · '+gap(delta)+' vs '+leader.name:
    summary.late?'Aim for the diamond before the next ring opens.':
    summary.stray?'A clean streak earns up to 50 extra points per hit.':'All 36 in a row. Can you beat your pace?';
  beep(position===1?960:660,.5);
  resetTime=Date.now()+RESET_SECONDS*1000;screen('end');
}
// A ring-by-ring review uses recorded outcomes. We do not interpolate a
// player's movement between presses. The diagram fits any screen shape.
function paintReview(index){
  const f=replay.series[index],path=state.path;
  const point=p=>p ? [42+456*p.x,32+230*p.y] : null;
  const a=point(path[index-1]),b=point(path[index]),c=point(path[index+1]);
  const move=(id,p)=>{
    $(id).style.display=p?'':'none';
    if(p)$(id).setAttribute('transform','translate('+p.join(' ')+')');
  };
  $('shotPath').setAttribute('d','M'+[a,b,c].filter(Boolean).map(p=>p.join(' ')).join(' L'));
  move('lastSpot',a);move('shotSpot',b);move('nextSpot',c);
  move('tapSpot',f.aim?.map(n=>n*.31));
  $('filmMap').dataset.outcome=!f.hit?'late':f.misses?'retry':'hit';
  $('filmKey').textContent=[f.aim?'Dot = your hit':f.hit?'Hit':'Expired',c?'Diamond = next':'Final ring'].join(' · ');
  $('filmTitle').textContent='Ring '+String(index+1).padStart(2,'0')+' / '+R.COUNT;
  $('filmMoment').textContent=index===replay.key.index?replay.key.kind:'Shot replay';
  $('filmStage').textContent='Speed 0'+(1+Math.floor(index/R.STAGE_SIZE));
  $('filmAward').textContent=f.hit?'+'+f.award+' pts':'Expired';
  $('filmOutcome').textContent=f.ms+' / '+format(f.deadline)+' ms';
  $('filmAim').textContent=f.misses?f.misses+' off target':f.hit?'First try':'No press';
  $('filmScore').textContent='Your score  '+format(f.points);
  $('filmRival').textContent=f.gap===null?'Chase this score next run':gap(f.gap)+' vs '+replay.opponent;
  $('filmField').setAttribute('aria-label','Ring '+(index+1)+'. '+$('filmAward').textContent+
    '. '+$('filmOutcome').textContent+'. '+$('filmAim').textContent+'. '+$('filmRival').textContent);
  $('filmSeek').value=String(index+1);
  $('filmSeek').setAttribute('aria-valuetext','Ring '+(index+1)+' of '+R.COUNT+'. '+$('filmAward').textContent);
  $('prevRing').disabled=index===0;
  $('nextRing').disabled=index===R.COUNT-1;
  // Interacting grants a fresh handoff period. An unattended modal still closes.
  resetTime=Date.now()+RESET_SECONDS*1000;
  countReset();
}
$('film').onclick=()=>{
  if(view!=='end'||!replay||$('replay').open)return;
  $('filmJump').textContent='Key ring '+(replay.key.index+1);
  $('replay').showModal();
  paintReview(replay.key.index);
};
$('filmClose').onclick=$('filmExit').onclick=()=>{
  $('replay').close();
  resetTime=Date.now()+RESET_SECONDS*1000;
  countReset();
};
$('filmSeek').oninput=e=>paintReview(Number(e.target.value)-1);
$('filmJump').onclick=()=>paintReview(replay.key.index);
$('prevRing').onclick=()=>paintReview(Math.max(0,Number($('filmSeek').value)-2));
$('nextRing').onclick=()=>paintReview(Math.min(R.COUNT-1,Number($('filmSeek').value)));
function countReset() {
  if(!bigDisplay&&(view==='end'||view==='board'||view==='duelResult'||view==='briefing')){
    const wait=Math.ceil((resetTime-Date.now())/1000);
    if(wait<=0)screen('home');
    else {
      $(view==='end'?'resetInfo':view==='duelResult'?'duelTimer':view==='briefing'?'briefTimer':'boardReset').textContent='Back to start in '+wait+' s';
      if($('replay').open)$('filmTimer').textContent='Reset '+wait+'s';
    }
  }
}
setInterval(()=>{
  countReset();
  if(handoff){syncInvite();if(!handoff)send()}
  if(bigDisplay&&latest&&(!window.opener||window.opener.closed)){latest=null;refresh()}
  if(!state&&!latest&&R.dayKey()!==daily){refresh();send()}
},500);
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||bigDisplay)return;
  if($('replay').open){
    if(e.key==='Escape'){e.preventDefault();$('filmClose').click()}
    return;
  }
  if(e.code==='KeyM')mute();
  if(e.key==='Escape')screen(view==='board'?lastView:'home');
  if((e.code==='Space'||e.key==='Enter')&&(view==='home'||view==='end')&&!(e.target instanceof HTMLButtonElement)){
    e.preventDefault();start();
  }
});
screen(bigDisplay?'board':'home');
if(bigDisplay&&window.opener)window.opener.postMessage('reflex:ready',targetOrigin);

