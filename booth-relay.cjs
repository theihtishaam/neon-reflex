// Long, accelerated integration test. Uses DOM events and synthetic time,
// not native mouse input or a wall-clock benchmark. Both windows stay open.
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const pairs=Number(process.env.NEON_PAIRS||300);
assert(Number.isSafeInteger(pairs) && pairs>0 && pairs<=1000);
const url=pathToFileURL(path.resolve(__dirname,process.env.NEON_HTML||'index.html')).href;

(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?
   {executablePath:process.env.CHROMIUM_PATH}:{channel:process.env.NEON_BROWSER||'chrome'})});
 try{
  const ctx=await browser.newContext({offline:true,viewport:{width:1120,height:700},reducedMotion:'reduce'});
  const failures=[];
  ctx.on('page',w=>w.on('pageerror',e=>failures.push(e.message)));
  const p=await ctx.newPage();
  await p.clock.install({time:new Date(2026,11,23,2,58)});
  await p.clock.pauseAt(new Date(2026,11,23,3,0));
  await p.goto(url);
  await p.locator('#audio').dispatchEvent('click');
  await p.locator('#scores').dispatchEvent('click');
  const opened=p.waitForEvent('popup');
  await p.locator('#pop').dispatchEvent('click');
  const tv=await opened;
  await tv.waitForSelector('#live');
  await p.locator('#back').dispatchEvent('click');
  await p.evaluate(()=>{
    // Only the precision clock is virtualized inside each pair. Playwright
    // separately drives the application's normal idle timer between pairs.
    const base=performance.now.bind(performance);
    let offset=0;
    performance.now=()=>base()+offset;
    window.simulate=(turn)=>{
      const advance=ms=>{offset+=ms};
      const el=id=>document.getElementById(id);
      const ensure=(ok,msg)=>{if(!ok)throw Error('Pair '+turn+' · '+msg)};
      const launch=(id)=>{
        ensure(!el(id).hidden,'missing '+id);
        el(id).click();
        ensure(!el('run').hidden,'wrong screen');
        advance(1950);
      };
      const shoot=(index,dt,miss=false)=>{
        const surface=el('field'), rect=surface.getBoundingClientRect();
        const r=Math.min(55,Math.max(24,Math.min(rect.width,rect.height)*.062));
        const pos=path[index];
        advance(dt);
        surface.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,
          clientX:rect.left+(miss?1:r+pos.x*(rect.width-2*r)),
          clientY:rect.top+(miss?1:r+pos.y*(rect.height-2*r)),
          button:0,isPrimary:true,pointerType:'mouse'}));
      };
      const path=Reflex.sequence(Reflex.dayKey());
      ensure(!el('home').hidden && el('pass').hidden && !el('sample').hidden,'stale offer');
      launch('play');
      ensure(el('points').textContent==='0' && el('chain').textContent==='×0','dirty run');
      for(let i=0;i<36;i++)shoot(i,360+(turn*13+i*17)%240);
      ensure(!el('end').hidden && el('stats').textContent.includes('36/36'),'incomplete race');
      const before=JSON.stringify(localStorage);
      const count=JSON.parse(localStorage.getItem('neon-reflex:'+Reflex.dayKey())).length;
      ensure(count===Math.min(10,turn+1),'board length');
      el('menu').click();
      const start=handoff.start;
      launch('pass');
      shoot(start-1,600);
      for(let i=0;i<6;i++){
        if(turn%3===2 && i===3)shoot(start+i,85,true);
        shoot(start+i,turn%3===1?700:260);
      }
      const title=el('verdict').textContent;
      ensure(!el('duelResult').hidden && title===(turn%3?'Split held':'You win'),'wrong verdict '+title);
      ensure(before===JSON.stringify(localStorage),'duel changed the board');
      return {title,marks:el('duelPace').textContent,count,bytes:before.length,
        elements:document.getElementsByTagName('*').length};
    };
  });
  let max=0,wins=0,maxElements=0;
  const started=Date.now();
  for(let i=0;i<pairs;i++){
    const rec=await p.evaluate(n=>window.simulate(n),i);
    max=Math.max(max,rec.bytes);maxElements=Math.max(maxElements,rec.elements);
    wins+=Number(rec.title==='You win');
    // A prior result must disappear before the next pair begins.
    await tv.waitForFunction(()=>!document.getElementById('cast').hidden &&
      document.getElementById('liveGap').textContent.includes('DUEL · ') &&
      document.getElementById('liveGap').textContent.match(/WINS|HELD/),null,{timeout:12000});
    const display=await tv.evaluate(()=>[document.getElementById('crowdPace').textContent,
      document.querySelectorAll('#rows tr').length,document.getElementById('liveGap').textContent]);
    assert.equal(display[0],rec.marks);
    assert.equal(display[1],rec.count);
    assert.match(display[2],rec.title==='You win'?/WINS/:/HELD/);
    await p.clock.fastForward(20500);
    await tv.waitForFunction(()=>document.getElementById('cast').hidden &&
      document.getElementById('liveGap').textContent.includes('Can you take'),null,{timeout:12000});
    assert(await p.evaluate(()=>!document.getElementById('home').hidden && !state && !handoff && !replay));
    assert.deepEqual(failures,[]);
    if((i+1)%50===0)console.log(i+1,'pairs verified');
  }
  console.log(JSON.stringify({pairs,rounds:pairs*2,hits:43*pairs,deliberateMisses:Math.floor(pairs/3),
    wins,defenses:pairs-wins,largestStorageChars:max,maxResultElements:maxElements,
    elapsedMs:Date.now()-started,errors:failures.length}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
