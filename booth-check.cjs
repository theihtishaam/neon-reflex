// Optional end-to-end checks. Run explicitly with Node and Playwright.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const R = require('./engine.js');

const url = pathToFileURL(path.resolve(__dirname,process.env.NEON_HTML||'index.html')).href;
const failures = [];
const watch = page => {
  page.on('pageerror', error => failures.push(error.message));
  page.setDefaultTimeout(5000);
};
const snapshot = async (page,name) => {
  if(process.env.NEON_CAPTURE) await page.screenshot({path:path.join(process.env.NEON_CAPTURE,name+'.png')});
};
const visible = (page,selector) => page.locator(selector).waitFor({state:'visible'});
const expectText = (page,selector,text) =>
  page.waitForFunction(([selector,text])=>document.querySelector(selector).textContent.includes(text),[selector,text]);
async function layout(page){
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  const overflow = await page.evaluate(()=>{
    const selectors = ['button:not([hidden])','#home h1','#rank','#track','#review','table','#livePoints','.race','#coach'];
    return Array.from(document.querySelectorAll(selectors.join(','))).filter(el=>{
      const rect = el.getBoundingClientRect();
      return rect.width && (rect.left < -1 || rect.right > innerWidth+1);
    }).map(el=>el.id||el.tagName);
  });
  assert.deepEqual(overflow,[]);
}
async function aim(page, i, touch=false){
  const rect=await page.locator('#field').boundingBox();
  const path=R.sequence(await page.evaluate(()=>Reflex.dayKey()));
  const r=Math.min(55,Math.max(24,Math.min(rect.width,rect.height)*.062));
  const x=rect.x+r+path[i].x*(rect.width-2*r), y=rect.y+r+path[i].y*(rect.height-2*r);
  if(touch)await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
}
async function realtime(browser){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  watch(page);
  // Taking full-size PNGs can take longer than one ring deadline on busy
  // hardware. Freeze the optional capture only, never the wall-clock tests.
  if(process.env.NEON_CAPTURE)await page.clock.install();
  await page.goto(url);
  await page.context().setOffline(true);
  await layout(page);
  await snapshot(page,'home');
  await page.click('#scores');
  const popup=page.waitForEvent('popup');
  await page.click('#pop');
  const display=await popup;
  watch(display);
  await display.setViewportSize({width:1280,height:720});
  await visible(display,'#live');
  await page.click('#back');
  await page.click('#play');
  await expectText(display,'#liveLabel','LIVE RUN');
  await page.waitForTimeout(2080);
  await snapshot(page,'opening');
  for(let i=0;i<R.COUNT;i++){
    if(i===4){
      const rect=await page.locator('#field').boundingBox();
      await page.mouse.click(rect.x+2,rect.y+2);
      await expectText(page,'#chain','×0');
    }
    await aim(page,i);
    if(i===15){
      await expectText(display,'#liveDetail','16 HITS');
      assert.equal(await display.isVisible('#liveRace'),false);
      if(process.env.NEON_CAPTURE)await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+100)));
      await snapshot(page,'play');
      await snapshot(display,'display');
      if(process.env.NEON_CAPTURE)await page.clock.resume();
    }
    await page.waitForTimeout(60);
  }
  await visible(page,'#end');
  await expectText(page,'#stats','97%');
  await expectText(display,'#liveDetail','RANK #1');
  await layout(page);
  await snapshot(page,'finish');
  const first=await page.textContent('#total');
  assert.equal(await display.textContent('#livePoints'),first);
  await expectText(page,'#drillTip','1 off target');
  await expectText(display,'#liveMoment','Fastest hit');
  await page.click('#film');
  await visible(page,'#replay');
  await page.locator('#filmSeek').press('Home');
  for(let i=0;i<4;i++) await page.click('#nextRing');
  await expectText(page,'#filmAim','1 off target');
  await expectText(page,'#filmTitle','05 / 36');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#replay'),false);
  await visible(page,'#end');
  await page.click('#practice');
  await expectText(display,'#liveLabel','SCORE TO BEAT');
  await page.keyboard.press('Escape');
  await visible(page,'#home');
  await page.click('#play');
  assert.equal(await page.textContent('#points'),'0');
  await page.waitForTimeout(2200);
  await aim(page,0);
  await expectText(page,'#guide','VS #1');
  await expectText(display,'#liveGap','VS ');
  await visible(display,'#liveRace');
  assert.match(await display.getAttribute('#liveBars','aria-label'),/Point gap against/);
  await layout(display);
  await snapshot(display,'race');
  await page.keyboard.press('Escape');
  await visible(page,'#home');
  await expectText(display,'#liveLabel','SCORE TO BEAT');
  assert.equal(await display.isVisible('#liveRace'),false);
  await page.reload();
  assert.equal(await page.textContent('#best'),first);
  console.log('Passed offline mouse round, stray, second-window live and final score, leader chase, quit and reload');
  if(process.env.NEON_WALKAWAY==='1'){
    const started=Date.now();
    await page.click('#play');
    await page.locator('#end').waitFor({timeout:56000});
    assert.equal(await page.textContent('#total'),'0');
    await page.locator('#home').waitFor({timeout:26000});
    console.log('Unattended start through return to home in '+(Date.now()-started)+' ms');
  }
  await page.context().close();
}

async function soak(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  watch(page);
  await page.clock.install({time:new Date(2026,11,22,11,59,30)});
  await page.goto(url);
  await page.clock.pauseAt(new Date(2026,11,22,12,0,1));
  await page.context().setOffline(true);
  for(const [width,height] of [[320,844],[320,568],[360,768],[375,812],[390,844]]){
    await page.setViewportSize({width,height});
    await layout(page);
  }
  await snapshot(page,'mobile');
  await page.touchscreen.tap(...await page.locator('#play').evaluate(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return [x+width/2,y+height/2];
  }));
  await page.clock.fastForward(2050);
  for(let i=0;i<R.COUNT;i++){
    await aim(page,i,true);
    await page.clock.fastForward(160);
  }
  await visible(page,'#end');
  await expectText(page,'#stats','100%');
  await layout(page);
  await snapshot(page,'mobile-end');
  assert.equal(await page.isVisible('#finishRace'),false);
  const original=await page.textContent('#total');
  const stored=await page.evaluate(()=>JSON.stringify(localStorage));
  assert.doesNotMatch(stored,/attempts|aim|misses|path/);
  await page.locator('#film').dispatchEvent('click');
  await visible(page,'#replay');
  await expectText(page,'#filmMoment','Fastest hit');
  await page.locator('#filmSeek').press('End');
  assert.equal(await page.isDisabled('#nextRing'),true);
  await expectText(page,'#filmTitle','36 / 36');
  await expectText(page,'#filmKey','Final ring');
  await page.locator('#filmSeek').press('Home');
  assert.equal(await page.isDisabled('#prevRing'),true);
  await expectText(page,'#filmTitle','01 / 36');
  assert.ok(await page.isVisible('#tapSpot'));
  await page.locator('#filmExit').dispatchEvent('click');
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),stored);
  await page.locator('#practice').dispatchEvent('click');
  await page.clock.fastForward(1950);
  await expectText(page,'#num','Prep');
  const first=await page.evaluate(()=>state.index);
  for(let i=0;i<7;i++){
    await page.clock.fastForward(100);
    await aim(page,first+i,true);
  }
  await visible(page,'#end');
  await expectText(page,'#drillLabel','6/6 clean · 0.60 s');
  await expectText(page,'#drillTip','Original');
  assert.equal(await page.textContent('#total'),original);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),stored);
  await page.locator('#practice').dispatchEvent('click');
  await page.clock.fastForward(14000);
  await visible(page,'#end');
  await expectText(page,'#drillLabel','0/6 clean');
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),stored);
  console.log('Passed touch drill, identical positions, excluded warm-up, untouched rank and idle retry');
  await page.clock.fastForward(21000);
  await visible(page,'#home');
  // Start slowly then overtake the recorded pace. Keep the first player
  // as the reference even after the second score replaces the local record.
  await page.keyboard.press('Enter');
  await page.clock.fastForward(1950);
  for(let i=0;i<R.COUNT;i++){
    await page.clock.fastForward(i<4?320:75);
    await aim(page,i,true);
  }
  await visible(page,'#finishRace');
  await expectText(page,'#insight','Came back from');
  await expectText(page,'#finishCaption','1 lead change');
  await expectText(page,'#result','NEW DAILY BEST');
  assert.equal(await page.locator('#finishBars span').count(),R.COUNT);
  assert.ok(await page.locator('#finishBars .ahead').count()>0);
  assert.ok(await page.locator('#finishBars .behind').count()>0);
  assert.equal(await page.locator('#finishBars .keyBar').count(),1);
  for(const [width,height] of [[320,568],[844,390],[1280,720],[390,844]]){
    await page.setViewportSize({width,height});
    await layout(page);
    const button=await page.locator('#again').boundingBox();
    const drill=await page.locator('#practice').boundingBox();
    assert.ok(drill.y+drill.height<=height,'practice action offscreen at '+width);
    assert.ok(button.y+button.height<=height,'replay action offscreen at '+width);
    await snapshot(page,'recap-'+width);
  }
  await page.locator('#film').dispatchEvent('click');
  await expectText(page,'#filmMoment','Took the lead');
  const key=await page.locator('#filmSeek').inputValue();
  assert.equal(Number(key),await page.evaluate(()=>[...document.querySelectorAll('#finishBars span')].indexOf(document.querySelector('#finishBars .keyBar'))+1));
  const previousLeader=await page.evaluate(()=>leader.name);
  await expectText(page,'#filmRival',previousLeader);
  await page.locator('#prevRing').dispatchEvent('click');
  assert.equal(Number(await page.locator('#filmSeek').inputValue()),Number(key)-1);
  await page.clock.fastForward(18000);
  await page.locator('#filmJump').dispatchEvent('click');
  await page.clock.fastForward(3000);
  await visible(page,'#replay');
  assert.equal(await page.locator('#filmSeek').inputValue(),key);
  for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1280,720]]){
    await page.setViewportSize({width,height});
    await layout(page);
    const visibleControls=await page.evaluate(()=>['filmClose','filmExit','filmSeek','filmJump'].every(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
    }));
    await snapshot(page,'replay-'+width);
    assert.ok(visibleControls,'shot review controls offscreen at '+width);
  }
  await page.clock.fastForward(21000);
  await visible(page,'#home');
  assert.equal(await page.isVisible('#replay'),false);
  assert.equal(await page.evaluate(()=>!replay&&!state&&!rankedRun),true);
  console.log('Passed comeback, ghost consistency, replay controls, idle close, four recap and five shot review layouts');
  // Use browser pointer events against the rendered canvas, with a controlled
  // monotonic clock so a long series can exercise actual deadlines and resets.
  const runs=Number(process.env.NEON_ROUNDS||30);
  const started=Date.now();
  for(let i=0;i<runs;i++){
    await page.keyboard.press('Enter');
    await page.clock.fastForward(2050);
    assert.equal(await page.textContent('#points'),'0');
    assert.equal(await page.textContent('#chain'),'×0');
    if(i%3)await aim(page,0,true);
    await page.clock.fastForward(48000);
    await visible(page,'#end');
    assert.equal(await page.textContent('#total')==='0',i%3===0);
    assert.equal(await page.isVisible('#film'),i%3!==0);
    await page.clock.fastForward(21000);
    await visible(page,'#home');
  }
  console.log('Passed touch round and '+runs+' accelerated full browser resets in '+(Date.now()-started)+' ms');
  await page.locator('#scores').dispatchEvent('click');
  await visible(page,'#board');
  assert.equal(await page.locator('#rows tr').count(),Math.min(10,2+Math.floor(runs*2/3)));
  for(const [width,height] of [[320,568],[390,844],[844,390],[1280,720],[1920,1080]]){
    await page.setViewportSize({width,height});
    await layout(page);
    await snapshot(page,'board-'+width);
  }
  await page.clock.fastForward(21000);
  await visible(page,'#home');
  // Start just before midnight. Results belong to the old course until reset.
  const msToMidnight=await page.evaluate(()=>{
    const midnight=new Date();midnight.setHours(24,0,0,0);return midnight-Date.now();
  });
  await page.clock.fastForward(msToMidnight-4000);
  await page.keyboard.press('Enter');
  await page.clock.fastForward(2070);
  await aim(page,0,true);
  await page.clock.fastForward(49000);
  await visible(page,'#end');
  await page.locator('#scores').dispatchEvent('click');
  assert.match(await page.textContent('#boardDate'),/Dec 22/);
  await page.clock.fastForward(21000);
  await visible(page,'#home');
  assert.equal(await page.textContent('#best'),'—');
  await page.context().close();
  console.log('Passed board rollover, unattended leaderboard reset and viewport checks');
}

async function fallback(browser){
  const page=await browser.newPage();
  watch(page);
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}});
    window.open=()=>null;
  });
  await page.clock.install();
  await page.goto(url);
  await expectText(page,'#warning','session only');
  await page.click('#play');
  await page.clock.fastForward(2060);
  await aim(page,0);
  await page.clock.fastForward(50000);
  await visible(page,'#end');
  await page.click('#film');
  await page.locator('#filmSeek').press('End');
  await expectText(page,'#filmAward','Expired');
  await expectText(page,'#filmAim','No press');
  assert.equal(await page.isVisible('#tapSpot'),false);
  await page.click('#filmClose');
  await page.click('#scores');
  await expectText(page,'#rows','3%');
  await page.click('#pop');
  await expectText(page,'#popupMessage','Enable pop-ups');
  await page.context().close();
  console.log('Passed in-memory scoring and blocked popup recovery');
}
async function continuous(browser,runs){
  if(!runs)return;
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  watch(page);
  await page.goto(url);
  await page.context().setOffline(true);
  await page.evaluate(()=>{
    const samples=window.frameGaps=[];
    let previous;
    function sample(timestamp){
      if(document.body.dataset.screen==='playing'){
        if(previous!==undefined)samples.push(timestamp-previous);
        previous=timestamp;
      }else previous=undefined;
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const started=Date.now();
  for(let n=0;n<runs;n++){
    await page.click(n?'#again':'#play');
    assert.equal(await page.textContent('#points'),'0');
    await page.waitForTimeout(2080);
    for(let i=0;i<R.COUNT;i++){
      await aim(page,i);
      await page.waitForTimeout(55);
    }
    await visible(page,'#end');
    await expectText(page,'#stats','36/36');
    await expectText(page,'#stats','100%');
  }
  const elapsed=Date.now()-started;
  const samples=await page.evaluate(()=>window.frameGaps.sort((a,b)=>a-b));
  assert.ok(samples.length>runs*10);
  const p95=samples[Math.floor(samples.length*.95)];
  console.log(runs+' consecutive wall-clock rounds, '+runs*R.COUNT+' hits in '+elapsed+' ms');
  console.log(samples.length+' in-game animation-frame intervals, 95th percentile '+p95.toFixed(1)+' ms, max '+samples.at(-1).toFixed(1)+' ms');
  await page.context().close();
}
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:process.env.NEON_BROWSER||'chrome'})});
  try{
    console.log('Chromium '+browser.version());
    await Promise.all([realtime(browser),soak(browser),fallback(browser)]);
    await continuous(browser,Number(process.env.NEON_ACTIVE_ROUNDS||0));
    assert.deepEqual(failures,[]);
    console.log('No uncaught page errors');
  }finally{await browser.close()}
})().catch(error=>{console.error(error,failures);process.exitCode=1});
