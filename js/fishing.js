"use strict";
/* =====================================================================
   FISHING VIEW (full screen) — owner: fishing.js + css/fishing.css
   The scene is drawn in LOGICAL units (W×H, horizon at HZ) that are
   recomputed by fishResize() so the picture fills any window. The canvas
   HUD is drawn in CSS pixels so text stays readable on every screen.
   ===================================================================== */
const cv=$('scene'),ctx=cv.getContext('2d');
let W=960,H=480,HZ=200; // logical scene size + horizon (set by fishResize)
// layout in CSS px: k = logical→CSS scale, u = HUD text scale, top = below the 56px HUD bar,
// ctlY = top edge of the controls bar, hzc = horizon in CSS px, stack = portrait (HUD panels stacked)
const fishL={short:false,k:1,dpr:1,vw:960,vh:480,u:1,top:64,ctlY:480,hzc:200,stack:false,leaveR:170,leaveB:110};
const F={st:'idle',power:0,pdir:1,t:0,castDist:0,biteAt:0,nibAt:0,nibT:0,bite:false,biteEnd:0,fight:null,reeling:false,castT:0,lastMsg:0,lure:null,slipT:0,idleT:0,spot:null,pendCatch:null};
let msgs=[];function msg(text,color='#fff',dur=2.6,big=false){msgs.push({text,color,t:dur,d:dur,big});if(msgs.length>4)msgs.shift()}
let parts=[];let decor=[];let rainDrops=[];

function lureAvail(id){return(S.lures[id]||0)>0}
function curLure(){return LURE[S.lure]}
// cast power used for deep-water fish (a deep spot adds its bonus)
function fishCastPow(){return F.power+(F.spot?F.spot.cast||0:0)}

function biteWeights(){
 const loc=S.loc,lure=S.lure,line=gear('line');const out=[];let sumAll=0,sum=0;
 const mods=F.spot&&F.spot.loc===loc?F.spot.mods||{}:{};const lucky=S.lucky>0;
 for(const s of SPECIES){if(s.loc!==loc)continue;let w=RW[s.r]*timeMult(s)*(mods[s.id]||1);
  if(lucky&&s.r>=3)w*=2;
  sumAll+=w;
  const likes=s.lures.includes(lure);w*=likes?1:.05;
  if(s.wary){if(line.type==='fluoro')w*=1.7;if(leaderOn())w*=.5}
  if(s.deep)w*=.35+1.3*fishCastPow();
  if(s.r>=3){if(S.extras.glasses)w*=1.25}
  out.push([s,w]);sum+=w}
 return{list:out,sum,sumAll};
}
function chooseFish(){const{list,sum}=biteWeights();let r=Math.random()*sum;for(const[s,w]of list){r-=w;if(r<=0)return s}return list[list.length-1][0]}
function rollWeight(s){let w;if(Math.random()<.006){w=s.max+(Math.min(s.rec*1.04,s.max*1.6)-s.max)*Math.random()}else{const r=Math.random();const power=s.deep?1+fishCastPow()*.6:1;w=s.min+(s.max-s.min)*Math.pow(r,3/power)}return Math.round(w*16)/16||.0625}

function beginCast(){
 if(document.querySelector('#modal:not(.hidden)'))return;
 if(!lureAvail(S.lure)){const l=curLure();msg('Out of '+l.name+'! Buy more in the 🛒 Tackle Shop'+(l.id==='worm'?' or dig for worms':''),'#ffb3b3',3.5);SFX.lose();return}
 F.st='charge';F.power=0;F.pdir=1;
}
function releaseCast(){
 F.st='cast';F.castT=0;F.castDist=8+F.power*LOC[S.loc].cast;F.lure=S.lure;
 F.viewMax=LOC[S.loc].cast*1.25+10;
}
function startWait(){
 F.st='wait';SFX.plop();splash(targetXY(F.castDist).x,targetXY(F.castDist).y,8);
 const{sum,sumAll}=biteWeights();const ratio=clamp(sum/Math.max(1e-6,sumAll),.08,1);
 let wait=rnd(2,6.5)/Math.sqrt(ratio)/WX[S.weather].m/(S.extras.finder?1.15:1);
 if(S.tour)wait*=.75;
 if(S.lucky>0)wait*=.7;
 F.t=0;F.biteAt=wait;F.nibAt=rnd(.8,2);F.nibT=0;F.bite=false;F.idleT=0;
 if(ratio<.2)F.hint=true;else F.hint=false;
}
function hookSet(){
 // consume bait on strike
 const l=LURE[F.lure];if(l.bait)S.lures[F.lure]=Math.max(0,(S.lures[F.lure]||0)-1);
 const s=chooseFish();const w=rollWeight(s);
 const P0=s.f*(.6*Math.pow(w,.7)+.3);
 F.fight={s,w,P0,endu:1+Math.pow(w/20,.55),stam:100,dist:F.castDist,phase:'rest',pt:rnd(.4,1),runM:1.3,shakeT:1,slackT:0,jumpP:0,T:0,peak:0,slip:false,x:0,lungeT:0};
 F.st='fight';F.slipT=0;
 msg('FISH ON! 🎣','#7dffb0',1.6,true);SFX.bite();
 renderLureSel();
}
function missBite(){
 const l=LURE[F.lure];if(l.bait){S.lures[F.lure]=Math.max(0,(S.lures[F.lure]||0)-1);msg('Missed! It stole your bait 😩','#ffd27d')}else msg('Missed the hook set!','#ffd27d');
 SFX.lose();F.st='idle';renderLureSel();
}
function nextPhase(f){
 const r=Math.random();
 if(f.s.jump&&r<.2&&f.stam>12){f.phase='jump';f.pt=1;f.jumpP=0;msg(f.s.bill||f.s.id==='tarpon'?'It’s jumping! Bow to the king — STOP reeling!':'Jump! Stop reeling!','#ffe27d',1.6);splash(fishXY().x,fishXY().y,14);SFX.splash();return}
 if(r<.55){f.phase='run';f.pt=rnd(1.2,3.4)*(.6+.4*f.stam/100)*Math.pow(f.endu||1,.25);f.runM=rnd(1.15,1.7)}
 else if(r<.72){f.phase='charge';f.pt=rnd(.8,1.7)}
 else{f.phase='rest';f.pt=rnd(1,2.6)}
}
function updFight(dt){
 const f=F.fight,rod=gear('rod'),reel=gear('reel'),line=gear('line');
 const L=line.test,D=dragLb();
 f.pt-=dt;if(f.pt<=0)nextPhase(f);
 const sf=.2+.8*f.stam/100;
 let P;
 if(f.phase==='run')P=f.P0*f.runM*sf;else if(f.phase==='charge')P=f.P0*.02;else if(f.phase==='jump')P=f.P0*.45*sf;else P=f.P0*.25*sf;
 if(f.stam<=0&&f.phase!=='charge')P=f.P0*.08;
 const reeling=F.reeling;
 let T=P+(reeling?.12*f.P0*sf+.1:0);
 if(f.phase==='charge'){f.dist-=2.6*dt;T=reeling?f.P0*.15+.1:P}
 f.slip=T>D;
 if(f.slip){const sp=(T-D)/f.P0*11+2.5;f.dist+=sp*dt;T=D;f.clk=(f.clk||0)+sp*dt*2.2;while(f.clk>1){f.clk--;SFX.click()}if(reeling)F.slipT+=dt}
 else{F.slipT=Math.max(0,F.slipT-dt);if(reeling){f.dist-=reel.spd*dt*(f.phase==='run'?.55:1);f.rk=(f.rk||0)+dt*8;while(f.rk>1){f.rk--;SFX.reel()}}}
 // shocks
 let shock=0;f.shakeT-=dt;
 if(f.shakeT<=0){f.shakeT=rnd(.6,1.6);if(f.phase==='run'||f.phase==='rest')shock=f.P0*rnd(.05,.22)*sf}
 if(f.phase==='jump'){const prev=f.jumpP;f.jumpP+=dt/1;if(prev<.5&&f.jumpP>=.5){shock=f.P0*rnd(1,1.6)*(reeling?1.6:.35);splash(fishXY().x,targetXY(f.dist).y,16);SFX.splash()}}
 shock*=(1-rod.abs)*(line.type==='mono'?.75:line.type==='fluoro'?.85:1);
 f.T=T;f.peak=Math.max(T+shock,f.peak-dt*L*.6);
 if(T+shock>L)return lose('snap');
 const slackLim=Math.max(.04,f.P0*.06);
 if(T<slackLim)f.slackT+=dt;else f.slackT=Math.max(0,f.slackT-dt*2);
 if(f.slackT>1.4)return lose('slack');
 if(f.s.teeth&&!leaderOn()&&Math.random()<.05*dt)return lose('biteoff');
 if(f.phase!=='charge')f.stam-=20*Math.pow(clamp(T/f.P0,0,1.5),1.2)*rod.pow/(f.endu||1)*dt;
 if(!reeling&&f.phase==='rest')f.stam+=2.2*dt;
 f.stam=clamp(f.stam,0,100);
 if(f.dist>lineCap())return lose('spooled');
 if(f.dist<=0){if(!S.extras.net&&f.w<40&&Math.random()<.07)return lose('net');land()}
}
function lose(why){
 const f=F.fight;const l=LURE[F.lure];
 const M={snap:'SNAP! 💥 The line broke. Loosen your drag, or stop reeling when it jumps.',spooled:'SPOOLED! 😱 It took all '+lineCap()+' yards of line. Get a bigger reel, braid, or tighten the drag a bit.',slack:'Slack line — it threw the hook! Keep reeling when the fish swims toward you.',biteoff:'BIT OFF! 🦷 Those teeth cut your line. Buy a wire leader!',net:'Lost it right at the boat! 😭 A landing net would have saved it.'};
 if(['snap','spooled','biteoff'].includes(why)&&!l.bait){S.lures[F.lure]=Math.max(0,(S.lures[F.lure]||0)-1);renderLureSel()}
 msg(M[why],'#ffb3b3',4.5);(why==='snap'||why==='biteoff')?SFX.snap():SFX.lose();
 S.lost++;F.lastLost={s:f.s,w:f.w};F.lastWhy=why;F.st='idle';F.fight=null;F.reeling=false;setAct();
 if(why!=='snap'&&why!=='biteoff')splash(targetXY(f.dist).x,targetXY(f.dist).y,10);
}
function land(){
 const f=F.fight;F.st='result';F.reeling=false;SFX.win();
 S.catches++;const d=S.dex[f.s.id]||(S.dex[f.s.id]={n:0,best:0,rel:0});const first=d.n===0;const pb=f.w>d.best;d.n++;if(pb)d.best=f.w;
 S.daySp[f.s.id]=1;
 let record=false;if(f.w>f.s.rec&&f.w>(S.records[f.s.id]||0)){record=true;S.records[f.s.id]=f.w}
 if(S.tour&&S.tour.loc===S.loc&&S.tour.sp.includes(f.s.id))tourAdd(f.s,f.w);
 checkAch();showCatch(f.s,f.w,{first,pb,record});F.fight=null;setAct();
}

/* ================= catch pop-up =================
 Keep in cooler / Release / Aquarium. If the pop-up is closed some other way
 (backdrop, Esc, another pop-up replacing it) F.pendCatch picks a sensible default. */
function grade(s,w){const r=(w-s.min)/(s.max-s.min);if(w>s.max)return['GIANT!','r5'];if(r<.12)return['Small','r1'];if(r<.35)return['Keeper','r2'];if(r<.6)return['Nice one!','r3'];if(r<.85)return['Trophy!','r4'];return['MONSTER!','r5']}
function fishValue(s,w){return Math.round((s.ppl*w+s.base)*sellMult()*(w>s.max?2:1))}
function relRep(s,w){const ratio=clamp((w-s.min)/(s.max-s.min),0,2);let r=Math.max(1,Math.round(s.r*s.r*(.6+ratio)*(s.bill?2.5:1)*(s.prot?2:1)));return r}
function lenIn(s,w){return Math.round(s.k*Math.cbrt(w)*10)/10}
function showCatch(s,w,o){
 const[g,gc]=grade(s,w),val=fishValue(s,w),rep=relRep(s,w);
 const lim=AQ_LIMIT[S.biz.aqLvl];const aqOk=S.biz.aqSlots>S.aq.length&&w<=lim&&!s.prot;
 const aqWhy=s.prot?'Protected fish can’t go in a tank':!S.biz.aqSlots?'Build an aquarium tank at the 🏢 Office on Farm Pond first':S.aq.length>=S.biz.aqSlots?'Your aquarium is full':w>lim?'Too big for your tanks (max '+lim+' lb)':'';
 const cap=coolerCap(),inCooler=S.cooler.length,full=inCooler>=cap;const keepOk=!full&&!s.prot&&!s.cr;
 const keepWhy=s.prot?'Protected species — it must be released.':full?'Cooler full ('+inCooler+'/'+cap+') — sell at the 🐟 Fish Market or get a bigger cooler in the 🛒 Tackle Shop.':'';
 const pct=s.rec<9000?Math.round(w/s.rec*100):null;
 let tags='';if(o.record)tags+='<div class="pill r5" style="font-size:16px">🏆 NEW WORLD RECORD! +$10,000 and +100 ⭐</div> ';if(o.first)tags+='<span class="pill r3">🆕 New species!</span> ';if(o.pb&&!o.first)tags+='<span class="pill r2">📈 Personal best!</span> ';
 const inTour=S.tour&&S.tour.loc===S.loc&&S.tour.sp.includes(s.id);
 openModal(`<div class="catchPop"><h2>You caught a ${esc(s.n)}!</h2>
 <div>${tags}<span class="pill ${'r'+s.r}">${RARITY[s.r]}</span> <span class="pill ${gc}">${g}</span>${inTour?' <span class="pill r4">🏆 Counts for tournament!</span>':''}</div>
 <canvas id="catchCv" width="460" height="200"></canvas>
 <div class="catchInfo"><table><tr><td>Scientific name</td><td><i>${esc(s.sci)}</i></td></tr>
 <tr><td>Weight</td><td><b>${lbOz(w)}</b></td></tr><tr><td>Length</td><td>about ${lenIn(s,w)} in</td></tr>
 <tr><td>Market value</td><td><b class="catchVal">${fmt(val)}</b></td></tr>
 <tr><td>World record</td><td>${esc(s.recT)}${pct?' · yours is '+pct+'%':''}</td></tr></table>
 <p class="fact">💡 ${esc(s.fact)}</p>
 </div>
 ${s.prot?'<p class="catchWarn"><b>🛡️ Protected species — it must be released.</b></p>':''}${s.cr?'<p class="catchWarn"><b>📸 Catch-and-release fish</b> — real anglers release these (it’s the law in many places), so they can’t be sold. A sponsor pays you for the release photo instead!</p>':''}
 <div class="catchBtns" id="catchBtns">
  ${s.cr?`<button class="cKeep" id="cPhoto">📸 Photo &amp; release<small>+${fmt(val)} sponsor bonus · +${rep} ⭐</small></button>`:`<button class="cKeep" id="cKeep" ${keepOk?'':'disabled'}>🧊 Keep in cooler<small>${keepOk?'worth '+fmt(val)+' · cooler '+inCooler+'/'+cap:s.prot?'not allowed':'cooler full'}</small></button>
  <button class="cRel" id="cRel">🌊 Release<small>+${rep} ⭐ reputation</small></button>`}
  <button class="cAq" id="cAq" ${aqOk?'':'disabled'} title="${esc(aqWhy)}">🐠 Aquarium<small>${aqOk?'+$'+aqVal({id:s.id,w}).toFixed(1)+'/s income':'not available'}</small></button>
 </div>${keepWhy&&!s.prot&&!s.cr?'<div class="catchWhy">🧊 '+keepWhy+'</div>':''}${aqOk||s.prot?'':'<div class="catchWhy">🐠 '+esc(aqWhy)+'</div>'}</div>`);
 const c=$('catchCv'),x=c.getContext('2d');const len=s.look.shape==='bill'||s.look.shape==='sail'||s.look.shape==='sword'?300:330;
 const gr=x.createLinearGradient(0,0,0,200);gr.addColorStop(0,'#1b5b86');gr.addColorStop(1,'#0b2c48');x.fillStyle=gr;x.fillRect(0,0,460,200);
 drawFish(x,s,215,100,len,1,1,false);
 if(o.record){addMoney(10000);S.rep+=100;}
 let decided=false;
 const finish=(kind,auto)=>{if(decided)return;decided=true;F.pendCatch=null;
  if(kind==='keep'){S.cooler.push({id:s.id,w});msg('Into the cooler 🧊 ('+S.cooler.length+'/'+cap+')','#9fe7ff');SFX.plop();if(S.cooler.length>=cap)msg('Cooler full! Sell your catch at the 🐟 Fish Market','#ffd27d',3.5)}
  else if(kind==='aq'){S.aq.push({id:s.id,w});msg('Added to your aquarium 🐠','#9fe7ff')}
  else{S.rep+=rep;S.releases++;S.dex[s.id].rel++;if(kind==='photo'){addMoney(val);SFX.buy();msg('📸 Snap! +'+fmt(val)+' sponsor bonus · +'+rep+' ⭐','#9fe7ff')}else msg('Released! +'+rep+' ⭐ 🌊','#9fe7ff');splash(targetXY(4).x,targetXY(4).y,10)}
  checkAch();if(!auto)closeModal();F.st='idle';setAct();renderLureSel();updTop()};
 F.pendCatch=()=>finish(s.cr?'photo':keepOk?'keep':'rel',true);
 if(s.cr)$('cPhoto').onclick=()=>finish('photo');
 else{$('cKeep').onclick=()=>{if(keepOk)finish('keep')};$('cRel').onclick=()=>finish('rel')}
 $('cAq').onclick=()=>{if(aqOk)finish('aq')};
}

/* ================= drawing: fish, colors, sky ================= */
const SHAPE_H={deep:.58,normal:.34,long:.2,long2:.26,flat:.55,tuna:.38,shark:.26,bill:.27,sail:.27,sword:.24,mahi:.36,cat:.3,carp:.4,permit:.56,grouper:.42,lobe:.4};
function bodyPath(c,hx,H,sh){
 c.beginPath();
 if(sh==='mahi'){c.moveTo(hx,-H*.02);c.bezierCurveTo(hx*1.02,-H*.85,-hx*.3,-H*.55,-hx,-H*.1);c.lineTo(-hx,H*.1);c.bezierCurveTo(-hx*.3,H*.5,hx*.95,H*.62,hx,-H*.02)}
 else if(sh==='permit'){c.moveTo(hx,0);c.bezierCurveTo(hx*.75,-H*.75,-hx*.4,-H*.7,-hx,-H*.1);c.lineTo(-hx,H*.1);c.bezierCurveTo(-hx*.4,H*.7,hx*.75,H*.75,hx,0)}
 else{const pointy=['shark','long','bill','sail','sword','long2','tuna'].includes(sh);c.moveTo(hx,pointy?0:H*.04);
  c.bezierCurveTo(hx*(pointy?.5:.75),-H*.66,-hx*.45,-H*.64,-hx,-H*.12);c.lineTo(-hx,H*.12);c.bezierCurveTo(-hx*.45,H*.62,hx*(pointy?.5:.75),H*.6,hx,pointy?0:H*.04)}
 c.closePath();
}
function drawFish(c,s,x,y,L,dir=1,alpha=1,sil=false,rot=0){
 const lk=s.look,sh=lk.shape||'normal';const H=L*(SHAPE_H[sh]||.34),hx=L/2;
 c.save();c.translate(x,y);c.rotate(rot);c.scale(dir,1);c.globalAlpha=alpha;
 const dark=sil?'rgba(8,22,32,.6)':(lk.back||lk.body);const fin=sil?dark:(lk.fins||shade(lk.body,-.15));
 c.fillStyle=fin;c.strokeStyle=fin;
 // tail
 c.beginPath();
 if(sh==='shark'){c.moveTo(-hx+3,-H*.05);c.lineTo(-hx-L*.24,-H*.95);c.lineTo(-hx-L*.1,0);c.lineTo(-hx-L*.16,H*.55);c.lineTo(-hx+3,H*.08)}
 else if(lk.fork){c.moveTo(-hx+3,0);c.lineTo(-hx-L*.2,-H*.62);c.lineTo(-hx-L*.1,0);c.lineTo(-hx-L*.2,H*.62)}
 else if(sh==='lobe'){c.moveTo(-hx+3,0);c.lineTo(-hx-L*.16,-H*.45);c.lineTo(-hx-L*.24,0);c.lineTo(-hx-L*.16,H*.45)}
 else{c.moveTo(-hx+3,0);c.lineTo(-hx-L*.17,-H*.45);c.quadraticCurveTo(-hx-L*.13,0,-hx-L*.17,H*.45)}
 c.closePath();c.fill();
 // dorsal
 c.beginPath();
 if(sh==='sail'){c.moveTo(hx*.62,-H*.36);c.quadraticCurveTo(hx*.1,-H*2.6,-hx*.55,-H*.4);c.closePath();c.globalAlpha=alpha*.9;c.fill();c.globalAlpha=alpha}
 else if(sh==='shark'){c.moveTo(hx*.25,-H*.42);c.lineTo(-hx*.05,-H*1.15);c.lineTo(-hx*.25,-H*.4);c.fill()}
 else if(sh==='mahi'){c.moveTo(hx*.8,-H*.5);c.quadraticCurveTo(0,-H*.8,-hx*.92,-H*.16);c.lineTo(-hx*.8,-H*.1);c.closePath();c.fill()}
 else if(sh==='tuna'){c.moveTo(hx*.25,-H*.42);c.lineTo(hx*.05,-H*.85);c.lineTo(-hx*.1,-H*.42);c.fill();c.beginPath();for(let i=0;i<5;i++){const fx=-hx*.35-i*hx*.12;c.moveTo(fx,-H*.24+i*.02*H);c.lineTo(fx-L*.025,-H*.38);c.lineTo(fx-L*.05,-H*.2)}c.fill()}
 else if(sh==='bill'||sh==='sword'){c.moveTo(hx*.6,-H*.4);c.lineTo(hx*.45,-H*1.0);c.lineTo(hx*.25,-H*.4);c.fill()}
 else if(sh==='lobe'){c.ellipse(hx*.05,-H*.6,L*.07,H*.22,-.3,0,7);c.fill();c.beginPath();c.ellipse(-hx*.5,-H*.42,L*.05,H*.16,-.5,0,7);c.fill();c.beginPath();c.ellipse(-hx*.5,H*.42,L*.05,H*.16,.5,0,7);c.fill()}
 else if(sh==='flat'){c.moveTo(hx*.75,-H*.3);c.quadraticCurveTo(0,-H*.72,-hx*.85,-H*.2);c.lineTo(-hx*.8,-H*.08);c.closePath();c.fill();c.beginPath();c.moveTo(hx*.4,H*.3);c.quadraticCurveTo(0,H*.65,-hx*.85,H*.2);c.lineTo(-hx*.8,H*.08);c.closePath();c.fill()}
 else if(sh==='long'||sh==='long2'){c.moveTo(-hx*.45,-H*.4);c.lineTo(-hx*.62,-H*.85);c.lineTo(-hx*.82,-H*.3);c.fill()}
 else{c.moveTo(hx*.35,-H*.42);c.lineTo(hx*.05,-H*.78);c.lineTo(-hx*.25,-H*.8);c.lineTo(-hx*.6,-H*.3);c.fill()}
 // body
 bodyPath(c,hx,H,sh);
 if(sil){c.fillStyle=dark;c.fill()}
 else{const g=c.createLinearGradient(0,-H/2,0,H/2);g.addColorStop(0,lk.back||shade(lk.body,-.12));g.addColorStop(.45,lk.body);g.addColorStop(1,lk.belly);c.fillStyle=g;c.fill();
  c.save();bodyPath(c,hx,H,sh);c.clip();
  const pats=Array.isArray(lk.pat)?lk.pat:[lk.pat];const R=srand(hash(s.id));
  for(const p of pats){c.fillStyle=lk.pc||'rgba(0,0,0,.4)';
   if(p==='bars'){for(let i=0;i<7;i++){const bx=hx*.55-i*L*.13;c.fillRect(bx,-H,L*.045,H*1.3)}}
   else if(p==='spots'){const n=s.id==='coela'?14:30;for(let i=0;i<n;i++){const sx=-hx+R()*L*.9,sy=-H*.45+R()*H*.7,sr=Math.max(.8,H*(.035+R()*.04));c.beginPath();c.arc(sx,sy,sr,0,7);c.fill()}}
   else if(p==='stripe'){c.fillRect(-hx,-H*.04,L*.92,Math.max(1,H*.07))}
   else if(p==='stripes'){for(let i=0;i<4;i++)c.fillRect(-hx,-H*.3+i*H*.13,L,Math.max(.7,H*.03))}
   else if(p==='redstripe'){c.fillStyle='rgba(232,84,120,.55)';c.fillRect(-hx,-H*.09,L*.9,H*.17)}
   else if(p==='blotch'){for(let i=0;i<8;i++){c.beginPath();c.ellipse(hx*.5-i*L*.11,-H*.02+(i%2)*H*.04,L*.055,H*.11,0,0,7);c.fill()}}
   else if(p==='tailspot'){c.fillStyle='#111';c.beginPath();c.arc(-hx*.82,-H*.12,Math.max(1.5,H*.12),0,7);c.fill()}
   else if(p==='scales'){c.strokeStyle=lk.pc;c.lineWidth=Math.max(.5,L*.004);const st=Math.max(4,L*.05);for(let sx=-hx;sx<hx;sx+=st)for(let sy=-H*.6;sy<H*.6;sy+=st*.8){c.beginPath();c.arc(sx+((sy/st|0)%2)*st/2,sy,st*.5,-1.2,1.2);c.stroke()}}
  }
  c.restore();
  // outline
  c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=Math.max(.6,L*.006);bodyPath(c,hx,H,sh);c.stroke();
 }
 // bill
 if(sh==='bill'||sh==='sail'||sh==='sword'){c.strokeStyle=dark;c.lineCap='round';c.lineWidth=Math.max(1.2,H*(sh==='sword'?.1:.06));c.beginPath();c.moveTo(hx-2,-H*.04);c.lineTo(hx+L*(sh==='sword'?.36:.27),-H*.02);c.stroke()}
 if(sil){c.restore();return}
 // pectoral fin
 c.fillStyle=fin;c.beginPath();c.moveTo(hx*.5,H*.12);c.lineTo(hx*.2,H*.38);c.lineTo(hx*.15,H*.12);c.fill();
 // gill line
 c.strokeStyle='rgba(0,0,0,.28)';c.lineWidth=Math.max(.6,L*.006);c.beginPath();c.arc(hx*.75,0,H*.42,Math.PI*.62,Math.PI*1.38);c.stroke();
 if(lk.ear){c.fillStyle='#1d2430';c.beginPath();c.ellipse(hx*.52,-H*.05,L*.04,H*.1,0,0,7);c.fill()}
 if(lk.throat){c.strokeStyle='#e8402c';c.lineWidth=Math.max(1,H*.06);c.beginPath();c.moveTo(hx*.88,H*.2);c.lineTo(hx*.6,H*.3);c.stroke()}
 if(sh==='cat'){c.strokeStyle='#333';c.lineWidth=Math.max(.6,L*.006);for(const a of[-.4,.1,.5]){c.beginPath();c.moveTo(hx*.97,H*.05);c.quadraticCurveTo(hx*1.15,H*a,hx*1.1,H*(a+.3));c.stroke()}}
 // eye
 const er=Math.max(1.2,H*(sh==='deep'||sh==='permit'?.07:.1));const ex=sh==='flat'?hx*.7:hx*.78,ey=sh==='flat'?-H*.22:-H*.1;
 c.fillStyle=lk.glow?'#f4f1d0':'#f6f3e8';c.beginPath();c.arc(ex,ey,er,0,7);c.fill();c.fillStyle='#111';c.beginPath();c.arc(ex+er*.15,ey,er*.6,0,7);c.fill();
 if(sh==='flat'){c.fillStyle='#f6f3e8';c.beginPath();c.arc(ex-er*2.2,ey-er*.6,er,0,7);c.fill();c.fillStyle='#111';c.beginPath();c.arc(ex-er*2.1,ey-er*.6,er*.6,0,7);c.fill()}
 c.restore();
}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=v=>clamp(Math.round(amt<0?v*(1+amt):v+(255-v)*amt),0,255);return'#'+((1<<24)+(f(r)<<16)+(f(g)<<8)+f(b)).toString(16).slice(1)}
function mix(a,b,t){const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);const r=Math.round((A>>16)+((B>>16)-(A>>16))*t),g=Math.round((A>>8&255)+((B>>8&255)-(A>>8&255))*t),bb=Math.round((A&255)+((B&255)-(A&255))*t);return'#'+((1<<24)+(r<<16)+(g<<8)+bb).toString(16).slice(1)}

const SKY=[[0,'#0a1430','#1b2a52'],[4.5,'#0d1a3a','#253864'],[5.6,'#3a3f78','#f08a5d'],[7,'#5f9fe0','#f8c78a'],[9,'#3f8fe0','#b9dcf6'],[16,'#3f8fe0','#bfe0f8'],[18.2,'#4b5fb0','#f59a62'],[19.6,'#2a2c6a','#d0607a'],[21,'#0d1838','#26325e'],[24,'#0a1430','#1b2a52']];
function skyCols(h){for(let i=0;i<SKY.length-1;i++){const a=SKY[i],b=SKY[i+1];if(h>=a[0]&&h<=b[0]){const t=(h-a[0])/(b[0]-a[0]);return[mix(a[1],b[1],t),mix(a[2],b[2],t)]}}return[SKY[0][1],SKY[0][2]]}
function darkness(h){if(h>=7&&h<=18)return 0;if(h>=21||h<4.5)return .5;if(h<7)return .5*(7-h)/2.5;return .5*(h-18)/3}

/* ================= scene layout helpers (logical units) ================= */
function standXY(){const st=LOC[S.loc].stand;return{bank:[150,HZ+34],wade:[180,HZ+78],boat:[175,HZ+52],pier:[200,HZ-14],skiff:[170,HZ+50],bigboat:[220,HZ+30]}[st]}
function targetXY(d){const maxD=F.viewMax||60;const t=clamp(d/maxD,0,1.1);const x0=standXY()[0]+90;return{x:x0+t*(W-x0-40),y:HZ+12+(1-Math.min(t,1))*95}}
function fishXY(){const f=F.fight;const p=targetXY(f?f.dist:0);return{x:p.x+Math.sin(performance.now()/500)*12,y:p.y+26}}

function splash(x,y,n){for(let i=0;i<n;i++)parts.push({x,y,vx:rnd(-60,60),vy:rnd(-140,-40),t:rnd(.4,.8),c:'rgba(230,245,255,.9)'})}

function resetDecor(){decor=[];const pool=SPECIES.filter(s=>s.loc===S.loc&&s.r<=3);if(!pool.length)return;const n=W>1100?6:4;for(let i=0;i<n;i++){const s=pick(pool);decor.push({s,x:rnd(300,W),y:rnd(HZ+90,Math.max(HZ+100,H-30)),v:rnd(12,35),dir:Math.random()<.5?1:-1,L:rnd(26,60)})}}

/* Horizon scenery. Positions are given for a 960-wide scene and stretched to W (sx). */
function drawBackdrop(id,hz,t){
 const c=ctx,sx=W/960;
 if(id==='pond'){c.fillStyle='#2b4f2f';for(let x=-20;x<W+40;x+=38){c.beginPath();c.arc(x,hz,26+((x*7)%17),Math.PI,0);c.fill()}
  const bx=Math.round(W*.73);
  c.fillStyle='#9c2b23';c.fillRect(bx,hz-60,90,60);c.fillStyle='#6d1d18';c.beginPath();c.moveTo(bx-10,hz-60);c.lineTo(bx+45,hz-95);c.lineTo(bx+100,hz-60);c.fill();c.fillStyle='#eee';c.fillRect(bx+35,hz-36,22,36);c.strokeStyle='#eee';c.lineWidth=2;c.beginPath();c.moveTo(bx+35,hz-36);c.lineTo(bx+57,hz);c.moveTo(bx+57,hz-36);c.lineTo(bx+35,hz);c.stroke();
  c.fillStyle='#b0b6bc';c.fillRect(bx+105,hz-90,22,90);c.beginPath();c.arc(bx+116,hz-90,11,Math.PI,0);c.fill()}
 else if(id==='river'){c.fillStyle='#5b6f8c';c.beginPath();c.moveTo(0,hz);[[120,hz-130],[230,hz-60],[360,hz-160],[500,hz-70],[640,hz-140],[800,hz-50],[900,hz-120],[960,hz-80],[960,hz]].forEach(p=>c.lineTo(p[0]*sx,p[1]));c.fill();
  c.fillStyle='#eef4fa';[[120,130],[360,160],[640,140],[900,120]].forEach(([x,h])=>{x*=sx;c.beginPath();c.moveTo(x,hz-h);c.lineTo(x-24,hz-h+34);c.lineTo(x+22,hz-h+30);c.fill()});
  c.fillStyle='#1f3d2c';for(let x=0;x<W;x+=22){const h=30+((x*13)%25);c.beginPath();c.moveTo(x,hz);c.lineTo(x+11,hz-h);c.lineTo(x+22,hz);c.fill()}}
 else if(id==='lake'){c.fillStyle='#1c3628';for(let x=0;x<W;x+=14){const h=16+((x*17)%18);c.beginPath();c.moveTo(x,hz);c.lineTo(x+7,hz-h);c.lineTo(x+14,hz);c.fill()}}
 else if(id==='pier'){const lx=W-100;c.fillStyle='#d9d2c0';c.fillRect(lx,hz-70,16,70);c.fillStyle='#c0392b';c.fillRect(lx,hz-58,16,10);c.fillRect(lx,hz-34,16,10);c.fillStyle='#333';c.fillRect(lx-4,hz-80,24,10);c.fillStyle='rgba(255,240,180,.8)';c.fillRect(lx+2,hz-78,12,6)}
 else if(id==='flats'){c.fillStyle='#24502e';for(const[x,w]of[[60,120],[400,90],[720,160]]){const x0=x*sx;for(let i=0;i<w;i+=18){c.beginPath();c.arc(x0+i,hz-4,14+((i*7)%9),Math.PI,0);c.fill()}}}
 else if(id==='deep'){const dx=Math.round(W*.79);c.fillStyle='#3a4250';c.fillRect(dx,hz-14,90,10);c.fillRect(dx+30,hz-28,30,14);c.fillRect(dx+46,hz-40,4,12)}
 if(id==='off'||id==='deep'||id==='pier'){c.strokeStyle='rgba(30,30,30,.6)';c.lineWidth=1.5;const bx=(t*15)%W;for(const o of[0,40,90]){const x=(bx+o*3)%W,y=hz-90+o*.3+Math.sin(t*3+o)*4;c.beginPath();c.moveTo(x-7,y-3);c.quadraticCurveTo(x-3,y-6,x,y);c.quadraticCurveTo(x+3,y-6,x+7,y-3);c.stroke()}}
}
/* Where the angler stands (bank, waders, boats, pier) — anchored to the left edge. */
function drawStand(){
 const c=ctx,st=LOC[S.loc].stand,[ax,ay]=standXY();
 if(st==='bank'){c.fillStyle='#4f7a34';c.beginPath();c.moveTo(0,HZ+8);c.quadraticCurveTo(180,HZ+20,240,HZ+44);c.lineTo(280,H);c.lineTo(0,H);c.fill();c.fillStyle='#6b4a2a';c.beginPath();c.moveTo(0,HZ+40);c.quadraticCurveTo(200,HZ+48,252,HZ+90);c.lineTo(262,H);c.lineTo(0,H);c.fill();c.fillStyle='#4f7a34';c.fillRect(0,HZ+60,240,H)}
 if(st==='wade'){c.fillStyle='#6d7480';for(const[x,y,r]of[[40,HZ+40,40],[100,HZ+110,30],[20,HZ+160,55],[260,HZ+210,35]]){c.beginPath();c.ellipse(x,y,r,r*.55,0,0,7);c.fill()}}
 drawAngler(ax,ay,st);
 if(st==='wade'){c.strokeStyle='rgba(230,245,255,.6)';c.lineWidth=2;c.beginPath();c.ellipse(ax,ay-14,22,5,0,0,7);c.stroke();c.strokeStyle='rgba(230,245,255,.35)';c.beginPath();c.ellipse(ax,ay-14,32,8,0,0,7);c.stroke()}
 if(st==='boat'){c.fillStyle='#3f5a3a';c.beginPath();c.moveTo(70,ay-6);c.lineTo(280,ay-6);c.lineTo(262,ay+22);c.lineTo(90,ay+22);c.fill();c.fillStyle='#2b3f28';c.fillRect(70,ay-10,210,6);c.fillStyle='#222';c.fillRect(64,ay-26,14,34)}
 if(st==='skiff'){c.fillStyle='#f2f2ee';c.beginPath();c.moveTo(60,ay-6);c.lineTo(300,ay-6);c.quadraticCurveTo(310,ay+8,290,ay+20);c.lineTo(80,ay+20);c.fill();c.fillStyle='#2a8ab8';c.fillRect(64,ay+6,230,4);c.strokeStyle='#bbb';c.lineWidth=3;c.beginPath();c.moveTo(85,ay-6);c.lineTo(85,ay-50);c.lineTo(115,ay-50);c.lineTo(115,ay-6);c.stroke()}
 if(st==='pier'){c.fillStyle='#5a4128';for(const x of[30,110,190,260]){c.fillRect(x,ay,12,H-ay)}c.fillStyle='#8a6a44';c.fillRect(0,ay,290,12);c.fillStyle='#6b5034';c.fillRect(0,ay-26,290,4)}
 if(st==='bigboat'){c.fillStyle='#f4f6f8';c.beginPath();c.moveTo(0,ay-4);c.lineTo(300,ay-4);c.lineTo(290,ay+70);c.lineTo(0,ay+70);c.fill();c.fillStyle='#1e4f8c';c.fillRect(0,ay+30,295,8);c.fillStyle='#dfe4ea';c.fillRect(0,ay-90,120,86);c.fillStyle='#2b3a4a';c.fillRect(10,ay-80,100,24);c.fillStyle='#bcc5ce';c.fillRect(20,ay-120,4,30);c.fillRect(100,ay-120,4,30)}
}
let tipPos={x:0,y:0};
/* Our kid angler: bucket hat, shirt + pants in the outfit colors; waders when wading, life jacket on boats. */
function drawAngler(x,y,st){
 const c=ctx,f=F.fight,o=outfit(),boat=st==='boat'||st==='skiff'||st==='bigboat';
 // legs
 const lh=st==='wade'?20:34;c.fillStyle=st==='wade'?'#3c5a3a':o.pants;c.fillRect(x-9,y-34,7,lh);c.fillRect(x+2,y-34,7,lh);
 if(st!=='wade'){c.fillStyle='#3b2a1e';c.fillRect(x-10,y-3,9,4);c.fillRect(x+1,y-3,10,4)}
 // shirt
 c.fillStyle=o.shirt;c.fillRect(x-11,y-62,22,30);
 if(S.outfit==='flannel'){c.fillStyle='rgba(0,0,0,.2)';for(let i=0;i<3;i++)c.fillRect(x-11,y-58+i*9,22,3);for(let i=0;i<3;i++)c.fillRect(x-8+i*8,y-62,2,30)}
 else{c.fillStyle='rgba(0,0,0,.13)';c.fillRect(x+4,y-62,7,30)}
 if(st==='wade'){c.fillStyle='#3c5a3a';c.fillRect(x-11,y-44,22,12);c.fillRect(x-9,y-62,3,19);c.fillRect(x+6,y-62,3,19)}
 if(boat){c.fillStyle='#ff8f1a';c.fillRect(x-12,y-61,8,25);c.fillRect(x+4,y-61,8,25);c.fillStyle='#333';c.fillRect(x-12,y-50,24,2);c.fillRect(x-12,y-42,24,2)}
 // arm reaching to the rod
 c.strokeStyle=o.shirt;c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(x+5,y-57);c.lineTo(x+10,y-49);c.stroke();
 // head + face
 c.fillStyle='#f1c27d';c.beginPath();c.arc(x,y-72,9,0,7);c.fill();
 c.fillStyle='#2a1a10';c.fillRect(x+4,y-74,2,2);
 // bucket hat
 c.fillStyle=o.hat;c.beginPath();c.moveTo(x-8,y-77);c.lineTo(x-6,y-87);c.lineTo(x+6,y-87);c.lineTo(x+8,y-77);c.closePath();c.fill();
 c.beginPath();c.ellipse(x,y-77,14,3.3,0,0,7);c.fill();c.fillStyle='rgba(0,0,0,.25)';c.fillRect(x-7,y-81,14,2);
 // rod
 const hx=x+10,hy=y-48;
 let tension=f?clamp(f.T/gear('line').test,0,1.2):0;if(F.st==='charge')tension=-F.power*.4;
 const base=-1.0;const len=st==='bigboat'?110:st==='wade'&&S.gear.rod==='r4'?130:115;
 const bend=tension*.9;const ang=base+bend;
 const tx=hx+Math.cos(ang)*len,ty=hy+Math.sin(ang)*len;
 const cx=hx+Math.cos(base)*len*.6,cy=hy+Math.sin(base)*len*.6;
 c.strokeStyle='#2a2a2a';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(hx-12,hy+12);c.lineTo(hx,hy);c.stroke();
 c.strokeStyle=S.gear.rod==='r1'?'#c8a165':'#1d1d1d';c.lineWidth=2.4;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(cx,cy,tx,ty);c.stroke();
 c.fillStyle='#888';c.fillRect(hx-4,hy+2,8,6);
 c.fillStyle='#f1c27d';c.beginPath();c.arc(hx,hy,3.5,0,7);c.fill();
 tipPos={x:tx,y:ty};
}

function draw(t){
 const c=ctx,h=hour(),[s1,s2]=skyCols(h),loc=LOC[S.loc],L=fishL;
 c.setTransform(L.dpr*L.k,0,0,L.dpr*L.k,0,0);
 let g=c.createLinearGradient(0,0,0,HZ);g.addColorStop(0,s1);g.addColorStop(1,s2);c.fillStyle=g;c.fillRect(0,0,W,HZ);
 // sun / moon / stars
 if(h>5&&h<20){const p=(h-5)/15;const sx=80+p*(W-160),sy=HZ-Math.sin(p*Math.PI)*160;c.fillStyle=h<7||h>18?'#ffb36b':'#fff3b0';c.beginPath();c.arc(sx,sy,20,0,7);c.fill()}
 else{const p=((h+4)%24)/9;const mx=80+p*(W-160),my=HZ-Math.sin(clamp(p,0,1)*Math.PI)*150;c.fillStyle='#eef2ff';c.beginPath();c.arc(mx,my,14,0,7);c.fill();c.fillStyle='rgba(255,255,255,.8)';const n=Math.round(40*W/960);for(let i=0;i<n;i++){const R=srand(i+1);c.fillRect(R()*W,R()*HZ*.8,1.5,1.5)}}
 if(S.weather!=='sun'){c.fillStyle=S.weather==='rain'?'rgba(90,100,115,.85)':'rgba(235,240,245,.8)';const n=Math.ceil((W+200)/190);for(let i=0;i<n;i++){const x=((i*190+t*6)%(n*190))-100,y=HZ-170+(i%3)*28;c.beginPath();c.ellipse(x,y,60,16,0,0,7);c.ellipse(x+40,y-10,40,16,0,0,7);c.ellipse(x-40,y+4,36,12,0,0,7);c.fill()}if(S.weather==='rain'){c.fillStyle='rgba(60,70,90,.25)';c.fillRect(0,0,W,HZ)}}
 drawBackdrop(loc.id,HZ,t);
 // water
 g=c.createLinearGradient(0,HZ,0,H);g.addColorStop(0,loc.water[0]);g.addColorStop(1,loc.water[1]);c.fillStyle=g;c.fillRect(0,HZ,W,H-HZ);
 if(loc.id==='flats'){c.fillStyle='rgba(240,225,170,.18)';c.fillRect(0,H-90,W,90)}
 c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1.4;const wv=S.weather==='wind'?2:1;
 for(let i=0;i<14;i++){const y=HZ+8+i*i*1.5;const off=(t*(10+i*3)*wv)%80;c.beginPath();for(let x=-80+off;x<W;x+=80){c.moveTo(x,y);c.quadraticCurveTo(x+10,y-2*wv,x+20,y)}c.stroke()}
 // decor fish
 for(const d of decor){d.x+=d.v*d.dir*(1/60);if(d.x<280&&d.dir<0||d.x>W+60&&d.dir>0){d.dir*=-1}drawFish(c,d.s,d.x,d.y,d.L,d.dir,.55,true)}
 drawStand();
 // line + lure/fish
 if(F.st==='cast'){const p=clamp(F.castT/.6,0,1);const tg=targetXY(F.castDist);const x=tipPos.x+(tg.x-tipPos.x)*p,y=tipPos.y+(tg.y-tipPos.y)*p-Math.sin(p*Math.PI)*120;c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1;c.beginPath();c.moveTo(tipPos.x,tipPos.y);c.lineTo(x,y);c.stroke();c.fillStyle='#e53935';c.beginPath();c.arc(x,y,4,0,7);c.fill()}
 if(F.st==='wait'){const tg=targetXY(F.castDist);const bait=LURE[F.lure].bait&&['pond','river','lake','pier'].includes(S.loc);
  let dy=Math.sin(t*3)*1.5;if(F.nibT>0)dy+=5;if(F.bite)dy+=13;
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1;c.beginPath();c.moveTo(tipPos.x,tipPos.y);c.quadraticCurveTo((tipPos.x+tg.x)/2,(tipPos.y+tg.y)/2+30,tg.x,tg.y+dy*.3);c.stroke();
  if(bait){c.fillStyle=F.bite?'rgba(229,57,53,.35)':'#e53935';c.beginPath();c.arc(tg.x,tg.y+dy,6,Math.PI,0);c.fill();c.fillStyle=F.bite?'rgba(255,255,255,.35)':'#fff';c.beginPath();c.arc(tg.x,tg.y+dy,6,0,Math.PI);c.fill()}
  else{c.strokeStyle='rgba(255,255,255,.5)';c.beginPath();c.ellipse(tg.x,tg.y+2,8+Math.sin(t*4)*2,2.5,0,0,7);c.stroke()}
  if(F.nibT>0||F.bite){c.strokeStyle='rgba(255,255,255,.7)';c.beginPath();c.ellipse(tg.x,tg.y+4,14+(t*40%10),4,0,0,7);c.stroke()}
  if(F.bite){c.fillStyle='#ffeb3b';c.font='bold 54px system-ui';c.textAlign='center';c.fillText('!',tg.x,tg.y-24)}}
 if(F.st==='fight'&&F.fight){const f=F.fight;const fp=fishXY();
  let fx=fp.x,fy=fp.y,rot=0,sil=true,al=.75;const fl=clamp(28+Math.pow(f.w,.42)*12,30,230);
  if(f.phase==='jump'){const p=clamp(f.jumpP,0,1);fy=targetXY(f.dist).y-Math.sin(p*Math.PI)*clamp(60+fl*.3,60,140);rot=(p-.5)*-1.2;sil=false;al=1}
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1.2;c.beginPath();c.moveTo(tipPos.x,tipPos.y);c.lineTo(fx-fl/2,fy);c.stroke();
  drawFish(c,f.s,fx,fy,fl,-1,al,sil,rot);
  if(f.slip&&Math.random()<.4)parts.push({x:fx+rnd(-10,10),y:targetXY(f.dist).y,vx:rnd(-20,20),vy:-30,t:.3,c:'rgba(230,245,255,.8)'})}
 // particles
 const dt=1/60;parts=parts.filter(p=>(p.t-=dt)>0);for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;c.fillStyle=p.c;c.fillRect(p.x,p.y,3,3)}
 // rain
 if(S.weather==='rain'){c.strokeStyle='rgba(200,215,235,.45)';c.lineWidth=1;c.beginPath();const n=Math.min(260,Math.round(90*W*H/(960*480)));for(let i=0;i<n;i++){const x=(i*97+t*300)%W,y=(i*53+t*600)%H;c.moveTo(x,y);c.lineTo(x-4,y+12)}c.stroke()}
 // night
 const dk=darkness(h);if(dk>0){c.fillStyle='rgba(5,10,35,'+dk+')';c.fillRect(0,0,W,H)}
 if(dk>.2&&(F.st==='wait')){const tg=targetXY(F.castDist);c.fillStyle='rgba(120,255,140,.9)';c.beginPath();c.arc(tg.x,tg.y-4,3,0,7);c.fill()}
 // HUD is drawn in CSS pixels
 c.setTransform(L.dpr,0,0,L.dpr,0,0);
 drawHUD(t);
}

/* ================= canvas HUD (CSS px) ================= */
function bar(x,y,w,h,frac,col,bg='rgba(0,0,0,.45)'){ctx.fillStyle=bg;ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*clamp(frac,0,1),h)}
function fishFont(size,bold){return(bold?'bold ':'')+Math.round(size)+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'}
function fishFit(s,maxW){if(!maxW||ctx.measureText(s).width<=maxW)return s;const a=Array.from(s);while(a.length>1&&ctx.measureText(a.join('')+'…').width>maxW)a.pop();return a.join('')+'…'}
function fishWrap(s,maxW){const words=String(s).split(' '),out=[];let line='';for(const w of words){const tryL=line?line+' '+w:w;if(line&&ctx.measureText(tryL).width>maxW){out.push(line);line=w}else line=tryL}if(line)out.push(line);return out}
function txt(s,x,y,size=15,col='#fff',align='left',bold=true,maxW=0){ctx.font=fishFont(size,bold);ctx.textAlign=align;s=fishFit(s,maxW);ctx.save();ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=4;ctx.shadowOffsetY=1;ctx.fillStyle=col;ctx.fillText(s,x,y);ctx.fillText(s,x,y);ctx.restore();return ctx.measureText(s).width}
function fishBox(x,y,w,h,fill,r=12){const c=ctx;c.fillStyle=fill;c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}c.fill()}
const FISH_PERIOD={dawn:'Dawn 🌅',day:'Daytime',dusk:'Dusk 🌇',night:'Night 🌙'};
function fishMMSS(sec){sec=Math.max(0,Math.floor(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function fishHotList(){if(!F.spot||!F.spot.mods)return[];return Object.entries(F.spot.mods).filter(([id,m])=>SP[id]&&m>1).sort((a,b)=>b[1]-a[1]).map(([id])=>SP[id].n)}
function drawHUD(t){
 const c=ctx,L=fishL,u=L.u,vw=L.vw,pad=10,loc=LOC[S.loc];
 const fighting=F.st==='fight'&&F.fight;
 const pw=L.stack?Math.min(vw-2*pad,480):Math.min(Math.round(340*u),Math.round(vw*.46));
 const px=vw-pad-pw;
 // ---- info block: spot, island, weather, hot fish, Lucky, cooler (left, beside the Leave button)
 const ix=L.leaveR+10,iy=L.top;const iMax=(L.stack?vw-pad:px-12)-ix-20;
 let infoBottom=L.leaveB;
 if(iMax>=140){
  const name=F.spot?F.spot.ic+' '+F.spot.name:loc.icon+' '+loc.name,full=S.cooler&&S.cooler.length>=coolerCap();let lines;
  if(L.short){ // short landscape screens: two compact lines so the angler stays visible
   lines=[[name+'  ·  '+WX[S.weather].ic+' '+FISH_PERIOD[period()],17,'#fff',true]];
   const st=[];if(S.lucky>0)st.push('🍀 Lucky '+fishMMSS(S.lucky));if(full)st.push('🧊 Cooler full!');
   if(st.length)lines.push([st.join('  ·  '),14,full?'#ffb0b0':'#a8ff9a',true]);
  }else{
   lines=[[name,19*u,'#fff',true],[(F.spot?loc.icon+' '+loc.name+' · ':'')+WX[S.weather].ic+' '+WX[S.weather].n+' · '+FISH_PERIOD[period()],14*u,'#cfe6f5',false]];
   const hot=fishHotList();if(hot.length)lines.push(['🔥 Hot spot for: '+hot.join(', '),14*u,'#ffe2a6',false]);
   if(S.lucky>0)lines.push(['🍀 Lucky! '+fishMMSS(S.lucky)+' · rare fish bite 2×',15*u,'#a8ff9a',true]);
   if(full)lines.push(['🧊 Cooler full — sell at the 🐟 Fish Market',14*u,'#ff9e9e',true]);
  }
  let mw=0;for(const l of lines){c.font=fishFont(l[1],l[3]);mw=Math.max(mw,Math.min(iMax,c.measureText(l[0]).width))}
  const lh=l=>l[1]*1.42;const bh=lines.reduce((a,l)=>a+lh(l),0)+12;
  fishBox(ix,iy,mw+20,bh,'rgba(4,18,32,.5)');
  let y=iy+6;for(const l of lines){y+=lh(l);txt(l[0],ix+10,y-l[1]*.36,l[1],l[2],'left',l[3],iMax)}
  infoBottom=Math.max(infoBottom,iy+bh);
 }
 // ---- right column (stacked under the info block on portrait screens)
 let ry=L.stack?infoBottom+8:L.top;
 if(S.tour){const left=Math.max(0,S.tour.end-Date.now())/1000;const tw=S.tour.bag.reduce((a,b)=>a+b,0);const th=56*u;
  fishBox(px,ry,pw,th,'rgba(60,20,90,.75)');txt('🏆 '+S.tour.name,px+10*u,ry+22*u,15*u,'#ffd84a','left',true,pw-20*u);
  txt('⏱ '+fishMMSS(left)+'   Bag: '+S.tour.bag.length+'/'+S.tour.n+' · '+lbOz(tw),px+10*u,ry+45*u,14*u,'#fff','left',false,pw-20*u);ry+=th+8}
 if(S.extras.finder&&(F.st==='idle'||F.st==='wait'||F.st==='charge')){const{list,sum}=biteWeights();const top=list.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const fw=L.stack?pw:Math.min(pw,250*u),fx=vw-pad-fw,rh=20*u;fishBox(fx,ry,fw,(30+top.length*20)*u+6,'rgba(0,26,14,.72)');
  txt('📡 Biting on your bait:',fx+10*u,ry+21*u,14*u,'#7dffb0','left',true,fw-20*u);
  top.forEach(([s,w],i)=>txt((S.dex[s.id]?s.n:'???')+' '+'●'.repeat(clamp(Math.round(w/sum*5),1,5)),fx+10*u,ry+(42+i*20)*u,14*u,'#c9ffe0','left',false,fw-20*u));ry+=(30+top.length*20)*u+6}
 if(fighting){const f=F.fight,Lt=gear('line').test,D=dragLb();
  const x=px+12*u,w=pw-24*u,y=ry+8*u;fishBox(px,ry,pw,142*u,'rgba(0,15,30,.74)');
  txt('🐟 '+(S.dex[f.s.id]?f.s.n:'Mystery fish')+'  ·  '+(f.w>=40?'HEAVY!':f.w>=10?'Big one!':'Feisty'),x,y+16*u,15*u,'#ffd84a','left',true,w);
  const tf=f.T/Lt,pk=f.peak/Lt;const col=tf>.85?'#ff5252':tf>.6?'#ffb74d':'#4cd187';
  bar(x,y+24*u,w,16*u,tf,col);c.fillStyle='rgba(255,255,255,.35)';c.fillRect(x+w*clamp(pk,0,1)-1,y+24*u,2,16*u);
  c.fillStyle='#ffeb3b';c.fillRect(x+w*clamp(D/Lt,0,1)-2,y+20*u,4,24*u);
  txt('Tension '+f.T.toFixed(1)+' lb  (drag '+D.toFixed(1)+' · breaks at '+Lt+')',x,y+58*u,14*u,'#e8f4ff','left',false,w);
  const lw=112*u;txt('🐟 Fish energy',x,y+80*u,14*u,'#ffccbc','left',false,lw);bar(x+lw,y+69*u,w-lw,12*u,f.stam/100,'#ff8a65');
  const cap=lineCap();txt('🧵 Line out',x,y+102*u,14*u,'#e8f4ff','left',false,lw);bar(x+lw,y+91*u,w-lw,12*u,f.dist/cap,f.dist/cap>.8?'#ff5252':'#64b5f6');
  txt(Math.round(Math.max(0,f.dist))+' / '+cap+' yd',x,y+124*u,14*u,'#e8f4ff','left',false);
  let hint='';if(f.phase==='jump')hint='JUMP — let go!';else if(f.slackT>.5)hint='SLACK! Reel!';else if(f.slip&&F.slipT>3)hint='Drag too loose? ⬆';else if(f.slip)hint='Drag screaming! 🔊';else if(f.stam<=0)hint='It’s tired — reel it in!';else if(f.phase==='charge')hint='Coming at you — REEL!';
  if(hint)txt(hint,x+w,y+124*u,15*u,f.phase==='jump'||f.slackT>.5?'#ffeb3b':'#c9ffe0','right',true,w*.6);ry+=142*u}
 // ---- bottom prompt (just above the controls bar)
 const touch=typeof isTouch!=='undefined'&&isTouch;const cx=vw/2,by=L.ctlY-16,bw=vw-24;
 if(F.st==='idle')txt(touch?'Hold the button to cast':'Hold SPACE or the button to cast  ·  Esc = leave',cx,by,16*u,'#fff','center',true,bw);
 if(F.st==='charge'){const w=Math.min(320*u,vw-40),x=cx-w/2,y=by-22*u;bar(x,y,w,18*u,F.power,F.power>.85?'#ff7043':'#4cd187');txt('Cast power '+Math.round(F.power*100)+'%  ·  '+Math.round(8+F.power*LOC[S.loc].cast)+' yd',cx,y-8,16*u,'#fff','center',true,bw)}
 if(F.st==='wait')txt(F.bite?'SET THE HOOK!':F.hint&&F.t>6?'Nothing’s biting… try a different bait or lure!':'Waiting for a bite… don’t pull on nibbles!',cx,by,(F.bite?28:16)*u,F.bite?'#ffeb3b':'#fff','center',true,bw);
 if(fighting)txt(F.reeling?'Reeling…':(touch?'Hold the button to reel':'Hold SPACE / mouse to reel'),cx,by,16*u,'#fff','center',true,bw);
 // ---- messages (wrapped, centered above the horizon)
 // during a fight on wide layouts the fight panel sits on the right: keep messages in the free space left of it
 const side=fighting&&!L.stack,mx1=side?px-12:vw-pad,mcx=(pad+mx1)/2;
 const mw=Math.min(mx1-pad-8,780*u),shown=L.short?msgs.slice(-2):msgs,bigS=L.short?30:40;
 const msz=m=>(m.big?bigS:20)*u;let mh=0;for(const m of shown){const sz=msz(m);c.font=fishFont(sz,true);mh+=fishWrap(m.text,mw).length*sz*1.25+sz*.3}
 // below the HUD panels, but never down into the prompt / controls bar (y is the text baseline, so start one line down)
 const under=(side?infoBottom:Math.max(infoBottom,ry))+22*u;let my=Math.min(L.stack?under:Math.max(L.top+40*u,L.hzc-70*u,under),L.ctlY-44*u-mh);
 for(const m of shown){const a=clamp(m.t/.5,0,1),sz=msz(m);c.font=fishFont(sz,true);c.globalAlpha=a;my+=sz*.85;
  for(const line of fishWrap(m.text,mw)){txt(line,mcx,my,sz,m.color,'center');my+=sz*1.25}my-=sz*.85;c.globalAlpha=1;my+=sz*.3}
}

/* ================= input ================= */
function fishActive(){return typeof APP!=='undefined'&&APP.mode==='fish'}
function press(){ac();
 if(F.st==='idle')beginCast();
 else if(F.st==='wait'){if(F.bite)hookSet();else{msg(F.nibT>0?'Too early! That was just a nibble — you spooked it.':'Nothing there yet — wait for the bobber to go under!','#ffd27d',2.2);F.biteAt+=2;F.nibT=0}}
 else if(F.st==='fight')F.reeling=true;
 setAct();
}
function release(){
 if(F.st==='charge')releaseCast();
 F.reeling=false;setAct();
}
const act=$('actBtn');
act.addEventListener('pointerdown',e=>{e.preventDefault();act.setPointerCapture&&act.setPointerCapture(e.pointerId);press()});
act.addEventListener('pointerup',e=>{e.preventDefault();release()});
act.addEventListener('pointercancel',release);
act.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);press()});
cv.addEventListener('pointerup',e=>{e.preventDefault();release()});
cv.addEventListener('pointercancel',release);
cv.addEventListener('contextmenu',e=>e.preventDefault());
// capture phase: we must see whether a pop-up was open BEFORE another handler closes it with Esc
addEventListener('keydown',e=>{if(!fishActive()||!$('modal').classList.contains('hidden'))return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)press()}
 else if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();if(e.repeat&&!fishKeysDown.has(e.code))return; // a key still held from walking must not change the drag
  if(!e.repeat)fishKeysDown.add(e.code);S.drag=clamp(S.drag+(e.code==='ArrowUp'?5:-5),5,100);$('drag').value=S.drag;updDrag()}
 else if(e.key==='Enter'){e.preventDefault()}
 else if(e.key==='Escape'){e.preventDefault();if(F.st==='fight')msg('You can’t leave — you have a fish on!','#ffb3b3');else exitFishing()}},true);
const fishKeysDown=new Set();
addEventListener('keyup',e=>{fishKeysDown.delete(e.code);if(e.code==='Space'&&fishActive()){e.preventDefault();release()}});
addEventListener('blur',()=>{F.reeling=false;if(F.st==='charge')releaseCast()});
function setAct(){const b=act;b.classList.remove('hook','reel');
 if(F.st==='idle'){b.textContent='🎣 HOLD TO CAST'}else if(F.st==='charge'){b.textContent='🎯 Let go to cast!'}else if(F.st==='cast'){b.textContent='…'}
 else if(F.st==='wait'){b.textContent=F.bite?'‼️ SET THE HOOK! ‼️':'⏳ Wait for the bite…';if(F.bite)b.classList.add('hook')}
 else if(F.st==='fight'){b.textContent=F.reeling?'🌀 REELING…':'🎣 HOLD TO REEL';b.classList.add('reel')}else b.textContent='🎉 Nice catch!';
 $('leaveBtn').classList.toggle('busy',F.st==='fight')}

/* ================= controls bar ================= */
function updDrag(){const L=gear('line').test,r=gear('reel');const d=dragLb();$('dragTxt').innerHTML=S.drag+'% · <b>'+d.toFixed(1)+' lb</b>'+(S.drag/100*L>r.drag?' <small>(reel max)</small>':'')}
$('drag').addEventListener('input',e=>{S.drag=+e.target.value;updDrag()});
$('leader').addEventListener('change',e=>{S.leader=e.target.checked});
$('digBtn').addEventListener('click',e=>{e.currentTarget.blur();const now=Date.now();if(now<S.digT){msg('Your arms are tired… try again in '+Math.ceil((S.digT-now)/1000)+'s','#ffd27d');return}S.digT=now+30000;S.lures.worm=(S.lures.worm||0)+6;msg('+6 nightcrawlers 🪱','#c9ffe0');renderLureSel()});
function renderLureSel(){const sel=$('lureSel');const own=LURES.filter(l=>(S.lures[l.id]||0)>0||l.id===S.lure);
 if(!lureAvail(S.lure)){const alt=LURES.find(l=>(S.lures[l.id]||0)>0);if(alt&&F.st!=='fight'&&F.st!=='wait')S.lure=alt.id}
 sel.innerHTML=own.map(l=>`<option value="${l.id}" ${l.id===S.lure?'selected':''}>${l.ic} ${l.name} ×${S.lures[l.id]||0}${l.bait?'':' (lure)'}</option>`).join('');
 sel.disabled=F.st==='fight'||F.st==='wait';
 $('digBtn').classList.toggle('hidden',!['pond','river','lake'].includes(S.loc));
 $('leaderWrap').classList.toggle('hidden',!S.extras.leader);$('leader').checked=!!S.leader;
 const r=gear('rod'),e=gear('reel'),l=gear('line');$('gearLine').innerHTML=`🎣 ${r.name} · 🌀 ${e.name} (max drag ${e.drag} lb) · 🧵 ${l.name} · ${lineCap()} yd on the spool`;
 $('drag').value=S.drag;updDrag();
}
$('lureSel').addEventListener('change',e=>{S.lure=e.target.value;e.target.blur()});
let tipI=0;function rotateTip(){$('tip').innerHTML='💡 '+TIPS[tipI%TIPS.length];tipI++}
setInterval(rotateTip,12000);

/* ================= full-screen layout ================= */
function fishResize(){
 const L=fishL,vw=Math.max(240,window.innerWidth||960),vh=Math.max(240,window.innerHeight||540);
 L.vw=vw;L.vh=vh;L.dpr=Math.min(window.devicePixelRatio||1,2.5);
 L.u=clamp(Math.min(vw,vh)/600,1,1.35);
 L.stack=vw<820&&vh>vw*.9;L.short=!L.stack&&vh<560;
 const lb=$('leaveBtn');lb.textContent=vw<600?'🚶 Leave':'🚶 Leave spot';
 const lr=lb.getBoundingClientRect();
 L.top=lr.height?lr.top:64;L.leaveR=lr.height?lr.right:170;L.leaveB=lr.height?lr.bottom:L.top+46;
 const cr=$('fishCtl').getBoundingClientRect();L.ctlY=cr.height?cr.top:vh;
 // the action (angler, line, fish, jumps) needs ~300 logical units around the horizon:
 // fit that between the top HUD panels and the controls bar
 const bandTop=L.stack?Math.max(L.leaveB,L.top+96*L.u)+8+92*L.u:L.short?Math.max(L.leaveB,L.top+56):L.top;
 const bandH=Math.max(140,L.ctlY-bandTop);
 L.k=Math.min(bandH/300,vw/560,vh/540);
 W=vw/L.k;H=vh/L.k;
 L.hzc=bandTop+bandH*.46;HZ=L.hzc/L.k;
 const pw=Math.round(vw*L.dpr),ph=Math.round(vh*L.dpr);if(cv.width!==pw)cv.width=pw;if(cv.height!==ph)cv.height=ph;
 for(const d of decor){if(d.y<HZ+90||d.y>H-30)d.y=rnd(HZ+90,Math.max(HZ+100,H-30));if(d.x>W+60)d.x=rnd(300,W)}
}
function fishInit(){
 for(const[id,d]of[['dragDn',-5],['dragUp',5]]){const b=$(id);if(!b)continue;b.addEventListener('click',e=>{e.preventDefault();S.drag=clamp(S.drag+d,5,100);$('drag').value=S.drag;updDrag();b.blur()})}
 const re=()=>{if(fishActive())fishResize()};
 addEventListener('resize',re);addEventListener('orientationchange',()=>setTimeout(re,250));
 if(window.ResizeObserver)new ResizeObserver(re).observe($('fishCtl'));
 const lb=$('leaveBtn');lb.title='Walk away from this spot (Esc)';
 lb.addEventListener('click',e=>{e.preventDefault();lb.blur();exitFishing()});
 // show the spot description each time the fishing view opens
 const fv=$('fishView');if(window.MutationObserver)new MutationObserver(()=>{const vis=!fv.classList.contains('hidden');if(vis&&!fishWasVis)fishEntered=true;fishWasVis=vis}).observe(fv,{attributes:true,attributeFilter:['class']});
 fishWasVis=!fv.classList.contains('hidden');
 $('digBtn').innerHTML='🪱 <span>Dig worms</span>';$('digBtn').title='Dig 6 free nightcrawlers (every 30 s)';
 rotateTip();renderLureSel();setAct();
}
let fishWasVis=false;

/* ================= per-frame fishing update (called by main loop while APP.mode==='fish') ================= */
let fishEntered=true;
function fishUpdate(dt){
 const now=performance.now();
 if(fishEntered){fishEntered=false;if(F.spot&&F.spot.d)msg(F.spot.d,'#cfe6f5',4.5)} // just walked up to this spot
 // catch pop-up closed without a choice (or replaced by another pop-up) → default choice
 if(F.st==='result'&&F.pendCatch&&($('modal').classList.contains('hidden')||!$('catchBtns')))F.pendCatch();
 // any pop-up (help, weigh-in, panels) pauses the line so a fish can't be lost while you can't reel
 if(!$('modal').classList.contains('hidden')&&['charge','cast','wait','fight'].includes(F.st)){F.reeling=false;msgs=msgs.filter(m=>(m.t-=dt)>0);return}
 if(F.st==='charge'){F.power+=F.pdir*dt*.9;if(F.power>=1){F.power=1;F.pdir=-1}if(F.power<=0){F.power=0;F.pdir=1}}
 else if(F.st==='cast'){F.castT+=dt;if(F.castT>=.6)startWait()}
 else if(F.st==='wait'){F.t+=dt;
  if(!F.bite){if(F.nibT>0)F.nibT-=dt;if(F.t>=F.nibAt&&F.t<F.biteAt-.6){F.nibT=.22;F.nibAt=F.t+rnd(.7,2.2);SFX.nib()}
   if(F.t>=F.biteAt){F.bite=true;F.biteEnd=F.t+gear('rod').win/1000*(gear('rod').fly&&F.lure==='fly'?1.6:1);SFX.bite();setAct()}}
  else if(F.t>F.biteEnd)missBite()}
 else if(F.st==='fight'&&F.fight)updFight(dt);
 msgs=msgs.filter(m=>(m.t-=dt)>0);
}
