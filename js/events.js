"use strict";
/* =====================================================================
   events.js — FEEDING FRENZIES.
   Every few minutes of play a feeding frenzy breaks out at one fishing
   spot on the island you are on, for about two minutes. Each island has
   its own real-world flavor: bass busting shad on the farm pond, a
   mayfly hatch with trout rising on the river, and birds diving on bait
   balls pushed up by predators on the big lake and the salt water.
   While you fish that spot, bites come ~2× faster and the bigger /
   rarer local fish bite a bit more often.

   Hooks in shared files (each marked "feeding frenzy hook"):
     world.js   draw(): Events.drawWorld / Events.drawScreen, drawMinimap(): Events.drawMini
     fishing.js biteWeights(): Events.biteMul, startWait(): Events.waitMul, draw(): Events.drawScene
   No save fields: frenzies are a live, per-session thing (always reads S fresh).
   Everything lives inside this IIFE; the only global is `Events`.
   ===================================================================== */
const Events=(()=>{

const FIRST=[60,110];     // seconds of play before the first frenzy
const EVERY=[240,420];    // seconds between frenzy starts (4–7 min)
const DUR=[110,130];      // seconds a frenzy lasts (about 2 min)
const HUD_H=56;

/* ---------------- one believable flavor per island ----------------
   birds: [kind, count] — kinds drawn below. boost: extra bite weight for the predators doing the chasing.
   line: shown in the fishing view.  fact: a short, true fact about what you're seeing. */
const FLAVOR={
 pond:{ic:'🐦',bait:1,birds:[['swallow',3],['kingfisher',1]],boost:{lmb:1.8,crappie:1.4},
  line:'Bass are busting shad on top — the water is boiling!',
  fact:'Bass herd schools of shad up against the surface where they can’t escape. Anglers call it “busting.”',
  night:'Bass are busting shad under the moon!'},
 river:{ic:'🐦',hatch:1,birds:[['swallow',6]],boost:{rainbow:1.5,brown:1.7,brook:1.4,cutthroat:1.5,golden:1.3},
  line:'Mayfly hatch! Trout are rising to sip bugs off the surface and swallows are feasting.',
  fact:'Adult mayflies can’t even eat — they live only about a day, just long enough to lay their eggs.',
  night:'A night mayfly hatch! Big brown trout are slurping bugs in the dark.'},
 lake:{ic:'🐦',bait:1,birds:[['gull',4],['tern',3]],boost:{perch:1.4,walleye:1.5,pike:1.5,laker:1.4},
  line:'Gulls and terns are diving on shiners pushed to the surface by hungry fish below!',
  fact:'Big-lake anglers watch for diving gulls — the birds point the way to bait and the fish chasing it.',
  night:'Baitfish are showering out of the water — hungry fish are feeding below!'},
 pier:{ic:'🐦',bait:1,birds:[['tern',4],['gull',3]],boost:{spanish:1.8,seatrout:1.4,redfish:1.2},
  line:'Terns and gulls are diving on glass minnows while Spanish mackerel slash through the school!',
  fact:'Terns hover, then plunge headfirst to grab tiny fish. Follow the diving terns to find the mackerel!',
  night:'Glass minnows are showering under the pier lights — the fish are feeding!'},
 flats:{ic:'🐦',bait:1,birds:[['pelican',3],['tern',3]],boost:{tarpon:1.6,cuda:1.5,snook:1.4},
  line:'Pelicans are crashing into a school of sardines pushed up by tarpon and barracuda!',
  fact:'Brown pelicans dive from as high as 60 feet and can scoop up to 3 gallons of water in their pouch!',
  night:'Sardines are showering out of the water — tarpon are feeding in the dark!'},
 off:{ic:'🐦',bait:1,birds:[['frigate',3],['tern',4]],boost:{yft:1.7,mahi:1.4,wahoo:1.4},
  line:'Frigatebirds and terns are swooping over tuna busting flying fish!',
  fact:'Frigatebirds can’t land on the water — their feathers aren’t waterproof. Captains follow them to find tuna!',
  night:'Flying fish are skittering everywhere — tuna are feeding below!'},
 deep:{ic:'🐦',bait:1,birds:[['gannet',5],['shear',3]],boost:{bluefin:1.7,mako:1.3},
  line:'Gannets are dive-bombing herring pushed up by giant bluefin tuna!',
  fact:'Northern gannets hit the sea at up to 60 mph, folding their wings back like a dart.',
  night:'Squid and herring are boiling at the surface — the giants are feeding!'}
};

/* ---------------- state (live only) ---------------- */
let cur=null;             // {spot, loc, left, dur, night, fl, seen, warned}
let next=rnd(FIRST[0],FIRST[1]);
let lastSpot='';
let wasHelp=true;         // last frame: first-run help not yet finished
let lastT=0;

function isNight(){try{return period()==='night'}catch(e){return false}}
function modalUp(){const m=document.getElementById('modal');return!!(m&&!m.classList.contains('hidden'))}
function busy(){try{return typeof World!=='undefined'&&World.isBusy&&World.isBusy()}catch(e){return false}}
function mode(){try{return APP.mode}catch(e){return'world'}}
function fishingHere(){return!!(cur&&mode()==='fish'&&typeof F!=='undefined'&&F.spot&&F.spot.id===cur.spot&&S.loc===cur.loc)}
const icon=()=>cur&&isNight()?'🌊':'🐦'; // checked live: a 2-minute frenzy spans ~4 game hours

/* ---------------- start / stop ---------------- */
function start(spotId){
 const loc=S.loc,fl=FLAVOR[loc];if(!fl)return false;
 let pool=SPOTS.filter(s=>s.loc===loc);if(!pool.length)return false;
 let sp=spotId&&SPOT[spotId]&&SPOT[spotId].loc===loc?SPOT[spotId]:null;
 if(!sp){const p2=pool.filter(s=>s.id!==lastSpot);sp=pick(p2.length?p2:pool)}
 lastSpot=sp.id;
 const dur=rnd(DUR[0],DUR[1]);
 cur={spot:sp.id,loc,left:dur,dur,night:isNight(),fl,seen:false,warned:false,t0:performance.now()/1000};
 next=rnd(EVERY[0],EVERY[1]);
 if(typeof notify==='function')notify(icon()+' Feeding frenzy at '+sp.ic+' '+sp.name+'! Hurry!','#ffc46b');
 call();
 return true;
}
function stop(quiet){
 if(!cur)return;const sp=SPOT[cur.spot],here=cur.loc===S.loc;cur=null;
 if(!quiet&&here&&sp&&typeof notify==='function')notify((sp.ic||'')+' The frenzy at '+sp.name+' is over — the fish went deep.','#cfe6f5');
}
// a little bird call (or bait splash at night) — uses the game's tone()/noise(), which respect the sound toggle
function call(){try{
 if(isNight()){noise(.25,.12,1200);noise(.2,.08,2400);return}
 if(cur.loc==='river'||cur.loc==='pond'){[0,.12,.3].forEach(d=>tone(3200,.05,'sine',.04,600,d));return}
 tone(1500,.22,'triangle',.05,-700);tone(1350,.2,'triangle',.04,-600,.28);noise(.25,.08,1500)
}catch(e){}}

/* ---------------- per-frame update (own rAF loop; pauses with modals, travel and first-run help) ---------------- */
function update(dt){
 if(typeof S==='undefined')return;
 if(!S.seenHelp){wasHelp=true;if(cur)stop(true);return}   // first-run help / brand-new game: no frenzies yet
 if(wasHelp){wasHelp=false;next=rnd(FIRST[0],FIRST[1])}  // first one within ~2 minutes of really starting
 if(cur&&(cur.loc!==S.loc||busy())){stop(true)}           // sailed away: the frenzy is left behind
 if(busy()||modalUp())return;                             // paused while a pop-up is open or the boat is sailing
 if(cur){
  // don't snatch the frenzy away in the middle of a fight at that spot
  const holding=fishingHere()&&F.st==='fight';
  cur.left-=dt;if(cur.left<=0&&!holding){stop(false);return}
  if(!cur.warned&&cur.left<25){cur.warned=true;if(mode()==='fish'&&fishingHere()&&typeof msg==='function')msg(icon()+' The frenzy is fading — 25 seconds left!','#ffc46b',2.6)}
  // walked up to the frenzy spot: explain what's happening (in the fishing view)
  if(fishingHere()){if(!cur.seen){cur.seen=true;if(typeof msg==='function'){msg(icon()+' FRENZY! '+(isNight()?cur.fl.night:cur.fl.line),'#ffc46b',4.5);msg('Bites come 2× faster here right now!','#7dffb0',4.5)}}}
  else if(mode()!=='fish')cur.seen=false;
  return;
 }
 next-=dt;if(next<=0)start();
}
function frame(now){
 const dt=Math.min(.05,Math.max(0,(now-(lastT||now))/1000));lastT=now;
 try{update(dt)}catch(e){console.error(e)}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------------- fishing hooks (no fight physics touched) ---------------- */
function biteMul(s){
 if(!fishingHere()||!s||s.prot)return 1;
 return(cur.fl.boost[s.id]||1)*(1+.15*Math.min(3,Math.max(0,s.r-1)));  // bigger/rarer local fish a bit more often
}
function waitMul(){return fishingHere()?.5:1}

/* ---------------- drawing helpers ---------------- */
function ell(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2)}
function h01(a,b){let h=(a*374761393+b*668265263)>>>0;h=Math.imul(h^h>>>13,1274126177)>>>0;return((h^h>>>16)>>>0)/4294967296}
const BIRD={ // wing colour, wingtip, body, span (world px), flap speed, can dive
 gull:{w:'#f4f6f8',tip:'#2d2f33',b:'#ffffff',back:'#aab4bd',span:16,flap:7,dive:1},
 tern:{w:'#f7f9fb',tip:'#7d8790',b:'#ffffff',cap:'#1b1b1f',span:13,flap:9,dive:1,fork:1},
 frigate:{w:'#16181c',tip:'#16181c',b:'#16181c',span:26,flap:2.5,dive:0,fork:1,thin:1},
 pelican:{w:'#8a7f72',tip:'#3a332c',b:'#a69a8c',head:'#f1e2b8',span:24,flap:4,dive:1},
 gannet:{w:'#ffffff',tip:'#1d1d22',b:'#ffffff',head:'#f0d890',span:20,flap:6,dive:1},
 shear:{w:'#5a4e44',tip:'#3d342d',b:'#e9e4df',span:17,flap:5,dive:0,thin:1},
 swallow:{w:'#1f2f6b',tip:'#14204a',b:'#f3e7d6',throat:'#c0612f',span:10,flap:12,dive:0,fork:1,thin:1},
 kingfisher:{w:'#3d6fa8',tip:'#2a4f7c',b:'#eef2f5',head:'#3d6fa8',span:11,flap:14,dive:1}
};
// one bird seen from below/side: an "M" of wings that flap; folded into a dart while diving
function drawBird(c,x,y,k,t,ph,sc,diving){
 const B=BIRD[k],s=B.span*sc*.5;c.save();c.translate(x,y);
 if(diving){c.fillStyle=B.w;c.beginPath();c.moveTo(0,s*.9);c.lineTo(-s*.28,-s*.5);c.lineTo(0,-s*.25);c.lineTo(s*.28,-s*.5);c.closePath();c.fill();
  c.fillStyle=B.tip;c.beginPath();c.moveTo(-s*.28,-s*.5);c.lineTo(-s*.12,-s*.36);c.lineTo(0,-s*.25);c.lineTo(s*.12,-s*.36);c.lineTo(s*.28,-s*.5);c.lineTo(0,-s*.42);c.closePath();c.fill();
  if(B.head){c.fillStyle=B.head;ell(c,0,s*.72,s*.12,s*.14);c.fill()}c.restore();return}
 const f=Math.sin(t*B.flap+ph),up=f*s*.38,mid=-s*.22-f*s*.12;
 c.lineCap='round';c.lineJoin='round';
 // wings
 c.strokeStyle=B.w;c.lineWidth=Math.max(1.4,s*(B.thin?.16:.24));c.beginPath();c.moveTo(-s,-up);c.quadraticCurveTo(-s*.45,mid-s*.1,0,0);c.quadraticCurveTo(s*.45,mid-s*.1,s,-up);c.stroke();
 c.strokeStyle=B.tip;c.lineWidth=Math.max(1.2,s*(B.thin?.14:.2));c.beginPath();c.moveTo(-s,-up);c.lineTo(-s*.78,-up+(mid-s*.1+up)*.2);c.moveTo(s,-up);c.lineTo(s*.78,-up+(mid-s*.1+up)*.2);c.stroke();
 if(B.back){c.strokeStyle=B.back;c.lineWidth=Math.max(1,s*.12);c.beginPath();c.moveTo(-s*.5,mid*.65);c.quadraticCurveTo(0,mid*.2,s*.5,mid*.65);c.stroke()}
 // body + tail
 c.fillStyle=B.b;ell(c,0,s*.05,s*.13,s*.26);c.fill();
 if(B.fork){c.strokeStyle=B.b===B.w?B.w:B.tip;c.lineWidth=Math.max(1,s*.08);c.beginPath();c.moveTo(-s*.12,s*.5);c.lineTo(0,s*.25);c.lineTo(s*.12,s*.5);c.stroke()}
 if(B.throat){c.fillStyle=B.throat;ell(c,0,-s*.14,s*.09,s*.07);c.fill()}
 if(B.cap){c.fillStyle=B.cap;ell(c,0,-s*.2,s*.09,s*.07);c.fill()}
 if(B.head){c.fillStyle=B.head;ell(c,0,-s*.2,s*.1,s*.09);c.fill()}
 c.restore();
}
/* the flock: each bird circles the bait ball and every few seconds folds up and dives.
   Stateless (computed from t), so pauses and resizes never break it. */
function flock(c,t,cx,cy,rx,ry,alt,sc,water){
 let n=0;const out=[];
 for(const[k,cnt]of cur.fl.birds){for(let i=0;i<cnt;i++,n++){
  const B=BIRD[k],sp=(k==='swallow'?1.5:k==='frigate'?.35:k==='pelican'?.45:.7)*(n%2?1:-1)*(.8+h01(n,7)*.4),a=h01(n,3)*6.283+t*sp;
  const r=.55+h01(n,5)*.6,x=cx+Math.cos(a)*rx*r,yW=cy+Math.sin(a)*ry*r;
  let h=alt*(k==='swallow'?.25+.2*Math.abs(Math.sin(t*1.7+n)):k==='frigate'?1.6:k==='shear'?.3:.75+h01(n,9)*.5),diving=false,splash=-1;
  if(B.dive){const per=3.5+h01(n,11)*3.5,p=((t+h01(n,13)*per)/per)%1;
   if(p<.14){h*=1-p/.14;diving=true}else if(p<.22){h=0;splash=(p-.14)/.08;diving=true}else if(p<.42)h*=(p-.22)/.2}
  out.push({k,x,yW,h,diving,splash,n,sp})}}
 // shadows on the water, then splashes, then the birds (lowest first)
 if(water)for(const b of out){if(b.h>2){c.fillStyle='rgba(0,20,40,.16)';ell(c,b.x+b.h*.25,b.yW,BIRD[b.k].span*sc*.32,BIRD[b.k].span*sc*.1);c.fill()}}
 for(const b of out)if(b.splash>=0){const q=b.splash;c.strokeStyle='rgba(255,255,255,'+(1-q)*.9+')';c.lineWidth=2*sc;ell(c,b.x,b.yW,(5+q*18)*sc,(2+q*7)*sc);c.stroke();
  c.fillStyle='rgba(255,255,255,'+(1-q)*.85+')';for(let j=0;j<5;j++){const ang=-Math.PI*(.15+.7*j/4);c.fillRect(b.x+Math.cos(ang)*q*14*sc,b.yW+Math.sin(ang)*q*16*sc-(1-q)*4*sc,2*sc,2*sc)}}
 out.sort((a,b)=>a.h-b.h);
 for(const b of out)if(b.splash<0)drawBird(c,b.x,b.yW-b.h,b.k,t,b.n*1.7,sc,b.diving&&b.h<alt*.95);
}
// baitfish showering out of the water + the odd big predator boil
function bait(c,t,cx,cy,rx,ry,sc,n,boilCol){
 // nervous, darker water over the bait ball
 const sh=.12+.05*Math.sin(t*3);c.fillStyle='rgba(10,30,50,'+sh+')';ell(c,cx,cy,rx*.8,ry*.8);c.fill();
 c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=1.2*sc;
 for(let i=0;i<10;i++){const a=i*.628+t*.4,r=.25+h01(i,21)*.5;const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;c.beginPath();c.moveTo(x-4*sc,y);c.lineTo(x+4*sc,y+Math.sin(t*9+i)*1.2*sc);c.stroke()}
 for(let i=0;i<n;i++){const per=.7+h01(i,31)*.9,k=Math.floor((t+h01(i,33)*per)/per),p=((t+h01(i,33)*per)/per)%1;
  const a=h01(i*7+k,41)*6.283,r=h01(i*5+k,43)*.85,x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,dir=h01(i,k)<.5?-1:1;
  if(p<.55){const q=p/.55,fx=x+dir*q*9*sc,fy=y-Math.sin(q*Math.PI)*10*sc;c.save();c.translate(fx,fy);c.rotate(dir*(q-.5)*2);c.fillStyle='#e8f2f8';ell(c,0,0,3.2*sc,1.2*sc);c.fill();c.fillStyle='#8fb3c8';ell(c,.6*sc,-.5*sc,2*sc,.5*sc);c.fill();c.restore()}
  const q=p<.55?p/.55:1;c.strokeStyle='rgba(255,255,255,'+(.8*(1-p))+')';c.lineWidth=1.3*sc;ell(c,x+(p>.5?dir*9*sc:0),y,(2+q*7)*sc,(1+q*3)*sc);c.stroke()}
 // a predator boil every couple of seconds
 const bp=(t%2.3)/2.3,bk=Math.floor(t/2.3),ba=h01(bk,51)*6.283,br=h01(bk,53)*.6,bx=cx+Math.cos(ba)*rx*br,by=cy+Math.sin(ba)*ry*br;
 c.strokeStyle='rgba(255,255,255,'+(.85*(1-bp))+')';c.lineWidth=2.2*sc;ell(c,bx,by,(6+bp*24)*sc,(2.5+bp*9)*sc);c.stroke();
 if(bp<.3){c.fillStyle=boilCol||'rgba(255,255,255,.75)';for(let j=0;j<7;j++){const an=-Math.PI*(.1+.8*j/6);c.fillRect(bx+Math.cos(an)*bp*40*sc,by+Math.sin(an)*bp*30*sc-(.3-bp)*20*sc,2.2*sc,2.2*sc)}}
}
// a mayfly hatch: rise rings where trout sip bugs, and pale duns fluttering up
function hatch(c,t,cx,cy,rx,ry,sc,n){
 for(let i=0;i<n;i++){const per=1.6+h01(i,61)*1.6,k=Math.floor((t+h01(i,63)*per)/per),p=((t+h01(i,63)*per)/per)%1;
  const a=h01(i*3+k,65)*6.283,r=h01(i*9+k,67),x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
  for(let j=0;j<2;j++){const q=p-j*.18;if(q<0)continue;c.strokeStyle='rgba(255,255,255,'+(.75*(1-q))+')';c.lineWidth=1.3*sc;ell(c,x,y,(2+q*14)*sc,(1+q*5)*sc);c.stroke()}
  if(p<.12){c.fillStyle='rgba(60,70,50,.8)';ell(c,x,y-1*sc,2.4*sc,1.4*sc);c.fill()}}  // the trout's nose
 for(let i=0;i<n*2;i++){const per=3+h01(i,71)*2,p=((t+h01(i,73)*per)/per)%1,x=cx+(h01(i,75)-.5)*rx*2+Math.sin(t*2+i)*4*sc,y=cy+(h01(i,77)-.5)*ry*2-p*34*sc;
  c.globalAlpha=Math.min(1,(1-p)*2,p*6);c.fillStyle='#f3e6a8';c.fillRect(x-.8*sc,y-2*sc,1.6*sc,3*sc);c.fillStyle='rgba(235,240,245,.9)';const fl=Math.sin(t*30+i)>0?1:.4;c.fillRect(x-.4*sc,y-4.5*sc*fl,.8*sc,2.5*sc*fl);c.globalAlpha=1}
}

/* ---------------- WORLD VIEW (world coords, called from World.draw after the flyers) ---------------- */
function spotOf(M){return cur&&M&&M.id===cur.loc?M.spots.find(s=>s.id===cur.spot):null}
function fadeA(){if(!cur)return 0;const on=Math.min(1,(cur.dur-cur.left)/2.5),off=Math.min(1,Math.max(0,cur.left)/3);return Math.max(.15,Math.min(on,off))}
function drawWorld(c,t,M){
 const sp=spotOf(M);if(!sp)return;
 const TS=48,cx=sp.wx+(sp.wx-sp.x)*.35,cy=sp.wy+(sp.wy-sp.y)*.35,rx=TS*1.7,ry=TS*1.05;
 {const T=c.getTransform(),sx=T.a*cx+T.e,sy=T.d*cy+T.f,m=(rx+150)*T.a;if(sx<-m||sx>c.canvas.width+m||sy<-m||sy>c.canvas.height+m)return} // off screen: skip
 c.save();c.globalAlpha=fadeA();
 if(cur.fl.hatch)hatch(c,t,cx,cy,rx,ry,1.7,8);
 else bait(c,t,cx,cy,rx*.9,ry*.9,1.7,isNight()?12:10);
 if(!isNight())flock(c,t,cx,cy,rx*1.1,ry*1.1,TS*1.7,2.3,true);
 c.restore();
}
/* screen space: pulsing FRENZY tag over the spot, or an edge arrow when it's off screen */
function drawScreen(c,t,M,toScr,vw,vh){
 const sp=spotOf(M);if(!sp)return;
 const[sx,sy0]=toScr(sp.wx,sp.wy-48*1.15),left=Math.max(0,Math.ceil(cur.left)),mm=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 const hurry=cur.left<25,txt=icon()+' FRENZY! '+mm,fs=vw<560?13:15;
 c.save();c.font='900 '+fs+'px system-ui,-apple-system,"Segoe UI",sans-serif';const w=c.measureText(txt).width+18,h=fs+12;
 const on=sx>-w&&sx<vw+w&&sy0>HUD_H&&sy0<vh+20;
 if(on){const sy=Math.max(HUD_H+h,sy0),pul=1+.07*Math.sin(t*(hurry?12:6));c.translate(sx,sy);c.scale(pul,pul);
  c.fillStyle='rgba(0,0,0,.3)';rrect(c,-w/2+2,-h+3,w,h,h/2);c.fill();
  c.fillStyle=hurry&&Math.sin(t*10)>0?'#d63031':'#ff7a1a';rrect(c,-w/2,-h,w,h,h/2);c.fill();c.strokeStyle='#fff3c4';c.lineWidth=2;c.stroke();
  c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,-h/2+1);
  // little pointer down to the spot
  c.fillStyle='#ff7a1a';c.beginPath();c.moveTo(-6,-1);c.lineTo(0,7);c.lineTo(6,-1);c.closePath();c.fill();
 }else{
  const cx=vw/2,cy=(vh+HUD_H)/2,dx=sx-cx,dy=sy0+40-cy,a=Math.atan2(dy,dx),k=Math.min((vw/2-34)/Math.max(1,Math.abs(dx)),((vh-HUD_H)/2-34)/Math.max(1,Math.abs(dy))),ex=cx+dx*k;let ey=cy+dy*k;
  // stay clear of the minimap (top right) and the touch joystick (bottom left)
  {const sc=(vw<560||vh<500)?2:3,mw=M.w*sc+60,mh=M.h*sc+26;if(ex>vw-mw&&ey<HUD_H+mh+40)ey=HUD_H+mh+40}
  if(document.body.classList.contains('wTouch')){const j=document.getElementById('joy');const r=j&&j.getBoundingClientRect();if(r&&r.width&&ex<r.right+26&&ey>r.top-26)ey=r.top-26}
  const pul=1+.1*Math.sin(t*6);c.translate(ex,ey);c.scale(pul,pul);c.fillStyle='rgba(255,122,26,.95)';ell(c,0,0,22,22);c.fill();c.strokeStyle='#fff';c.lineWidth=2.5;c.stroke();
  c.font='17px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(icon(),0,1);
  c.rotate(a);c.fillStyle='#fff';c.beginPath();c.moveTo(32,0);c.lineTo(23,-7);c.lineTo(23,7);c.closePath();c.fill();
 }
 c.restore();c.textBaseline='alphabetic';
}
function rrect(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
/* minimap: a pulsing orange ring on the frenzy spot (x,y = minimap origin, f = minimap px per world px) */
function drawMini(c,t,M,x,y,f,sc){
 const sp=spotOf(M);if(!sp)return;const px=x+sp.wx*f,py=y+sp.wy*f,p=(t*1.5)%1;
 c.strokeStyle='rgba(255,122,26,'+(1-p)+')';c.lineWidth=2;ell(c,px,py,sc+2+p*sc*4,sc+2+p*sc*4);c.stroke();
 c.fillStyle='#ff7a1a';ell(c,px,py,sc+1.5,sc+1.5);c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;c.stroke();
}

/* ---------------- FISHING VIEW (logical scene units W×H, horizon HZ — globals from fishing.js) ---------------- */
function drawScene(c,t){
 if(!fishingHere())return;
 // the action sits toward the right, out past where you cast, just off the horizon
 const pR=typeof fishL!=='undefined'&&!fishL.stack&&fishL.panelX?fishL.panelX/fishL.k:W; // keep the action left of the side panel
 const hatchy=!!cur.fl.hatch,rx=Math.min(hatchy?170:125,W*.2),ry=hatchy?24:11,cy=HZ+(hatchy?34:16);
 const x0=standXY()[0]+90,cx=Math.max(x0+rx*.8,Math.min(Math.max(W*.62,W-Math.min(190,W*.24)),pR-150)); // out past where you cast, never on the shore or the angler
 c.save();c.globalAlpha=fadeA();
 if(hatchy)hatch(c,t,cx,cy,rx,ry,1.25,10);
 else bait(c,t,cx,cy,rx,ry,1.1,isNight()?13:11);
 if(!isNight())flock(c,t,cx,HZ+12,rx*1.1,ry*(hatchy?1:2),hatchy?50:80,hatchy?1.6:1.9,false);
 // a small tag above the flock so you always know it's on
 const left=Math.max(0,Math.ceil(cur.left)),tag=icon()+' FRENZY '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 const u=1/(typeof fishL!=='undefined'&&fishL.k||1); // scene units per CSS px: keep the tag 13 px on screen
 c.font='900 '+Math.round(13*u)+'px system-ui,-apple-system,sans-serif';c.textAlign='center';c.textBaseline='middle';
 let ty=HZ-28;
 if(typeof fishL!=='undefined'&&!fishL.stack&&fishL.msgTop!=null){const top=fishL.msgTop/fishL.k-12*u,bot=fishL.msgBot/fishL.k+12*u;if(ty+10*u>top&&ty-10*u<bot)ty=Math.max(bot,cy+ry+14*u)} // keep the tag out of the message band
 const tw=c.measureText(tag).width+14*u,tx=Math.min(W-tw/2-6,pR-tw/2-8,cx);
 c.fillStyle=cur.left<25&&Math.sin(t*10)>0?'rgba(214,48,49,.9)':'rgba(255,122,26,.88)';rrect(c,tx-tw/2,ty-10*u,tw,20*u,10*u);c.fill();
 c.fillStyle='#fff';c.fillText(tag,tx,ty+1);c.textBaseline='alphabetic';
 c.restore();
}

return{
 active(){return cur?{spot:cur.spot,loc:cur.loc,left:cur.left,night:isNight(),name:SPOT[cur.spot].name}:null},
 start,stop:()=>stop(true),update,
 biteMul,waitMul,drawWorld,drawScreen,drawMini,drawScene,
 FLAVOR,
 _dbg:{get next(){return next},set next(v){next=v},get cur(){return cur}}
};
})();
