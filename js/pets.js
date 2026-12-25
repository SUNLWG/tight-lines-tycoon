"use strict";
/* ================= PETS (owner: pets.js) =================
 A pet follows you around every island (it trails your footsteps so it never gets stuck), plays idle
 animations, does a trick when you tap it (or press P) and gives one small perk while it is "out".
 Save: S.pets = {owned:{id:1}, out:id|null, names:{id:'Custom name'}, dogT:seconds}
 Hooks in shared files (search for "PETS hook"):
   index.html  <script src="js/pets.js">
   core.js     sellMult()           → Pets.sellMult()    (cat: +5% market prices)
   fishing.js  startWait()          → Pets.biteMult()    (pelican: bites 15% sooner)
   fishing.js  release in finish()  → Pets.onRelease()   (otter: +1 ⭐ per release)
   world.js    draw()               → Pets.addDraw(list) / e.fn(c,t) / Pets.drawTop(c,t)
   ui.js       uiShopBody()         → case 'pets': Pets.shopHtml()  (tab added below)
*/
const Pets=(()=>{
const TS=48,SPEED=4.5*TS,FOL=TS*1.05;
const PETS=[
 {id:'dog',ic:'🐕',kind:'Dog',name:'Biscuit',price:600,h:30,
  perk:'Digs up <b>3 free 🪱 nightcrawlers</b> about every 2 minutes while it’s out with you.',
  fact:'A dog’s nose has up to 300 million scent sensors. A person’s has about 6 million!'},
 {id:'cat',ic:'🐈',kind:'Cat',name:'Mango',price:2500,h:26,
  perk:'Cheers you on at the market: <b>+5% fish prices</b> while it’s out.',
  fact:'Each cat ear has 32 muscles, so it can swivel toward the tiniest sound.'},
 {id:'otter',ic:'🦦',kind:'River Otter',name:'Pebble',price:12000,h:20,
  perk:'Loves happy fish: <b>+1 extra ⭐</b> every time you release one.',
  fact:'North American river otters can hold their breath for up to 8 minutes, and they close their ears and nostrils underwater. Wild otters are protected — never keep one as a real pet!',wild:1},
 {id:'pelican',ic:'🐦',kind:'Brown Pelican',name:'Captain Scoop',price:40000,h:42,
  perk:'Spots fish from above: <b>bites come 15% sooner</b> while it’s out.',
  fact:'Brown pelicans dive headfirst from as high as 60 feet and scoop fish up in a throat pouch that holds about 3 gallons of water. Adults hardly ever make a sound! Pelicans are protected wild birds — never keep one as a real pet!',wild:1}
];
const PET={};PETS.forEach(p=>PET[p.id]=p);
const IDLE={dog:[['sit',5,8],['wag',1.8,1.8],['scratch',1.6,1.6],['hop',1,1],['sniff',1.6,2]],
 cat:[['sit',5,9],['groom',2,2.4],['stretch',1.6,1.6],['hop',1,1]],
 otter:[['peri',2.5,4],['roll',1.2,1.2],['groom',2,2],['hop',1,1]],
 pelican:[['preen',2,2.4],['flap',1.4,1.4],['pouch',1.5,1.5],['hop',1,1]]};
const LOOK={
 dog:{leg:9,lw:3.6,rx:12,ry:6.5,hr:6,hx:12,hy:-7,fur:'#d9a45b',dark:'#a8722f',light:'#f4dcae',ear:'#b5762f',nose:'#2a1d14',collar:'#e74c3c',head:'dog',tail:'up'},
 cat:{leg:8,lw:2.8,rx:10.5,ry:5,hr:5.3,hx:11,hy:-5.5,fur:'#ee9a3a',dark:'#c06a1c',light:'#fbe3c4',nose:'#f08a9a',collar:'#3498db',head:'cat',tail:'long',stripe:'#c4671a'},
 otter:{leg:4.5,lw:3.6,rx:14,ry:5.2,hr:5,hx:14.5,hy:-1.5,fur:'#7a5232',dark:'#57381f',light:'#d8c2a0',nose:'#2a1a10',head:'otter',tail:'thick'}};

/* ---------- save state (always read S fresh: a reset replaces it) ---------- */
function st(){
 if(!S.pets||typeof S.pets!=='object')S.pets={};const p=S.pets;
 if(!p.owned||typeof p.owned!=='object')p.owned={};
 if(!p.names||typeof p.names!=='object')p.names={};
 if(p.out===undefined||(p.out&&!(PET[p.out]&&p.owned[p.out])))p.out=null;
 if(!(p.dogT>=0))p.dogT=0;
 return p;
}
const outId=()=>st().out;
const nameOf=id=>{const n=st().names[id];return n||PET[id].name};

/* ---------- tiny drawing helpers (same flat style as world.js) ---------- */
function ell(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2)}
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function line(c,x0,y0,x1,y1,col,w){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}

/* ---------- runtime pet (not saved) ---------- */
const pet={kind:null,map:null,x:0,y:0,dir:1,ph:0,moving:false,anim:'stand',at:0,dur:0,idleT:0,nextIdle:2,goal:null,trickCd:0,zT:0};
let trail=[],parts=[],lastNow=0,travelT0=0;

function W(){try{return World._dbg}catch(e){return null}}
function worldOn(){try{return APP.mode==='world'}catch(e){return true}}
function modalUp(){const m=document.getElementById('modal');return!!(m&&!m.classList.contains('hidden'))}
function setAnim(a,dur){pet.anim=a;pet.at=0;pet.dur=dur||0}

function place(P,w){
 const side=pet.x<P.x?-1:1,offs=[[-1*side,.15],[1*side,.15],[-.8,.7],[.8,.7],[0,.9],[-.7,-.6],[.7,-.6]];
 let ok=false;
 for(const[ox,oy]of offs){const x=P.x+ox*TS,y=P.y+oy*TS;if(w.boxFree(x,y)&&w.boxFree((x+P.x)/2,(y+P.y)/2)){pet.x=x;pet.y=y;ok=true;break}}
 if(!ok){pet.x=P.x;pet.y=P.y+2}
 trail=[];pet.goal=null;pet.moving=false;setAnim('stand');pet.idleT=0;pet.nextIdle=1.5;
}
function scootSpot(P,w){
 const side=pet.x<P.x?-1:1;
 for(const[ox,oy]of[[side*.95,.2],[-side*.95,.2],[side*.6,.75],[-side*.6,.75],[0,.95]]){const x=P.x+ox*TS,y=P.y+oy*TS;if(w.boxFree(x,y)&&w.boxFree((x+pet.x)/2,(y+pet.y)/2))return{x,y}}
 return null;
}

/* ---------- update: trail the player's footsteps ---------- */
function update(dt,t){
 const w=W();if(!w)return;const P=w.player,M=w.map;if(!M)return;
 const id=outId();
 if(id!==pet.kind){pet.kind=id;pet.map=null}
 if(!id){parts=[];return}
 if(pet.map!==M||Math.hypot(P.x-pet.x,P.y-pet.y)>TS*9){place(P,w);pet.map=M}
 pet.trickCd=Math.max(0,pet.trickCd-dt);
 // breadcrumbs: every place the player stood is walkable, so following them never gets stuck
 const last=trail[trail.length-1];
 if(!last||Math.hypot(P.x-last.x,P.y-last.y)>6)trail.push({x:P.x,y:P.y});
 if(trail.length>600)trail.splice(0,trail.length-600);
 // player doubled back past the pet: skip the loop
 for(let j=Math.min(trail.length-1,90);j>0;j--)if(Math.hypot(trail[j].x-pet.x,trail[j].y-pet.y)<TS*.4){trail.splice(0,j);break}
 const d=Math.hypot(P.x-pet.x,P.y-pet.y);
 const busy=pet.anim==='trick'||pet.anim==='dig';
 pet.moving=false;
 if(!busy&&d>FOL&&!(pet.goal&&d<FOL*1.6)){
  pet.goal=null;
  const sp=SPEED*Math.max(.75,Math.min(1.7,.75+(d-FOL)/TS*.5));let budget=sp*dt,moved=0;
  while(budget>0&&trail.length){const g=trail[0],dx=g.x-pet.x,dy=g.y-pet.y,l=Math.hypot(dx,dy);
   if(Math.abs(dx)>.6)pet.dir=dx>0?1:-1;
   if(l<=budget){pet.x=g.x;pet.y=g.y;budget-=l;moved+=l;trail.shift();if(Math.hypot(P.x-pet.x,P.y-pet.y)<=FOL)break}
   else{pet.x+=dx/l*budget;pet.y+=dy/l*budget;moved+=budget;budget=0}}
  if(moved>.01){pet.moving=true;pet.ph+=moved*.22}
 }else if(!busy&&pet.goal){ // step aside so we're not standing on top of the player
  const dx=pet.goal.x-pet.x,dy=pet.goal.y-pet.y,l=Math.hypot(dx,dy),s=SPEED*.55*dt;
  if(l<=s){pet.x=pet.goal.x;pet.y=pet.goal.y;pet.goal=null;trail=[{x:P.x,y:P.y}]}else{pet.x+=dx/l*s;pet.y+=dy/l*s;pet.moving=true;pet.ph+=s*.22;if(Math.abs(dx)>.6)pet.dir=dx>0?1:-1}
 }
 // animation state
 pet.at+=dt;
 if(pet.moving){if(!busy&&pet.anim!=='walk')setAnim('walk');pet.idleT=0}
 else{
  if(pet.anim==='walk'){setAnim('stand');pet.nextIdle=1+Math.random()*2}
  pet.idleT+=dt;
  if(!busy&&!pet.goal&&d<TS*.6&&pet.idleT>.4)pet.goal=scootSpot(P,w);
  if(pet.anim==='stand'&&Math.abs(P.x-pet.x)>4)pet.dir=P.x>pet.x?1:-1;
  if(pet.dur&&pet.at>=pet.dur){setAnim(pet.kind==='cat'&&pet.anim!=='sit'&&Math.random()<.5?'sit':'stand');pet.nextIdle=pet.idleT+1.5+Math.random()*3}
  if(pet.idleT>24&&pet.anim!=='nap'&&!busy)setAnim('nap');
  else if(pet.anim==='stand'&&pet.idleT>pet.nextIdle){const o=IDLE[pet.kind][Math.floor(Math.random()*IDLE[pet.kind].length)];setAnim(o[0],o[1]+Math.random()*(o[2]-o[1]))}
 }
 if(pet.anim==='nap'){pet.zT-=dt;if(pet.zT<=0){pet.zT=1.1;parts.push({k:'z',x:pet.x+pet.dir*10,y:pet.y-PET[pet.kind].h*.6,vx:pet.dir*6,vy:-14,t:0,life:2})}}
 if(pet.anim==='dig'&&Math.random()<dt*30)parts.push({k:'dirt',x:pet.x+pet.dir*6,y:pet.y-3,vx:-pet.dir*(30+Math.random()*50),vy:-40-Math.random()*50,t:0,life:.7,g:180});
 for(const p of parts){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.g)p.vy+=p.g*dt}
 parts=parts.filter(p=>p.t<p.life);
}

/* ---------- poses ---------- */
function pose(t){
 const a={pose:'stand',sw:0,lift:0,rot:0,spin:0,wag:Math.sin(t*4)*.5,eyes:'open',tongue:false,flap:0,head:'',paw:0};
 const k=pet.anim,p=pet.dur?Math.min(1,pet.at/pet.dur):0;
 if(k==='walk'){a.sw=Math.sin(pet.ph);a.wag=Math.sin(t*10)*.7}
 else if(k==='sit'||k==='scratch'||k==='groom'&&pet.kind==='cat'){a.pose='sit';a.wag=Math.sin(t*3)*.4;if(k==='scratch'){a.paw=Math.sin(t*32);a.head='tilt';a.eyes='happy'}if(k==='groom'){a.paw=Math.sin(t*9);a.head='down';a.eyes='closed'}}
 else if(k==='wag'){a.wag=Math.sin(t*26);a.tongue=true;a.eyes='happy'}
 else if(k==='sniff'){a.head='down';a.sw=Math.sin(t*6)*.25}
 else if(k==='hop'){a.lift=Math.abs(Math.sin(p*Math.PI*2))*6;a.wag=Math.sin(t*18);a.eyes='happy'}
 else if(k==='nap'){a.pose='lie';a.eyes='closed';a.wag=0}
 else if(k==='dig'){a.head='dig';a.wag=Math.sin(t*20);a.paw=Math.sin(t*28)}
 else if(k==='stretch'){a.pose='stretch';a.eyes='closed'}
 else if(k==='peri'||k==='groom'&&pet.kind==='otter'){a.pose='peri';if(k==='groom'){a.paw=Math.sin(t*12);a.eyes='closed'}}
 else if(k==='roll'){a.pose='stand';a.spin=p*Math.PI*2;a.lift=Math.sin(p*Math.PI)*3;a.eyes='happy'}
 else if(k==='preen'){a.head='preen'}
 else if(k==='flap'){a.flap=1}
 else if(k==='pouch'){a.head='pouch'}
 else if(k==='trick'){a.eyes='happy';a.tongue=true;a.wag=Math.sin(t*26);
  if(pet.kind==='otter'){a.spin=p*Math.PI*4;a.lift=Math.sin(p*Math.PI)*8}
  else if(pet.kind==='pelican'){a.flap=1;a.lift=Math.sin(p*Math.PI)*18}
  else if(pet.kind==='cat'){a.lift=Math.sin(p*Math.PI)*24;a.spin=p*Math.PI*2}
  else{a.lift=Math.sin(p*Math.PI)*22;a.spin=-p*Math.PI*2}}
 return a;
}

/* ---------- drawing: dog / cat / otter share one four-legged drawer ---------- */
function eye(c,x,y,a,r=1.2){
 if(a.eyes==='closed'){c.strokeStyle='#2a1d14';c.lineWidth=.9;c.beginPath();c.arc(x,y-.4,1.4,.25,Math.PI-.25);c.stroke()}
 else if(a.eyes==='happy'){c.strokeStyle='#2a1d14';c.lineWidth=.9;c.beginPath();c.arc(x,y+.8,1.4,Math.PI+.25,-.25);c.stroke()}
 else{c.fillStyle='#1d140e';ell(c,x,y,r,r*1.1);c.fill();c.fillStyle='rgba(255,255,255,.85)';ell(c,x+.4,y-.45,.4,.4);c.fill()}
}
function head(c,L,hx,hy,a){
 const r=L.hr;
 c.save();c.translate(hx,hy);if(a.head==='tilt')c.rotate(-.3);if(a.head==='down'||a.head==='dig')c.rotate(.35);
 if(L.head==='dog'){
  c.fillStyle=L.fur;ell(c,0,0,r,r*.92);c.fill();
  c.fillStyle=L.light;ell(c,r*.85,r*.35,r*.72,r*.5);c.fill();
  if(a.tongue){c.fillStyle='#ff7a8a';ell(c,r*1.05,r*.95,1.4,2.2);c.fill()}
  c.fillStyle=L.nose;ell(c,r*1.5,r*.12,1.7,1.4);c.fill();
  eye(c,r*.35,-r*.22,a);
  c.save();c.translate(-r*.25,-r*.45);c.rotate(.35+(a.pose==='lie'?.4:0));c.fillStyle=L.ear;ell(c,0,r*.5,r*.42,r*.82);c.fill();c.restore();
 }else if(L.head==='cat'){
  const ear=(x0,y0,x1,y1,x2,y2,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.closePath();c.fill()};
  ear(-r*.75,-r*.35,-r*.5,-r*1.55,-r*.05,-r*.75,L.dark);
  c.fillStyle=L.fur;ell(c,0,0,r,r*.9);c.fill();
  ear(-r*.05,-r*.8,r*.3,-r*1.65,r*.7,-r*.5,L.fur);ear(r*.12,-r*.78,r*.32,-r*1.3,r*.55,-r*.6,'#f4a7b0');
  c.strokeStyle=L.stripe;c.lineWidth=.9;c.beginPath();c.moveTo(-r*.2,-r*.85);c.lineTo(-r*.1,-r*.45);c.moveTo(r*.15,-r*.88);c.lineTo(r*.15,-r*.5);c.stroke();
  c.fillStyle=L.light;ell(c,r*.7,r*.38,r*.48,r*.36);c.fill();
  c.fillStyle=L.nose;ell(c,r*1.02,r*.14,1,.8);c.fill();
  eye(c,r*.35,-r*.12,a,1.05);
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=.5;c.beginPath();c.moveTo(r*.85,r*.38);c.lineTo(r*1.9,r*.18);c.moveTo(r*.85,r*.45);c.lineTo(r*1.9,r*.62);c.stroke();
 }else{ // otter
  c.fillStyle=L.dark;ell(c,-r*.45,-r*.72,r*.27,r*.24);c.fill();
  c.fillStyle=L.fur;ell(c,0,0,r,r*.85);c.fill();
  c.fillStyle=L.light;ell(c,r*.72,r*.3,r*.58,r*.44);c.fill();
  c.fillStyle=L.nose;ell(c,r*1.22,r*.05,1.4,1.1);c.fill();
  eye(c,r*.3,-r*.25,a,1.1);
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=.5;c.beginPath();c.moveTo(r*.95,r*.35);c.lineTo(r*1.95,r*.2);c.moveTo(r*.95,r*.42);c.lineTo(r*1.95,r*.62);c.stroke();
 }
 c.restore();
}
function tail(c,L,x,y,a,ground){
 const wag=a.wag;
 if(L.tail==='up'){ // dog: feathery tail that wags
  if(ground){line(c,x,y,x-L.rx*.7,y+1-Math.abs(wag)*3,L.fur,3.6);return}
  const ang=-2.25+wag*.38,tx=x+Math.cos(ang)*11,ty=y+Math.sin(ang)*11;
  c.strokeStyle=L.fur;c.lineWidth=3.8;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-6,y-1,tx,ty);c.stroke();
  c.strokeStyle=L.light;c.lineWidth=1.6;c.beginPath();c.moveTo(tx+1,ty+1);c.lineTo(tx,ty);c.stroke();
 }else if(L.tail==='long'){ // cat: S-curve that sways
  const sw=wag*3;c.strokeStyle=L.fur;c.lineWidth=2.6;c.lineCap='round';c.beginPath();c.moveTo(x,y);
  if(ground)c.quadraticCurveTo(x+2,y+6,x+L.rx*1.05,y+2);else c.bezierCurveTo(x-7,y+1,x-8+sw,y-9,x-4+sw*1.3,y-15);c.stroke();
  if(!ground){c.strokeStyle=L.dark;c.lineWidth=2.6;c.beginPath();c.moveTo(x-4.3+sw*1.3,y-13.5);c.lineTo(x-4+sw*1.3,y-15);c.stroke()}
 }else{ // otter: thick, tapered, strong swimming tail
  const sw=wag*1.5;c.fillStyle=L.fur;c.beginPath();c.moveTo(x+2,y-L.ry*.55);c.quadraticCurveTo(x-8,y-1,x-L.rx*1.05,y+L.ry*.35+sw);c.quadraticCurveTo(x-7,y+L.ry*.75,x+2,y+L.ry*.7);c.closePath();c.fill();
 }
}
function drawQuad(c,L,a,t){
 const lw=L.lw,rx=L.rx,ry=L.ry;
 c.fillStyle='rgba(0,0,0,.26)';ell(c,0,0,rx+3-a.lift*.2,3.8);c.fill();
 c.save();c.translate(0,-a.lift);
 if(a.spin){c.translate(0,-L.leg-ry*.6);c.rotate(a.spin);c.translate(0,L.leg+ry*.6)}
 if(a.pose==='sit'){
  const tx=-rx*.55,ty=-2.5;if(L.tail!=='long')tail(c,L,tx,ty,a,true);
  c.fillStyle=L.dark;line(c,rx*.42,-L.leg-2,rx*.42,-lw*.5,L.dark,lw);
  c.fillStyle=L.fur;ell(c,-rx*.2,-ry*1.05,rx*.55,ry*1.05);c.fill();
  c.save();c.translate(rx*.2,-L.leg*.85-ry*.55);c.rotate(-1.05);c.fillStyle=L.fur;ell(c,0,0,rx*.62,ry*.98);c.fill();c.restore();
  if(L.head==='dog'){c.fillStyle=L.light;ell(c,rx*.42,-L.leg-ry*.35,3.2,4.6);c.fill()}
  if(L.stripe){c.strokeStyle=L.stripe;c.lineWidth=1.2;c.beginPath();c.arc(-rx*.2,-ry*1.05,ry*.7,-2.4,-1.6);c.stroke()}
  if(L.tail==='long')tail(c,L,tx,ty,a,true);
  c.fillStyle=L.fur;ell(c,rx*.02,-1.6,4,1.8);c.fill();
  const pawUp=a.paw&&L.head==='cat';
  if(pawUp)line(c,rx*.3,-L.leg-3,rx*.62+a.paw,-L.leg-ry*2.1,L.fur,lw);else line(c,rx*.3,-L.leg-2,rx*.3,-lw*.5,L.fur,lw);
  if(a.paw&&L.head==='dog')line(c,-rx*.05,-ry*1.2,rx*.15+a.paw*1.5,-L.leg-ry*2.4,L.fur,lw*.9);
  if(L.collar){c.fillStyle=L.collar;c.save();c.translate(rx*.38,-L.leg-ry*1.45);c.rotate(-.5);c.fillRect(-3.2,-1.1,6.4,2.2);c.restore()}
  head(c,L,rx*.48,-(L.leg+ry*2.45),a);
 }else if(a.pose==='lie'){
  tail(c,L,-rx*.85,-2.5,a,true);
  c.fillStyle=L.fur;ell(c,0,-ry*.85,rx*1.05,ry*.85);c.fill();
  if(L.stripe){c.strokeStyle=L.stripe;c.lineWidth=1.2;for(const s of[-.4,0,.4]){c.beginPath();c.moveTo(rx*s-1,-ry*1.6);c.lineTo(rx*s+1,-ry*.9);c.stroke()}}
  c.fillStyle=L.fur;ell(c,rx*1.15,-1.5,3.6,1.7);c.fill();
  head(c,L,rx*.95,-L.hr*.95,a);
 }else if(a.pose==='peri'){ // otter standing up tall to look around
  tail(c,L,-2,-2,a,false);
  c.fillStyle=L.fur;ell(c,0,-11,5.5,9.5);c.fill();c.fillStyle=L.light;ell(c,1.8,-12,3,7);c.fill();
  c.fillStyle=L.dark;ell(c,2,-1.3,3.6,1.5);c.fill();
  const py=a.paw?-19+a.paw*1.5:-15;c.fillStyle=L.dark;ell(c,4.2,py,1.8,1.5);c.fill();ell(c,5.4,py+1,1.8,1.5);c.fill();
  head(c,L,1.2,-23,a);
 }else{ // stand / walk / stretch
  const bob=a.sw?Math.abs(Math.sin(pet.ph))*(L.head==='otter'?2.4:1.1):0,by=-(L.leg+ry)+1-bob;
  const tilt=a.head==='dig'?.22:a.head==='down'?.12:a.pose==='stretch'?.28:L.head==='otter'&&a.sw?Math.cos(pet.ph)*.08:0;
  c.save();c.translate(0,by);c.rotate(tilt);c.translate(0,-by);
  const hipY=by+ry*.25,fx=rx*.55,bx=-rx*.55,s=a.sw*3,fs=a.head==='dig'?a.paw*3.5:s,stretchF=a.pose==='stretch'?4:0;
  tail(c,L,-rx*.85,by-ry*.25,a,false);
  line(c,fx+2,hipY,fx+2-fs+stretchF,-lw*.5,L.dark,lw);line(c,bx+2,hipY,bx+2+s,-lw*.5,L.dark,lw);
  c.fillStyle=L.fur;ell(c,0,by,rx,ry);c.fill();
  if(L.head==='dog'){c.fillStyle=L.light;ell(c,rx*.62,by+ry*.2,4,ry*.65);c.fill()}
  if(L.head==='otter'){c.fillStyle=L.light;ell(c,rx*.55,by+ry*.35,rx*.35,ry*.45);c.fill()}
  if(L.stripe){c.strokeStyle=L.stripe;c.lineWidth=1.3;for(const q of[-.45,-.1,.25]){c.beginPath();c.moveTo(rx*q-1,by-ry*.95);c.lineTo(rx*q+1.5,by-ry*.2);c.stroke()}}
  line(c,fx,hipY,fx+fs+stretchF,-lw*.5,L.fur,lw);line(c,bx,hipY,bx-s,-lw*.5,L.fur,lw);
  if(L.collar){c.fillStyle=L.collar;c.save();c.translate(rx*.78,by-ry*.55);c.rotate(-.9);c.fillRect(-3.4,-1.1,6.8,2.2);c.restore();c.fillStyle='#ffd23f';ell(c,rx*.86,by-ry*.05,1.2,1.2);c.fill()}
  head(c,L,L.hx+(a.head==='dig'?1:0),by+L.hy+(a.head==='down'||a.head==='dig'?3:0)+(a.pose==='stretch'?2:0),a);
  c.restore();
 }
 c.restore();
}
/* ---------- brown pelican (own drawer: long bill + throat pouch) ---------- */
function drawPelican(c,a,t){
 const sw=a.sw;
 c.fillStyle='rgba(0,0,0,.26)';ell(c,0,0,14-a.lift*.2,4);c.fill();
 c.save();c.translate(0,-a.lift);
 if(a.lift<1){line(c,-3,-9,-3+sw*2.5,-1,'#4f4f4f',2.2);line(c,3,-9,3-sw*2.5,-1,'#5f5f5f',2.2);c.fillStyle='#474747';ell(c,-1+sw*2.5,-.8,3.2,1.3);c.fill();ell(c,5-sw*2.5,-.8,3.2,1.3);c.fill()}
 else{line(c,-3,-9,-7,-4,'#4f4f4f',2.2);line(c,3,-9,-1,-4,'#5f5f5f',2.2)}
 c.save();c.translate(0,-14);c.rotate(sw*.07);c.translate(0,14);
 const wing=(far)=>{const fa=Math.sin(t*16)*.7;c.save();c.translate(-2,-21);c.rotate(far?-2.2+fa*.8:-2.0+fa);c.fillStyle=far?'#5a5348':'#6d665a';ell(c,11,0,12,3.8);c.fill();c.fillStyle='#2f2a24';ell(c,20,0,4.5,2.6);c.fill();c.restore()};
 if(a.flap)wing(true);
 c.fillStyle='#4a443b';c.beginPath();c.moveTo(-11,-19);c.lineTo(-19,-15);c.lineTo(-11,-13);c.closePath();c.fill();
 c.fillStyle='#8b8577';ell(c,-1,-17,12,8.5);c.fill();
 c.fillStyle='#5e574c';ell(c,1.5,-12.5,8,3.4);c.fill();
 if(a.flap)wing(false);
 else{c.fillStyle='#6c6558';ell(c,-3,-18.5,10,5.3);c.fill();c.strokeStyle='#aca492';c.lineWidth=.8;c.beginPath();for(const q of[-9,-5,-1]){c.moveTo(q,-21);c.lineTo(q+4,-16)}c.stroke()}
 // neck, head and bill depend on what it's doing
 let hx=8,hy=-35,cx=13,cy=-27,ba=.55,pouch=1.6+Math.sin(t*2)*.3;
 if(a.head==='preen'){hx=-1;hy=-24;cx=10;cy=-31;ba=2.5+Math.sin(t*7)*.15}
 else if(a.head==='pouch'){const q=Math.sin(Math.min(1,pet.at/1.5)*Math.PI);hx=6-q*3;hy=-36-q*2;ba=.55-q*1.9;pouch=1.6+q*4.5+Math.sin(t*10)*q*.8}
 else if(a.eyes==='closed'){hx=5;hy=-29;cx=10;cy=-26;ba=1.35}
 c.strokeStyle='#efe6d2';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(6,-21);c.quadraticCurveTo(cx,cy,hx,hy+2);c.stroke();
 c.strokeStyle='#7a4a2a';c.lineWidth=1.2;c.beginPath();c.moveTo(7.5,-22);c.quadraticCurveTo(cx+1,cy,hx+1.5,hy+4);c.stroke();
 c.fillStyle='#f3ead2';ell(c,hx,hy,4.6,4.2);c.fill();c.fillStyle='#f0d46a';ell(c,hx-.6,hy-2.6,3.4,1.6);c.fill();
 c.save();c.translate(hx+2.2,hy+.6);c.rotate(ba);
 c.fillStyle='#7b6b58';c.beginPath();c.moveTo(0,1.2);c.quadraticCurveTo(8,1.2+pouch*2,16,1);c.lineTo(0,1.2);c.closePath();c.fill();
 c.fillStyle='#b9ad95';c.beginPath();c.moveTo(0,-1.3);c.lineTo(16,-.2);c.lineTo(16,1);c.lineTo(0,1.4);c.closePath();c.fill();
 c.fillStyle='#d9744a';ell(c,16,.3,1.4,1.1);c.fill();c.restore();
 if(a.eyes==='closed'){c.strokeStyle='#3a2a1a';c.lineWidth=.8;c.beginPath();c.moveTo(hx+.6,hy-.6);c.lineTo(hx+2.4,hy-.6);c.stroke()}
 else{c.fillStyle='#e6eef2';ell(c,hx+1.5,hy-.8,1.1,1.1);c.fill();c.fillStyle='#1d140e';ell(c,hx+1.7,hy-.8,.5,.5);c.fill()}
 c.restore();c.restore();
}
function drawPetAt(c,kind,x,y,dir,a,t){
 c.save();c.translate(x,y);c.scale(dir,1);
 if(kind==='pelican')drawPelican(c,a,t);else drawQuad(c,LOOK[kind],a,t);
 c.restore();
}

/* ---------- world hooks ---------- */
function addDraw(list){
 const now=performance.now(),dt=Math.min(.05,lastNow?(now-lastNow)/1000:0);lastNow=now;
 try{update(dt,now/1000)}catch(e){}
 if(!pet.kind||pet.map==null)return;
 list.push({y:pet.y+.5,fn:(c,t)=>{try{drawPetAt(c,pet.kind,pet.x,pet.y,pet.dir,pose(t),t)}catch(e){}}});
}
function pill(c,text,x,y){
 c.font='bold 11px system-ui,-apple-system,"Segoe UI",sans-serif';const w=c.measureText(text).width+12,h=17;
 c.fillStyle='rgba(70,40,12,.72)';rr(c,x-w/2,y-h,w,h,999);c.fill();
 c.fillStyle='#fff3d6';c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y-h/2+.5);c.textBaseline='alphabetic';
}
function heart(c,x,y,s,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y+s*.35);c.bezierCurveTo(x-s*1.1,y-s*.4,x-s*.45,y-s*1.15,x,y-s*.45);c.bezierCurveTo(x+s*.45,y-s*1.15,x+s*1.1,y-s*.4,x,y+s*.35);c.fill()}
function star(c,x,y,s,col){c.fillStyle=col;c.beginPath();for(let i=0;i<8;i++){const r=i%2?s*.4:s,a=i*Math.PI/4-Math.PI/2;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}c.closePath();c.fill()}
function zoom(w){const a=w.toScreen(0,0),b=w.toScreen(TS,0);return(b[0]-a[0])/TS}
function drawTop(c,t){
 const id=outId();if(!id)return;
 const w=W();if(!w)return;
 let busy=false;try{busy=World.isBusy()}catch(e){}
 if(busy){ // ride along in the boat while sailing to another island
  if(!travelT0)travelT0=t;const p=typeof World.travelP==='function'?World.travelP():(t-travelT0)/1.6,al=p<.25?p/.25:p>.75?(1-p)/.25:1;if(al<=0)return;
  const dpr=c.getTransform().a||1,Wd=c.canvas.width/dpr,H=c.canvas.height/dpr;
  const bx=Wd*.5+Math.sin(t*1.5)*10,by=H*.52+Math.sin(t*2.3)*4;
  c.save();c.globalAlpha=Math.max(0,Math.min(1,al));c.translate(bx,by);c.scale(1.6,1.6);
  const a=pose(t);a.pose=id==='otter'?'peri':id==='pelican'?'stand':'sit';a.sw=0;a.lift=0;a.spin=0;a.flap=0;a.head='';a.paw=0;a.eyes='happy';a.wag=Math.sin(t*12);a.tongue=id==='dog';
  drawPetAt(c,id,30,id==='pelican'?6:9,1,a,t);c.restore();return;
 }
 travelT0=0;
 if(!worldOn()||!pet.kind||pet.map!==w.map)return;
 const z=zoom(w),info=PET[pet.kind];
 for(const p of parts){const[sx,sy]=w.toScreen(p.x,p.y),q=p.t/p.life;c.globalAlpha=Math.max(0,1-q);
  if(p.k==='heart')heart(c,sx,sy,6+q*3,'#ff5c8a');
  else if(p.k==='star')star(c,sx,sy,5*(1-q*.5),'#ffd23f');
  else if(p.k==='z'){c.font='bold '+(10+q*6)+'px system-ui,sans-serif';c.textAlign='center';c.fillStyle='#eaf4ff';c.fillText('z',sx,sy)}
  else if(p.k==='dirt'){c.fillStyle='#7a5530';ell(c,sx,sy,2.2*z,2.2*z);c.fill()}}
 c.globalAlpha=1;
 const lift=pet.anim==='trick'?Math.sin(Math.min(1,pet.at/pet.dur)*Math.PI)*22:0;
 const[sx,sy]=w.toScreen(pet.x,pet.y-(pet.anim==='nap'?info.h*.55:info.h)-6-lift);
 c.globalAlpha=.92;pill(c,nameOf(pet.kind),sx,sy);c.globalAlpha=1;
}

/* ---------- tricks ---------- */
const SOUNDS={
 dog:()=>{tone(560,.07,'square',.05,-220);tone(500,.09,'square',.05,-240,.14)},
 cat:()=>{tone(620,.12,'sine',.08,260);tone(880,.2,'sine',.07,-380,.12)},
 otter:()=>{tone(1500,.05,'sine',.05,500);tone(1700,.05,'sine',.05,500,.08);tone(1600,.06,'sine',.05,600,.16)},
 pelican:()=>{noise(.18,.12,700);noise(.18,.12,650);setTimeout(()=>noise(.18,.1,700),220)} // adult brown pelicans are nearly silent: just wing whooshes
};
function trick(){
 const id=outId();if(!id||!pet.kind||pet.trickCd>0||pet.anim==='trick')return false;
 setAnim('trick',1.1);pet.idleT=0;pet.trickCd=.4;
 try{SOUNDS[id]()}catch(e){}
 const h=PET[id].h;
 for(let i=0;i<4;i++)parts.push({k:'heart',x:pet.x+(Math.random()-.5)*20,y:pet.y-h*.8,vx:(Math.random()-.5)*30,vy:-30-Math.random()*25,t:-i*.12,life:1.1});
 for(let i=0;i<5;i++){const a=Math.random()*Math.PI*2;parts.push({k:'star',x:pet.x,y:pet.y-h*.5,vx:Math.cos(a)*60,vy:Math.sin(a)*45-20,t:0,life:.7})}
 return true;
}
function inputOK(){return worldOn()&&!modalUp()&&!(typeof World!=='undefined'&&World.isBusy())}
function onPointer(e){
 if(!outId()||!inputOK()||!pet.kind)return;if(e.pointerType==='mouse'&&e.button!==0)return;
 const w=W();if(!w||!w.map||pet.map!==w.map)return;
 const cv=e.currentTarget,r=cv.getBoundingClientRect(),z=zoom(w),h=PET[pet.kind].h;
 const[sx,sy]=w.toScreen(pet.x,pet.y-h*.45),mx=e.clientX-r.left,my=e.clientY-r.top;
 const rad=Math.max(30,(h*.5+14)*z);
 if(Math.hypot(mx-sx,my-sy)>rad)return;
 trick();
 // a tap on the pet just does the trick — unless it is also on a building, spot, dock or angler, then the island handles it too
 const wx=pet.x+(mx-sx)/z,wy=pet.y-h*.45+(my-sy)/z,M=w.map;
 const nearInter=(M.inter||[]).some(it=>Math.hypot(wx-it.x,wy-it.y)<(it.r||TS*1.5)+TS*.4||(it.spot&&Math.hypot(wx-it.spot.wx,wy-it.spot.wy)<TS*1.3)||(it.b&&wx>=it.b.x-6&&wx<=it.b.x+it.b.w+6&&wy>=it.b.y-TS&&wy<=it.b.y+(it.b.h||TS)+TS*.3));
 const nearNpc=(M.npcs||[]).some(n=>Math.abs(wx-n.x)<TS*.7&&wy>n.y-TS*2.7&&wy<n.y+TS*.4);
 if(!nearInter&&!nearNpc){e.stopImmediatePropagation();e.preventDefault()}
}
function onKey(e){
 if(e.repeat||(e.key||'').toLowerCase()!=='p')return;
 const tag=(e.target&&e.target.tagName)||'';if(/INPUT|SELECT|TEXTAREA/.test(tag))return;
 if(!inputOK())return;
 const w=W();if(!w||!w.map||pet.map!==w.map)return;
 if(Math.hypot(w.player.x-pet.x,w.player.y-pet.y)<TS*4)trick();
}

/* ---------- perks ---------- */
function sellMult(){try{return outId()==='cat'?1.05:1}catch(e){return 1}}
function biteMult(){try{return outId()==='pelican'?.85:1}catch(e){return 1}}
function onRelease(){try{if(outId()!=='otter')return;S.rep+=1;notify('🦦 '+nameOf('otter')+' does a happy flip! +1 ⭐','#9fe7ff')}catch(e){}}
function tick(){ // once a second
 if(document.hidden)return;
 const p=st();if(p.out!=='dog')return;
 p.dogT+=1;
 if(p.dogT>=120){p.dogT=0;S.lures.worm=(S.lures.worm||0)+3;
  notify('🐕 Your dog '+nameOf('dog')+' dug up 3 worms! 🪱','#c9ffe0');
  if(typeof uiLureSel==='function')uiLureSel();
  if(pet.kind==='dog'&&pet.anim!=='trick'){setAnim('dig',1.5);pet.idleT=0}}
}

/* ---------- 🐾 Pets tab of the 🛒 Tackle Shop ---------- */
const PREV={};
function preview(id){
 if(PREV[id])return PREV[id];
 try{const cv=document.createElement('canvas');cv.width=240;cv.height=150;const c=cv.getContext('2d');
  c.fillStyle='#4f9a45';ell(c,120,124,92,18);c.fill();c.fillStyle='#62b055';ell(c,112,121,70,12);c.fill();
  const a={pose:id==='otter'?'peri':id==='cat'?'sit':'stand',sw:0,lift:0,rot:0,spin:0,wag:.4,eyes:'open',tongue:id==='dog',flap:0,head:'',paw:0};
  const sc=id==='pelican'?2.4:id==='otter'?3.6:3.3;c.save();c.translate(id==='pelican'?100:112,128);c.scale(sc,sc);drawPetAt(c,id,0,0,1,a,0);c.restore();
  PREV[id]=cv.toDataURL('image/png')}catch(e){PREV[id]=''}
 return PREV[id];
}
function shopHtml(){
 const p=st();
 return`<p class="sub">🐾 A pet follows you around every island, sails with you, and helps out. Only one pet can be out with you at a time. Tap your pet (or press <b>P</b>) for a trick!</p><div class="grid petGrid">${PETS.map(d=>{
  const own=p.owned[d.id],out=p.out===d.id,img=preview(d.id);
  const btns=out?`<span class="pill r2">✔ Out with you</span><button onclick="Pets.setOut(null)">🏠 Send home</button>`
   :own?`<button onclick="Pets.setOut('${d.id}')">🐾 Take out</button>`
   :uiBuyBtn(d.wild?'Befriend':'Adopt',d.price,`onclick="Pets.buy('${d.id}')"`);
  return`<div class="card petCard ${out?'eq':own?'own':''}">${img?`<img class="petImg" src="${img}" alt="${esc(d.kind)}">`:''}<h4>${d.ic} ${esc(d.kind)}${own?` — “${esc(nameOf(d.id))}”`:''}</h4><div class="d">${d.perk}<div class="petFact">💡 ${esc(d.fact)}</div></div><div class="row"><span class="price">${own?'Yours!':fmt(d.price)}</span><span class="petBtns">${own?`<button class="petRen" title="Rename" onclick="Pets.rename('${d.id}')">✏️</button>`:''}${btns}</span></div></div>`}).join('')}</div>`;
}
function refresh(){try{if(typeof uiRefresh==='function')uiRefresh()}catch(e){}}
function buy(id){
 const d=PET[id],p=st();if(!d||p.owned[id])return;
 if(typeof uiPay==='function'){if(!uiPay(d.price))return}else{if(S.money<d.price)return;S.money-=d.price}
 p.owned[id]=1;p.out=id;if(id==='dog')p.dogT=0;
 notify(d.ic+' '+nameOf(id)+' the '+d.kind.toLowerCase()+' is your new buddy! Tap it for a trick.','#ffd84a');
 refresh();
}
function setOut(id){
 const p=st();if(id&&!p.owned[id])return;p.out=id||null;
 try{SFX.click()}catch(e){}
 if(id)notify(PET[id].ic+' '+nameOf(id)+' is coming along!','#c9ffe0');
 refresh();
}
function rename(id){
 const p=st();if(!p.owned[id])return;
 let n=null;try{n=prompt('New name for your '+PET[id].kind.toLowerCase()+':',nameOf(id))}catch(e){}
 if(n==null)return;n=Array.from(String(n).replace(/[<>&"]/g,'').trim()).slice(0,14).join(''); // by characters, so emoji never split
 if(n&&n!==PET[id].name)p.names[id]=n;else delete p.names[id];
 refresh();
}

/* ---------- boot ---------- */
(function boot(){
 if(typeof UI_SHOP_TABS!=='undefined'&&!UI_SHOP_TABS.some(x=>x[0]==='pets'))UI_SHOP_TABS.splice(1,0,['pets','🐾 Pets']);
 const css=document.createElement('style');
 css.textContent='.petCard .petImg{width:150px;height:94px;align-self:center;display:block}.petCard .petFact{margin-top:6px;font-size:13px;color:#a9dcff}.petCard .petBtns{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.petCard .petRen{padding:6px 9px}';
 document.head.appendChild(css);
 const cv=document.getElementById('world');if(cv)cv.addEventListener('pointerdown',onPointer,true);
 window.addEventListener('keydown',onKey);
 setInterval(()=>{try{tick()}catch(e){}},1000);
})();

return{PETS,addDraw,drawTop,sellMult,biteMult,onRelease,shopHtml,buy,setOut,rename,trick,
 _dbg:{pet,get trail(){return trail},st,setAnim,update,place,tick}};
})();
