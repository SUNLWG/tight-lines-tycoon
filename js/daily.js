"use strict";
/* =====================================================================
   daily.js — 📅 DAILY CHALLENGES (the only global is `Daily`).
   Every real calendar day (device local date) the player gets 3 challenges,
   picked from the date with a seeded RNG and suited to the islands they
   have unlocked. Claim each one for cash; finish all 3 for a bonus
   (cash + 🍀 Lucky time) and to grow the 🔥 day streak.

   No hooks in shared code: progress is found by diffing counters in S a
   few times a second — S.catches / S.dex (catches + species), the fish on
   the line F.fight (its weight, and whether a frenzy was on at that spot),
   S.releases, S.quizRight, and fish leaving S.cooler while the 🐟 Fish
   Market is open (sales). The 📅 HUD button and the "daily" panel are
   added at runtime from this file. Only shared edit: one <script> line.

   Save: S.daily = {day, list:[challenge], tier, streak, best, lastFull, done:[dayKey]}
     day       day number (local date) the list belongs to. It only ever moves
               forward: if the device clock goes backwards the old list stays
               (with its claimed flags), so nothing can be claimed twice.
     done      day keys whose all-3 bonus was paid (kept for 60 days).
   ===================================================================== */
const Daily=(()=>{

const TIER_IDS=LOCS.map(l=>l.id);
const REWARD=[40,120,350,900,2200,5500,14000];      // base cash per challenge, by island tier (≈ a few minutes of play there)
const SELL=[80,300,1000,2500,6000,15000,40000];     // "sell $X of fish", by top island
const BIG={pond:3,river:3,lake:8,pier:8,flats:20,off:40,deep:150}; // "land a fish over X lb at …"
const NCATCH={pond:5,river:5,lake:4,pier:4,flats:4,off:3,deep:3};
const LUCKY_BONUS=120;  // seconds of 🍀 Lucky for finishing all 3
const KEEP=60;          // day keys to remember

/* ---------------- dates & seeded random ---------------- */
// whole days since 1970 for the LOCAL calendar date (DST-proof: built from y/m/d)
let nowFn=()=>Date.now();   // tests can move the clock
function dayKey(d){d=d||new Date(nowFn());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)}
// local midnight that starts day `k`
function dayStart(k){const u=new Date(k*864e5);return new Date(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate()).getTime()}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const tierOf=id=>Math.max(0,TIER_IDS.indexOf(id));
const nice=v=>v<1000?Math.round(v/10)*10:Math.round(v/100)*100;
const unlocked=()=>{const u=TIER_IDS.filter(id=>S.unlocked&&S.unlocked[id]);return u.length?u:['pond']};

/* ---------------- making a day's challenges ---------------- */
function gen(k){
 const r=rng(hash('tlt-daily-'+k)),locs=unlocked(),top=locs[locs.length-1],tt=tierOf(top);
 const pickLoc=()=>r()<.55?top:locs[Math.floor(r()*locs.length)];
 const types=['catchAt','big','species','release','trivia','sell','variety'];if(typeof Events!=='undefined')types.push('frenzy');
 for(let i=types.length-1;i>0;i--){const j=Math.floor(r()*(i+1));const t=types[i];types[i]=types[j];types[j]=t}
 return{tier:tt,list:types.slice(0,3).map(type=>{
  const c={type,prog:0,claimed:false};
  switch(type){
   case'catchAt':{const L=pickLoc();c.loc=L;c.goal=NCATCH[L]||4;c.reward=REWARD[tierOf(L)];break}
   case'big':{const L=pickLoc();c.loc=L;c.lb=BIG[L]||5;c.goal=1;c.reward=nice(REWARD[tierOf(L)]*1.5);break}
   case'species':{const L=pickLoc();let pool=SPECIES.filter(s=>s.loc===L&&s.r<=2&&!s.prot&&s.ppl>0);if(!pool.length)pool=SPECIES.filter(s=>s.loc===L&&!s.prot);
    const s=pool[Math.floor(r()*pool.length)]||SP.bluegill;c.sp=s.id;c.loc=s.loc;c.goal=1;c.reward=nice(REWARD[tierOf(s.loc)]*1.5);break}
   case'release':c.goal=3;c.reward=REWARD[tt];break;
   case'trivia':c.goal=3;c.reward=REWARD[tt];break;
   case'sell':c.goal=SELL[tt];c.reward=REWARD[tt];break;
   case'variety':c.goal=3;c.seen=[];c.reward=REWARD[tt];break;
   case'frenzy':c.goal=1;c.reward=nice(REWARD[tt]*1.5);break;
  }
  return c})};
}

/* ---------------- text for a challenge ---------------- */
const isle=id=>LOC[id]?LOC[id].icon+' '+LOC[id].name:'';
const PERIOD={dawn:'at dawn',day:'in the daytime',dusk:'at dusk',night:'at night',any:'any time'};
function info(c){
 switch(c.type){
  case'catchAt':return{ic:'🎣',t:`Catch ${c.goal} fish at ${isle(c.loc)}`,h:'Any kind of fish counts — keep it or let it go.'};
  case'big':return{ic:'⚖️',t:`Land a fish over ${c.lb} lb at ${isle(c.loc)}`,h:bigHint(c)};
  case'species':{const s=SP[c.sp];const baits=s.lures.slice(0,3).map(id=>LURE[id]?LURE[id].ic+' '+LURE[id].name:'').filter(Boolean).join(', ');
   return{ic:'🐟',sp:s.id,t:`Catch a ${s.n}`,h:`Lives at ${isle(s.loc)}. Try ${baits}, best ${PERIOD[s.t]||'any time'}.`}}
  case'release':return{ic:'🌊',t:`Release ${c.goal} fish`,h:'Choose 🌊 Release (or 📸 Photo) after a catch.'};
  case'trivia':return{ic:'❓',t:`Answer ${c.goal} trivia questions right`,h:'Visit the ❓ Trivia Hut on any island.'};
  case'sell':return{ic:'💰',t:`Sell ${fmt(c.goal)} of fish`,h:'Sell your cooler at any 🐟 Fish Market.'};
  case'variety':return{ic:'🌈',t:`Catch ${c.goal} different kinds of fish`,h:'Switch spots or baits to find new species.'};
  case'frenzy':return{ic:'🐦',t:'Catch a fish during a feeding frenzy',h:'Watch for diving birds and the orange tag over a spot — hurry there!'};
 }
 return{ic:'📅',t:'Challenge',h:''};
}
const progTxt=c=>c.type==='sell'?fmt(Math.min(c.prog,c.goal))+' / '+fmt(c.goal):Math.min(c.prog,c.goal)+' / '+c.goal;

/* ---------------- save data ---------------- */
let ver=0;          // bumps whenever something visible changes (re-render the open panel)
function ensure(){
 let D=S.daily;if(!D||typeof D!=='object'||Array.isArray(D))D=S.daily={};
 if(typeof D.day!=='number'||!isFinite(D.day))D.day=0;
 if(!Array.isArray(D.list))D.list=[];
 D.list=D.list.filter(c=>c&&typeof c==='object'&&typeof c.goal==='number');
 for(const k of['streak','best','lastFull','tier'])if(typeof D[k]!=='number'||!isFinite(D[k]))D[k]=0;
 if(!Array.isArray(D.done))D.done=[];
 return D;
}
function rollover(){
 const D=S.daily,k=dayKey();
 if(k<=D.day&&D.list.length)return;   // same day — or the clock went backwards: keep the current list
 if(k<D.day)return;
 // pay out yesterday's finished-but-unclaimed challenges first (D.day still names that day, so the bonus & streak count for it)
 if(D.list.length){let paid=0;D.list.forEach((c,i)=>{if(!c.claimed&&c.prog>=c.goal&&claim(i))paid++});if(paid)setTimeout(()=>notify('📅 Your finished challenges from yesterday were paid out!','#7dffb0'),1200)}
 const g=gen(k);D.day=k;D.list=g.list;D.tier=g.tier;
 if(D.lastFull<k-1)D.streak=0;        // missed a day → streak starts over
 ver++;
 if(S.seenHelp)setTimeout(()=>notify('📅 New daily challenges are here! Tap 📅 to see them.','#ffd84a'),booted?800:3500);
}
const streakNow=()=>{const D=S.daily;return D.lastFull>=D.day-1?D.streak:0};
const bonusCash=()=>{const D=S.daily;const st=Math.max(1,(D.lastFull===D.day-1?D.streak:0)+1);return nice(REWARD[D.tier||0]*(1+.2*Math.min(st-1,5)))};
const claimable=()=>S.daily.list.some(c=>!c.claimed&&c.prog>=c.goal);

/* ---------------- progress ---------------- */
function bump(test,amt){
 if(!(amt>0))return;
 S.daily.list.forEach(c=>{if(c.prog>=c.goal||!test(c))return;
  c.prog=Math.min(c.goal,c.prog+amt);ver++;
  if(c.prog>=c.goal){if(typeof SFX!=='undefined')SFX.buy();notify('📅 Challenge done: '+info(c).t+'! Tap 📅 to claim '+fmt(c.reward),'#7dffb0')}});
}
function onCatch(id,w,loc,frenzy){
 bump(c=>c.type==='catchAt'&&c.loc===loc,1);
 bump(c=>c.type==='species'&&c.sp===id,1);
 if(w!=null)bump(c=>c.type==='big'&&c.loc===loc&&w>c.lb,1);
 if(frenzy)bump(c=>c.type==='frenzy',1);
 S.daily.list.forEach(c=>{if(c.type!=='variety'||c.prog>=c.goal)return;if(!Array.isArray(c.seen))c.seen=[];
  if(id&&!c.seen.includes(id)){c.seen.push(id);bump(x=>x===c,1)}});
}

/* ---------------- watching S (no hooks needed) ---------------- */
let T=null;          // last seen counters; rebuilt when S is replaced
const dexSnap=()=>{const o={};for(const id in S.dex)o[id]=(S.dex[id]&&S.dex[id].n)|0;return o};
const bestSnap=()=>{const o={};for(const id in S.dex)o[id]=+(S.dex[id]&&S.dex[id].best)||0;return o};
const frenzyHere=()=>{try{const a=typeof Events!=='undefined'&&Events.active();return!!(a&&typeof F!=='undefined'&&F.spot&&a.spot===F.spot.id)}catch(e){return false}};
const marketOpen=()=>typeof uiPanel!=='undefined'&&uiPanel==='market';
function baseline(){T={S,catches:S.catches|0,releases:S.releases|0,quiz:S.quizRight|0,dex:dexSnap(),best:bestSnap(),cooler:new Set(S.cooler||[]),fight:null,mktT:0}}
function poll(){
 if(!T||T.S!==S){ensure();baseline();ver++}
 rollover();
 const now=performance.now();
 // the fish on the line: remember its species/weight and whether a frenzy was on at this spot
 if(typeof F!=='undefined'&&F.fight&&F.fight.s){const fr=frenzyHere();
  if(!T.fight||T.fight.f!==F.fight)T.fight={f:F.fight,id:F.fight.s.id,w:F.fight.w,loc:S.loc,frenzy:fr};else{T.fight.w=F.fight.w;if(fr)T.fight.frenzy=true}}
 // catches
 const dc=(S.catches|0)-T.catches;
 if(dc>0){const d=dexSnap(),got=[];for(const id in d){const n=d[id]-(T.dex[id]||0);for(let i=0;i<n;i++)got.push(id)}
  for(let i=0;i<Math.min(dc,20);i++){const id=got[i]||(T.fight&&T.fight.id)||null;const fi=T.fight&&T.fight.id===id&&i===0?T.fight:null;
   // weight: from the fight we watched, else a new personal best tells us
   const b=bestSnap(),w=fi?fi.w:(id&&b[id]>(T.best[id]||0)?b[id]:null);
   onCatch(id,w,S.loc,fi?fi.frenzy:frenzyHere())}
  T.fight=null;T.dex=d;T.best=bestSnap()}
 else if(dc<0){T.dex=dexSnap();T.best=bestSnap()}
 T.catches=S.catches|0;
 // releases & trivia
 const dr=(S.releases|0)-T.releases;if(dr>0)bump(c=>c.type==='release',dr);T.releases=S.releases|0;
 const dq=(S.quizRight|0)-T.quiz;if(dq>0)bump(c=>c.type==='trivia',dq);T.quiz=S.quizRight|0;
 // sales: fish that left the cooler while the market was open (or just closed)
 if(marketOpen())T.mktT=now;
 const cur=new Set(S.cooler||[]);
 if(now-T.mktT<1500&&typeof fishValue==='function'){let sold=0;T.cooler.forEach(f=>{if(!cur.has(f)&&f&&SP[f.id])sold+=fishValue(SP[f.id],f.w)});bump(c=>c.type==='sell',sold)}
 T.cooler=cur;
 badge();
 // keep an open panel live
 if(typeof uiPanel!=='undefined'&&uiPanel==='daily'){
  if(shownVer!==ver)openPanel('daily',true);
  else{const el=document.querySelector('#mbox [data-dcount]');if(el)el.textContent=countdown()}}
}

/* ---------------- claiming ---------------- */
function claim(i){
 const D=S.daily,c=D.list[i];if(!c||c.claimed||c.prog<c.goal)return false;
 c.claimed=true;addMoney(c.reward);if(typeof SFX!=='undefined')SFX.buy();notify('📅 +'+fmt(c.reward)+' — '+info(c).t,'#ffd84a');ver++;
 if(D.list.every(x=>x.claimed)&&!D.done.includes(D.day)){
  const cash=bonusCash();
  D.streak=D.lastFull===D.day-1?D.streak+1:1;D.lastFull=D.day;D.best=Math.max(D.best,D.streak);
  D.done.push(D.day);while(D.done.length>KEEP)D.done.shift();
  addMoney(cash);S.lucky=(S.lucky||0)+LUCKY_BONUS;
  if(typeof SFX!=='undefined')setTimeout(SFX.win,200);
  notify(`🎁 All 3 done! +${fmt(cash)} and 🍀 2 min Lucky · 🔥 ${D.streak}-day streak!`,'#7dffb0');
 }
 if(typeof updTop==='function')updTop();badge();
 return true;
}

/* ---------------- HUD 📅 button ---------------- */
// tip for a "big fish" challenge: long casts only help where deep-water fish live; otherwise name the island's biggest fish and its bait
function bigHint(c){try{if(SPECIES.some(s=>s.loc===c.loc&&s.deep))return'Big fish like deeper water — try a long cast.';
 const b=SPECIES.filter(s=>s.loc===c.loc&&!s.prot&&!s.cr&&s.max>c.lb).sort((a,x)=>x.max-a.max)[0],l=b&&LURE[b.lures[0]];
 return b?'Try for a '+b.n+(l?' — use '+l.ic+' '+l.name:'')+'.':'Keep fishing — big ones are rare!'}catch(e){return'Keep fishing — big ones are rare!'}}
let btn=null,booted=false,shownVer=-1;
function makeBtn(){
 const menu=document.querySelector('#hud .menu');if(!menu||document.getElementById('btnDaily'))return;
 btn=document.createElement('button');btn.id='btnDaily';btn.type='button';btn.textContent='📅';btn.title='Daily challenges';btn.dataset.label='Daily challenges';btn.setAttribute('aria-label','Daily challenges');
 const goals=document.getElementById('btnGoals');if(goals&&goals.parentNode===menu)menu.insertBefore(btn,goals.nextSibling);else menu.appendChild(btn); // near the top, so it shows in the phone drop-down without scrolling
 btn.addEventListener('click',()=>{if(typeof openPanel==='function')openPanel('daily')});
}
function badge(){
 const on=!!(S.daily&&claimable());
 if(btn){btn.classList.toggle('dDot',on);const ti=on?'Daily challenges — reward ready!':'Daily challenges';if(btn.title!==ti)btn.title=ti}
 const m=document.getElementById('btnMenu');if(m)m.classList.toggle('dDot',on);
}
function css(){
 if(document.getElementById('dailyCss'))return;const st=document.createElement('style');st.id='dailyCss';
 st.textContent=`
@media (max-width:820px){#hud .menu{max-height:calc(100dvh - var(--hud) - var(--safeT) - 14px);overflow-y:auto;overscroll-behavior:contain}}
#btnDaily,#btnMenu{position:relative}
#btnDaily.dDot::before,#btnMenu.dDot::before{content:'';position:absolute;top:5px;right:5px;width:11px;height:11px;border-radius:50%;background:#ff4d4d;border:2px solid #0d2233;box-shadow:0 0 6px #ff4d4d;animation:dPing 1.4s ease-in-out infinite}
@keyframes dPing{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}
.dTop{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.dStreak{background:#5a2a10;border:1px solid #ff9a4a;color:#ffd9b8}
.dList{display:flex;flex-direction:column;gap:10px}
.dCard{background:var(--panel2);border-radius:14px;padding:12px;display:grid;grid-template-columns:64px 1fr;grid-template-rows:auto 1fr auto;gap:2px 12px;align-items:start;border:1px solid rgba(255,255,255,.05)}
.dCard .dIc{grid-row:1/3;width:64px;height:64px;border-radius:12px;background:var(--panel3);display:flex;align-items:center;justify-content:center;font-size:34px;overflow:hidden}
.dCard .dIc canvas{width:62px!important;height:29px!important}
.dCard h4{margin:0;font-size:16px;line-height:1.3}
.dCard .d{color:var(--muted);font-size:13.5px}
.dCard .dRow{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin-top:4px}
.dCard .dRow .bar{flex:1;height:12px}
.dCard .dRow small{min-width:64px;text-align:right;font-weight:800;font-variant-numeric:tabular-nums}
.dCard .dRow button,.dCard .dRow .pill{flex:none;min-width:116px;text-align:center}
.dCard.ready{outline:2px solid var(--acc);background:linear-gradient(160deg,#4a3a10,var(--panel2) 60%)}
.dCard.got{opacity:.75}.dCard.got .bar>i{background:var(--acc)}
.dBonus{margin-top:12px;background:linear-gradient(160deg,#21456a,var(--panel2));border-radius:14px;padding:12px;display:flex;gap:12px;align-items:center}
.dBonus .big{font-size:38px;flex:none}
.dBonus.won{background:linear-gradient(160deg,#1f5a3a,var(--panel2) 70%);outline:2px solid var(--good)}
.dWeek{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.dWeek span{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--panel3);font-size:16px}
.dWeek span.on{background:#7a3a10;box-shadow:0 0 0 2px #ff9a4a inset}
.dWeek span.today{box-shadow:0 0 0 2px var(--acc) inset}
@media (max-width:600px){.dCard{grid-template-columns:52px 1fr;padding:10px}.dCard .dIc{width:52px;height:52px;font-size:28px}.dCard .dIc canvas{width:50px!important;height:24px!important}.dCard .dRow button,.dCard .dRow .pill{min-width:96px}}
`;
 document.head.appendChild(st);
}

/* ---------------- 📅 panel ---------------- */
function countdown(){const ms=dayStart(S.daily.day+1)-nowFn();if(ms<=0)return'any moment…';const s=Math.ceil(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;
 return h?`${h}h ${String(m).padStart(2,'0')}m`:`${m}m ${String(x).padStart(2,'0')}s`}
function panelHtml(){
 ensure();const D=S.daily,st=streakNow(),all=D.list.length&&D.list.every(c=>c.claimed),won=D.done.includes(D.day);
 const cards=D.list.map((c,i)=>{const I=info(c),done=c.prog>=c.goal;
  const ic=I.sp?uiFishCv(I.sp,62,29,!S.dex[I.sp]):I.ic;
  const act=c.claimed?'<span class="pill r2">✔ Claimed</span>':done?`<button class="gold" data-dclaim="${i}">Claim ${fmt(c.reward)}</button>`:`<span class="pill" title="Reward">🎁 ${fmt(c.reward)}</span>`;
  return`<div class="dCard ${c.claimed?'got':done?'ready':''}"><div class="dIc">${ic}</div><h4>${esc(I.t)}</h4><div class="d">${esc(I.h)}</div>
   <div class="dRow"><div class="bar"><i style="width:${Math.min(100,c.prog/c.goal*100)}%"></i></div><small>${progTxt(c)}</small>${act}</div></div>`}).join('');
 // last 7 days of streak (ending today)
 const days=[];for(let k=D.day-6;k<=D.day;k++){const dd=new Date(dayStart(k));days.push(`<span class="${D.done.includes(k)?'on':''} ${k===D.day?'today':''}" title="${dd.toLocaleDateString(undefined,{weekday:'long'})}">${D.done.includes(k)?'🔥':dd.toLocaleDateString(undefined,{weekday:'narrow'})}</span>`)}
 const nb=bonusCash();
 return uiHead('📅 Daily Challenges',`New challenges every day.`,`<div class="dTop"><span class="chip dStreak" title="Days in a row you finished all 3">${st?`🔥 ${st}-day streak`:'🔥 Start a streak today!'}</span><span class="chip" title="Time until tomorrow's challenges">⏳ <span data-dcount style="margin-left:6px">${countdown()}</span></span></div>`)+
  `<div class="dList">${cards}</div>`+
  `<div class="dBonus ${won?'won':''}"><div class="big">${won?'🏆':'🎁'}</div><div><b>${won?'All done for today — awesome!':'Finish all 3 for a bonus'}</b><div class="d sub" style="margin:2px 0 0">${won?`You earned the bonus. Come back tomorrow to make your 🔥 streak ${st+1} days!`:`+${fmt(nb)} and 🍀 2 minutes of Lucky (rare fish bite twice as often). Bigger bonus the longer your 🔥 streak.`}</div>
   <div class="dWeek">${days.join('')}</div></div></div>`+
  `<p class="sub" style="margin-top:10px">Best streak: 🔥 ${D.best} day${D.best===1?'':'s'}. Miss a day and the streak starts over.</p>`;
}

/* ---------------- boot ---------------- */
function init(){
 ensure();css();makeBtn();
 if(typeof UI_PANELS!=='undefined')UI_PANELS.daily={wide:false,html(){shownVer=ver;return panelHtml()},
  wire(el){el.querySelectorAll('[data-dclaim]').forEach(b=>b.onclick=()=>{claim(+b.dataset.dclaim);uiRefresh()})}};
 baseline();rollover();badge();booted=true;
 setInterval(()=>{try{poll()}catch(e){console.error(e)}},250);
}
init();

return{
 dayKey,claimable,claim,
 get state(){ensure();return S.daily},
 _dbg:{gen,poll,rollover,info,bonusCash,streakNow,countdown,setNow(fn){nowFn=fn||(()=>Date.now())}}
};
})();
