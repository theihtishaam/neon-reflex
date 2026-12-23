/* All visual assets drawn locally, using layered canvas geometry. */
function drawVista(canvas,showPortal=true) {
  if (innerWidth <= 0 || innerHeight <= 0) return;
  const w=innerWidth, h=innerHeight, mobile=w/h<.8;
  const ratio=Math.min(2,devicePixelRatio||1,2600/w);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const g=canvas.getContext('2d');
  g.scale(ratio,ratio);
  let seed=831;
  const rand=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
  const tau=2*Math.PI, horizon=h*(mobile?.44:.625), x0=w*(mobile?.54:.728);
  const r=Math.min(w*(mobile?.216:.16),h*(mobile?.139:.238)), y0=horizon-r*1.05;
  function grad(y,z,colors) {
    const a=g.createLinearGradient(0,y,0,z);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
  }
  function aura(x,y,s,color) {
    const a=g.createRadialGradient(x,y,0,x,y,s);a.addColorStop(0,color);a.addColorStop(1,'transparent');
    g.fillStyle=a;g.fillRect(x-s,y-s,s*2,s*2);
  }
  function path(points,fill,stroke,width=1) {
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function arc(x,y,r,a,b,col,l) {
    g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=col;g.lineWidth=l;g.stroke();
  }
  g.fillStyle=grad(0,horizon,['#05051c','#171050','#4620a9','#b73fc4','#ff967c']);g.fillRect(0,0,w,h);
  aura(x0-r,y0,r*2.9,'#4a7dff8a');
  aura(x0+r,y0,r*2.8,'#e633c6a7');
  for(let i=0;i<640;i++){
    const x=rand()*w,y=rand()*horizon,s=.3+rand()*1.25;
    g.globalAlpha=.18+rand()*.7;g.fillStyle='#e1eaff';g.fillRect(x,y,s,s);
    if(i%40===0){g.fillRect(x-4,y,9,1);g.fillRect(x,y-4,1,9)}
  }
  g.globalAlpha=1;
  for(let i=0;i<23;i++) {
    const x=rand()*w,y=(.25+.7*rand())*horizon,s=r*(.08+rand()*.36);
    path([[x,y],[x+s,y-s*.49],[x+1,y+1]],'#f2f2ff66');
  }
  // Far ridges and a chain of angular foreground crags.
  for(let layer=0;layer<3;layer++) {
    let x=0,y=horizon;
    while(x<w) {
      const nx=x+(.07+rand()*.47)*r;
      const ny=horizon-(.1+rand()*.91)*r*Math.min(1,Math.abs(nx-x0)/(r*1.34))*(1.15-.21*layer);
      path([[x-1,horizon],[x-1,y],[nx,ny],[nx,horizon]],['#5924a0','#2c1783','#120f49'][layer]);
      path([[x,y],[nx,ny],[x+(nx-x)*rand(),horizon]],['#8144cc','#52259c','#221363'][layer]);
      path([[x,y],[nx,ny]],null,['#ffaac6','#9545ff','#744bff'][layer],1.2);
      x=nx;y=ny;
    }
  }
  g.fillStyle=grad(horizon,h,['#432bb0','#211779','#140e4a','#0a0721']);g.fillRect(0,horizon,w,h-horizon);
  g.save();g.beginPath();g.rect(0,horizon,w,h-horizon);g.clip();
  for(let i=-26;i<=26;i++)path([[x0,horizon],[x0+i*w*.092,h]],null,'#916dff73',1.15);
  for(let i=0;i<28;i++){
    let d=Math.pow(i/28,3.1);
    path([[0,horizon+d*(h-horizon)],[w,horizon+d*(h-horizon)]],null,'#ad9cff6b',.4+d*2);
  }
  for(const side of [-1,1]) {
    for (const pct of [.205,.22,.54,.548]) {
      g.shadowColor=side>0?'#ed2ba9':'#383efe';g.shadowBlur=14;
      path([[x0,horizon],[x0+w*pct*side,h],[x0+w*(pct+.008)*side,h]],side>0?'#ff57cd':'#4abdff');
    }
  }
  g.restore();
  g.globalCompositeOperation='lighter';
  aura(x0,horizon,r*.86,'#ff6c664d');
  for(let i=0;i<90;i++){
    const t=rand(),y=horizon+t*(h-horizon);
    const width=(1-t)*rand()*r*.6;
    const x=x0+(rand()-.5)*(r*.3+t*r);
    path([[x-width,y],[x+width,y]],null,'rgba(255,153,68,'+((1-t)*.36)+')',rand()*3);
  }
  g.globalCompositeOperation='source-over';
  // Keep the only ring and diamond on the playfield actionable.
  if(!showPortal)return;
  // Gyroscopic portal. Elliptical bands are inset around its floating core.
  g.save();g.translate(x0,y0);g.rotate(-.24);g.scale(.9,1);
  aura(0,0,r*1.9,'#f78d3644');
  for(let j=0;j<3;j++)arc(0,0,r*(1.12+j*.14),0,tau,'#dacaff50',.9);
  for(let j=0;j<76;j++){
    const a=j*tau/76;
    arc(0,0,r*1.24,a,a+.011,'#ffede999',j%4===0?r*.065:r*.023);
  }
  g.shadowColor='#ffae17';g.shadowBlur=16;
  arc(0,0,r*.94,0,tau,'#ff9c2e',r*.11);
  g.shadowBlur=0;
  arc(0,0,r*.95,0,tau,'#fffdcf',r*.042);
  arc(0,0,r*.87,0,tau,'#ffe672',r*.017);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    arc(0,0,r*1.06,a+.012,a+.58,i%2?'#fbc058':'#fff1ac',r*.043);
    arc(0,0,r*1.06,a+.62,a+.74,'#ff6d49',r*.043);
  }
  // Sunset disk clipped to the target.
  g.save();
  g.beginPath();g.arc(0,0,r*.815,0,tau);g.clip();g.rotate(.24);
  g.fillStyle=grad(-r*.9,r,['#fff48e','#ffac37','#fa3361','#8121cc']);
  for(let i=0;i<21;i++){
    const yy=-r+i*r*.1;
    g.fillRect(-r*1.2,yy,2.4*r,r*(i<9?.103:.097-(i-9)*.006));
  }
  g.restore();
  // Original crystal-flash emblem.
  g.save();g.scale(r,r);g.rotate(.24);
  const A=[.07,-.73],B=[.50,-.73],C=[.04,-.09],D=[.41,-.09],E=[-.43,.80],F=[-.11,.12],G=[-.48,.12];
  g.shadowColor='#481353';g.shadowBlur=18;
  path([A,B,C,D,E,F,G,A],'#fffcce','#fffbd5',.012);
  g.shadowBlur=0;
  path([B,C,D,E,[.14,.004],[-.14,.004]],'#ffe078');
  path([A,G,[-.14,.004],B],'#ffffee');
  path([F,G,[-.14,.004],[.14,.004],E],'#fff6b0');
  g.restore();
  g.restore();
  // Floating route markers.
  for(const [x,y,s] of [[x0-1.57*r,y0+(mobile?.22:-.5)*r,.078*r],[x0+1.27*r,y0-.94*r,.113*r]]) {
    g.save();g.translate(x,y);g.rotate(Math.PI/4);g.strokeStyle='white';g.lineWidth=2;
    g.shadowColor='#a3cbff';g.shadowBlur=10;g.strokeRect(-s,-s,2*s,2*s);g.fillStyle='#fff';g.fillRect(-s*.3,-s*.3,s*.6,s*.6);g.restore();
  }
}
