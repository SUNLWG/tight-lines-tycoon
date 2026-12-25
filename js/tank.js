"use strict";
/* =====================================================================
   Tight Lines Tycoon — animated aquarium tank (owner: tank.js)
   Global Tank:
     Tank.html()    markup for the top of the 🐠 Aquarium panel
     Tank.mount(el) start the animation inside that panel body
     Tank.stop()    stop it (it also stops by itself as soon as its canvas
                    leaves the page: panel closed, replaced or re-rendered)
   Every fish from S.aq swims around: schools of the same species stay
   together, bottom-dwellers keep low, big fish cruise slowly, and fish
   always face the way they swim. Fish are painted with fishing.js
   drawFish() (cached as little sprites) so each species looks exactly
   like it does everywhere else in the game. Tap a fish for its card.
   Nothing is saved: swimmer positions live in a WeakMap keyed by the
   S.aq fish objects, so a re-rendered panel keeps fish where they were.
   ===================================================================== */
const Tank=(()=>{
 const SALT_LOCS={pier:1,flats:1,off:1,deep:1};
 const BOTTOM_SHAPES={cat:1,flat:1,grouper:1,lobe:1}; // catfish, flounder/halibut, goliath grouper, coelacanth
 const BOTTOM_IDS={carp:1};                            // carp root along the bottom too
 const SOLO={pike:1,musky:1,marlin:1,sword:1,mako:1,flounder:1,halibut:1,channel:1,bluecat:1,goliath:1,cuda:1,coela:1}; // loners: they never school
 const FAST_SHAPES={tuna:1,mahi:1,bill:1,sail:1,sword:1,shark:1};
 const LONG_SHAPES={bill:1,sail:1,sword:1};
 const mq=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)')}catch(e){return null}})();
 const calm=()=>!!(mq&&mq.matches);
 const mem=new WeakMap();   // S.aq fish object -> swimmer state
 const sprites=new Map();   // species+size -> pre-drawn fish
 let cv=null,cx=null,wrap=null,card=null,hint=null,raf=0,mo=null,lastT=0,W=0,H=0,dpr=1,bg=null,bgKey='',salt=false,sel=null,
  bubbles=[],motes=[],plants=[],front=[],anems=[],bubbler={x:0,y:0},clock=0,sizeT=0,rayG=null,tapped=false,list=[];

 /* ---------- styles (kept here so no shared css file has to change) ---------- */
 function css(){if(document.getElementById('tankCss'))return;const st=document.createElement('style');st.id='tankCss';st.textContent=`
.tkWrap{position:relative;margin:0 0 12px;border-radius:14px;overflow:hidden;border:3px solid #2a5878;background:#0b3a5a;box-shadow:0 4px 14px #0006}
.tkWrap canvas{display:block;width:100%;height:220px;cursor:pointer;touch-action:pan-y}
.tkHint{position:absolute;left:8px;bottom:6px;font-size:12.5px;font-weight:700;color:#eaf6ff;background:rgba(4,22,36,.6);padding:3px 10px;border-radius:999px;pointer-events:none;transition:opacity .5s}
.tkHint.off{opacity:0}
.tkCard{position:absolute;z-index:2;width:calc(100% - 16px);max-width:340px;left:8px;background:rgba(10,32,50,.95);border:2px solid #7fd3ff;border-radius:12px;padding:8px 40px 9px 11px;
 font-size:13.5px;line-height:1.35;color:var(--ink,#eaf4fb);box-shadow:0 6px 22px #000a;overflow-y:auto;overscroll-behavior:contain;animation:tkPop .18s ease-out;user-select:text;-webkit-user-select:text}
.tkCard.sm{font-size:12.5px;padding:6px 38px 7px 9px}.tkCard.sm .tkN{font-size:15px}
.tkCard.top{top:8px}.tkCard.bot{bottom:8px}.tkCard.right{left:auto;right:8px}
.tkCard .tkN{font-size:16.5px;font-weight:800;margin-right:4px}
.tkCard .tkSci{color:var(--muted,#9fc0d6);font-style:italic;font-size:12.5px}
.tkCard .tkStat{margin-top:3px;font-weight:700}
.tkCard .tkFact{margin-top:5px;background:rgba(255,255,255,.06);border-left:3px solid var(--acc,#ffc94a);padding:4px 8px;border-radius:6px}
.tkCard .tkX{position:absolute;top:5px;right:5px;width:32px;height:32px;min-height:0;padding:0;border-radius:50%;font-size:15px;line-height:32px;background:#2d6696}
@keyframes tkPop{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.tkCard{animation:none}}`;document.head.appendChild(st)}

 /* ---------- public: markup ---------- */
 function html(){css();
  return`<div class="tkWrap" id="tkWrap"><canvas id="tankCv" role="img" aria-label="Your aquarium tank"></canvas><div class="tkHint${tapped?' off':''}" id="tkHint">👆 Tap a fish to meet it!</div></div>`}

 /* ---------- fish helpers ---------- */
 const isBottom=s=>!!(BOTTOM_SHAPES[s.look.shape]||BOTTOM_IDS[s.id]);
 const hH=(s,L)=>L*((typeof SHAPE_H!=='undefined'&&SHAPE_H[s.look.shape])||.34)/2; // half body height
 const sandTop=()=>H*.85;
 function sizeFor(st){ // body length in CSS px: log of weight, clamped, relative to the tank
  const base=Math.min(W,H*2.3);const k=clamp(.075+.06*Math.log10(1+st.f.w),.075,.3);return base*k} // bigger fish always draw bigger
 function speedFor(st){let v=W*.085/(1+.45*Math.log10(1+st.f.w));const sh=st.s.look.shape;
  if(FAST_SHAPES[sh])v*=1.25;if(sh==='long'||sh==='long2')v*=.8;if(st.bottom)v*=sh==='flat'?.45:.6;return v}
 function band(st){const hh=hH(st.s,st.L),sb=sandTop();
  if(st.s.look.shape==='flat'){const y=sb-hh*.55;return[y,y+2]}
  if(st.bottom){const y1=sb-hh*.75;return[Math.min(y1,y1-H*.1),y1]}
  const y0=H*.1+hh,y1=sb-hh-H*.05;return[Math.min(y0,y1),Math.max(y0,y1)]}
 function xMargin(st){return st.L*(LONG_SHAPES[st.s.look.shape]?.95:.75)+4}
 function newTarget(st){const[y0,y1]=band(st),m=xMargin(st);st.tx=rnd(m,Math.max(m+1,W-m));st.ty=rnd(y0,y1);st.tt=rnd(4,9)}
 function spawn(f,s){const st={f,s,bottom:isBottom(s),x:0,y:0,vx:0,vy:0,face:Math.random()<.5?1:-1,ph:rnd(0,6.3),wp:rnd(0,6.3),rest:0,happy:0,born:clock,tx:0,ty:0,tt:0,L:20,tw:W,th:H};
  st.L=sizeFor(st);const[y0,y1]=band(st),m=xMargin(st);st.x=rnd(m,Math.max(m+1,W-m));st.y=rnd(y0,y1);st.vx=st.face*speedFor(st)*.5;newTarget(st);return st}
 function sync(){const out=[];const aq=(typeof S!=='undefined'&&Array.isArray(S.aq))?S.aq:[];
  for(const f of aq){const s=f&&SP[f.id];if(!s)continue;let st=mem.get(f);if(!st){st=spawn(f,s);mem.set(f,st)}st.f=f;st.s=s;
   if(W&&(st.tw!==W||st.th!==H)){ // tank changed size since this fish last swam: keep its relative spot
    if(st.tw){const kx=W/st.tw,ky=H/st.th;st.x*=kx;st.tx*=kx;st.y*=ky;st.ty*=ky}else{st.L=sizeFor(st);const[y0,y1]=band(st),m=xMargin(st);st.x=rnd(m,Math.max(m+1,W-m));st.y=rnd(y0,y1);newTarget(st)}
    st.tw=W;st.th=H}
   out.push(st)}
  if(sel&&!out.includes(sel))closeCard();
  list=out;return out}

 /* ---------- sprites: drawFish() once per species and size ---------- */
 function sprite(s,L){const key=s.id+'|'+Math.round(L)+'|'+dpr;let sp=sprites.get(key);if(sp)return sp;
  if(sprites.size>120)sprites.clear();
  const w=L*2,h=L*1.7,c=document.createElement('canvas');c.width=Math.ceil(w*dpr);c.height=Math.ceil(h*dpr);
  const g=c.getContext('2d');g.scale(dpr,dpr);try{drawFish(g,s,L,L*.85,L,1,1,false)}catch(e){}
  sp={c,cx:L,cy:L*.85,w,h};sprites.set(key,sp);return sp}

 /* ---------- background (static part, redrawn only when size or décor changes) ---------- */
 function buildBg(){
  const c=bg||document.createElement('canvas');c.width=Math.ceil(W*dpr);c.height=Math.ceil(H*dpr);bg=c;const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const R=srand(salt?4242:1717);const sb=sandTop();
  // water
  const wg=g.createLinearGradient(0,0,0,H);
  if(salt){wg.addColorStop(0,'#3fb6e0');wg.addColorStop(.55,'#1677b0');wg.addColorStop(1,'#0a3d6e')}
  else{wg.addColorStop(0,'#5aa595');wg.addColorStop(.55,'#2a6f68');wg.addColorStop(1,'#123d3a')}
  g.fillStyle=wg;g.fillRect(0,0,W,H);
  // far background hills of rock (hazy)
  g.fillStyle=salt?'rgba(20,70,120,.55)':'rgba(25,70,60,.55)';g.beginPath();g.moveTo(0,sb);
  for(let x=0;x<=W+20;x+=20)g.lineTo(x,sb-H*(.12+.07*Math.sin(x*.012+1)+.04*Math.sin(x*.037)));g.lineTo(W,sb);g.closePath();g.fill();
  // sand
  g.fillStyle=salt?'#e9dcae':'#9a8259';g.beginPath();g.moveTo(0,H);for(let x=0;x<=W+10;x+=10)g.lineTo(x,sandY(x));g.lineTo(W,H);g.closePath();g.fill();
  const sg=g.createLinearGradient(0,sb,0,H);sg.addColorStop(0,'rgba(255,255,255,.12)');sg.addColorStop(1,'rgba(0,0,0,.25)');g.fillStyle=sg;g.fill();
  // grains / pebbles
  const n=Math.round(W/4);for(let i=0;i<n;i++){const x=R()*W,y=sandY(x)+3+R()*(H-sandY(x)-3);
   if(salt){g.fillStyle=R()<.5?'rgba(255,255,255,.5)':'rgba(170,140,90,.45)';g.fillRect(x,y,1.4,1.4)}
   else{g.fillStyle=['#6f6150','#b9a47c','#5a4c3c','#8c8f86','#c2a36e'][i%5];g.beginPath();g.ellipse(x,y,1.5+R()*2.2,1+R()*1.4,0,0,7);g.fill()}}
  if(salt)saltDecor(g,R);else freshDecor(g,R);
  // air stone for the bubbler
  g.fillStyle='#5d6b74';g.beginPath();g.ellipse(bubbler.x,bubbler.y,9,4.5,0,0,7);g.fill();g.fillStyle='rgba(255,255,255,.25)';g.beginPath();g.ellipse(bubbler.x-2,bubbler.y-1.5,4,1.4,0,0,7);g.fill();
  // ray gradient (shared by every ray each frame)
  rayG=null;
 }
 function sandY(x){return sandTop()+Math.sin(x*.013)*H*.018+Math.sin(x*.031+1)*H*.009}
 function rock(g,x,y,rx,ry,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,Math.PI,0);g.fill();
  g.fillStyle='rgba(255,255,255,.14)';g.beginPath();g.ellipse(x-rx*.3,y-ry*.6,rx*.35,ry*.18,-.2,0,7);g.fill();
  g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(x+rx*.25,y-ry*.2,rx*.6,ry*.25,0,0,7);g.fill()}
 function freshDecor(g,R){const sb=sandTop(),u=Math.min(W,H*2.3)/100;
  // sunken log with a knot hole
  const lx=W*.62,ly=sandY(W*.62)-u*2.2;g.save();g.translate(lx,ly);g.rotate(-.08);
  g.fillStyle='#5b4027';g.beginPath();g.roundRect?g.roundRect(-u*18,-u*3.6,u*36,u*7.2,u*3.6):g.rect(-u*18,-u*3.6,u*36,u*7.2);g.fill();
  g.strokeStyle='rgba(30,18,8,.5)';g.lineWidth=Math.max(1,u*.4);for(let i=0;i<5;i++){g.beginPath();g.moveTo(-u*15+i*u*7,-u*3);g.lineTo(-u*12+i*u*7,u*3);g.stroke()}
  g.fillStyle='#7a5a38';g.beginPath();g.ellipse(u*18,0,u*2.4,u*3.6,0,0,7);g.fill();g.strokeStyle='#4a3320';g.beginPath();g.ellipse(u*18,0,u*1.4,u*2.3,0,0,7);g.stroke();
  g.fillStyle='#2a1a0c';g.beginPath();g.ellipse(-u*6,-u*.5,u*1.6,u*1.1,0,0,7);g.fill();g.restore();
  // smooth river rocks
  rock(g,W*.2,sandY(W*.2)+u,u*9,u*6.5,'#6d7068');rock(g,W*.27,sandY(W*.27)+u,u*5.5,u*4,'#80786a');
  rock(g,W*.88,sandY(W*.88)+u,u*8,u*5.5,'#5f655f');rock(g,W*.45,sandY(W*.45)+u*.8,u*3.5,u*2.6,'#8b8476');
  bubbler.x=W*.08;bubbler.y=sandY(W*.08)+2;
  // plants: tall eelgrass + shorter sword plants (animated each frame)
  plants=[];front=[];anems=[];
  const clump=(arr,x,n,h,cols,w)=>arr.push({x,y:sandY(x)+2,n,h,cols,w,ph:R()*6});
  clump(plants,W*.04,6,H*.62,['#3f8f3a','#4fa648','#2f7432'],u*1.3);clump(plants,W*.33,5,H*.5,['#4c9a3c','#3a7f2f'],u*1.2);
  clump(plants,W*.53,4,H*.38,['#5aab4a','#3f8a36'],u*1.6);clump(plants,W*.76,7,H*.66,['#3f8f3a','#4fa648','#2f7432'],u*1.3);
  clump(plants,W*.95,5,H*.48,['#4c9a3c','#5aab4a'],u*1.4);
  clump(front,W*.13,3,H*.22,['#68bd55','#4fa648'],u*1.8);clump(front,W*.7,3,H*.18,['#68bd55','#57aa47'],u*1.8);
 }
 function saltDecor(g,R){const u=Math.min(W,H*2.3)/100;
  rock(g,W*.86,sandY(W*.86)+u,u*10,u*8,'#6b6f7a');rock(g,W*.22,sandY(W*.22)+u,u*7,u*5,'#7a7470');
  // sea fan (purple gorgonian)
  const fx=W*.9,fy=sandY(W*.9)-u*5;g.strokeStyle='#a2508c';g.lineWidth=Math.max(1,u*.35);
  for(let i=0;i<11;i++){const a=-Math.PI/2+(i-5)*.13;g.beginPath();g.moveTo(fx,fy);g.quadraticCurveTo(fx+Math.cos(a)*u*9,fy+Math.sin(a)*u*9,fx+Math.cos(a)*u*17,fy+Math.sin(a)*u*17);g.stroke()}
  g.globalAlpha=.5;for(let r=6;r<17;r+=3){g.beginPath();g.arc(fx,fy,u*r,-Math.PI/2-.7,-Math.PI/2+.7);g.stroke()}g.globalAlpha=1;
  // branching coral
  const branch=(x,y,a,len,w,d)=>{const x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
   if(d>0){branch(x2,y2,a-.45+R()*.2,len*.72,w*.72,d-1);branch(x2,y2,a+.4+R()*.2,len*.72,w*.72,d-1)}else{g.fillStyle=g.strokeStyle;g.beginPath();g.arc(x2,y2,w*.7,0,7);g.fill()}};
  g.lineCap='round';g.strokeStyle='#f0866e';branch(W*.3,sandY(W*.3)+1,-Math.PI/2,u*7,u*2.2,3);
  g.strokeStyle='#ffb04a';branch(W*.68,sandY(W*.68)+1,-Math.PI/2-.15,u*5.5,u*1.8,3);
  // brain coral
  const bx=W*.5,by=sandY(W*.5)+u;g.fillStyle='#c9b25a';g.beginPath();g.ellipse(bx,by,u*8,u*6,0,Math.PI,0);g.fill();
  g.strokeStyle='rgba(110,90,30,.55)';g.lineWidth=Math.max(1,u*.4);for(let i=1;i<4;i++){g.beginPath();for(let x=-7;x<=7;x+=.5){const yy=by-u*i*1.5+Math.sin(x*1.6+i)*u*.5;const xx=bx+x*u*(1-i*.12);x===-7?g.moveTo(xx,yy):g.lineTo(xx,yy)}g.stroke()}
  // starfish + shells
  const star=(x,y,r,col,rot)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<10;i++){const a=rot+i*Math.PI/5,rr=i%2?r*.42:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*.6)}g.closePath();g.fill()};
  star(W*.4,sandY(W*.4)+u*3,u*2.6,'#f0703a',.3);star(W*.78,sandY(W*.78)+u*4,u*2,'#e85a8a',1.1);
  const shell=(x,y,r)=>{g.fillStyle='#f6e6d0';g.beginPath();g.moveTo(x,y+r*.4);g.arc(x,y,r,Math.PI*1.05,Math.PI*1.95);g.closePath();g.fill();g.strokeStyle='rgba(160,110,80,.6)';g.lineWidth=.8;for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(x,y+r*.4);g.lineTo(x+i*r*.4,y-r*.85);g.stroke()}};
  shell(W*.15,sandY(W*.15)+u*3.2,u*1.6);shell(W*.58,sandY(W*.58)+u*4,u*1.3);
  bubbler.x=W*.06;bubbler.y=sandY(W*.06)+2;
  plants=[];front=[];anems=[];
  const clump=(arr,x,n,h,cols,w)=>arr.push({x,y:sandY(x)+2,n,h,cols,w,ph:R()*6});
  clump(plants,W*.03,5,H*.6,['#6e7d2c','#8a9632','#5c6a26'],u*2);   // kelp-like ribbons
  clump(plants,W*.42,6,H*.2,['#5fae5a','#7cc46a'],u*1.1);           // turtle grass
  clump(plants,W*.6,5,H*.24,['#5fae5a','#4c9a4a'],u*1.1);
  clump(plants,W*.97,4,H*.5,['#6e7d2c','#8a9632'],u*2);
  clump(front,W*.2,4,H*.16,['#7cc46a','#5fae5a'],u*1.3);
  anems.push({x:W*.74,y:sandY(W*.74)+1,r:u*3.2,col:'#ff8fb4',ph:R()*6},{x:W*.11,y:sandY(W*.11)+1,r:u*2.4,col:'#c58cff',ph:R()*6});
 }

 /* ---------- animated layers ---------- */
 function drawRays(g,t){if(!rayG){rayG=g.createLinearGradient(0,0,0,H*.92);rayG.addColorStop(0,'rgba(255,255,240,.16)');rayG.addColorStop(1,'rgba(255,255,240,0)')}
  g.fillStyle=rayG;const sw=calm()?.25:1;
  for(let i=0;i<5;i++){const x0=W*(.06+.21*i)+Math.sin(t*.22*sw+i*1.7)*W*.03,wd=W*(.04+.02*(i%2));
   g.beginPath();g.moveTo(x0,0);g.lineTo(x0+wd,0);g.lineTo(x0+wd+W*.1,H*.92);g.lineTo(x0+W*.07,H*.92);g.closePath();g.fill()}}
 function drawSurface(g,t){const ys=H*.045;g.fillStyle='rgba(255,255,255,.12)';g.beginPath();g.moveTo(0,0);
  for(let x=0;x<=W+8;x+=8)g.lineTo(x,ys+Math.sin(x*.04+t*1.6*(calm()?.3:1))*2);g.lineTo(W,0);g.closePath();g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.5;g.beginPath();for(let x=0;x<=W+8;x+=8){const y=ys+Math.sin(x*.04+t*1.6*(calm()?.3:1))*2;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
 function drawClump(g,p,t){const sw=calm()?.3:1;
  for(let i=0;i<p.n;i++){const bx=p.x+(i-(p.n-1)/2)*p.w*1.6,h=p.h*(.7+.3*((i*37)%10)/10),w=p.w*(1+(i%2)*.3);
   const bend=Math.sin(t*.9*sw+p.ph+i*.8)*h*.14*sw+Math.sin(t*.37+i)*h*.04;g.fillStyle=p.cols[i%p.cols.length];
   g.beginPath();g.moveTo(bx-w/2,p.y);g.quadraticCurveTo(bx-w/2+bend*.35,p.y-h*.55,bx+bend,p.y-h);g.quadraticCurveTo(bx+w/2+bend*.35,p.y-h*.55,bx+w/2,p.y);g.closePath();g.fill()}}
 function drawAnem(g,a,t){const sw=calm()?.3:1;g.fillStyle=shadeSafe(a.col,-.25);g.beginPath();g.ellipse(a.x,a.y-a.r*.4,a.r*.8,a.r*.6,0,0,7);g.fill();
  g.strokeStyle=a.col;g.lineCap='round';g.lineWidth=Math.max(1.5,a.r*.28);
  for(let i=0;i<9;i++){const ang=-Math.PI/2+(i-4)*.32,len=a.r*(1.5+(i%3)*.25),sx=a.x+Math.cos(ang)*a.r*.5,sy=a.y-a.r*.7;
   const wob=Math.sin(t*1.3*sw+a.ph+i*.7)*.35*sw;g.beginPath();g.moveTo(sx,sy);
   g.quadraticCurveTo(sx+Math.cos(ang+wob)*len*.6,sy+Math.sin(ang+wob)*len*.6,sx+Math.cos(ang+wob*1.6)*len,sy+Math.sin(ang+wob*1.6)*len);g.stroke()}}
 function shadeSafe(c,a){try{return shade(c,a)}catch(e){return c}}
 function stepBubbles(dt,t){const k=calm()?.45:1;
  if(Math.random()<dt*7*k&&bubbles.length<70)bubbles.push({x:bubbler.x+rnd(-3,3),y:bubbler.y-4,r:rnd(1.6,3.4),vy:rnd(38,60),ph:rnd(0,6)});
  if(Math.random()<dt*.8*k&&bubbles.length<70){const x=rnd(W*.15,W*.95);bubbles.push({x,y:sandY(x),r:rnd(1,2),vy:rnd(22,34),ph:rnd(0,6)})}
  for(const b of bubbles){b.y-=b.vy*dt*k;b.x+=Math.sin(t*3+b.ph)*12*dt*k;b.r+=dt*.25}
  bubbles=bubbles.filter(b=>b.y>H*.045)}
 function drawBubbles(g){g.lineWidth=1;for(const b of bubbles){g.strokeStyle='rgba(255,255,255,.65)';g.fillStyle='rgba(255,255,255,.12)';g.beginPath();g.arc(b.x,b.y,b.r,0,7);g.fill();g.stroke();
  g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.arc(b.x-b.r*.35,b.y-b.r*.35,b.r*.28,0,7);g.fill()}}
 function stepMotes(dt,t){if(motes.length!==24){motes=[];for(let i=0;i<24;i++)motes.push({x:rnd(0,W),y:rnd(H*.08,H*.8),ph:rnd(0,6),r:rnd(.6,1.4)})}
  const k=calm()?.3:1;for(const m of motes){m.x+=Math.sin(t*.3+m.ph)*4*dt*k+3*dt*k;m.y+=Math.cos(t*.4+m.ph)*3*dt*k;if(m.x>W+4)m.x=-4}}
 function drawMotes(g){g.fillStyle='rgba(255,255,230,.35)';for(const m of motes){g.beginPath();g.arc(m.x,m.y,m.r,0,7);g.fill()}}

 /* ---------- swimming ---------- */
 function step(dt){const L=list,k=calm()?.4:1;
  const groups={};for(const st of L)(groups[st.s.id]=groups[st.s.id]||[]).push(st);
  for(const st of L){
   const nL=sizeFor(st);if(Math.abs(nL-st.L)>.5)st.L=nL;
   const[y0,y1]=band(st),m=xMargin(st),spd=speedFor(st);
   const grp=SOLO[st.s.id]?[st]:groups[st.s.id],idx=grp.indexOf(st),lead=grp[0];
   let tx,ty,sp=spd;st.tt-=dt;st.happy=Math.max(0,st.happy-dt);
   if(idx>0&&!lead.rest){ // follow the leader: stay a little behind and to one side
    const side=idx%2?1:-1,row=Math.ceil(idx/2),back=lead.vx>=0?-1:1;
    tx=lead.x+back*st.L*.55*row+back*lead.L*.3;ty=lead.y+side*(hH(st.s,st.L)*2.1+2)*row*.8;
    const d=Math.hypot(tx-st.x,ty-st.y);sp=spd*clamp(d/(st.L*1.2),.35,1.45)}
   else{if(st.tt<=0||Math.hypot(st.tx-st.x,st.ty-st.y)<st.L*.5){ // reached a spot: maybe rest, then wander on
     if(!st.rest&&st.tt>-1){const pr=st.s.look.shape==='flat'?.75:st.bottom?.4:.15;if(Math.random()<pr)st.rest=st.s.look.shape==='flat'?rnd(3,8):st.bottom?rnd(1.5,4):rnd(.5,1.5)}
     newTarget(st)}
    tx=st.tx;ty=st.ty}
   if(st.rest>0){st.rest=Math.max(0,st.rest-dt);sp=0}
   ty=clamp(ty,y0,y1);tx=clamp(tx,m,Math.max(m,W-m));
   if(st===sel)sp*=.25;
   const dx=tx-st.x,dy=ty-st.y,d=Math.hypot(dx,dy)||1,slow=Math.min(1,d/(st.L*.6));
   const dvx=dx/d*sp*slow,dvy=dy/d*sp*slow*.6,turn=1.6/(1+.4*Math.log10(1+st.f.w));
   st.vx+=(dvx-st.vx)*Math.min(1,dt*turn);st.vy+=(dvy-st.vy)*Math.min(1,dt*turn*1.3)}
  // keep a little personal space
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];const dx=b.x-a.x,dy=b.y-a.y,min=(a.L+b.L)*.32,d=Math.hypot(dx,dy);
   if(d<min&&d>.01){const p=(min-d)/min*40*dt,ux=dx/d,uy=dy/d;a.vx-=ux*p;a.vy-=uy*p*1.4;b.vx+=ux*p;b.vy+=uy*p*1.4}}
  for(const st of L){const[y0,y1]=band(st),m=xMargin(st);
   st.x+=st.vx*dt*k;st.y+=st.vy*dt*k;
   if(st.x<m){st.x=m;st.vx=Math.abs(st.vx)*.3;newTarget(st)}if(st.x>W-m){st.x=Math.max(m,W-m);st.vx=-Math.abs(st.vx)*.3;newTarget(st)}
   st.y=clamp(st.y,y0,y1);
   const want=st.vx>2.5?1:st.vx<-2.5?-1:Math.sign(st.face)||1;st.face+=(want-st.face)*Math.min(1,dt*4.5);
   const v=Math.hypot(st.vx,st.vy);st.wp+=dt*(2.5+7*Math.min(1.5,v/st.L))*(st.happy?2.4:1)*(calm()?.5:1)}}
 function drawSwimmer(g,st,t){
  const sp=sprite(st.s,Math.max(6,Math.round(st.L)));const L=sp.cx;const sc=st.L/L;
  const ang=clamp(Math.atan2(st.vy,Math.abs(st.vx)+4),-.32,.32)*(st.bottom?.5:1);
  const fs=(st.face<0?-1:1)*Math.max(.08,Math.abs(st.face));
  const bob=st.s.look.shape==='flat'?0:Math.sin(clock*1.3+st.ph)*st.L*.025*(calm()?.4:1);
  const v=Math.hypot(st.vx,st.vy),wagA=(st.happy?.16:.05+.08*Math.min(1,v/st.L))*(calm()?.5:1);
  const kk=Math.sin(st.wp)*wagA;
  g.save();g.translate(st.x,st.y+bob);g.rotate(st.face>=0?ang:-ang);g.scale(fs*sc,sc);
  g.globalAlpha=Math.min(1,(clock-st.born)/.6);
  if(st===sel){const r=g.createRadialGradient(0,0,2,0,0,L*.85);r.addColorStop(0,'rgba(255,240,140,.45)');r.addColorStop(1,'rgba(255,240,140,0)');g.fillStyle=r;g.beginPath();g.ellipse(0,0,L*.85,Math.max(L*.45,hH(st.s,L)*2),0,0,7);g.fill()}
  // front half drawn straight, back half (tail) sheared side to side so the fish swims with a wiggle
  const split=sp.cx-L*.12;
  g.drawImage(sp.c,(split-1)*dpr,0,(sp.w-split+1)*dpr,sp.h*dpr,-sp.cx+split-1,-sp.cy,sp.w-split+1,sp.h);
  g.save();g.translate(-sp.cx+split,0);g.transform(1,kk,0,1,0,0);g.drawImage(sp.c,0,0,split*dpr,sp.h*dpr,-split,-sp.cy,split,sp.h);g.restore();
  g.restore()}

 /* ---------- frame ---------- */
 function resize(){const w=Math.round(wrap.clientWidth||cv.clientWidth||0);if(!w)return false;
  const h=Math.round(clamp(Math.min(w*(w<500?.6:.5),innerHeight*.5),150,380));const d=Math.min(2,window.devicePixelRatio||1);
  if(w!==W||h!==H||d!==dpr){W=w;H=h;dpr=d;
   cv.style.height=h+'px';cv.width=Math.round(w*d);cv.height=Math.round(h*d);bgKey='';motes=[];bubbles=[];sprites.clear()}
  return true}
 function frame(now){raf=0;if(!alive())return stop();
  const dt=Math.min(.05,Math.max(0,(now-lastT)/1000));lastT=now;clock+=dt;
  sizeT-=dt;if(sizeT<=0){sizeT=.4;if(!resize()){raf=requestAnimationFrame(frame);return}}
  const L=sync();
  // décor follows the majority of fish: saltwater species vs freshwater species
  const nSalt=L.filter(st=>SALT_LOCS[st.s.loc]).length,ns=L.length?nSalt>L.length/2:(S.loc&&SALT_LOCS[S.loc]);
  if(ns!==salt||bgKey!==W+'x'+H+'@'+dpr){salt=!!ns;bgKey=W+'x'+H+'@'+dpr;buildBg()}
  step(dt);stepBubbles(dt,clock);stepMotes(dt,clock);
  const g=cx,t=clock;g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0);g.setTransform(dpr,0,0,dpr,0,0);
  drawRays(g,t);drawMotes(g);for(const p of plants)drawClump(g,p,t);for(const a of anems)drawAnem(g,a,t);
  // bottom-dwellers first, then the rest with big fish behind small ones
  const order=L.slice().sort((a,b)=>(b.bottom-a.bottom)||(b.L-a.L));for(const st of order)drawSwimmer(g,st,t);
  for(const p of front)drawClump(g,p,t);
  drawBubbles(g);drawSurface(g,t);
  if(!L.length){g.fillStyle='rgba(4,22,36,.55)';const msg='Your tank is empty… catch a fish and pick 🐠 Aquarium!';g.font='700 '+Math.round(clamp(W/32,12,18))+'px system-ui,sans-serif';
   const tw=g.measureText(msg).width;g.beginPath();g.roundRect?g.roundRect(W/2-tw/2-12,H*.42-16,tw+24,30,15):g.rect(W/2-tw/2-12,H*.42-16,tw+24,30);g.fill();
   g.fillStyle='#eaf6ff';g.textAlign='center';g.textBaseline='middle';g.fillText(msg,W/2,H*.42-1);g.textAlign='start';g.textBaseline='alphabetic'}
  // glass: a soft shine along the top and left edge
  g.fillStyle='rgba(255,255,255,.07)';g.fillRect(0,0,W,4);const sh=g.createLinearGradient(0,0,W*.08,0);sh.addColorStop(0,'rgba(255,255,255,.08)');sh.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=sh;g.fillRect(0,0,W*.08,H);
  raf=requestAnimationFrame(frame)}
 function alive(){const m=document.getElementById('modal');return!!(cv&&cv.isConnected&&m&&!m.classList.contains('hidden'))}

 /* ---------- tap a fish → info card ---------- */
 function hit(px,py){let best=null,bd=1e9;
  for(const st of list){const rx=Math.max(st.L*.6,20),ry=Math.max(hH(st.s,st.L)*1.3,18);const dx=(px-st.x)/rx,dy=(py-st.y)/ry,d=dx*dx+dy*dy;if(d<=1&&d<bd){bd=d;best=st}}
  return best}
 function onTap(e){const r=cv.getBoundingClientRect();if(!r.width)return;const px=(e.clientX-r.left)*W/r.width,py=(e.clientY-r.top)*H/r.height;
  const st=hit(px,py);if(!st){if(sel)closeCard();return}
  showCard(st)}
 function showCard(st){sel=st;st.happy=1.2;st.rest=0;tapped=true;if(hint)hint.classList.add('off');
  for(let i=0;i<4;i++)bubbles.push({x:st.x+(st.face>=0?1:-1)*st.L*.45,y:st.y-2,r:rnd(1.5,3),vy:rnd(30,50),ph:rnd(0,6)});
  try{SFX.nib&&SFX.nib()}catch(e){}
  const s=st.s,f=st.f,loc=typeof LOC!=='undefined'&&LOC[s.loc];
  const len=typeof lenIn==='function'?' · 📏 about '+lenIn(s,f.w)+' in':'';
  if(!card){card=document.createElement('div');card.className='tkCard';card.setAttribute('role','dialog');wrap.appendChild(card);
   card.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.tkX'))closeCard()})}
  card.innerHTML=`<button class="tkX" aria-label="Close">✕</button><span class="tkN">${esc(s.n)}</span><span class="pill r${s.r}">${esc(RARITY[s.r]||'')}</span>
   <div class="tkSci">${esc(s.sci||'')}${loc?' · from '+loc.icon+' '+esc(loc.name):''}</div>
   <div class="tkStat">⚖️ ${lbOz(f.w)}${len}</div><div class="tkFact">💡 ${esc(s.fact||'')}</div>`;
  const wide=W>=560;card.className='tkCard'+(W<500?' sm ':' ')+(wide?'top'+(st.x<W/2?' right':''):(st.y>H*.5?'top':'bot'));
  card.style.maxHeight=Math.max(80,H-16)+'px'}
 function closeCard(){sel=null;if(card){card.remove();card=null}}

 /* ---------- public: start / stop ---------- */
 function mount(el){stop();const root=el||document;cv=root.querySelector('#tankCv');if(!cv)return;
  wrap=cv.parentNode;hint=root.querySelector('#tkHint');cx=cv.getContext('2d');W=H=0;bgKey='';sizeT=0;list=[];
  resize();sync();
  const names=list.map(st=>st.s.n);cv.setAttribute('aria-label',names.length?'Aquarium tank with '+names.length+' fish: '+names.join(', '):'Empty aquarium tank');
  cv.addEventListener('click',onTap);
  // stop the moment the modal content changes and our canvas is gone (panel closed or swapped)
  const mb=document.getElementById('mbox'),md=document.getElementById('modal');
  mo=new MutationObserver(()=>{if(!alive())stop()});if(mb)mo.observe(mb,{childList:true});if(md)mo.observe(md,{attributes:true,attributeFilter:['class']});
  lastT=performance.now();raf=requestAnimationFrame(frame)}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;if(mo){mo.disconnect();mo=null}
  if(cv)cv.removeEventListener('click',onTap);sel=null;card=null;cv=null;cx=null;wrap=null;hint=null;list=[]}

 return{html,mount,stop,get running(){return!!raf||!!mo},
  _dbg:{get list(){return list},get W(){return W},get H(){return H},get salt(){return salt},get sel(){return sel},showCard,hit,sizeFor}};
})();
