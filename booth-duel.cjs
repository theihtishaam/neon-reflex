// Run with Node and Playwright. Every hit lands through an actual pointer event.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const R=require('./engine.js');
const url=pathToFileURL(path.resolve(__dirname,process.env.NEON_HTML||'index.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:process.env.NEON_BROWSER||'chrome'})});
 const errors=[];
 try{
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:1440,height:900},offline:true});
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const p=await ctx.newPage();
  p.setDefaultTimeout(4500);
  await p.clock.install({time:new Date(2026,11,23,11,58,0)});
  await p.clock.pauseAt(new Date(2026,11,23,12,0,0));
  await p.goto(url);
  const click=id=>p.locator('#'+id).dispatchEvent('click');
  const tap=async id=>{
    const b=await p.locator('#'+id).boundingBox();
    await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  };
  const step=ms=>p.clock.fastForward(ms);
  const get=id=>p.textContent('#'+id);
  const saved=()=>p.evaluate(()=>JSON.stringify(localStorage));
  const check=async (id,name)=>{
   for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1366,768],[1440,900]]){
    await p.setViewportSize({width,height});await step(24);
    const bad=await p.evaluate(id=>{
     const scope=document.getElementById(id);
     const elements=[...scope.querySelectorAll('button,h1,h2,p,#comparison,.actions')];
     return elements.filter(el=>{
      const b=el.getBoundingClientRect();
      return b.width&&(b.left< -1||b.top< -1||b.right>innerWidth+1||b.bottom>innerHeight+1);
     }).map(e=>e.id||e.tagName);
    },id);
    assert.deepEqual(bad,[],id+' outside '+width+'x'+height+' '+bad);
    if(process.env.NEON_CAPTURE&&[320,568,1440].includes(width))await p.screenshot({path:path.join(process.env.NEON_CAPTURE,name+width+'.png')});
   }
  };
  const seq=R.sequence(await p.evaluate(()=>Reflex.dayKey()));
  const hit=async(i,ms,mouse=false)=>{
   await step(ms);
   const b=await p.locator('#field').boundingBox();
   const r=Math.min(55,Math.max(24,Math.min(b.width,b.height)*.062));
   const x=b.x+r+seq[i].x*(b.width-2*r),y=b.y+r+seq[i].y*(b.height-2*r);
   if(mouse)await p.mouse.click(x,y);else await p.touchscreen.tap(x,y);
  };
  const ranked=async()=>{
   await tap('play');await step(1950);
   for(let i=0;i<36;i++)await hit(i,i===25?245:480,true);
   assert.equal(await get('menu'),'Pass on');
  };
  await click('scores');
  const pop=ctx.waitForEvent('page');await click('pop');
  const tv=await pop;
  await tv.waitForLoadState();
  const audience=async text=>{await tv.locator('#liveGap').filter({hasText:text}).waitFor({state:'visible',timeout:3500})};
  await click('back');
  const virgin=await saved();
  await check('home','sample');
  await tap('sample');
  await check('briefing','brief');
  assert.match(await get('turn'),/3-point deficit into a 19-point lead/);
  assert.equal(await get('beatTime'),'2.520 s');
  assert.deepEqual(await p.locator('#storyLine b').allTextContents(),['−28','−20','−3','+19','+41','+63']);
  await tap('leave');await tap('sample');await p.keyboard.press('Escape');
  await tap('sample');await step(21000);assert(await p.isVisible('#home'));
  await tap('sample');await tap('accept');await step(1950);
  assert.equal(await get('gear'),'SAMPLE');
  await hit(21,500);
  const times=[560,510,400,330,270,230];
  for(let i=0;i<times.length;i++){
   await hit(22+i,times[i]);
   if(i===0)assert.equal(await get('guide'),'−140 MS');
   if(i===4){
    assert.equal(await get('guide'),'+30 MS');
    await tv.locator('#castGap').filter({hasText:'Ahead'}).waitFor({timeout:3500});
    assert.match(await tv.textContent('#boardDate'),/TOP 3/);
   }
  }
  await audience('CHALLENGER WINS');
  assert.equal(await get('verdict'),'You win');
  assert.equal(await get('rivalName'),'Sample split');
  assert.match(await get('reason'),/220 ms faster/);
  const gaps=['−140','−230','−210','−120','+30','+220'];
  assert.deepEqual(await p.locator('#duelPace b').allTextContents(),gaps);
  assert.deepEqual(await tv.locator('#crowdPace b').allTextContents(),gaps);
  await check('duelResult','sampleResult');
  await tap('duelHome');
  assert.equal(await saved(),virgin);
  console.log('PASS sample comeback, Escape, idle, same six margins on both displays, no sample scores saved');
  await ranked();
  const before=await saved();
  await tap('menu');
  assert.equal(await get('splitGoal'),'6/6 clean · 2.645 s');
  await audience('BEAT THE SPLIT');
  await check('home','offer');
  await tap('pass');await step(1950);
  await audience('DUEL');
  assert.equal(await get('gear'),'DUEL');
  assert.equal(await get('num'),'Prep');
  for(let i=21;i<=27;i++)await hit(i,i===21?510:370);
  assert.equal(await get('verdict'),'You win');
  assert.equal(await get('yourTime'),'2.220 s');
  assert.match(await get('reason'),/425 ms faster/);
  await audience('CHALLENGER WINS');
  assert.equal(await tv.textContent('#livePoints'),'6/6');
  assert.match(await tv.textContent('#liveDetail'),/2\.220 s/);
  assert.match(await tv.textContent('#liveMoment'),/2\.645 s/);
  assert.equal(await saved(),before);
  await check('duelResult','duel');
  await step(21000);
  assert(await p.isVisible('#home'));
  assert(!await p.isVisible('#pass'));
  await ranked();await step(21000);
  assert(await p.isVisible('#pass'));
  await step(40000);assert(!await p.isVisible('#pass'));
  await audience('Can you take the lead?');
  await ranked();await tap('menu');
  await p.setViewportSize({width:390,height:844});
  await tap('pass');await step(1950);
  const unchanged=await saved();
  await step(13000);
  assert.equal(await get('verdict'),'No start');
  assert.equal(await saved(),unchanged);
  await check('duelResult','noStart');
  await tap('duelRun');
  assert.equal(await get('points'),'0');
  await click('quit');
  assert(!await p.isVisible('#pass'));
  assert.deepEqual(errors,[]);
  console.log('PASS offline handoff, one use, 425 ms margin, accuracy, warm-up, spectator window, idle expiry, rank isolation, next ranked run and six layouts for both screens');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
