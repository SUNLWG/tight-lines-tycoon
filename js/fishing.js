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
  if(typeof Events!=='undefined')w*=Events.biteMul(s); // feeding frenzy hook (events.js): favors bigger/rarer fish a bit
  sumAll+=w;
  const likes=s.lures.includes(lure);w*=likes?((LURE[lure]&&LURE[lure].boost&&LURE[lure].boost[s.id])||1):.05; // some lures pick out certain fish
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
 {const td=tide();if(td)wait/=td.m;} /* 🌊 moving tide = faster bites, slack tide = slower */
 if(S.tour)wait*=.75;
 if(S.lucky>0)wait*=.7;
 if(typeof Pets!=='undefined')wait*=Pets.biteMult(); // PETS hook: pelican spots fish (bites 15% sooner)
 if(typeof Events!=='undefined')wait*=Events.waitMul(); // feeding frenzy hook (events.js): bites ~2x faster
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
 else{F.slipT=Math.max(0,F.slipT-dt);f.skip=reeling&&f.w<1&&f.P0<.5*D; // a little panfish that can't pull drag: skip it in like a real angler
 if(reeling){f.dist-=reel.spd*dt*(f.phase==='run'?.55:1)*(f.skip?2.5:1);f.rk=(f.rk||0)+dt*8;while(f.rk>1){f.rk--;SFX.reel()}}}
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
 if(f.dist<=0){if(!S.extras.net&&f.w>=1&&f.w<40&&f.stam>20&&Math.random()<.14*f.stam/100)return lose('net');land()}
}
function lose(why){
 const f=F.fight;const l=LURE[F.lure];
 const M={snap:'SNAP! 💥 The line broke. Loosen your drag, or stop reeling when it jumps.',spooled:'SPOOLED! 😱 It took all '+lineCap()+' yards of line. Get a bigger reel, braid, or tighten the drag a bit.',slack:'Slack line — it threw the hook! Keep reeling when the fish swims toward you.',biteoff:'BIT OFF! 🦷 Those teeth cut your line. Buy a wire leader!',net:(LOC[S.loc].stand==='bank'||LOC[S.loc].stand==='wade'?'It flopped off right at your feet! 😭':LOC[S.loc].stand==='pier'?'It shook off right under the pier! 😭':'Lost it right at the boat! 😭')+' Tire it out first (watch the energy bar), or buy a landing net.'};
 if(['snap','spooled','biteoff'].includes(why)&&!l.bait){S.lures[F.lure]=Math.max(0,(S.lures[F.lure]||0)-1);renderLureSel()}
 msg(M[why],'#ffb3b3',4.5);(why==='snap'||why==='biteoff')?SFX.snap():SFX.lose();
 S.lost++;F.lastLost={s:f.s,w:f.w};F.lastWhy=why;F.st='idle';F.fight=null;F.reeling=false;setAct();
 if(why!=='snap'&&why!=='biteoff')splash(targetXY(f.dist).x,targetXY(f.dist).y,10);
}
function land(){
 const f=F.fight;F.st='result';F.reeling=false;SFX.win();
 S.catches++;const d=S.dex[f.s.id]||(S.dex[f.s.id]={n:0,best:0,rel:0});const first=d.n===0;const pb=f.w>d.best;d.n++;if(pb)d.best=f.w;
 S.daySp[f.s.id]=1;
 if(typeof Quests!=='undefined')try{Quests.onCatch(f.s,f.w)}catch(e){console.error(e)}
 let record=false;if(f.w>f.s.rec&&f.w>(S.records[f.s.id]||0)){record=true;S.records[f.s.id]=f.w}
 if(S.tour&&S.tour.loc===S.loc&&S.tour.sp.includes(f.s.id))tourAdd(f.s,f.w);
 /* 📓 logbook: the last LOG_MAX catches; the catch pop-up fills in what you did with the fish */
 {const L=Array.isArray(S.log)?S.log:(S.log=[]);F.logE={s:f.s.id,w:Math.round(f.w*1000)/1000,l:F.lure||S.lure,sp:F.spot?F.spot.id:'',tm:S.time,wx:S.weather,g:record?'wr':first?'new':pb?'pb':'',f:''};L.unshift(F.logE);if(L.length>LOG_MAX)L.length=LOG_MAX}
 // light-tackle bonus: a fish over twice your line's breaking strength, on a light line class (30 lb test or less), like the real line-class records
 let lt=null;{const test=(gear('line')||{}).test;if(test&&test<=30&&f.w>2*test&&!f.s.prot&&fishValue(f.s,f.w)>0){const x=Math.min(1,.25*(f.w/test-1));lt={test,x,bonus:Math.max(1,Math.round(fishValue(f.s,f.w)*x))};addMoney(lt.bonus);S.ltBest=S.ltBest||{};if(f.w/test>(S.ltBest[f.s.id]||0))S.ltBest[f.s.id]=Math.round(f.w/test*100)/100}}
 if(typeof Net!=='undefined')try{Net.onCatch(f.s,f.w,{first,pb,record})}catch(e){}
 if(typeof Account!=='undefined')try{Account.onCatch(f.s,f.w,{first,pb})}catch(e){} // 🌍 world records board (account.js) // 🌐 online hook (net.js): room tournament points + catch shout-out
 checkAch();showCatch(f.s,f.w,{first,pb,record,lt});F.fight=null;setAct();
}

/* ================= catch pop-up =================
 Keep in cooler / Release / Aquarium. If the pop-up is closed some other way
 (backdrop, Esc, another pop-up replacing it) F.pendCatch picks a sensible default. */
function grade(s,w){const r=(w-s.min)/(s.max-s.min);if(w>s.max)return['GIANT!','r5'];if(r<.12)return['Small','r1'];if(r<.35)return['Keeper','r2'];if(r<.6)return['Nice one!','r3'];if(r<.85)return['Trophy!','r4'];return['MONSTER!','r5']}
function fishValue(s,w){return Math.round((s.ppl*w+s.base)*sellMult()*(w>s.max?2:1))}
function relRep(s,w){const ratio=clamp((w-s.min)/(s.max-s.min),0,2);let r=Math.max(1,Math.round(s.r*s.r*(.6+ratio)*(s.bill?2.5:1)*(s.prot?2:1)));return r}
/* 📸 trophy photo: the catch picture plus a caption, saved as a PNG (or shared, on phones that can) */
function savePhoto(s,w,g,o){const src=$('catchCv');if(!src)return;const W=920,H=560,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 x.fillStyle='#0b2c48';x.fillRect(0,0,W,H);x.drawImage(src,0,0,W,400);
 const gr=x.createLinearGradient(0,400,0,H);gr.addColorStop(0,'#123b5e');gr.addColorStop(1,'#08213a');x.fillStyle=gr;x.fillRect(0,400,W,H-400);
 x.fillStyle='#fff';x.textBaseline='top';x.font='bold 40px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';x.fillText(s.n,28,414);
 x.font='bold 30px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';x.fillStyle='#ffd86b';x.fillText(lbOz(w)+'  ·  about '+lenIn(s,w)+' in  ·  '+g,28,464);
 const tag=o&&o.record?'🏆 New world record!':o&&o.first?'🆕 First one ever!':o&&o.pb?'📈 Personal best!':'';
 x.font='24px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';x.fillStyle='#cfe6f5';const loc=LOC[S.loc],sp=F.spot;
 x.fillText((tag?tag+'  ·  ':'')+(sp?sp.name+', ':'')+(loc?loc.name:'')+'  ·  '+clockTxt(),28,510);
 x.textAlign='right';x.font='bold 22px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';x.fillStyle='#ffffffb0';x.fillText('🎣 Tight Lines Tycoon',W-24,20);
 const name='tight-lines-'+s.id+'-'+lbOz(w).replace(/[^0-9a-z]+/gi,'-').replace(/-+$/,'')+'.png';
 c.toBlob(b=>{if(!b)return;try{const f=new File([b],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})&&typeof isTouch!=='undefined'&&isTouch){navigator.share({files:[f],title:s.n+' — '+lbOz(w)}).catch(()=>{});return}}catch(e){}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);notify('📸 Photo saved!','#c9ffe0')},'image/png')}
function lenIn(s,w){return Math.round(s.k*Math.cbrt(w)*10)/10}
function showCatch(s,w,o){
 const[g,gc]=grade(s,w),val=fishValue(s,w),rep=relRep(s,w);
 const lim=AQ_LIMIT[S.biz.aqLvl];const noTank={marlin:1,sword:1,sailfish:1,mako:1}[s.id]; // no aquarium has ever kept a billfish or a mako alive
 const aqOk=S.biz.aqSlots>S.aq.length&&w<=lim&&!s.prot&&!noTank;
 const aqWhy=s.prot?'Protected fish can’t go in a tank':noTank?'Too big and fast for any tank — no aquarium has ever kept one':!S.biz.aqSlots?'Build an aquarium tank at the 🏢 Office on Farm Pond first':S.aq.length>=S.biz.aqSlots?'Your aquarium is full':w>lim?'Too big for your tanks (max '+lim+' lb)':'';
 const cap=coolerCap(),inCooler=S.cooler.length,full=inCooler>=cap;const keepOk=!full&&!s.prot&&!s.cr;
 const keepWhy=s.prot?'Protected species — it must be released.':full?'Cooler full ('+inCooler+'/'+cap+') — sell at the 🐟 Fish Market or get a bigger cooler in the 🛒 Tackle Shop.':'';
 const pct=s.rec<9000?Math.round(w/s.rec*100):null;
 let tags='';if(o.record)tags+='<div class="pill r5" style="font-size:16px">🏆 NEW WORLD RECORD! +$10,000 and +100 ⭐</div> ';if(o.first)tags+='<span class="pill r3">🆕 New species!</span> ';if(o.pb&&!o.first)tags+='<span class="pill r2">📈 Personal best!</span> ';if(typeof Account!=='undefined'&&Account.isDerby&&Account.isDerby(s.id))tags+='<span class="pill r4">🏁 World Derby fish!'+(Account.user()?'':' (log in to enter)')+'</span> ';if(o.lt)tags+='<span class="pill r4" title="Heavier than your line is rated for — a light-tackle catch!">🎖️ Light tackle: '+lbOz(w)+' on '+o.lt.test+' lb line · +'+fmt(o.lt.bonus)+'</span> ';
 const inTour=S.tour&&S.tour.loc===S.loc&&S.tour.sp.includes(s.id);
 openModal(`<div class="catchPop"><h2>You caught a ${esc(s.n)}!</h2>
 <div>${tags}<span class="pill ${'r'+s.r}">${RARITY[s.r]}</span> <span class="pill ${gc}">${g}</span>${inTour?' <span class="pill r4">🏆 Counts for tournament!</span>':''}</div>
 <div class="catchPic"><canvas id="catchCv" width="460" height="200"></canvas><button class="cSave" id="cSave" title="Save a trophy photo of this catch">📸 Save photo</button></div>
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
 {const sb=$('cSave');if(sb)sb.onclick=()=>{SFX.click();savePhoto(s,w,g,o)}}
 const c=$('catchCv'),x=c.getContext('2d'),ck=dprCap(2);c.width=Math.round(460*ck);c.height=Math.round(200*ck);x.setTransform(ck,0,0,ck,0,0); // sharp on phone screens (drawn once per catch)
 const len=s.look.shape==='bill'||s.look.shape==='sail'||s.look.shape==='sword'?300:330;
 const gr=x.createLinearGradient(0,0,0,200);gr.addColorStop(0,'#1b5b86');gr.addColorStop(1,'#0b2c48');x.fillStyle=gr;x.fillRect(0,0,460,200);
 drawFish(x,s,196,86,len*.86,1,1,false); // up and left, to leave room for the size check
 catchScale(x,s,w);
 if(o.record){addMoney(10000);S.rep+=100;}
 let decided=false;
 const logE=F.logE;F.logE=null;
 const finish=(kind,auto)=>{if(decided)return;decided=true;F.pendCatch=null;if(logE)logE.f=kind;
  if(kind==='keep'){S.cooler.push({id:s.id,w});msg('Into the cooler 🧊 ('+S.cooler.length+'/'+cap+')','#9fe7ff');SFX.plop();if(S.cooler.length>=cap)msg('Cooler full! Sell your catch at the 🐟 Fish Market','#ffd27d',3.5)}
  else if(kind==='aq'){S.aq.push({id:s.id,w});msg('Added to your aquarium 🐠','#9fe7ff')}
  else{S.rep+=rep;S.releases++;S.dex[s.id].rel++;if(typeof Pets!=='undefined')Pets.onRelease(); /* PETS hook: otter +1 rep */if(kind==='photo'){addMoney(val);SFX.buy();msg('📸 Snap! +'+fmt(val)+' sponsor bonus · +'+rep+' ⭐','#9fe7ff')}else msg('Released! +'+rep+' ⭐ 🌊','#9fe7ff');splash(targetXY(4).x,targetXY(4).y,10)}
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
// corner inset on the catch photo: the fish next to a kid angler (4 ft 6 in), both to the same scale
function catchScale(x,s,w){const Lin=lenIn(s,w),bw=136,bh=66,bx=460-bw-6,by=200-bh-6,KID=54;
 x.save();x.fillStyle='rgba(0,0,0,.38)';x.beginPath();x.roundRect?x.roundRect(bx,by,bw,bh,10):x.rect(bx,by,bw,bh);x.fill();
 x.fillStyle='#cfe6f5';x.font='bold 10px system-ui,sans-serif';x.textAlign='left';x.fillText('📏 vs. you',bx+8,by+13);
 const tl=s.bill?1.45:1.2,ppi=Math.min((bh-24)/KID,(bw-36)/Math.max(Lin,1)),gy=by+bh-6,kh=KID*ppi,kx=bx+12;
 x.fillStyle='rgba(255,214,125,.9)'; // the kid: head, body, legs
 x.beginPath();x.arc(kx+kh*.09,gy-kh*.9,kh*.09,0,7);x.fill();x.fillRect(kx+kh*.02,gy-kh*.8,kh*.14,kh*.42);x.fillRect(kx+kh*.03,gy-kh*.38,kh*.05,kh*.38);x.fillRect(kx+kh*.1,gy-kh*.38,kh*.05,kh*.38);
 x.beginPath();x.rect(bx,by,bw,bh);x.clip();const fl=Math.max(9,Lin*ppi/tl),fx=kx+kh*.22+4+Math.max(fl*tl,Lin*ppi)*.55,fy=gy-Math.min(kh*.55,(SHAPE_H[s.look.shape]||.34)*fl*.6+2);
 drawFish(x,s,fx,fy,fl,1,1,false);
 x.fillStyle='#cfe6f5';x.font='10px system-ui,sans-serif';x.textAlign='right';const ti=Math.round(Lin);x.fillText(Lin>=24?Math.floor(ti/12)+' ft '+(ti%12)+' in':Lin+' in',bx+bw-8,by+13);
 x.restore()}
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
function standXY(){const st=LOC[S.loc].stand;return{bank:[150,HZ+34],wade:[180,HZ+78],boat:[175,HZ+52],pier:[200,HZ+24],skiff:[170,HZ+50],bigboat:[220,HZ+30]}[st]}
function targetXY(d){const maxD=F.viewMax||60;const t=clamp(d/maxD,0,1.1);const x0=standXY()[0]+90;
 const xr=fishL.panelX&&!fishL.stack?Math.max(x0+60,Math.min(W-40,fishL.panelX/fishL.k-70)):W-40; // keep the fish left of the side panel in every state, so it doesn't hop sideways on the hook set
 return{x:x0+Math.min(t,1)*(xr-x0),y:HZ+12+(1-Math.min(t,1))*95}}
function fishXY(){const f=F.fight;const p=targetXY(f?f.dist:0);return{x:p.x+Math.sin(performance.now()/500)*12,y:p.y+26}}

function splash(x,y,n){for(let i=0;i<n;i++)parts.push({x,y,vx:rnd(-60,60),vy:rnd(-140,-40),t:rnd(.4,.8),c:'rgba(230,245,255,.9)'})}

function resetDecor(){decor=[];const pool=SPECIES.filter(s=>s.loc===S.loc&&s.r<=3);if(!pool.length)return;const n=W>1100?6:4;for(let i=0;i<n;i++){const s=pick(pool);decor.push({s,x:rnd(300,W),y:rnd(HZ+90,Math.max(HZ+100,H-30)),v:rnd(12,35),dir:Math.random()<.5?1:-1,L:rnd(26,60)})}}

/* ================= scene art =================
 Each island's fishing scene echoes its world map. Everything that does not move
 (far scenery, its mirror image in the water, things standing in the water, the
 bank / pier) is painted ONCE into offscreen canvases (fishLayer) for the current
 island + spot + window size and just blitted every frame; only animated bits
 (sky, water glitter, windmill, smoke, boats, plants, the angler) are drawn live. */
const FISH_SKIN='#f1c9a5',FISH_HAIR='#6b4423',FISH_VEST='#c8b27a',FISH_M=28; // FISH_M: side margin for the parallax drift
const fishArt={caches:{},par:0,lastT:0,lean:0,bob:0,frame:0,rig:null};
function fishRGBA(hex,a){const n=parseInt(hex.slice(1),16);return'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+a+')'}
function fishKey(){const L=fishL;return S.loc+'|'+(F.spot?F.spot.id:'')+'|'+Math.round(W*4)+'|'+Math.round(H*4)+'|'+Math.round(HZ*4)+'|'+Math.round(L.k*L.dpr*1000)}
function fishLayer(slot,x0,y0,w,h,fn,extra){
 const key=fishKey()+(extra||'');let e=fishArt.caches[slot];
 if(e&&e.key===key)return e;
 const s=fishL.k*fishL.dpr,cv2=e?e.cv:document.createElement('canvas');
 cv2.width=Math.max(1,Math.ceil(w*s));cv2.height=Math.max(1,Math.ceil(h*s));
 const c2=cv2.getContext('2d');c2.setTransform(s,0,0,s,-x0*s,-y0*s);
 e={key,cv:cv2,x0,y0,w,h,lights:[],data:{},used:0};fishArt.caches[slot]=e;
 try{e.empty=fn(c2,e)===false}catch(err){console.error(err)}
 if(!e.empty&&!e.noTrim)fishTrim(e);
 return e}
// shrink the blit to the painted part of a layer (scanned once when the layer is built)
function fishTrim(e){
 const cv2=e.cv,w=cv2.width,h=cv2.height;let d;try{d=cv2.getContext('2d').getImageData(0,0,w,h).data}catch(err){return}
 let y0=0,y1=h-1,x0=w,x1=-1;const rowHas=y=>{for(let i=y*w*4+3,e2=i+w*4;i<e2;i+=4)if(d[i])return true;return false};
 while(y0<h&&!rowHas(y0))y0++;if(y0>=h){e.empty=true;return}while(y1>y0&&!rowHas(y1))y1--;
 for(let y=y0;y<=y1;y+=2){const b=y*w*4+3;for(let x=0;x<x0;x++)if(d[b+x*4]){x0=x;break}for(let x=w-1;x>x1;x--)if(d[b+x*4]){x1=x;break}}
 x0=Math.max(0,x0-2);x1=Math.min(w-1,x1+2);const s=fishL.k*fishL.dpr;e.src=[x0,y0,x1-x0+1,y1-y0+1];e.dst=[e.x0+x0/s,e.y0+y0/s,(x1-x0+1)/s,(y1-y0+1)/s]}
function fishBlit(e,dx=0,dy=0){e.used=fishArt.frame;if(e.empty)return;if(e.src){const a=e.src,b=e.dst;ctx.drawImage(e.cv,a[0],a[1],a[2],a[3],b[0]+dx,b[1]+dy,b[2],b[3])}else ctx.drawImage(e.cv,e.x0+dx,e.y0+dy,e.w,e.h)}
// small drawing helpers
function fishE(c,x,y,rx,ry,col){if(col)c.fillStyle=col;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,7);c.fill()}
function fishRR(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function fishPoly(c,p,col){if(col)c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()}
function fishLn(c,x0,y0,x1,y1){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}
function fishPer(y){return clamp((y-HZ)/Math.max(1,H-HZ),0,1)} // 0 at the horizon → 1 at the bottom (perspective size)
function fishBot(){return Math.min(H,fishL.ctlY/fishL.k)} // lowest visible logical y (top of the controls bar)
// rolling hills
function fishRidge(c,x0,x1,base,top,amp,col,seed,f=.012){
 const R=srand(seed),p1=R()*6,p2=R()*6,p3=R()*6;c.fillStyle=col;c.beginPath();c.moveTo(x0,base+2);
 for(let x=x0;x<=x1+8;x+=6)c.lineTo(x,base-top-amp*(Math.sin(x*f+p1)*.55+Math.sin(x*f*2.3+p2)*.3+Math.sin(x*f*5.1+p3)*.15));
 c.lineTo(x1+8,base+2);c.closePath();c.fill()}
// jagged mountain range with snow caps
function fishPeaks(c,x0,x1,base,hMin,hMax,col,snow,seed,wMin,wMax){
 const R=srand(seed),pk=[];c.fillStyle=col;c.beginPath();c.moveTo(x0-10,base+2);let x=x0-10-R()*wMin;c.lineTo(x,base-hMin*.5);
 while(x<x1+10){const w=wMin+R()*(wMax-wMin),ph=hMin+R()*(hMax-hMin),px=x+w*(.4+R()*.2),py=base-ph;
  const lx=x+w*.18,ly=base-ph*(.48+R()*.15),rx=x+w*.82,ry=base-ph*(.42+R()*.2);
  c.lineTo(lx,ly);c.lineTo(px,py);c.lineTo(rx,ry);pk.push([px,py,lx,ly,rx,ry,ph]);x+=w;c.lineTo(x,base-hMin*(.25+R()*.3))}
 c.lineTo(x+10,base+2);c.closePath();c.fill();
 c.fillStyle='rgba(0,0,0,.13)'; // shady side of every peak
 for(const[px,py,,,rx,ry]of pk){c.beginPath();c.moveTo(px,py);c.lineTo(rx,ry);c.lineTo(rx+(rx-px)*.25,base);c.lineTo(px+(rx-px)*.1,base);c.closePath();c.fill()}
 if(snow){for(const[px,py,lx,ly,rx,ry,ph]of pk){if(ph<hMin+(hMax-hMin)*.3)continue;const d=ph*(.22+R()*.12),fl=Math.min(.9,d/(ly-py)),fr=Math.min(.9,d/(ry-py));
  const ax=px+(lx-px)*fl,ay=py+(ly-py)*fl,bx=px+(rx-px)*fr,by=py+(ry-py)*fr;
  c.fillStyle=snow;c.beginPath();c.moveTo(px,py);c.lineTo(bx,by);for(let k=1;k<5;k++){const q=k/5;c.lineTo(bx+(ax-bx)*q,by+(ay-by)*q+(k%2?d*.3:-d*.05))}c.lineTo(ax,ay);c.closePath();c.fill();
  c.fillStyle='rgba(120,140,170,.25)';c.beginPath();c.moveTo(px,py);c.lineTo(bx,by);c.lineTo(px+(bx-px)*.3,py+(by-py)*.9);c.closePath();c.fill()}}
 return pk}
function fishPine(c,x,b,h,col){const w=h*.34;c.fillStyle=col;c.beginPath();c.moveTo(x,b-h);c.lineTo(x+w*.5,b-h*.6);c.lineTo(x+w*.25,b-h*.6);c.lineTo(x+w*.8,b-h*.25);c.lineTo(x+w*.4,b-h*.25);c.lineTo(x+w,b);c.lineTo(x-w,b);c.lineTo(x-w*.4,b-h*.25);c.lineTo(x-w*.8,b-h*.25);c.lineTo(x-w*.25,b-h*.6);c.lineTo(x-w*.5,b-h*.6);c.closePath();c.fill()}
function fishPineRow(c,x0,x1,b,hMin,hMax,col,seed,step){const R=srand(seed);c.fillStyle=col;c.fillRect(x0,b-hMin*.25,x1-x0,hMin*.25+1);for(let x=x0;x<x1;x+=step*(.6+R()*.8))fishPine(c,x,b+R()*2,hMin+R()*(hMax-hMin),col)}
function fishTreeRow(c,x0,x1,b,rMin,rMax,col,hi,seed){const R=srand(seed);c.fillStyle=col;c.fillRect(x0,b-rMin,x1-x0,rMin+1);
 for(let x=x0;x<x1;){const r=rMin+R()*(rMax-rMin);fishE(c,x,b-r*.85,r*1.15,r,col);if(hi)fishE(c,x-r*.35,b-r*1.2,r*.55,r*.42,hi);x+=r*(1.1+R()*.7)}}
function fishMangroves(c,xa,xb,wl,k,seed){ // a mangrove key: rounded canopy on arching prop roots (wl = waterline)
 const R=srand(seed);c.strokeStyle='#5d4a35';c.lineWidth=.9*k;
 for(let x=xa+3*k;x<xb-3*k;x+=(3+R()*3)*k){const top=wl-(4+R()*2)*k;c.beginPath();c.moveTo(x,top);c.quadraticCurveTo(x+(R()-.3)*6*k,wl-k,x+(R()*5-1)*k,wl+.5);c.stroke()}
 c.fillStyle='#1d3b29';c.fillRect(xa,wl-1,xb-xa,2);
 for(let x=xa;x<xb;){const r=(5+R()*6)*k;fishE(c,x+r*.4,wl-5*k-r*.45,r*1.1,r*.75,'#2a5733');fishE(c,x+r*.1,wl-5*k-r*.8,r*.55,r*.38,'#3b7444');x+=r*(1+R()*.6)}}
function fishBoulder(c,x,y,r){ // a rock sticking out of the water (y = waterline)
 fishE(c,x,y+1.5,r*1.08,r*.24,'rgba(20,30,30,.35)');
 c.fillStyle='#77736d';c.beginPath();c.moveTo(x-r,y+1);c.quadraticCurveTo(x-r*.95,y-r*.7,x-r*.2,y-r*.82);c.quadraticCurveTo(x+r*.75,y-r*.8,x+r,y+1);c.closePath();c.fill();
 fishE(c,x-r*.3,y-r*.55,r*.42,r*.18,'rgba(255,255,255,.18)');fishE(c,x+r*.35,y-r*.3,r*.3,r*.15,'rgba(110,140,70,.45)');
 c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=Math.max(1,r*.09);c.beginPath();c.ellipse(x,y+1,r*1.12,r*.22,0,.1,Math.PI-.1);c.stroke()}
function fishRock(c,x,y,rx,ry,col='#7e7a74'){ // a rock on land (y = ground line)
 fishE(c,x+rx*.15,y,rx*1.05,ry*.25,'rgba(0,0,0,.22)');c.fillStyle=col;c.beginPath();c.moveTo(x-rx,y);c.bezierCurveTo(x-rx*.95,y-ry*1.2,x+rx*.55,y-ry*1.3,x+rx,y);c.closePath();c.fill();
 fishE(c,x-rx*.25,y-ry*.72,rx*.5,ry*.22,'rgba(255,255,255,.16)');c.fillStyle='rgba(0,0,0,.12)';c.beginPath();c.moveTo(x+rx*.2,y);c.bezierCurveTo(x+rx*.5,y-ry*.6,x+rx*.8,y-ry*.5,x+rx,y);c.closePath();c.fill()}
function fishTinyBoat(c,x,y,s){fishPoly(c,[x-11*s,y-2*s,x+12*s,y-2*s,x+9*s,y+1,x-9*s,y+1],'#f2f4f6');c.fillStyle='#e2e6ea';c.fillRect(x-6*s,y-6*s,9*s,4*s);c.fillStyle='#3a4654';c.fillRect(x-5*s,y-5.4*s,7*s,1.4*s);c.strokeStyle='#c9d0d6';c.lineWidth=.8*s;fishLn(c,x-5*s,y-6*s,x-4*s,y-13*s);fishLn(c,x+2*s,y-6*s,x+1*s,y-13*s);fishLn(c,x-6*s,y-13*s,x+3*s,y-13*s)}
function fishBird(c,x,y,s,flap){c.beginPath();c.moveTo(x-8*s,y-2*s-flap*s);c.quadraticCurveTo(x-4*s,y-5*s-flap*s,x,y);c.quadraticCurveTo(x+4*s,y-5*s-flap*s,x+8*s,y-2*s-flap*s);c.stroke()}

/* ---- far scenery (above the horizon), cached ---- */
function fishFarArt(c,e){
 const id=S.loc,sp=F.spot?F.spot.id:'',hz=HZ,x0=-FISH_M,x1=W+FISH_M,narrow=W<760,Lt=e.lights,D=e.data;
 const win=(x,y,w,h,col='#ffd98a')=>{c.fillStyle='#34414c';c.fillRect(x,y,w,h);Lt.push({x:x+w/2,y:y+h/2,w,h,r:Math.max(w,h)*2.4,col})};
 if(id==='pond'){
  fishRidge(c,x0,x1,hz,44,14,'#a8c99c',11,.006);
  fishRidge(c,x0,x1,hz,24,9,'#89b076',12,.012);
  // patchwork fields on the far hills
  const R=srand(14);for(let i=0;i<7;i++){const fx=x0+R()*(x1-x0),fw=40+R()*60;c.fillStyle=['rgba(214,196,110,.35)','rgba(120,160,80,.35)','rgba(160,130,80,.25)'][i%3];c.beginPath();c.moveTo(fx,hz-14);c.lineTo(fx+fw,hz-18);c.lineTo(fx+fw+10,hz-8);c.lineTo(fx+8,hz-5);c.closePath();c.fill()}
  fishTreeRow(c,x0,x1,hz+1,7,17,'#30603a','#3f7a45',13);
  const bx=narrow?W*.5:W*.6,sx=bx+(narrow?110:118);let wx=Math.max(narrow?W*.9:W*.86,sx+44);
  if(!narrow){ // farmhouse
   const fx=W*.34;c.fillStyle='#f3efe4';c.fillRect(fx,hz-24,36,24);fishPoly(c,[fx-4,hz-24,fx+18,hz-39,fx+40,hz-24],'#6a6e78');c.fillStyle='#8f8a80';c.fillRect(fx+27,hz-40,5,9);
   c.fillStyle='#8a5a3a';c.fillRect(fx+5,hz-14,7,14);win(fx+16,hz-18,6,6);win(fx+26,hz-18,6,6);c.fillStyle='#d8d2c4';c.fillRect(fx-2,hz-11,40,2)}
  // fence + hay bales
  c.strokeStyle='#8b6b4b';c.lineWidth=1.1;const fa=narrow?W*.3:W*.43,fb=bx-8;
  if(fb>fa+20){for(let x=fa;x<fb;x+=11)fishLn(c,x,hz+1,x,hz-8);fishLn(c,fa,hz-6,fb,hz-6);fishLn(c,fa,hz-2.5,fb,hz-2.5);fishE(c,fa+12,hz-3,5,4,'#d9b453');fishE(c,fa+26,hz-3,5,4,'#cfa944')}
  // red barn (gable end facing us, side wall going back)
  const red='#b3362c',red2='#8e2a22',trim='#f3eee4';
  fishPoly(c,[bx+60,hz,bx+60,hz-38,bx+100,hz-35,bx+100,hz],red2);
  fishPoly(c,[bx+30,hz-66,bx+51,hz-56,bx+60,hz-38,bx+100,hz-35,bx+92,hz-52,bx+72,hz-62],'#4b3d3a');
  fishPoly(c,[bx,hz,bx,hz-38,bx+9,hz-56,bx+30,hz-66,bx+51,hz-56,bx+60,hz-38,bx+60,hz],red);
  c.strokeStyle=trim;c.lineWidth=1.6;c.beginPath();c.moveTo(bx,hz-38);c.lineTo(bx+9,hz-56);c.lineTo(bx+30,hz-66);c.lineTo(bx+51,hz-56);c.lineTo(bx+60,hz-38);c.stroke();
  c.fillStyle=red2;c.fillRect(bx+17,hz-27,26,27);c.lineWidth=1.3;c.strokeRect(bx+17,hz-27,26,27);
  c.beginPath();c.moveTo(bx+17,hz-27);c.lineTo(bx+30,hz);c.moveTo(bx+30,hz-27);c.lineTo(bx+17,hz);c.moveTo(bx+30,hz-27);c.lineTo(bx+43,hz);c.moveTo(bx+43,hz-27);c.lineTo(bx+30,hz);c.moveTo(bx+30,hz-27);c.lineTo(bx+30,hz);c.stroke();
  win(bx+24,hz-51,12,11,'#ffcf7a');c.strokeRect(bx+24,hz-51,12,11);
  c.fillStyle='#5a1d17';c.fillRect(bx+70,hz-25,8,8);c.fillRect(bx+86,hz-24,8,8);c.strokeRect(bx+70,hz-25,8,8);c.strokeRect(bx+86,hz-24,8,8);
  // silo
  const g=c.createLinearGradient(sx-11,0,sx+11,0);g.addColorStop(0,'#eef1f3');g.addColorStop(.6,'#c4cbd0');g.addColorStop(1,'#8f989e');c.fillStyle=g;c.fillRect(sx-11,hz-84,22,84);
  c.strokeStyle='rgba(0,0,0,.12)';c.lineWidth=1;for(let y=hz-76;y<hz;y+=10)fishLn(c,sx-11,y,sx+11,y);
  c.fillStyle='#9aa6ad';c.beginPath();c.ellipse(sx,hz-84,11.5,10,0,Math.PI,0);c.fill();fishE(c,sx-4,hz-89,3,2,'rgba(255,255,255,.35)');
  // farm windmill tower (the wheel spins live)
  if(wx<W-12){c.strokeStyle='#7d8790';c.lineWidth=1.5;fishLn(c,wx-10,hz,wx-2,hz-62);fishLn(c,wx+10,hz,wx+2,hz-62);c.lineWidth=.8;
   for(let k=0;k<5;k++){const y0=hz-k*12,y1=hz-(k+1)*12,w0=10-k*1.6,w1=10-(k+1)*1.6;fishLn(c,wx-w0,y0,wx+w1,y1);fishLn(c,wx+w0,y0,wx-w1,y1)}
   c.fillStyle='#6d7780';c.fillRect(wx-5,hz-64,10,3);D.wheel=[wx,hz-67]}
  // far shore
  c.fillStyle='#4f7d3c';c.fillRect(x0,hz-1,x1-x0,3.5);c.fillStyle='#3b6330';c.fillRect(x0,hz+2.5,x1-x0,1.5);
  c.strokeStyle='#3f6a2e';c.lineWidth=.8;const R2=srand(15);for(let i=0;i<50;i++){const x=x0+R2()*(x1-x0),h=3+R2()*6;fishLn(c,x,hz+2,x+(R2()-.5)*2,hz+2-h)}
 }
 else if(id==='river'){
  const alp=sp==='river_alpine',m=alp?1.25:1;
  fishPeaks(c,x0,x1,hz,70*m,Math.min(150*m,hz-24),'#a9bad0','#f6f9fc',21,90,170);
  fishPeaks(c,x0,x1,hz,36*m,Math.min(92*m,hz-44),'#738aa3','#e8eff6',22,70,130);
  if(alp){const wf=W*.72;fishPoly(c,[wf-34,hz,wf-18,hz-70,wf-4,hz-90,wf+12,hz-84,wf+26,hz-58,wf+40,hz],'#66798f');
   const g=c.createLinearGradient(0,hz-86,0,hz-18);g.addColorStop(0,'#e8f4ff');g.addColorStop(1,'#ffffff');c.fillStyle=g;c.beginPath();c.moveTo(wf+1,hz-86);c.lineTo(wf+6,hz-86);c.lineTo(wf+9,hz-20);c.lineTo(wf-1,hz-20);c.closePath();c.fill();
   fishE(c,wf+4,hz-20,12,5,'rgba(255,255,255,.7)');D.fall=[wf+4,hz-86,hz-24]}
  fishRidge(c,x0,x1,hz,18,8,'#3e624d',23,.02);
  fishPineRow(c,x0,x1,hz+1,18,42,'#203f2d',24,9);
  fishPineRow(c,x0,x1,hz+2,12,26,'#2a5037',25,8);
  c.fillStyle='#a1977f';c.fillRect(x0,hz-1,x1-x0,5);const R=srand(26);for(let i=0;i<60;i++){const x=x0+R()*(x1-x0);fishE(c,x,hz+1,2+R()*5,1.5+R()*3,['#8c8a86','#9e9a93','#7a7670'][i%3])}
 }
 else if(id==='lake'){
  const m=sp==='lake_basin'?.6:1;
  fishRidge(c,x0,x1,hz,34*m,12*m,'#8ea3b8',31,.007);
  fishRidge(c,x0,x1,hz,20*m,8*m,'#6e879c',32,.013);
  fishPineRow(c,x0,x1,hz+1,16*m,40*m,'#1b3729',33,6);
  const R=srand(35);for(let i=0;i<(narrow?4:7);i++){const bx=x0+R()*(x1-x0),bh=(16+R()*10)*m;c.strokeStyle='#efefe9';c.lineWidth=1.3;fishLn(c,bx,hz+1,bx+1,hz-bh);fishE(c,bx+1,hz-bh,5*m,6*m,'#7aa356');fishE(c,bx-1,hz-bh*.7,4*m,4*m,'#6b9a4c')}
  fishPineRow(c,x0,x1,hz+2,10*m,26*m,'#244531',34,7);
  // log cabin with a dock and a red canoe
  const s=m,cx=W*(narrow?.6:.64),cw=40*s,ch=18*s;
  c.fillStyle='#7a4e2c';c.fillRect(cx,hz-ch,cw,ch);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=.8;for(let y=hz-ch+3*s;y<hz;y+=3*s)fishLn(c,cx,y,cx+cw,y);
  fishPoly(c,[cx-4*s,hz-ch,cx+cw/2,hz-ch-14*s,cx+cw+4*s,hz-ch],'#2f4f3a');
  c.fillStyle='#8a8580';c.fillRect(cx+cw*.72,hz-ch-16*s,5*s,10*s);D.smoke=[cx+cw*.72+2.5*s,hz-ch-16*s,s];
  c.fillStyle='#4a2e18';c.fillRect(cx+cw*.42,hz-11*s,6*s,11*s);win(cx+5*s,hz-12*s,7*s,6*s);win(cx+cw-12*s,hz-12*s,7*s,6*s);
  c.fillStyle='#8a6a44';c.fillRect(cx+cw+6*s,hz-1,22*s,2.2*s);c.fillStyle='#c0392b';c.beginPath();c.ellipse(cx-14*s,hz-1,11*s,2.6*s,0,Math.PI,0);c.fill();
  c.fillStyle='#6c6860';c.fillRect(x0,hz,x1-x0,2.5);
 }
 else if(id==='pier'){
  const dE=W*.5;
  c.fillStyle='#cdb886';c.beginPath();c.moveTo(x0,hz+1);for(let x=x0;x<=dE;x+=6){const q=(x-x0)/(dE-x0);c.lineTo(x,hz-(1-q)*(16+Math.sin(x*.05)*4)-2)}c.lineTo(dE,hz+1);c.closePath();c.fill();
  c.fillStyle='#8f9a5e';c.beginPath();c.moveTo(x0,hz+1);for(let x=x0;x<=dE;x+=6){const q=(x-x0)/(dE-x0);c.lineTo(x,hz-(1-q)*(16+Math.sin(x*.05)*4)-1)}for(let x=dE;x>=x0;x-=6){const q=(x-x0)/(dE-x0);c.lineTo(x,hz-(1-q)*(12+Math.sin(x*.05)*4))}c.closePath();c.fill();
  c.fillStyle='#e8d6a6';c.fillRect(x0,hz-2,dE-x0+30,3);
  const cols=['#f2b79a','#9fd3dc','#f3df9b','#c8e3b4'];for(let i=0;i<(narrow?2:4);i++){const hx=W*(.28+i*.055),q=(hx-x0)/(dE-x0),gy=hz-(1-q)*14-2;
   c.strokeStyle='#7a6a55';c.lineWidth=.8;fishLn(c,hx+2,gy,hx+2,gy-4);fishLn(c,hx+12,gy,hx+12,gy-4);c.fillStyle=cols[i];c.fillRect(hx,gy-14,14,10);fishPoly(c,[hx-2,gy-14,hx+7,gy-20,hx+16,gy-14],'#8a6f5a');win(hx+3,gy-11,3,3);win(hx+8,gy-11,3,3)}
  // rocky headland with the lighthouse
  const ha=W*(narrow?.68:.7);fishPoly(c,[ha,hz+1,ha+W*.04,hz-7,W*.79,hz-16,W*.86,hz-22,W*.94,hz-21,x1,hz-15,x1,hz+1],'#7a6f64');
  fishPoly(c,[ha+W*.03,hz-6,W*.79,hz-16,W*.86,hz-22,W*.94,hz-21,x1,hz-15,x1,hz-11,W*.94,hz-17,W*.86,hz-18,W*.79,hz-12],'#5f7d48');
  c.fillStyle='rgba(255,255,255,.75)';c.fillRect(ha,hz-.5,x1-ha,1.4);
  const lx=W*.86,lb=hz-19,lh=64;
  fishPoly(c,[lx-8,lb,lx-5.5,lb-lh,lx+5.5,lb-lh,lx+8,lb],'#f2f0ea');fishPoly(c,[lx+2,lb,lx+1.5,lb-lh,lx+5.5,lb-lh,lx+8,lb],'rgba(0,0,0,.1)');
  for(const k of[.22,.58]){const y=lb-lh*k,a=8-2.5*(k-.08),b=8-2.5*(k+.16);fishPoly(c,[lx-a,y+5,lx-b,y-5,lx+b,y-5,lx+a,y+5],'#c0392b')}
  c.fillStyle='#2b2b2b';c.fillRect(lx-8,lb-lh-2,16,2.5);c.fillStyle='#dfe7ea';c.fillRect(lx-4.5,lb-lh-11,9,9);c.strokeStyle='#2b2b2b';c.lineWidth=.8;c.strokeRect(lx-4.5,lb-lh-11,9,9);fishLn(c,lx,lb-lh-11,lx,lb-lh-2);
  fishPoly(c,[lx-6,lb-lh-11,lx,lb-lh-17,lx+6,lb-lh-11],'#a8322a');D.lamp=[lx,lb-lh-6.5];
  c.fillStyle='#f2f0ea';c.fillRect(lx+11,lb-9,16,9);fishPoly(c,[lx+9,lb-9,lx+19,lb-15,lx+29,lb-9],'#a8322a');win(lx+15,lb-6,3,3);
 }
 else if(id==='flats'){
  const keys=narrow?[[-.06,.14,1.1],[.48,.62,1],[.85,1.06,1.2]]:[[-.06,.16,1.1],[.4,.52,1],[.8,1.05,1.2]];
  keys.forEach(([a,b,k],i)=>fishMangroves(c,W*a,W*b,hz+1,k,41+i));
  // tropical stilt house
  const sx=W*(narrow?.7:.66);c.strokeStyle='#6b5236';c.lineWidth=2;for(const dx of[-14,-5,5,14])fishLn(c,sx+dx,hz+2,sx+dx,hz-10);
  c.fillStyle='#8a6a44';c.fillRect(sx-19,hz-12,38,2.5);c.fillStyle='#7fc4bd';c.fillRect(sx-14,hz-27,28,15);
  fishPoly(c,[sx-18,hz-27,sx-10,hz-36,sx+10,hz-36,sx+18,hz-27],'#b9c3c7');c.strokeStyle='rgba(0,0,0,.15)';c.lineWidth=.7;for(let k=-14;k<=14;k+=4)fishLn(c,sx+k*.7,hz-35,sx+k,hz-27);
  c.fillStyle='#4b6a6a';c.fillRect(sx-3,hz-22,6,10);win(sx-11,hz-23,5,5);win(sx+6,hz-23,5,5);c.strokeStyle='#6b5236';c.lineWidth=.8;fishLn(c,sx+17,hz-10,sx+19,hz+2);fishLn(c,sx+20,hz-10,sx+22,hz+2);
  // palms on a sandy cay
  const px=W*(narrow?.9:.93);fishE(c,px,hz,24,3.5,'#efe0b4');
  for(const[dx,h,l]of[[-6,30,-.25],[5,24,.2]]){const tx=px+dx+l*20,ty=hz-h;c.strokeStyle='#8a6a45';c.lineWidth=2;c.beginPath();c.moveTo(px+dx,hz-1);c.quadraticCurveTo(px+dx,hz-h*.5,tx,ty);c.stroke();
   c.strokeStyle='#3f7a3a';c.lineWidth=2.2;for(const a of[-2.7,-2.1,-1.2,-.5,.2]){c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(tx+Math.cos(a)*9,ty+Math.sin(a)*9-3,tx+Math.cos(a)*15,ty+Math.sin(a)*12+5);c.stroke()}}
 }
 else if(id==='off'){
  c.fillStyle='rgba(255,255,255,.2)';for(let i=0;i<9;i++)fishE(c,x0+(i+.5)*(x1-x0)/9,hz-3,46,7);
  fishTinyBoat(c,W*.64,hz,1);fishTinyBoat(c,W*.9,hz,.7);
 }
 else if(id==='deep'){
  const vx=W*(narrow?.52:.42);
  c.fillStyle='#3a3331';c.beginPath();c.moveTo(vx-130,hz+1);c.quadraticCurveTo(vx-60,hz-22,vx-18,hz-74);c.lineTo(vx-8,hz-70);c.lineTo(vx+2,hz-73);c.lineTo(vx+14,hz-77);c.quadraticCurveTo(vx+60,hz-26,vx+140,hz+1);c.closePath();c.fill();
  c.fillStyle='rgba(255,255,255,.06)';c.beginPath();c.moveTo(vx-130,hz+1);c.quadraticCurveTo(vx-60,hz-22,vx-18,hz-74);c.lineTo(vx-10,hz-71);c.quadraticCurveTo(vx-40,hz-30,vx-60,hz+1);c.closePath();c.fill();
  c.strokeStyle='rgba(0,0,0,.28)';c.lineWidth=1;for(const[a,b]of[[-12,-50],[0,-20],[10,25],[6,60]]){c.beginPath();c.moveTo(vx+a,hz-72);c.quadraticCurveTo(vx+(a+b)/2,hz-40,vx+b,hz-8);c.stroke()}
  c.fillStyle='#2b4532';c.beginPath();c.moveTo(vx-130,hz+1);c.quadraticCurveTo(vx-95,hz-12,vx-58,hz-18);c.quadraticCurveTo(vx-30,hz-8,vx,hz-14);c.quadraticCurveTo(vx+40,hz-20,vx+70,hz-12);c.quadraticCurveTo(vx+100,hz-6,vx+140,hz+1);c.closePath();c.fill();
  D.vent=[vx-2,hz-75];
  fishE(c,vx-210,hz,46,7,'#3c3a3c');
  // big container ship
  const s=narrow?.8:1,shx=W*(narrow?.83:.8),L=130*s;
  fishPoly(c,[shx-L/2,hz-12*s,shx+L/2-6*s,hz-12*s,shx+L/2+5*s,hz-15*s,shx+L/2-2*s,hz+1,shx-L/2+2*s,hz+1,shx-L/2,hz-4*s],'#1f252c');
  c.fillStyle='#8e2b2b';c.fillRect(shx-L/2+2*s,hz-2.5*s,L-6*s,2.5*s);
  const cols=['#c0392b','#2e86c1','#d68910','#27ae60','#7f8c8d','#884ea0','#a04000'],R=srand(77);
  for(let r=0;r<3;r++)for(let k=0;k<12;k++){const cx=shx-L/2+32*s+k*8.4*s;if(cx>shx+L/2-16*s)break;if(r===2&&R()<.4)continue;c.fillStyle=cols[(R()*cols.length)|0];c.fillRect(cx,hz-12*s-(r+1)*4.3*s,8*s,4*s)}
  c.fillStyle='#e8ecef';c.fillRect(shx-L/2+6*s,hz-36*s,20*s,24*s);c.fillStyle='#2b3440';c.fillRect(shx-L/2+7*s,hz-33*s,18*s,2.5*s);
  c.fillStyle='#c0392b';c.fillRect(shx-L/2+9*s,hz-44*s,7*s,8*s);c.fillStyle='#1a1a1a';c.fillRect(shx-L/2+9*s,hz-46*s,7*s,2.5*s);
  c.strokeStyle='#c9d0d6';c.lineWidth=.8;fishLn(c,shx+L/2-8*s,hz-12*s,shx+L/2-8*s,hz-26*s);fishLn(c,shx-L/2+18*s,hz-36*s,shx-L/2+18*s,hz-48*s);
  Lt.push({x:shx-L/2+16*s,y:hz-31.8*s,w:18*s,h:2.5*s,r:20*s,col:'#ffe3a0'},{x:shx+L/2-8*s,y:hz-26*s,r:7,col:'#ffffff'},{x:shx-L/2+18*s,y:hz-48*s,r:7,col:'#ffffff'});
 }
}
function fishHaze(c){c.save();c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,HZ-150,0,HZ);g.addColorStop(0,'rgba(215,225,235,0)');g.addColorStop(1,'rgba(215,225,235,.2)');c.fillStyle=g;c.fillRect(-FISH_M,HZ-150,W+2*FISH_M,156);c.restore()}
/* ---- far scenery that moves ---- */
function fishFarLive(c,t,pf,far){
 const id=S.loc,sp=F.spot?F.spot.id:'',D=far.data,wind=S.weather==='wind'?2.2:1;c.save();c.translate(pf,0);
 if(D.wheel){const[x,y]=D.wheel,a=t*1.7*wind;c.strokeStyle='#7d8790';c.lineWidth=1.2;fishLn(c,x,y,x-22,y+1);fishPoly(c,[x-30,y-5,x-20,y-3,x-20,y+5,x-30,y+5],'#b3362c');
  c.save();c.translate(x,y);c.scale(.62,1);c.strokeStyle='#d5dbe0';c.lineWidth=2.2;for(let i=0;i<16;i++){const b=a+i*Math.PI/8;fishLn(c,Math.cos(b)*4,Math.sin(b)*4,Math.cos(b)*15,Math.sin(b)*15)}
  c.strokeStyle='#8f989e';c.lineWidth=.9;c.beginPath();c.arc(0,0,15,0,7);c.stroke();c.beginPath();c.arc(0,0,9,0,7);c.stroke();c.restore();fishE(c,x,y,2.2,2.2,'#4b545c')}
 if(D.smoke){const[x,y,s]=D.smoke;for(let i=0;i<6;i++){const q=(t*.12+i/6)%1;fishE(c,x+q*18*s*wind+Math.sin(q*6+i)*2*s,y-q*30*s,(2+q*7)*s,(2+q*6)*s,'rgba(215,215,220,'+(.45*(1-q))+')')}}
 if(D.vent){const[x,y]=D.vent;for(let i=0;i<8;i++){const q=(t*.045+i/8)%1;fishE(c,x+q*50*wind+Math.sin(q*5+i)*5,y-q*52,4+q*16,3+q*11,'rgba(225,225,228,'+(.34*(1-q))+')')}}
 if(D.fall){const[x,y0,y1]=D.fall;c.strokeStyle='rgba(200,225,255,.8)';c.lineWidth=1;for(let i=0;i<6;i++){const q=(t*1.6+i/6)%1,y=y0+q*(y1-y0);fishLn(c,x-1.5+((i*3)%5),y,x-1+((i*3)%5),y+6)}}
 // birds: gulls on the coast, small dark birds inland, a frigatebird over the weed line
 const coast=id==='off'||id==='deep'||id==='pier'||id==='flats';c.strokeStyle=coast?'rgba(40,40,40,.65)':'rgba(30,30,30,.5)';c.lineWidth=1.5;
 const span=W+120,bx=(t*(coast?15:11));for(const o of(coast?[0,40,90]:[0,30])){const x=(bx+o*3)%span-60,y=HZ-(coast?90:110)+o*.3+Math.sin(t*.8+o)*4;fishBird(c,x,y,coast?1:.75,Math.sin(t*6+o)*2.2)}
 if(sp==='off_weeds'){const x=W*.6+Math.cos(t*.22)*80,y=HZ-78+Math.sin(t*.44)*10,tl=Math.sin(t*.22)*.15;c.save();c.translate(x,y);c.rotate(tl);fishPoly(c,[-30,0,-14,-8,-3,-1,0,-2,3,-1,14,-8,30,0,14,-5,3,2,-3,2,-14,-5],'#16181c');fishE(c,0,0,2.4,5,'#16181c');c.strokeStyle='#16181c';c.lineWidth=1.1;fishLn(c,0,3,-3,11);fishLn(c,0,3,3,11);fishPoly(c,[2,-3,6,-4,2,-1],'#9aa0a6');c.restore()}
 c.restore()}

/* ---- the water: colour, sky reflection, mirrored shore, sun/moon glitter ---- */
function fishReflArt(c2,e,far){
 c2.save();c2.translate(0,2*HZ);c2.scale(1,-1);c2.drawImage(far.cv,far.x0,far.y0,far.w,far.h);c2.restore();
 c2.globalCompositeOperation='source-atop';c2.fillStyle=fishRGBA(LOC[S.loc].water[0],.4);c2.fillRect(e.x0,e.y0,e.w,e.h);
 c2.globalCompositeOperation='destination-in';const g=c2.createLinearGradient(0,HZ,0,HZ+e.h);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');c2.fillStyle=g;c2.fillRect(e.x0,e.y0,e.w,e.h);
 c2.globalCompositeOperation='source-over'}
function fishWater(c,t,s2,sun,far,pf){
 const loc=LOC[S.loc];
 // the far shore mirrored in the water, broken into wobbling slices by little waves
 const rf=fishLayer('refl',-FISH_M,HZ,W+2*FISH_M,Math.min(130,HZ*.7),(c2,e)=>{e.noTrim=true;fishReflArt(c2,e,far)});rf.used=fishArt.frame;
 const sl=Math.max(3,5/fishL.k),s=fishL.k*fishL.dpr,wind=S.weather==='wind'?2.2:1;
 c.globalAlpha=S.weather==='rain'?.35:.75;
 for(let sy=0,i=0;sy<rf.h;sy+=sl,i++){const sh=Math.min(sl,rf.h-sy),py=Math.floor(sy*s),ph=Math.min(rf.cv.height-py,Math.ceil(sh*s)+1);if(ph<=0)break;
  const amp=(.35+sy*.05)*wind,wob=Math.sin(t*1.6+i*.8)*amp+Math.sin(t*.7+i*.23)*amp*.6;
  c.drawImage(rf.cv,0,py,rf.cv.width,ph,rf.x0+pf+wob,HZ+sy,rf.w,ph/s)}
 c.globalAlpha=1;
 // sun / moon glitter path
 if(sun&&sun.y<HZ){const k=(S.weather==='rain'?.15:S.weather==='cloud'?.45:1)*(sun.moon?.5*(.25+.75*(sun.lit==null?1:sun.lit)):1);const span=Math.min(230,fishBot()-HZ-8);
  for(let i=0;i<34;i++){const q=i/34,y=HZ+2+Math.pow(q,1.5)*span,w=(4+q*28)*(sun.moon?.7:1),x=sun.x+Math.sin(t*1.3+i*1.7)*(2+q*16)+Math.sin(i*3.1)*q*16;
   const a=(.3+.7*Math.max(0,Math.sin(t*3.6+i*2.3)))*(1-q*.55)*k*.8;c.fillStyle=fishRGBA(sun.glit,a);c.fillRect(x-w/2,y,w,1.1+q*1.7)}}
}
/* ---- things lying under / on the water, cached ---- */
function fishMidUnder(c,e){
 const id=S.loc,sp=F.spot?F.spot.id:'',bot=fishBot(),R=srand(hash(sp||id)%9000+3);
 if(id!=='flats'&&!['pond_deep','lake_basin','pier_surf','deep_wreck'].includes(sp))return false;
 if(id==='flats'){
  if(sp==='flats_flat'){c.fillStyle='rgba(250,240,200,.16)';c.fillRect(0,HZ,W,H-HZ)}
  for(let i=0;i<16;i++){const y=HZ+14+R()*(H-HZ-14),p=fishPer(y),rx=(22+R()*50)*(.3+p*.9);fishE(c,R()*W,y,rx,rx*.2,i%3?'rgba(245,232,185,.17)':'rgba(30,95,75,.2)')}
  if(sp==='flats_channel'){c.fillStyle='rgba(12,70,120,.42)';c.beginPath();c.moveTo(0,HZ+20);for(let x=0;x<=W;x+=20)c.lineTo(x,HZ+18+Math.sin(x*.01)*4);for(let x=W;x>=0;x-=20)c.lineTo(x,HZ+56+Math.sin(x*.013+1)*6);c.closePath();c.fill()}
 }
 if(sp==='pond_deep'){const g=c.createRadialGradient(W*.62,HZ+(bot-HZ)*.45,10,W*.62,HZ+(bot-HZ)*.45,W*.45);g.addColorStop(0,'rgba(5,20,15,.4)');g.addColorStop(1,'rgba(5,20,15,0)');c.fillStyle=g;c.fillRect(0,HZ,W,H-HZ)}
 if(sp==='lake_basin'){const g=c.createLinearGradient(0,HZ+20,0,bot);g.addColorStop(0,'rgba(5,20,45,0)');g.addColorStop(1,'rgba(5,20,45,.35)');c.fillStyle=g;c.fillRect(0,HZ,W,H-HZ)}
 if(sp==='pier_surf'){c.fillStyle='rgba(210,225,190,.16)';c.fillRect(0,HZ+58,W,34)}
 if(sp==='deep_wreck'){ // an old wreck lying on the bottom, seen dimly through the water
  const wy=HZ+clamp((bot-HZ)*.6,90,210),wx=W*.62,s=clamp(W/900,.7,1.2);
  c.save();c.translate(wx,wy);c.rotate(-.1);c.globalAlpha=.34;c.fillStyle='#031326';
  c.beginPath();c.moveTo(-120*s,-8*s);c.lineTo(110*s,-14*s);c.quadraticCurveTo(142*s,-10*s,128*s,10*s);c.lineTo(-100*s,22*s);c.quadraticCurveTo(-130*s,12*s,-120*s,-8*s);c.fill();
  c.fillRect(-46*s,-32*s,50*s,22*s);c.fillRect(-30*s,-44*s,14*s,14*s);c.strokeStyle='#031326';c.lineWidth=4*s;fishLn(c,24*s,-14*s,50*s,-72*s);fishLn(c,-84*s,-8*s,-92*s,-42*s);c.lineWidth=2*s;fishLn(c,50*s,-72*s,90*s,-20*s);
  c.globalAlpha=.2;fishE(c,0,24*s,190*s,16*s);c.globalAlpha=.25;c.fillStyle='#0b3554';for(let k=0;k<5;k++)fishE(c,-70*s+k*36*s,4*s,4*s,4*s);c.restore()}
}
function fishMidOver(c,e){
 const id=S.loc,sp=F.spot?F.spot.id:'',bot=fishBot(),M=FISH_M,R=srand(hash(sp||id)%9000+5);
 if(id!=='pond'&&id!=='river'&&!['lake_weeds','lake_point','pier_pilings','flats_mangrove','flats_channel','off_weeds','deep_wall'].includes(sp))return false;
 if(id==='pond'){ // lily pads (lots of them at Lily Pad Cove)
  const lily=sp==='pond_lily',n=lily?38:8;
  for(let i=0;i<n;i++){const x=lily?272+R()*(W*.9-272):300+R()*150,y=lily?HZ+16+Math.pow(R(),1.3)*(bot-HZ-36):HZ+60+R()*Math.max(10,bot-HZ-90);
   const p=fishPer(y),rx=5+p*20,ry=rx*(.28+p*.1),a=R()*6.28;fishE(c,x+1,y+1.5,rx,ry,'rgba(0,0,0,.16)');
   c.fillStyle=R()<.5?'#3d7a35':'#4c8c3d';c.beginPath();c.ellipse(x,y,rx,ry,0,a+.28,a+6.05);c.lineTo(x,y);c.closePath();c.fill();
   c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=.7;for(let k=0;k<4;k++){const b=a+1.2+k*1.3;fishLn(c,x,y,x+Math.cos(b)*rx*.8,y+Math.sin(b)*ry*.8)}
   if(lily&&R()<.25){const fr=2.2+p*4;for(let k=0;k<7;k++){const b=k/7*6.28;fishE(c,x+Math.cos(b)*fr*.8,y-fr*.6+Math.sin(b)*fr*.3,fr*.55,fr*.3,k%2?'#f7b6cc':'#fbd3e0')}fishE(c,x,y-fr*.7,fr*.35,fr*.3,'#ffd84a')}}
 }
 if(id==='river'){
  const list=sp==='river_riffle'?[[.46,26,12],[.62,14,8],[.8,52,17],[.36,80,11],[.93,22,9]]:[[.6,30,11],[.86,62,15]];for(const[fx,dy,r]of list)fishBoulder(c,W*fx,HZ+dy,r);
  if(sp==='river_bank'){const ux=W*.7;
   fishE(c,W*.88,HZ+31,W*.22,13,'rgba(5,25,30,.45)');
   fishPoly(c,[ux,HZ+18,ux+20,HZ+4,ux+60,HZ-4,W+M,HZ-10,W+M,HZ+26],'#5a3e28');
   fishPoly(c,[ux-4,HZ+18,ux+20,HZ+2,ux+60,HZ-6,W+M,HZ-12,W+M,HZ-4,ux+60,HZ+2,ux+22,HZ+9,ux+4,HZ+20],'#4f7d3a');
   fishPoly(c,[ux+6,HZ+20,W+M,HZ+27,W+M,HZ+34,ux+12,HZ+24],'rgba(0,0,0,.45)');
   c.strokeStyle='#3a2616';c.lineWidth=1.1;for(let x=ux+10;x<W+M;x+=8+R()*10){const y=HZ+19+(x-ux)*.04,l=4+R()*9;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+3,y+l*.3,x-3,y+l*.6,x+(R()-.5)*5,y+l);c.stroke()}
   c.strokeStyle='#5f8f42';c.lineWidth=1.3;for(let x=ux;x<W+M;x+=4+R()*5){const y=HZ+16-(x-ux)*.12*(x<ux+60?1:.3)+(x>ux+60?-5:0),l=3+R()*6;fishLn(c,x,y,x+2+R()*3,y+l)}
   c.fillStyle='#4a3424';c.fillRect(ux+78,HZ-14,4,12);fishPine(c,ux+80,HZ-8,92,'#1e3c2a');fishPine(c,ux+130,HZ-10,64,'#24462f')}
 }
 if(sp==='lake_weeds'){for(let i=0;i<80;i++){const x=W*.34+R()*(W*.66+M),y=HZ+26+R()*44,p=fishPer(y),h=(5+R()*10)*(.6+p*2.2);
  c.strokeStyle=R()<.5?'#6b8a3c':'#5a7a32';c.lineWidth=.7+p*1.2;fishLn(c,x,y,x+(R()-.5)*3,y-h);if(R()<.3)fishE(c,x,y-h*.85,.9+p,2+p*2,'#6b4a2a');if(R()<.4)fishE(c,x+3,y+1,2+p*6,.8+p*1.6,'#4d7432')}}
 if(sp==='lake_point'){
  fishPoly(c,[W*.64,HZ+26,W*.7,HZ+12,W*.76,HZ-2,W*.84,HZ-10,W+M,HZ-14,W+M,HZ+40,W*.9,HZ+36],'#867f76');
  for(let k=0;k<9;k++){const q=k/8,x=W*(.67+q*.33)+R()*10,y=HZ+30-q*6+R()*6;fishRock(c,x,y,(12+R()*16)*(1-q*.3),(8+R()*8)*(1-q*.3),k%2?'#938b80':'#7d766d')}c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.2;c.beginPath();c.moveTo(W*.64,HZ+27);c.lineTo(W*.9,HZ+37);c.lineTo(W+M,HZ+41);c.stroke();
  for(let k=0;k<5;k++)fishPine(c,W*(.78+k*.05),HZ-6-k*1.5,46+R()*24,k%2?'#1d3a2a':'#24452f');
 }
 if(sp==='pier_pilings'){ // the T-head of the pier, standing in the water
  const xa=W*.44,y0=HZ+3,wl=HZ+38;c.strokeStyle='#5e4632';c.lineWidth=1.2;fishLn(c,xa,y0-8,W+M,y0-8);for(let x=xa;x<W+M;x+=18)fishLn(c,x,y0,x,y0-8);
  for(let x=xa+6;x<W+M;x+=24){c.fillStyle='#4a3828';c.fillRect(x-2.5,y0+5,5,wl-y0-5);c.fillStyle='rgba(30,20,10,.3)';c.fillRect(x-2.5,wl+1,5,14);c.fillStyle='#d2cab5';for(let k=0;k<5;k++)fishE(c,x-2+R()*4,wl-3+R()*3,.8,.8);c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=.8;c.beginPath();c.ellipse(x,wl,4.5,1.1,0,0,7);c.stroke();
   c.strokeStyle='#4b3725';c.lineWidth=.9;if(x+24<W+M){fishLn(c,x,y0+6,x+24,wl-8);fishLn(c,x+24,y0+6,x,wl-8)}}
  c.fillStyle='#7d6142';c.fillRect(xa,y0,W+M-xa,4);c.fillStyle='#5e4632';c.fillRect(xa,y0+4,W+M-xa,2);
  for(const px of[W*.6,W*.79]){c.fillStyle='#2c3440';c.fillRect(px,y0-9,3,9);fishE(c,px+1.5,y0-10.5,1.8,1.8);c.strokeStyle='#2c3440';c.lineWidth=.6;fishLn(c,px+2,y0-6,px+16,y0-20)}
 }
 if(sp==='flats_mangrove'){fishE(c,W*.9,HZ+36,W*.2,10,'rgba(0,40,30,.3)');fishMangroves(c,W*.74,W+M+30,HZ+32,3.2,47)}
 if(sp==='flats_channel'){ // channel markers: green squares (odd numbers) and red triangles (even numbers)
  const mk=(x,y,red,n)=>{c.fillStyle='#6b5236';c.fillRect(x-1.2,y-26,2.4,26);c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.8;c.beginPath();c.ellipse(x,y,4,1,0,0,7);c.stroke();
   if(red)fishPoly(c,[x,y-38,x+7,y-25,x-7,y-25],'#c0392b');else{c.fillStyle='#1e8a4a';c.fillRect(x-6,y-37,12,11)}c.fillStyle='#fff';c.font='bold 6px system-ui,sans-serif';c.textAlign='center';c.fillText(n,x,red?y-27.5:y-29.5)};
  mk(W*.52,HZ+24,false,'3');mk(W*.8,HZ+40,true,'4')}
 if(sp==='off_weeds'){for(let m=0;m<7;m++){const q0=m/7,x0=W*.24+q0*W*.8+R()*20,y0=HZ+22+q0*52+(R()-.5)*10,p=fishPer(y0),len=(40+R()*60)*(.6+p*2);
   c.strokeStyle='rgba(150,110,30,.75)';c.lineWidth=(2+p*5);c.lineCap='round';c.beginPath();c.moveTo(x0,y0);for(let k=1;k<=6;k++)c.lineTo(x0+len*k/6,y0+Math.sin(k*1.7+m)*(1+p*3));c.stroke();
   for(let k=0;k<16;k++){const x=x0+R()*len,y=y0+(R()-.5)*(3+p*6),rx=(1.5+R()*3.5)*(.6+p*2);fishE(c,x,y,rx,rx*.38,k%3?'#c79a35':'#a97f27');if(k%4===0)fishE(c,x-rx*.3,y-rx*.1,rx*.45,rx*.14,'#e6c25e')}}}
 if(sp==='deep_wall'){const cx=W*.76;
  fishPoly(c,[cx,HZ+26,cx+W*.02,HZ-12,cx+W*.06,HZ-50,cx+W*.12,HZ-74,W+M,HZ-86,W+M,HZ+40],'#302c2e');
  c.strokeStyle='rgba(0,0,0,.32)';c.lineWidth=1.2;for(let x=cx+6;x<W+M;x+=7){const top=HZ-Math.min(86,(x-cx)/(W*.24)*86);fishLn(c,x,Math.max(top+6,HZ-86),x+1,HZ+30)}
  fishPoly(c,[cx,HZ+26,cx+W*.02,HZ-12,cx+W*.06,HZ-50,cx+W*.06+6,HZ-46,cx+W*.02+5,HZ-10,cx+6,HZ+28],'rgba(255,255,255,.07)');
  fishPoly(c,[cx+W*.06,HZ-50,cx+W*.12,HZ-74,W+M,HZ-86,W+M,HZ-80,cx+W*.12,HZ-69,cx+W*.06,HZ-46],'#2c4430');
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=1.5;c.beginPath();c.moveTo(cx-2,HZ+27);c.lineTo(W+M,HZ+41);c.stroke()}
}
/* ---- where the kid stands (bank / rocks / pier), cached ---- */
function fishStandArt(c,e){
 const st=LOC[S.loc].stand,sp=F.spot?F.spot.id:'',[ax,ay]=standXY(),M=FISH_M,R=srand(51);
 if(st==='bank'){const dock=sp==='pond_dock';
  const pts=dock?[-M,HZ+14,30,HZ+18,62,HZ+28,80,HZ+44,90,HZ+80,96,H+5,-M,H+5]:[-M,HZ+8,40,HZ+11,120,HZ+20,200,HZ+32,248,HZ+46,270,HZ+62,284,HZ+92,298,H+5,-M,H+5];
  c.save();c.translate(6,3);fishPoly(c,pts,'#5e4026');c.restore();c.save();c.translate(2.5,1.2);fishPoly(c,pts,'#86664a');c.restore();
  const g=c.createLinearGradient(0,HZ,0,H);g.addColorStop(0,'#6fa047');g.addColorStop(1,'#3b6629');c.fillStyle=g;fishPoly(c,pts);
  c.save();fishPoly(c,pts,'rgba(0,0,0,0)');c.clip();
  const cols=['#86bd58','#5a8c3a','#4a7a30','#9acb6a'];for(let k=0;k<4;k++){c.strokeStyle=cols[k];c.lineWidth=.9;c.beginPath();for(let i=0;i<150;i++){const x=-M+R()*(330+M),y=HZ+6+R()*(H-HZ),l=(2+R()*5)*(.6+fishPer(y)*1.5);c.moveTo(x,y);c.lineTo(x+(R()-.5)*2.5,y-l)}c.stroke()}
  if(!dock)fishE(c,ax-8,ay+3,40,7,'rgba(110,80,50,.42)');
  for(let i=0;i<30;i++){const x=-M+R()*(dock?110:290),y=HZ+20+R()*(H-HZ-20);fishE(c,x,y,1.4,1.2,['#ffe066','#ffffff','#c79bf2'][i%3])}
  c.restore();
  for(let i=0;i<6;i++){const y=HZ+52+i*14;fishE(c,(dock?84:268)+i*2.6+R()*6,y,3+R()*3,2,'#8d877c')}
  if(dock){const x0=26,x1=300;
   for(const x of[52,120,188,256,294]){c.fillStyle='#4e3a28';c.fillRect(x-4,ay+4,8,44);c.fillStyle='rgba(60,45,30,.35)';c.fillRect(x-4,ay+48,8,18);c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;c.beginPath();c.ellipse(x,ay+47,7,1.6,0,0,7);c.stroke()}
   c.fillStyle='#a88a62';c.fillRect(x0,ay-3,x1-x0,3.5);c.fillStyle='#7d6142';c.fillRect(x0,ay+.5,x1-x0,7);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=.8;for(let x=x0;x<x1;x+=9)fishLn(c,x,ay+.5,x,ay+7.5);
   c.fillStyle='#5e4632';c.fillRect(x0,ay+7.5,x1-x0,3);c.fillStyle='#555';c.fillRect(268,ay-5,10,2.5)}
 }
 else if(st==='wade'){
  const pts=[-M,HZ+34,30,HZ+38,80,HZ+52,112,HZ+78,124,HZ+120,130,H+5,-M,H+5];
  c.save();c.translate(4,2);fishPoly(c,pts,'#5a554d');c.restore();fishPoly(c,pts,'#958c7f');
  c.save();fishPoly(c,pts,'rgba(0,0,0,0)');c.clip();for(let i=0;i<220;i++){const x=-M+R()*(150+M),y=HZ+32+R()*(H-HZ),p=fishPer(y);fishE(c,x,y,(1.2+R()*2.6)*(.7+p),(1+R()*1.6)*(.7+p),['#a39a8c','#7e776d','#b4ab9c','#6f6a62'][i%4])}c.restore();
  fishRock(c,10,HZ+46,28,15,'#827d76');fishRock(c,112,HZ+70,34,17);fishRock(c,40,HZ+120,40,20,'#77736c');
  fishBoulder(c,262,HZ+124,16);fishBoulder(c,96,HZ+176,22);
 }
 else if(st==='pier'){
  const x1=304,wl=ay+Math.min(70,(H-ay)*.45),px=[16,86,156,226,296],Rb=srand(53);
  c.strokeStyle='#4b3725';c.lineWidth=3;for(let i=0;i<px.length-1;i++){fishLn(c,px[i],ay+16,px[i+1],wl-6);fishLn(c,px[i+1],ay+16,px[i],wl-6)}
  for(const x of px){const g=c.createLinearGradient(x-5,0,x+5,0);g.addColorStop(0,'#5a4430');g.addColorStop(1,'#3a2a1c');c.fillStyle=g;c.fillRect(x-5,ay+12,10,H-ay);
   c.fillStyle='#d4cdb8';for(let k=0;k<10;k++)fishE(c,x-4+Rb()*8,wl-5+Rb()*6,1,1);c.fillStyle='rgba(60,110,70,.6)';c.fillRect(x-5,wl+1,10,5);
   c.fillStyle=fishRGBA(LOC[S.loc].water[1],.55);c.fillRect(x-5,wl+5,10,H-wl);c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();c.ellipse(x,wl+2,8,2,0,0,7);c.stroke()}
  c.strokeStyle='#6b4c30';c.lineWidth=3.2;for(const x of[6,66,126,186,246,300])fishLn(c,x,ay-2,x,ay-34);c.strokeStyle='#7d5a3a';c.lineWidth=2.6;fishLn(c,-M,ay-33,302,ay-33);fishLn(c,-M,ay-18,302,ay-18);
  c.fillStyle='#b0926a';c.fillRect(-M,ay-4,x1+M,4.5);c.fillStyle='#8a6a44';c.fillRect(-M,ay,x1+M,9);c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=.8;for(let x=-M;x<x1;x+=8)fishLn(c,x,ay,x,ay+9);c.fillStyle='#5e4329';c.fillRect(-M,ay+9,x1+M,5);
  // 5-gallon bait bucket
  fishRR(c,256,ay-15,12,15,2);c.fillStyle='#f4f4f0';c.fill();c.fillStyle='#d9d9d2';c.fillRect(256,ay-15,12,2);c.strokeStyle='#999';c.lineWidth=.8;c.beginPath();c.arc(262,ay-15,6,Math.PI,0);c.stroke();
  if(sp==='pier_end'){ // end post with a brown pelican resting on it
   c.fillStyle='#4a3626';c.fillRect(292,ay-42,9,42);fishE(c,296.5,ay-42,4.5,1.4,'#3a2a1c');
   c.save();c.translate(296,ay-43);fishE(c,0,-9,11,6.5,'#7d6b5a');fishE(c,-6,-8,6,4,'#5e4f42');c.strokeStyle='#f1ece0';c.lineWidth=3.2;c.beginPath();c.moveTo(5,-13);c.quadraticCurveTo(9,-18,5,-22);c.stroke();
   fishE(c,5,-23,3.4,3,'#f1ece0');fishE(c,4.5,-25,2.2,1,'#f3d66b');c.fillStyle='#c9a36b';c.beginPath();c.moveTo(7,-24);c.lineTo(9,-23);c.lineTo(8,-10);c.lineTo(6,-12);c.closePath();c.fill();fishE(c,6.4,-23.4,.7,.7,'#222');
   c.strokeStyle='#3a3a3a';c.lineWidth=1;fishLn(c,-2,-3,-2,0);fishLn(c,2,-3,2,0);c.restore()}
 }
}
/* ---- boats (they bob, so they are drawn live: part 0 = behind the kid, 1 = in front) ---- */
function fishLap(c,x0,x1,y,t){ // water lapping against a hull at y
 const loc=LOC[S.loc],col=mix(loc.water[0],loc.water[1],fishPer(y));c.fillStyle=fishRGBA(col,.92);c.beginPath();c.moveTo(x0,y+14);for(let x=x0;x<=x1;x+=6)c.lineTo(x,y+Math.sin(x*.15+t*2.2)*1.3);c.lineTo(x1,y+14);c.closePath();c.fill();
 c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();for(let x=x0;x<=x1;x+=6){const yy=y+Math.sin(x*.15+t*2.2)*1.3;x===x0?c.moveTo(x,yy):c.lineTo(x,yy)}c.stroke()}
function fishLakeBoat(c,ax,ay,part,t){
 if(!part){c.fillStyle='#2b2b2b';c.fillRect(44,ay-14,5,40);fishPoly(c,[42,ay+24,52,ay+24,50,ay+28,42,ay+28],'#2b2b2b');fishRR(c,32,ay-38,26,22,6);c.fillStyle='#1f1f1f';c.fill();c.fillStyle='#c9ced2';c.fillRect(34,ay-30,22,3);c.fillStyle='#444';c.fillRect(54,ay-19,14,3.5);c.fillRect(48,ay-16,9,6);
  c.strokeStyle='#bbb';c.lineWidth=1.2;fishLn(c,30,ay-12,30,ay-48);
  c.strokeStyle='#666';c.lineWidth=2;fishLn(c,300,ay-36,304,ay+26);fishRR(c,292,ay-42,16,7,3);c.fillStyle='#1d1d1d';c.fill();
  fishPoly(c,[60,ay-10,292,ay-14,296,ay-6,62,ay-4],'#2e4630');c.fillStyle='#8a6a44';c.fillRect(92,ay-13,36,4);return}
 fishPoly(c,[55,ay-10,288,ay-12,314,ay-22,304,ay+2,284,ay+16,64,ay+16,55,ay+8],'#3f5a3a');
 fishPoly(c,[55,ay-12,288,ay-14,314,ay-24,314,ay-20,288,ay-10,55,ay-8],'#2b3f28');
 fishPoly(c,[55,ay+4,300,ay+2,284,ay+16,64,ay+16,55,ay+8],'rgba(0,0,0,.18)');
 c.fillStyle='rgba(255,255,255,.28)';for(let x=70;x<290;x+=12)c.fillRect(x,ay-4,1.4,1.4);
 fishLap(c,40,322,ay+11,t)}
function fishSkiff(c,ax,ay,part,t){
 if(!part){c.strokeStyle='#e6dcc0';c.lineWidth=2.4;fishLn(c,22,ay+30,30,ay-128);
  c.fillStyle='#444';c.fillRect(31,ay-12,4,36);c.fillRect(34,ay-12,10,6);fishRR(c,20,ay-32,26,21,6);c.fillStyle='#f1f1ef';c.fill();c.fillStyle='#2a8ab8';c.fillRect(21,ay-24,24,3);
  c.strokeStyle='#cfd6da';c.lineWidth=2.2;fishLn(c,50,ay-6,54,ay-50);fishLn(c,94,ay-6,90,ay-50);fishLn(c,52,ay-28,92,ay-28);c.fillStyle='#e9edf0';c.fillRect(46,ay-53,52,4);return}
 fishPoly(c,[40,ay-6,292,ay-6,324,ay-13,312,ay+8,292,ay+18,48,ay+18],'#f4f4f0');
 fishPoly(c,[42,ay+4,300,ay+4,310,ay+1,310,ay+5,300,ay+8,44,ay+8],'#2a8ab8');
 fishPoly(c,[44,ay+9,300,ay+9,292,ay+18,48,ay+18],'rgba(0,0,0,.1)');
 fishLap(c,24,330,ay+12,t)}
function fishSportBoat(c,ax,ay,part,t){
 const deep=S.loc==='deep',sp=F.spot?F.spot.id:'',hull=deep?'#1f3550':'#f4f6f8',trim=deep?'#c9a54a':'#1e4f8c',M=FISH_M;
 if(!part){
  // tower with hardtop + outriggers (spread out while trolling, stowed up otherwise)
  c.strokeStyle='#d5dbe0';c.lineWidth=2.6;fishLn(c,70,ay-70,74,ay-122);fishLn(c,118,ay-70,114,ay-122);fishRR(c,50,ay-128,90,7,3);c.fillStyle='#eef2f5';c.fill();
  const tr=sp==='off_blue',ob=[112,ay-118],rig=[];
  for(const[a,l,col]of tr?[[-.3,300,'#c7cdd2'],[-.42,250,'#dde2e6']]:[[-1.12,118,'#c7cdd2'],[-1.22,108,'#dde2e6']]){const tx=ob[0]+Math.cos(a)*l,ty=ob[1]+Math.sin(a)*l;c.strokeStyle=col;c.lineWidth=2;fishLn(c,ob[0],ob[1],tx,ty);rig.push([tx,ty])}
  if(tr){c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.7;[[W*.8,HZ+24],[W*.64,HZ+36]].forEach(([wx,wy],i)=>{const[tx,ty]=rig[i];c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo((tx+wx)/2,Math.max(ty,wy)-10,wx,wy);c.stroke();
   const sk=Math.sin(t*5+i*2);fishE(c,wx,wy+1,4+sk,1.4,'rgba(255,255,255,.75)');if(sk>.5)fishE(c,wx-3,wy-2,1.5,1.5,'rgba(255,255,255,.8)')})}
  fishPoly(c,[-M,ay,-M,ay-70,112,ay-70,130,ay-40,130,ay],deep?'#e3e7ea':'#eef1f4');
  fishPoly(c,[-M,ay-62,108,ay-62,120,ay-44,-M,ay-44],'#22303c');c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=2;for(let x=10;x<100;x+=34)fishLn(c,x,ay-46,x+12,ay-60);
  c.fillStyle='rgba(34,48,60,.85)';c.fillRect(104,ay-38,20,36);
  c.strokeStyle='#cfd6db';c.lineWidth=1.4;fishLn(c,-M,ay-80,108,ay-80);for(let x=-M+8;x<110;x+=20)fishLn(c,x,ay-70,x,ay-80);
  fishPoly(c,[130,ay,130,ay-24,312,ay-24,316,ay],'#dfe5ea');c.fillStyle='#f7f9fb';c.fillRect(128,ay-27,190,3.5);
  for(const x of[172]){c.fillStyle='#9aa3aa';c.fillRect(x-1.5,ay-31,3,6);c.strokeStyle='#222';c.lineWidth=1.6;fishLn(c,x,ay-27,x-26,ay-96);fishE(c,x-4,ay-38,3,2.4,'#d4a62a')}
  c.fillStyle='#b8c0c6';c.fillRect(146,ay-24,6,24);fishRR(c,136,ay-32,26,8,3);c.fillStyle='#f5f5f2';c.fill();fishRR(c,132,ay-52,7,22,3);c.fill();c.fillStyle='#9aa3aa';c.fillRect(150,ay-14,16,2);
  c.fillStyle='#e9edf0';c.fillRect(-M,ay-3,320+M,3);c.fillStyle=hull;c.fillRect(312,ay-26,8,30);fishArt.rig=rig;return}
 fishPoly(c,[-M,ay-1,318,ay-1,326,ay+3,320,ay+46,-M,ay+46],hull);
 c.fillStyle=deep?'#2b4a6e':'#ffffff';c.fillRect(-M,ay-2,344+M,3);c.fillStyle=trim;c.fillRect(-M,ay+8,336+M,3.5);
 fishPoly(c,[-M,ay+26,322,ay+26,320,ay+46,-M,ay+46],'rgba(0,0,0,.12)');
 c.font='italic bold 12px Georgia,serif';c.textAlign='left';c.fillStyle=trim;c.fillText('Tight Lines',30,ay+24);
 if(sp==='off_blue'){ // prop wash trailing behind the boat while trolling
  for(let i=0;i<40;i++){const q=i/40,x=322+q*Math.min(320,W-330),y=ay+40+Math.sin(i*2.3+t*3)*(2+q*8),a=.7*(1-q);fishE(c,x,y,3+q*7,1+q*1.6,'rgba(255,255,255,'+a+')')}}
 fishLap(c,-M,336,ay+38,t)}

/* ---- the cooler next to the kid: shows how many fish you are carrying ---- */
function fishCooler(c,x,y,sc){
 const n=(S.cooler||[]).length,cap=coolerCap(),full=n>=cap,w=31*sc,h=19*sc;
 fishE(c,x+2*sc,y,w*.6,3*sc,'rgba(0,0,0,.22)');
 fishRR(c,x-w/2,y-h,w,h,3*sc);c.fillStyle=full?'#d8443a':'#2f86d0';c.fill();c.fillStyle='rgba(0,0,0,.14)';c.fillRect(x-w/2+2*sc,y-4*sc,w-4*sc,2.5*sc);
 if(n>0){c.save();c.translate(x+w*.28,y-h-3*sc);c.rotate(-.5);c.fillStyle='#7f9a8a';c.beginPath();c.moveTo(0,0);c.lineTo(-4*sc,-7*sc);c.lineTo(0,-4.5*sc);c.lineTo(4*sc,-7*sc);c.closePath();c.fill();c.restore()} // a tail sticking out
 fishRR(c,x-w/2-1*sc,y-h-5*sc,w+2*sc,6*sc,2.5*sc);c.fillStyle='#f4f6f8';c.fill();c.fillStyle='#cfd6dc';c.fillRect(x-6*sc,y-h-6.5*sc,12*sc,2*sc);
 c.font='bold '+(10.5*sc)+'px system-ui,-apple-system,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(n+'/'+cap,x,y-h*.5+.5*sc);c.textBaseline='alphabetic'}

/* ---- foreground plants that sway in the wind (live) ---- */
function fishCattail(c,x,y,h,sw,head){
 c.strokeStyle='#5d7f35';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+sw*.3,y-h*.5,x+sw,y-h);c.stroke();
 c.strokeStyle='#6f9640';c.lineWidth=2.2;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-6+sw*.2,y-h*.4,x-10+sw*.7,y-h*.72);c.moveTo(x,y);c.quadraticCurveTo(x+5+sw*.2,y-h*.35,x+9+sw*.6,y-h*.6);c.stroke();
 if(head){const q=.8,bx=(1-q)*(1-q)*x+2*(1-q)*q*(x+sw*.3)+q*q*(x+sw),by=(1-q)*(1-q)*y+2*(1-q)*q*(y-h*.5)+q*q*(y-h);c.save();c.translate(bx,by);c.rotate(sw*.012);fishRR(c,-2.6,-7,5.2,13,2.6);c.fillStyle='#6b4026';c.fill();c.restore()}}
function fishFg(c,t){
 const id=S.loc,sp=F.spot?F.spot.id:'',wind=S.weather==='wind'?2.2:S.weather==='rain'?1.4:1,R=srand(61);
 if(id==='pond'){const dock=sp==='pond_dock',base=dock?[[92,HZ+96],[98,HZ+118],[102,HZ+140]]:[[244,HZ+48],[254,HZ+54],[264,HZ+62],[272,HZ+74],[280,HZ+88],[288,HZ+104],[294,HZ+122]];
  for(const[bx,by]of base)for(let k=0;k<3;k++){const x=bx+(R()-.5)*12,h=dock?24+R()*22:34+R()*36,sw=Math.sin(t*1.3*wind+x*.13+k)*(2+h*.05)*wind;fishCattail(c,x,by+R()*4,h,sw,R()<.65)}}
 if(id==='lake'){for(let k=0;k<14;k++){const x=4+R()*44,y=HZ+64+R()*10,h=30+R()*36,sw=Math.sin(t*1.2*wind+k)*(1.5+h*.04)*wind;c.strokeStyle=k%2?'#5d7f35':'#6f9640';c.lineWidth=1.6;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+sw*.3,y-h*.5,x+sw,y-h);c.stroke();if(k%3===0){c.save();c.translate(x+sw*.85,y-h*.85);c.rotate(sw*.02);fishRR(c,-1.4,-4,2.8,7,1.4);c.fillStyle='#6b4a2a';c.fill();c.restore()}}}
 if(id==='river'){const alp=sp==='river_alpine';for(let k=0;k<16;k++){const x=-10+R()*110,y=HZ+40+R()*30+k*2,h=8+R()*14,sw=Math.sin(t*1.5*wind+k)*1.5*wind;c.strokeStyle=k%2?'#7d9a4a':'#5f7f38';c.lineWidth=1.2;for(let j=-1;j<=1;j++){c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+j*3,y-h*.6,x+j*5+sw,y-h);c.stroke()}
  if(alp&&k%2===0){const fx=x+sw,fy=y-h-2;for(let j=0;j<4;j++)fishE(c,fx,fy-j*2.4,1.6-j*.25,1.4,j%2?'#8a6de0':'#a58af0')}else if(alp)fishE(c,x+sw,y-h,1.8,1.8,'#ffd84a')}}
}

/* ---- lights that glow after dark (windows, lighthouse, ship, boat lights, Night Drift) ---- */
function fishLights(c,t,dk,pf){
 const a=clamp(dk/.42,0,1),sp=F.spot?F.spot.id:'',drift=sp==='deep_drift';if(a<=.02&&!drift)return;
 const glow=(x,y,r,col,al)=>{if(al<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,fishRGBA(col,al));g.addColorStop(1,fishRGBA(col,0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
 c.save();const list=[];
 for(const[slot,dx]of[['far',pf],['midO',0],['stand',0]]){const e=fishArt.caches[slot];if(!e||e.used!==fishArt.frame)continue;for(const l of e.lights)list.push([l,dx])}
 for(const[l,dx]of list)if(l.w){c.fillStyle=fishRGBA(l.col,.95*a);c.fillRect(l.x+dx-l.w/2,l.y-l.h/2,l.w,l.h)}
 c.globalCompositeOperation='lighter';
 for(const[l,dx]of list)glow(l.x+dx,l.y,l.r,l.col,.5*a);
 const far=fishArt.caches.far;
 if(far&&far.data.lamp&&a>0){const x=far.data.lamp[0]+pf,y=far.data.lamp[1],ang=t*1.1,cx=Math.cos(ang),face=Math.max(0,Math.sin(ang)),len=Math.min(W*.6,420)*cx,sp2=10+Math.abs(len)*.05;
  const g=c.createLinearGradient(x,y,x+len,y);g.addColorStop(0,fishRGBA('#fff2b0',.42*a));g.addColorStop(1,fishRGBA('#fff2b0',0));c.fillStyle=g;c.beginPath();c.moveTo(x,y-1.5);c.lineTo(x+len,y-sp2);c.lineTo(x+len,y+sp2);c.lineTo(x,y+1.5);c.closePath();c.fill();
  glow(x,y,10+face*34,'#fff2b0',(.55+.45*face)*a)}
 const st=LOC[S.loc].stand,[ax,ay0]=standXY(),ay=ay0+fishArt.bob;
 const bl={boat:[30,ay-48],skiff:[72,ay-55],bigboat:[95,ay-131]}[st];if(bl&&a>0){glow(bl[0],bl[1],16,'#ffffff',.8*a);c.fillStyle='rgba(255,255,255,'+a+')';c.fillRect(bl[0]-1.2,bl[1]-1.2,2.4,2.4)}
 if(a>.25&&fishArt.head){const[hx,hy]=fishArt.head;glow(hx,hy,9,'#fffbe8',.6*a);c.fillStyle='rgba(255,255,240,'+a+')';c.fillRect(hx-1.3,hy-1.1,2.6,2.2)} // the kid's headlamp
 if(drift){const al=.25+.75*a;
  c.fillStyle=fishRGBA('#fffbe0',.1*al);c.beginPath();c.moveTo(118,ay-124);c.lineTo(400,ay+34);c.lineTo(160,ay+34);c.closePath();c.fill();glow(118,ay-124,16,'#fffbe0',.85*al);
  let p=null;if(F.st==='wait'){const tg=targetXY(F.castDist);p=[tg.x,tg.y+22]}else if(F.st==='fight'&&F.fight&&F.fight.phase!=='jump'){const q=fishXY();p=[q.x+10,q.y-6]}
  if(p){glow(p[0],p[1],26,'#5dff8a',.5*al);c.globalCompositeOperation='source-over';c.fillStyle='rgba(170,255,185,'+(.85*al)+')';c.fillRect(p[0]-3.5,p[1]-1,7,2)}}
 c.restore()}

/* 🌙 moon in its real phase (f: 0 new → .5 full → 1 new; lit on the right while waxing, as seen from the northern half of the Earth) */
function fishMoon(c,x,y,r,f){c.save();c.fillStyle='rgba(40,52,88,.6)';c.beginPath();c.arc(x,y,r,0,7);c.fill();
 const wax=f<.5,k=Math.cos(2*Math.PI*f),H=Math.PI/2;c.beginPath();c.arc(x,y,r,-H,H,!wax);
 if(wax===(k>0))c.ellipse(x,y,r*Math.abs(k),r,0,H,-H,true);else c.ellipse(x,y,r*Math.abs(k),r,0,H,3*H,false);
 c.fillStyle='#eef2ff';c.fill();c.clip();fishE(c,x-4,y-3,3,3,'#d7dcef');fishE(c,x+5,y+4,2.2,2.2,'#d7dcef');c.restore()}
/* ---- sky: sun / moon / stars / clouds ---- */
function fishSky(c,t,h,s2,pc){
 let sun=null;
 if(h>5&&h<20){const p=(h-5)/15,warm=h<7.3||h>17.4;const x=80+p*(W-160)+pc,y=HZ-Math.sin(p*Math.PI)*160;
  const r=warm?120:80,g=c.createRadialGradient(x,y,4,x,y,r);g.addColorStop(0,warm?'rgba(255,190,120,.55)':'rgba(255,250,215,.45)');g.addColorStop(1,'rgba(255,240,200,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  c.globalAlpha=S.weather==='rain'?.35:S.weather==='cloud'?.7:1;fishE(c,x,y,20,20,warm?'#ffb36b':'#fff3b0');c.globalAlpha=1;sun={x,y,glit:warm?'#ffd29a':'#fffbe6',moon:false}}
 else{const p=((h+4)%24)/9,x=80+p*(W-160)+pc,y=HZ-Math.sin(clamp(p,0,1)*Math.PI)*150;
  const n=Math.round(46*W/960);for(let i=0;i<n;i++){const R=srand(i+1),sx=R()*W,sy=R()*HZ*.85;c.fillStyle='rgba(255,255,255,'+(.45+.45*Math.abs(Math.sin(t*1.5+i)))+')';c.fillRect(sx,sy,1.5,1.5)}
  const g=c.createRadialGradient(x,y,6,x,y,60);g.addColorStop(0,'rgba(220,230,255,.35)');g.addColorStop(1,'rgba(220,230,255,0)');c.fillStyle=g;c.fillRect(x-60,y-60,120,120);
  const mp=moonPhase();fishMoon(c,x,y,14,mp.f);sun={x,y,glit:'#dfe8ff',moon:true,lit:mp.lit}}
 // clouds: a few small ones on sunny days, a full deck when it's cloudy, dark when it rains
 const wx=S.weather,n=wx==='sun'?3:Math.ceil((W+240)/170),tint=mix(wx==='rain'?'#7d8796':'#ffffff',s2,wx==='rain'?.2:.3),sh=mix(tint,'#3a4660',.28);
 const yTop=Math.max(24,HZ-260),yBot=HZ-70;
 for(let i=0;i<n;i++){const R=srand(i*131+17),sc=(wx==='sun'?.55:1)*(.7+R()*.6),spd=(4+R()*5)*(wx==='wind'?3:1),span=W+300,x=((R()*span+t*spd)%span)-150+pc*(.5+sc*.5),y=yBot-R()*(yBot-yTop);
  c.globalAlpha=wx==='sun'?.8:.92;fishE(c,x,y+4*sc,62*sc,12*sc,sh);fishE(c,x-30*sc,y,30*sc,14*sc,tint);fishE(c,x+2*sc,y-9*sc,36*sc,21*sc,tint);fishE(c,x+36*sc,y-1*sc,28*sc,14*sc,tint);fishE(c,x-6*sc,y-14*sc,16*sc,9*sc,mix(tint,'#ffffff',.4))}
 c.globalAlpha=1;
 if(wx==='rain'){c.fillStyle='rgba(60,70,90,.25)';c.fillRect(0,0,W,HZ)}
 return sun}

/* Where the angler stands (bank, rocks in the river, boats, pier) — anchored to the left edge. */
function drawStand(t){
 const c=ctx,st=LOC[S.loc].stand,sp=F.spot?F.spot.id:'',[ax,ay0]=standXY();
 const floating=st==='boat'||st==='skiff'||st==='bigboat';
 const bob=floating?Math.sin(t*1.25)*(st==='bigboat'?2.4:1.6)*(S.weather==='wind'?1.7:1):0;fishArt.bob=bob;
 const ay=ay0+bob,sc=clamp(12.5/(10.5*fishL.k),1,2.1); // cooler label stays readable on small screens
 if(!floating)fishBlit(fishLayer('stand',-FISH_M,HZ-70,Math.min(W,340)+FISH_M,H-HZ+75,fishStandArt));
 if(st==='boat')fishLakeBoat(c,ax,ay,0,t);else if(st==='skiff')fishSkiff(c,ax,ay,0,t);else if(st==='bigboat')fishSportBoat(c,ax,ay,0,t);
 const cp=sp==='pond_dock'?[ax-52,ay-1]:{bank:[ax-52,ay+2],wade:[112,HZ+55],boat:[ax-62,ay-8],pier:[ax-52,ay-2],skiff:[ax-60,ay-4],bigboat:[ax-48,ay-2]}[st];
 fishCooler(c,cp[0],cp[1],sc);
 if(st!=='wade')drawAngler(ax,ay,st);
 else{ // wading: below the waterline the kid is only seen faintly through the water
  const wl=ay-22;c.save();c.beginPath();c.rect(0,0,W,wl);c.clip();drawAngler(ax,ay,st);c.restore();
  c.save();c.beginPath();c.rect(0,wl,W,H-wl);c.clip();c.globalAlpha=.3;drawAngler(ax,ay,st,true);c.restore();
  c.strokeStyle='rgba(230,245,255,.65)';c.lineWidth=1.6;c.beginPath();c.ellipse(ax+2,wl,19+Math.sin(t*3)*1.2,4,0,0,7);c.stroke();const q=(t*.6)%1;c.strokeStyle='rgba(230,245,255,'+(.45*(1-q))+')';c.beginPath();c.ellipse(ax+2,wl,22+q*26,5+q*5,0,0,7);c.stroke();
  c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();c.moveTo(ax+18,wl-1);c.quadraticCurveTo(ax+30,wl-3,ax+42,wl);c.stroke()}
 if(st==='boat')fishLakeBoat(c,ax,ay,1,t);else if(st==='skiff')fishSkiff(c,ax,ay,1,t);else if(st==='bigboat')fishSportBoat(c,ax,ay,1,t);
}
let tipPos={x:0,y:0};
function fishArm(c,sx,sy,hx,hy,l,col,w){ // two-segment arm with the elbow bending downward
 let dx=hx-sx,dy=hy-sy,d=Math.hypot(dx,dy)||1;if(d>2*l*.999){hx=sx+dx/d*2*l*.999;hy=sy+dy/d*2*l*.999;dx=hx-sx;dy=hy-sy;d=2*l*.999}
 const a=d/2,hh=Math.sqrt(Math.max(0,l*l-a*a));let px=-dy/d,py=dx/d;if(py<0){px=-px;py=-py}
 const ex=sx+dx/2+px*hh,ey=sy+dy/2+py*hh;c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.lineTo(hx,hy);c.stroke()}
/* Our kid angler — the same kid as on the island map (bucket hat, khaki fishing vest,
 outfit colours), seen from the side and bigger. Waders in the river, a life jacket on boats.
 Breathes when idle, cranks the reel while reeling, leans back when the line is tight. */
function drawAngler(x,y,st,again){
 const c=ctx,f=F.fight,o=outfit(),t=performance.now()/1000,AS=1.4,boat=st==='boat'||st==='skiff'||st==='bigboat',wade=st==='wade',big=st==='bigboat';
 const rodG=gear('rod');
 let tension=f?clamp(f.T/gear('line').test,0,1.2):0;if(F.st==='charge')tension=-F.power*.4;
 let lean=f?clamp(f.T/gear('line').test,0,1)*.2+(F.reeling?.03:0):0;
 if(F.st==='charge')lean=F.power*.16;else if(F.st==='cast')lean=-.14*Math.sin(clamp(F.castT/.6,0,1)*Math.PI);
 if(!again)fishArt.lean+=(lean-fishArt.lean)*.2;lean=fishArt.lean;
 const br=Math.sin(t*2.1)*.7+(F.reeling?Math.sin(t*13)*.25:0),cs=Math.cos(-lean),sn=Math.sin(-lean);
 const P=(lx,ly)=>{const dx=lx,dy=ly+27+br;return[x+AS*(dx*cs-dy*sn),y+AS*(-27+dx*sn+dy*cs)]};
 const pants=wade?'#3c5a3a':o.pants,skin=FISH_SKIN,shirt=o.shirt,dark=shade(shirt,-.3);
 // legs (local units, feet at 0)
 c.save();c.translate(x,y);c.scale(AS,AS);
 if(!wade)fishE(c,2,0,17,3,'rgba(0,0,0,.25)');
 fishRR(c,-6,-28,7,26,3);c.fillStyle=shade(pants,-.25);c.fill();fishRR(c,0,-28,7.5,26,3);c.fillStyle=pants;c.fill();
 fishRR(c,-7,-4.5,10,4.5,2);c.fillStyle=wade?'#2c442c':'#33251c';c.fill();fishRR(c,-.5,-4.5,11.5,4.5,2);c.fillStyle=wade?'#355235':'#4a3426';c.fill();
 fishRR(c,-8,-31,16,8,3);c.fillStyle=pants;c.fill();
 c.restore();
 // rod geometry (logical units) — base angle, bend and tip exactly as before; the hand comes from the body pose
 const[hx,hy]=P(15,-40);
 const base=-1.0;const len=(st==='bigboat'?110:st==='wade'&&S.gear.rod==='r4'?130:115)*1.12;
 const bend=tension*.9;const ang=base+bend;
 const tx=hx+Math.cos(ang)*len,ty=hy+Math.sin(ang)*len;
 const cx=hx+Math.cos(base)*len*.6,cy=hy+Math.sin(base)*len*.6;
 const dX=Math.cos(base),dY=Math.sin(base),nX=-dY,nY=dX; // along the rod / "under" the rod
 let rc;if(big)rc=[hx+dX*7-nX*6,hy+dY*7-nY*6];else if(rodG.fly)rc=[hx-dX*15+nX*5,hy-dY*15+nY*5];else rc=[hx-dX*3+nX*7.5,hy-dY*3+nY*7.5];
 const th=F.reeling?t*13:1.1,kx=rc[0]+nX*6*Math.cos(th)-dX*1.5,ky=rc[1]+nY*6*Math.cos(th)-dY*1.5;
 // far arm cranks the reel handle
 const[s2x,s2y]=P(-1,-48);c.strokeStyle='#c9d1d8';c.lineWidth=1.4;fishLn(c,rc[0],rc[1],kx,ky);
 fishArm(c,s2x,s2y,kx,ky,11.5*AS,dark,6*AS);fishE(c,kx,ky,3.2*AS*.85,3.2*AS*.85,shade(skin,-.12));
 // body, head and hat (leaning around the hips)
 c.save();c.translate(x,y);c.scale(AS,AS);c.translate(0,-27);c.rotate(-lean);c.translate(0,27+br);
 fishRR(c,-10,-54,20,28,7);c.fillStyle=shirt;c.fill();
 if(S.outfit==='flannel'){c.save();fishRR(c,-10,-54,20,28,7);c.clip();c.fillStyle='rgba(0,0,0,.2)';for(let i=0;i<5;i++)c.fillRect(-10,-52+i*6,20,2);for(let i=0;i<5;i++)c.fillRect(-9+i*5,-54,1.6,28);c.restore()}
 else{c.fillStyle='rgba(0,0,0,.12)';c.fillRect(-10,-50,4,22)}
 if(wade){fishRR(c,-10,-42,20,16,5);c.fillStyle='#3c5a3a';c.fill();c.strokeStyle='#2a3f29';c.lineWidth=1.6;fishLn(c,-3,-42,-5,-54);fishRR(c,-10,-53,15,14,4);c.fillStyle=FISH_VEST;c.fill();fishRR(c,-1,-48,5,5,1.4);c.fillStyle=shade(FISH_VEST,-.22);c.fill()}
 else if(boat){fishRR(c,-11,-55,19,25,5);c.fillStyle='#ff8f1a';c.fill();c.fillStyle='#222';c.fillRect(-11,-46,19,2);c.fillRect(-11,-38,19,2);c.fillStyle='#9aa3aa';c.fillRect(3,-46.5,3,3);c.fillRect(3,-38.5,3,3);c.fillStyle='rgba(255,255,255,.55)';c.fillRect(-8,-52,2,4)}
 else{fishRR(c,-10,-53,16,23,5);c.fillStyle=FISH_VEST;c.fill();c.fillStyle=shade(FISH_VEST,-.22);fishRR(c,-1,-44,6,6,1.5);c.fill();fishRR(c,-1,-51,5,5,1.5);c.fill();fishE(c,-5.5,-48,2.8,2.2,'#efe7d2');c.strokeStyle='#8a8a8a';c.lineWidth=.8;c.beginPath();c.arc(-8,-35,1.6,0,7);c.stroke()}
 if(big){fishRR(c,-9,-33,23,7,3);c.fillStyle='#2d2d2d';c.fill();c.fillStyle='#b0b0b0';c.fillRect(11,-34,5,7)}
 c.fillStyle=skin;c.fillRect(0,-59,6,6);
 fishE(c,4,-66,11.5,11,skin);
 c.fillStyle=FISH_HAIR;fishE(c,-3.5,-70,8.5,6.5);fishE(c,-6.5,-63,3.6,5.5);
 fishE(c,-.5,-65,2.4,3,shade(skin,-.14));
 fishE(c,10,-67,1.5,2,'#222');fishE(c,10.5,-67.8,.5,.5,'#fff');c.strokeStyle=FISH_HAIR;c.lineWidth=1;fishLn(c,8,-70.6,12.4,-70.4);
 fishE(c,15.3,-64,2,1.7,shade(skin,-.05));fishE(c,9,-61.2,2.6,1.5,'rgba(255,120,120,.35)');
 const jump=f&&f.phase==='jump',shout=F.bite||jump||(F.st==='wait'&&F.nibT>0);c.strokeStyle='#7a3a2a';c.lineWidth=1.1;
 if(shout)fishE(c,11.8,-58.6,1.5,1.9,'#7a3a2a');else if(tension>.7){fishLn(c,9.6,-58.8,13.2,-59)}else{c.beginPath();c.moveTo(9.4,-59.6);c.quadraticCurveTo(11.4,-57.6,13.4,-59.2);c.stroke()}
 const hat=o.hat;c.save();c.translate(4,-74);c.rotate(-.04);fishE(c,0,0,18.5,4.2,shade(hat,-.2));c.restore();
 c.fillStyle=hat;c.beginPath();c.moveTo(-7,-74.5);c.lineTo(-5.5,-84);c.quadraticCurveTo(4,-89,13.5,-84);c.lineTo(15,-74.5);c.closePath();c.fill();
 c.fillStyle=shade(hat,-.35);c.fillRect(-6.6,-78,21.2,3);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(-3,-85,4,6);
 c.restore();
 fishArt.head=P(16,-76);
 // rod: grip + butt, blank (thicker near the hand), guides, line, reel
 const bx=hx-dX*20,by=hy-dY*20;c.lineCap='round';
 c.strokeStyle='#c9a36b';c.lineWidth=3.6;fishLn(c,bx,by,hx+dX*9,hy+dY*9);c.strokeStyle='#222';c.lineWidth=3.8;fishLn(c,bx,by,bx+dX*2,by+dY*2);
 const rodCol=S.gear.rod==='r1'?'#c8a165':'#1d1d1d';const B=q=>[(1-q)*(1-q)*hx+2*(1-q)*q*cx+q*q*tx,(1-q)*(1-q)*hy+2*(1-q)*q*cy+q*q*ty];
 c.strokeStyle=rodCol;c.lineWidth=1.8;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(cx,cy,tx,ty);c.stroke();
 {const q=.45,m1=[hx+(cx-hx)*q,hy+(cy-hy)*q],e=B(q);c.lineWidth=3;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(m1[0],m1[1],e[0],e[1]);c.stroke()}
 const gs=[.24,.44,.63,.8,.93].map(q=>{const p=B(q);return[p[0]+(big?-nX:nX)*1.6,p[1]+(big?-nY:nY)*1.6]});
 c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=.6;c.beginPath();c.moveTo(rc[0],rc[1]);for(const g of gs)c.lineTo(g[0],g[1]);c.lineTo(tx,ty);c.stroke();
 c.strokeStyle='#9aa3aa';c.lineWidth=.8;for(const g of gs){c.beginPath();c.arc(g[0],g[1],1.3,0,7);c.stroke()}
 c.save();c.translate(rc[0],rc[1]);c.rotate(base);
 if(big){fishRR(c,-6,-4.5,12,9,3);c.fillStyle='#d4a62a';c.fill();c.fillStyle='#222';c.fillRect(-1,-4.5,2,9)}
 else if(rodG.fly){fishE(c,0,0,3,6.5,'#2b2f36');fishE(c,0,0,1.4,3,'#9aa3aa')}
 else{c.strokeStyle='#5f6870';c.lineWidth=2;fishLn(c,0,0,0,-7.5);fishRR(c,-5,-3.5,9,7,3);c.fillStyle='#3c4650';c.fill();c.fillStyle='#c9d1d8';c.fillRect(4,-4,3.5,8)}
 c.restore();
 // near arm + hand on the grip
 const[s1x,s1y]=P(3,-49);fishArm(c,s1x,s1y,hx,hy,11.5*AS,shirt,6.2*AS);fishE(c,hx,hy,3.4*AS*.85,3.4*AS*.85,skin);
 tipPos={x:tx,y:ty};
}

function draw(t){
 const c=ctx,h=hour(),[s1,s2]=skyCols(h),loc=LOC[S.loc],L=fishL;
 c.setTransform(L.dpr*L.k,0,0,L.dpr*L.k,0,0);fishArt.frame++;
 const dtA=clamp(t-(fishArt.lastT||t),0,.1);fishArt.lastT=t;
 // gentle parallax: the far scenery drifts a little toward where the action is
 let fx=W*.5;if(F.st==='fight'&&F.fight)fx=fishXY().x;else if(F.st==='wait'||F.st==='cast')fx=targetXY(F.castDist).x;
 fishArt.par+=(clamp((fx/W-.5)*2,-1,1)-fishArt.par)*Math.min(1,dtA*1.2);
 const pf=-fishArt.par*10,pc=-fishArt.par*4;
 // sky + water colours (cached; rebuilt only when the sky colour changes with the time of day)
 fishBlit(fishLayer('bg',0,0,W,H,(c2,e)=>{e.noTrim=true;let g=c2.createLinearGradient(0,0,0,HZ);g.addColorStop(0,s1);g.addColorStop(1,s2);c2.fillStyle=g;c2.fillRect(0,0,W,HZ+1);
  g=c2.createLinearGradient(0,HZ,0,H);g.addColorStop(0,loc.water[0]);g.addColorStop(1,loc.water[1]);c2.fillStyle=g;c2.fillRect(0,HZ,W,H-HZ);
  const rh=Math.min(170,(H-HZ)*.5);g=c2.createLinearGradient(0,HZ,0,HZ+rh);g.addColorStop(0,fishRGBA(s2,.6));g.addColorStop(1,fishRGBA(s2,0));c2.fillStyle=g;c2.fillRect(0,HZ,W,rh)},s1+s2));
 const sun=fishSky(c,t,h,s2,pc);
 const fy0=Math.max(0,HZ-215),far=fishLayer('far',-FISH_M,fy0,W+2*FISH_M,HZ+6-fy0,(c2,e)=>{fishFarArt(c2,e);fishHaze(c2)});fishBlit(far,pf);
 fishFarLive(c,t,pf,far);
 // water
 fishWater(c,t,s2,sun,far,pf);
 fishBlit(fishLayer('midU',0,HZ,W,H-HZ,fishMidUnder));
 // decor fish
 for(const d of decor){d.x+=d.v*d.dir*dtA;if(d.x<280&&d.dir<0||d.x>W+60&&d.dir>0){d.dir*=-1}drawFish(c,d.s,d.x,d.y,d.L,d.dir,.55,true)}
 c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=1.4;const wv=S.weather==='wind'?2:1;
 for(let i=0;i<14;i++){const y=HZ+8+i*i*1.5;const off=(t*(10+i*3)*wv)%80;c.beginPath();for(let x=-80+off;x<W;x+=80){c.moveTo(x,y);c.quadraticCurveTo(x+10,y-2*wv,x+20,y)}c.stroke()}
 fishWaterLive(c,t);
 fishBlit(fishLayer('midO',-FISH_M,HZ-160,W+2*FISH_M,H-HZ+160,fishMidOver));
 if(typeof Events!=='undefined')try{Events.drawScene(c,t)}catch(e){} // feeding frenzy hook (events.js): birds + bait near the horizon
 drawStand(t);
 fishFg(c,t);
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
  if(f.phase==='jump'){const p=clamp(f.jumpP,0,1);const wy=targetXY(f.dist).y;fy=wy-Math.sin(p*Math.PI)*clamp(60+fl*.3,60,140);rot=(p-.5)*-1.2;sil=false;al=1;
   c.strokeStyle='rgba(255,255,255,'+(.7*(1-Math.abs(p-.5)))+')';c.lineWidth=1.5;c.beginPath();c.ellipse(fx,wy+3,14+p*34,3+p*6,0,0,7);c.stroke();
   fishE(c,fx,wy+5,fl*.45*(1-Math.sin(p*Math.PI)*.5),3,'rgba(0,20,40,.18)')}
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1.2;c.beginPath();c.moveTo(tipPos.x,tipPos.y);c.lineTo(fx-fl/2,fy);c.stroke();
  drawFish(c,f.s,fx,fy,fl,-1,al,sil,rot);
  if(f.slip&&Math.random()<.4)parts.push({x:fx+rnd(-10,10),y:targetXY(f.dist).y,vx:rnd(-20,20),vy:-30,t:.3,c:'rgba(230,245,255,.8)'})}
 // particles
 const dt=dtA;parts=parts.filter(p=>(p.t-=dt)>0);for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;c.fillStyle=p.c;c.fillRect(p.x,p.y,3,3)}
 // rain
 if(S.weather==='rain'){c.strokeStyle='rgba(200,215,235,.45)';c.lineWidth=1;c.beginPath();const n=Math.min(260,Math.round(90*W*H/(960*480)));for(let i=0;i<n;i++){const x=(i*97+t*300)%W,y=(i*53+t*600)%H;c.moveTo(x,y);c.lineTo(x-4,y+12)}c.stroke()}
 // night
 const dk=darkness(h);if(dk>0){c.fillStyle='rgba(5,10,35,'+dk+')';c.fillRect(0,0,W,H)}
 fishLights(c,t,dk,pf);
 if(dk>.2&&(F.st==='wait')){const tg=targetXY(F.castDist);c.fillStyle='rgba(120,255,140,.9)';c.beginPath();c.arc(tg.x,tg.y-4,3,0,7);c.fill()}
 // HUD is drawn in CSS pixels
 c.setTransform(L.dpr,0,0,L.dpr,0,0);
 drawHUD(t);
}
/* ---- live water details: riffles, tailing bonefish, a loon, surf, rolling tarpon ---- */
function fishWaterLive(c,t){
 const id=S.loc,sp=F.spot?F.spot.id:'',bot=fishBot(),wind=S.weather==='wind'?1.6:1;
 if(id==='river'){const n=sp==='river_riffle'?34:14;c.lineCap='round';
  for(let i=0;i<n;i++){const R=srand(i*7+3),y=HZ+6+Math.pow(R(),1.25)*(bot-HZ-10),p=fishPer(y),l=6+p*34,spd=(16+p*60)*(sp==='river_alpine'?1.4:1),span=W+80,x=((R()*span-t*spd)%span+span)%span-40;
   c.strokeStyle='rgba(255,255,255,'+(.25+.3*Math.abs(Math.sin(t*2+i)))+')';c.lineWidth=.8+p*1.6;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+l*.5,y-1.5-p*2,x+l,y);c.stroke()}}
 if(sp==='flats_flat'){[[.5,36],[.72,58],[.87,30]].forEach(([fx,dy],i)=>{const s=Math.sin(t*1.1+i*2.4);if(s<.2)return;const x=W*fx,y=HZ+dy,p=fishPer(y),k=(.6+p*2)*(s-.2)/.8,fl=Math.sin(t*9+i)*.25;
  c.save();c.translate(x,y);c.rotate(fl);c.fillStyle='#5b6a72';c.beginPath();c.moveTo(0,0);c.lineTo(-4*k,-8*k);c.lineTo(0,-5*k);c.lineTo(4*k,-8*k);c.closePath();c.fill();c.restore();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.8;c.beginPath();c.ellipse(x,y,5+k*4+((t*3)%1)*6,1.5+k,0,0,7);c.stroke()})}
 if(sp==='flats_channel'){const q=(t%9)/9;if(q<.25){const p=q/.25,x=W*.66,y=HZ+40;c.save();c.beginPath();c.rect(0,0,W,y);c.clip();c.fillStyle='#b9c6cf';c.beginPath();c.ellipse(x,y+2,22,9*Math.sin(p*Math.PI),0,Math.PI,0);c.fill();c.restore();c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1;c.beginPath();c.ellipse(x,y+1,24+p*10,3,0,0,7);c.stroke()}}
 if(id==='lake'&&(period()==='dawn'||period()==='dusk')){ // a loon cruising by
  const x=((t*7+W*.6)%(W+300))-150,y=HZ+30+Math.sin(t*1.5)*.4;c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=.8;fishLn(c,x-12,y+1,x-40,y-3);fishLn(c,x-12,y+2,x-40,y+6);
  fishE(c,x,y+3,13,2,'rgba(0,0,0,.25)');c.fillStyle='#13171c';c.beginPath();c.moveTo(x-13,y);c.quadraticCurveTo(x-2,y-6,x+9,y-2);c.lineTo(x+9,y+1);c.quadraticCurveTo(x-2,y+3,x-13,y);c.fill();
  c.beginPath();c.moveTo(x+7,y-1);c.quadraticCurveTo(x+9,y-8,x+12,y-8);c.lineTo(x+13,y-6);c.quadraticCurveTo(x+11,y-4,x+10,y);c.fill();fishE(c,x+12.5,y-7.5,2.6,2,'#13171c');
  c.beginPath();c.moveTo(x+14,y-8.2);c.lineTo(x+19,y-6.8);c.lineTo(x+14,y-6.6);c.closePath();c.fill();c.fillStyle='rgba(255,255,255,.45)';for(let k=0;k<5;k++)c.fillRect(x-8+k*3,y-2.5+(k%2),1,1)}
 if(sp==='pier_surf'){for(let k=0;k<3;k++){const q=(t*.16+k/3)%1,y=HZ+40+q*70,p=fishPer(y),a=Math.sin(q*Math.PI),th=(3+p*8)*a;
  for(let x=300;x<W;x+=14){const sec=.5+.5*Math.sin(x*.012+k*2.1+t*.3);if(sec<.25)continue;const yy=y+Math.sin(x*.03+k*2)*2,al=a*sec*.75;
   c.fillStyle='rgba(255,255,255,'+al*.55+')';c.fillRect(x,yy,14.5,th);c.fillStyle='rgba(255,255,255,'+al+')';c.fillRect(x,yy-1,14.5,1.4+p*1.5)}
  c.fillStyle='rgba(255,255,255,'+a*.5+')';for(let i=0;i<30;i++){const R=srand(i+k*50);c.fillRect(300+R()*(W-300),y+th+R()*(4+p*8),1.5+p*2.5,1)}}}
}

/* ================= canvas HUD (CSS px) ================= */
function bar(x,y,w,h,frac,col,bg='rgba(0,0,0,.45)'){ctx.fillStyle=bg;ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*clamp(frac,0,1),h)}
function fishFont(size,bold){return(bold?'bold ':'')+Math.round(size)+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'}
function fishFit(s,maxW){if(!maxW||ctx.measureText(s).width<=maxW)return s;const a=Array.from(s);while(a.length>1&&ctx.measureText(a.join('')+'…').width>maxW)a.pop();return a.join('')+'…'}
function fishWrap(s,maxW){const words=String(s).split(' '),out=[];let line='';for(const w of words){const tryL=line?line+' '+w:w;if(line&&ctx.measureText(tryL).width>maxW){out.push(line);line=w}else line=tryL}if(line)out.push(line);return out}
function txtRaw(c,s,x,y,col){c.save();c.shadowColor='rgba(0,0,0,.85)';c.shadowBlur=4;c.shadowOffsetY=1;c.fillStyle=col;c.fillText(s,x,y);c.fillText(s,x,y);c.restore()}
/* HUD text with a soft shadow. The blurred shadow is the slowest part of the HUD, so a label that is drawn the same way
 two frames running is painted once into a small sprite (same font, shadow and sub-pixel offset) and then just copied. */
const txtC={m:new Map(),seen:new Map(),frame:0,free:[]};
function txt(s,x,y,size=15,col='#fff',align='left',bold=true,maxW=0){
 const font=fishFont(size,bold),dpr=fishL.dpr,X=x*dpr,Y=y*dpr,ix=Math.floor(X),iy=Math.floor(Y),qx=Math.round((X-ix)*64),qy=Math.round((Y-iy)*64);
 const key=font+'|'+col+'|'+align+'|'+maxW+'|'+dpr+'|'+qx+','+qy+'|'+s;
 let e=txtC.m.get(key);
 if(e&&ctx.globalAlpha===1){txtC.m.delete(key);txtC.m.set(key,e);ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(e.cv,ix-e.ax,iy-e.ay);ctx.setTransform(dpr,0,0,dpr,0,0);return e.w}
 ctx.font=font;ctx.textAlign=align;const fs=fishFit(s,maxW),mt=ctx.measureText(fs),w=mt.width;
 if(ctx.globalAlpha!==1||!(dpr>0)){txtRaw(ctx,fs,x,y,col);return w}
 const last=txtC.seen.get(key);txtC.seen.set(key,txtC.frame);if(txtC.seen.size>400)txtC.seen.clear();
 if(last===undefined||txtC.frame-last>1){txtRaw(ctx,fs,x,y,col);return w} // only cache labels that stay the same
 const pad=8,asc=Math.max(mt.actualBoundingBoxAscent||0,size*1.2),dsc=Math.max(mt.actualBoundingBoxDescent||0,size*.5);
 const off=align==='center'?w/2:align==='right'||align==='end'?w:0,lft=Math.max(mt.actualBoundingBoxLeft||0,off),rgt=Math.max(mt.actualBoundingBoxRight||0,w-off);
 const ax=Math.ceil((pad+lft)*dpr),ay=Math.ceil((pad+asc)*dpr);
 const cv2=txtC.free.pop()||document.createElement('canvas');cv2.width=ax+Math.ceil((rgt+pad)*dpr)+1;cv2.height=ay+Math.ceil((dsc+pad)*dpr)+1;
 const c2=cv2.getContext('2d');c2.setTransform(dpr,0,0,dpr,ax+qx/64,ay+qy/64);c2.font=font;c2.textAlign=align;txtRaw(c2,fs,0,0,col);
 e={cv:cv2,ax,ay,w};txtC.m.set(key,e);
 if(txtC.m.size>80){const k0=txtC.m.keys().next().value,o=txtC.m.get(k0);txtC.m.delete(k0);if(txtC.free.length<8)txtC.free.push(o.cv)}
 ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(cv2,ix-ax,iy-ay);ctx.setTransform(dpr,0,0,dpr,0,0);return w}
function fishBox(x,y,w,h,fill,r=12){const c=ctx;c.fillStyle=fill;c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}c.fill()}
const FISH_PERIOD={dawn:'Dawn 🌅',day:'Daytime',dusk:'Dusk 🌇',night:'Night 🌙'};
function fishPeriodTxt(){const p=period();if(p!=='night')return FISH_PERIOD[p];const m=moonPhase();return'Night · '+m.ic+' '+m.n}
function fishMMSS(sec){sec=Math.max(0,Math.floor(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function fishHotList(){if(!F.spot||!F.spot.mods)return[];return Object.entries(F.spot.mods).filter(([id,m])=>SP[id]&&m>1).sort((a,b)=>b[1]-a[1]).map(([id])=>SP[id].n)}
function drawHUD(t){txtC.frame++;
 const c=ctx,L=fishL,u=L.u,vw=L.vw,pad=10,loc=LOC[S.loc];
 const fighting=F.st==='fight'&&F.fight;let cueTop=L.ctlY; // top of the LEADER! banner, when shown (messages stay above it)
 const pw=L.stack?Math.min(vw-2*pad,480):Math.min(Math.round(340*u),Math.round(vw*.46));
 const px=vw-pad-safeIns().r-pw; // keep clear of a landscape phone notch
 L.panelX=L.stack?0:px; // the fight panel's left edge: fish (and their jumps) stay left of it
 // ---- info block: spot, island, weather, hot fish, Lucky, cooler (left, beside the Leave button)
 const ix=L.leaveR+10,iy=L.top;const iMax=(L.stack?vw-pad:px-12)-ix-20;
 let infoBottom=L.leaveB;
 if(iMax>=140){
  const name=F.spot?F.spot.ic+' '+F.spot.name:loc.icon+' '+loc.name,full=S.cooler&&S.cooler.length>=coolerCap();let lines;
  if(L.short){ // short landscape screens: two compact lines so the angler stays visible
   lines=[[clockTxt().split(' · ')[1]+'  ·  '+name+'  ·  '+wxNow().ic+' '+fishPeriodTxt(),17,'#fff',true]];
   const st=[];const td=tide();if(td)st.push(td.ic+' '+td.n);if(S.lucky>0)st.push('🍀 Lucky '+fishMMSS(S.lucky));if(full)st.push('🧊 Cooler full!');
   if(st.length)lines.push([st.join('  ·  '),14,full?'#ffb0b0':'#a8ff9a',true]);
  }else{
   lines=[[name,19*u,'#fff',true],[clockTxt().split(' · ')[1]+' · '+(F.spot?loc.icon+' '+loc.name+' · ':'')+wxNow().ic+' '+wxNow().n+' · '+fishPeriodTxt(),14*u,'#cfe6f5',false]];
   {const td=tide();if(td){const tt=tideTxt(td);c.font=fishFont(14*u,false);lines.push([c.measureText(tt).width<=iMax?tt:td.ic+' '+td.n,14*u,td.good?'#9fe7ff':'#cfd8e0',false])}}
   const hot=fishHotList();if(hot.length){const ht='🔥 Hot spot for: '+hot.join(', ');c.font=fishFont(14*u,false);
    if(L.stack&&c.measureText(ht).width>iMax)for(const ln of fishWrap(ht,iMax).slice(0,2))lines.push([ln,14*u,'#ffe2a6',false]); // phones: wrap instead of cutting off the fish names
    else lines.push([ht,14*u,'#ffe2a6',false])}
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
 if(S.tour){const left=Math.max(0,S.tour.end-Date.now())/1000;const tw=S.tour.bag.reduce((a,b)=>a+b,0);const pl=typeof uiTourPlace==='function'?uiTourPlace():null;const th=(pl?76:56)*u;
  fishBox(px,ry,pw,th,'rgba(60,20,90,.75)');txt('🏆 '+S.tour.name,px+10*u,ry+22*u,15*u,'#ffd84a','left',true,pw-20*u);
  txt('⏱ '+fishMMSS(left)+'   Bag: '+S.tour.bag.length+'/'+S.tour.n+' · '+lbOz(tw),px+10*u,ry+45*u,14*u,'#fff','left',false,pw-20*u);
  if(pl)txt((['🥇 1st','🥈 2nd','🥉 3rd'][pl.place-1]||'#'+pl.place)+' of '+pl.of+(pl.place>1?' · leader '+pl.lead.name+' '+lbOz(pl.lead.w):' · you’re leading!'),px+10*u,ry+66*u,13*u,pl.place<=3?'#c9ffe0':'#ffd27d','left',false,pw-20*u); // live standings
  ry+=th+8}
 if(S.extras.finder&&(F.st==='idle'||F.st==='wait'||F.st==='charge')){const{list,sum}=biteWeights();const top=list.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const fw=L.stack?pw:Math.min(pw,250*u),fx=vw-pad-safeIns().r-fw,rh=20*u;fishBox(fx,ry,fw,(30+top.length*20)*u+6,'rgba(0,26,14,.72)');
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
  const ydW=txt(Math.round(Math.max(0,f.dist))+' / '+cap+' yd',x,y+124*u,14*u,'#e8f4ff','left',false);
  let hint='';if(f.phase==='jump')hint='JUMP — let go!';else if(f.slackT>.5)hint='SLACK! Reel!';else if(f.slip&&f.dist>lineCap()*.7)hint='Running out of line — tighten drag ⬆';else if(f.slip&&f.phase==='run')hint='Let it run — don’t touch the drag!';else if(f.slip)hint='Drag screaming! 🔊';else if(f.w>=40&&f.dist<8&&f.stam<=25)hint='🧤 Leader up — reel!';else if(f.stam<=0)hint='It’s tired — reel it in!';else if(f.phase==='charge')hint='Coming at you — REEL!';else if(f.skip)hint='Skipping it in! 🐟';
  {const ld=f.w>=40&&f.dist<8&&f.stam<=25&&!f.slip&&f.phase!=='jump'; // big-game finish: the leader is up, the mate reaches for it
   if(ld&&!f.leader){f.leader=1;tone(880,.12,'triangle',.1);tone(1175,.18,'triangle',.1,0,.12)}
   if(ld){cueTop=L.ctlY-(L.short?44:60)*u-(L.short?26:34)*u*1.1}
   if(ld)txt('🧤 LEADER!',L.stack?vw/2:px/2,L.ctlY-(L.short?44:60)*u,(L.short?26:34)*u,'#ffd23f','center',true,L.stack?vw*.8:px*.9)}
  if(hint){const hw=Math.floor(w-ydW-10*u);let hs=15*u;c.font=fishFont(hs,true);while(hs>11*u&&c.measureText(hint).width>hw){hs--;c.font=fishFont(hs,true)} // narrow phones: shrink the tip a little instead of cutting it off
   txt(hint,x+w,y+124*u,hs,f.phase==='jump'||f.slackT>.5?'#ffeb3b':'#c9ffe0','right',true,hw)}ry+=142*u}
 // ---- bottom prompt (just above the controls bar)
 const touch=typeof isTouch!=='undefined'&&isTouch;const cx=vw/2,by=L.ctlY-16,bw=vw-24;
 if(F.st==='idle')txt(touch?'Hold the button to cast':'Hold SPACE or the button to cast  ·  Esc = leave',cx,by,16*u,'#fff','center',true,bw);
 if(F.st==='charge'){const w=Math.min(320*u,vw-40),x=cx-w/2,y=by-22*u;bar(x,y,w,18*u,F.power,F.power>.85?'#ff7043':'#4cd187');txt('Cast power '+Math.round(F.power*100)+'%  ·  '+Math.round(8+F.power*LOC[S.loc].cast)+' yd',cx,y-8,16*u,'#fff','center',true,bw)}
 if(F.st==='wait')txt(F.bite?'SET THE HOOK!':F.hint&&F.t>6?'Nothing’s biting… try a different bait or lure!':'Waiting for a bite… don’t pull on nibbles!',cx,by,(F.bite?28:16)*u,F.bite?'#ffeb3b':'#fff','center',true,bw);
 if(fighting)txt(F.reeling?'Reeling…':(touch?'Hold the button to reel':'Hold SPACE / mouse to reel'),cx,by,16*u,'#fff','center',true,bw);
 // ---- messages (wrapped, centered above the horizon)
 // during a fight on wide layouts the fight panel sits on the right: keep messages in the free space left of it
 // on side-by-side layouts the angler takes the left side: keep text to the right of them (if there's room)
 const side=fighting&&!L.stack,mx1=side?px-12:vw-pad;
 const sxy=!L.stack&&standXY(),lx0=sxy?Math.max(pad,(sxy[0]+60)*L.k):pad,lx=mx1-lx0>=(L.short?200:300)*u?lx0:pad,mcx=(lx+mx1)/2;
 const mw=Math.min(mx1-lx-8,780*u),shown=L.short?msgs.slice(-2):msgs,bigS=L.short?30:40;
 const msz=m=>(m.big?bigS:L.short?17:20)*u;let mh=0;for(const m of shown){const sz=msz(m);c.font=fishFont(sz,true);mh+=fishWrap(m.text,mw).length*sz*1.25+sz*.3}
 // below the HUD panels, but never down into the prompt / controls bar (y is the text baseline, so start one line down)
 const under=(side?infoBottom:Math.max(infoBottom,ry))+22*u,low=Math.min(L.ctlY-44*u,cueTop-6*u)-mh;let my=Math.min(L.stack?under:Math.max(L.top+40*u,L.hzc-70*u,under),low);
 if(sxy&&lx===pad)my=Math.max(my,Math.min(low,(sxy[1]+40)*L.k)); // no room beside the angler: drop into the open water below them
 L.msgTop=shown.length?my:null; // events.js keeps the frenzy tag out of this band
 for(const m of shown){const a=clamp(m.t/.5,0,1),sz=msz(m);c.font=fishFont(sz,true);c.globalAlpha=a;my+=sz*.85;
  for(const line of fishWrap(m.text,mw)){txt(line,mcx,my,sz,m.color,'center');my+=sz*1.25}my-=sz*.85;c.globalAlpha=1;my+=sz*.3}
 L.msgBot=my;
}

/* ================= input ================= */
function fishActive(){return typeof APP!=='undefined'&&APP.mode==='fish'}
function press(){ac();
 if(F.st==='idle')beginCast();
 else if(F.st==='wait'){if(F.bite){hookSet();if(F.st==='fight')F.reeling=true} /* keep holding = keep reeling */else{msg(F.nibT>0?'Too early! That was just a nibble — you spooked it.':'Nothing there yet — wait for the bobber to go under!','#ffd27d',2.2);F.biteAt+=2;F.nibT=0}}
 else if(F.st==='fight')F.reeling=true;
 setAct();
}
function release(){
 if(F.st==='charge')releaseCast();
 F.reeling=false;setAct();
}
const act=$('actBtn');
act.addEventListener('pointerdown',e=>{e.preventDefault();try{act.setPointerCapture&&act.setPointerCapture(e.pointerId)}catch(_){}press()});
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
function setAct(){const b=act;let t,c='';  // called 4×/s: touch the button only when its text or look changes
 if(F.st==='idle')t='🎣 HOLD TO CAST';else if(F.st==='charge')t='🎯 Let go to cast!';else if(F.st==='cast')t='…';
 else if(F.st==='wait'){t=F.bite?'‼️ SET THE HOOK! ‼️':'⏳ Wait for the bite…';if(F.bite)c='hook'}
 else if(F.st==='fight'){t=F.reeling?'🌀 REELING…':'🎣 HOLD TO REEL';c='reel'}else t='🎉 Nice catch!';
 if(b.textContent!==t)b.textContent=t;b.classList.toggle('hook',c==='hook');b.classList.toggle('reel',c==='reel');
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
 const r=gear('rod'),e=gear('reel'),l=gear('line');$('gearLine').innerHTML=`<span class="gtx">🎣 ${r.name} · 🌀 ${e.name} (max drag ${e.drag} lb) · 🧵 ${l.name} · ${lineCap()} yd on the spool</span>`;
 $('drag').value=S.drag;updDrag();
}
$('lureSel').addEventListener('change',e=>{S.lure=e.target.value;e.target.blur()});
$('tackleBtn').addEventListener('click',e=>{e.currentTarget.blur();if(F.st==='wait'||F.st==='cast'||F.st==='charge'){msg('Reel in your line first, then change tackle 🧰','#ffd27d',2.5);return}openPanel('tackle')});
let tipI=0;function rotateTip(){$('tip').innerHTML='💡 '+TIPS[tipI%TIPS.length];tipI++}
setInterval(rotateTip,12000);

/* ================= full-screen layout ================= */
function fishResize(){
 const L=fishL,vw=Math.max(240,window.innerWidth||960),vh=Math.max(240,window.innerHeight||540);
 L.vw=vw;L.vh=vh;L.dpr=dprCap(2);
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
