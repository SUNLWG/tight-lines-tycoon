"use strict";
/* =====================================================================
   quests.js — fishing jobs from the NPC anglers on every island.
   The anglers standing around each island (world.js) hand out requests:
   catch a species (over a weight), catch fish at a spot, catch a species
   at dawn / dusk / night, release fish, or deliver fish in your cooler.
   World calls Quests.mark()/hook()/talk(); main.js calls init()/update();
   fishing.js land() calls onCatch(species, weightLb).
   State lives in S.quests (always read S fresh — reset replaces it).
   Everything is inside this IIFE; the only global is `Quests`.
   ===================================================================== */
const Quests=(()=>{

const MAX=3;               // active jobs at once
const COOL=60000;          // ms until an angler has a new job after a turn-in
const COOL_DROP=30000;     // ms after giving up on a job

/* ---------------- angler talk ---------------- */
// plural nicknames real anglers use
const NICK={bluegill:'’gills',crappie:'crappie',lmb:'bucketmouths',channel:'channel cats',carp:'carp',
 rainbow:'’bows',brown:'browns',brook:'brookies',smallie:'smallies',cutthroat:'cutties',golden:'goldens',
 perch:'perch',walleye:'’eyes',pike:'pike',musky:'muskies',laker:'lakers',bluecat:'blue cats',
 redfish:'reds',seatrout:'specks',flounder:'flounder',sheeps:'sheepshead',spanish:'Spanish macks',
 bonefish:'bones',permit:'permit',tarpon:'tarpon',snook:'snook',cuda:'’cudas',
 mahi:'mahi',wahoo:'wahoo',yft:'yellowfin',sailfish:'sails',marlin:'blue marlin',
 sword:'swords',bluefin:'bluefin',halibut:'halibut',mako:'makos'};
// what that fish is doing right now (matches the spots and habits in data.js)
const SCENE={
 bluegill:'The ’gills are up shallow on their spawning beds',
 crappie:'The crappie are schooled up on the brush piles under the old dock',
 lmb:'The bass are blowing up on frogs in the lily pads',
 channel:'The channel cats are cruising the deep end',
 carp:'The carp are rooting along the bottom, kicking up mud clouds',
 rainbow:'The ’bows are lined up in the riffle eating bugs',
 brown:'The big browns are hiding under the undercut bank',
 brook:'The brookies are holding in the cold pocket water',
 smallie:'The smallies are stacked on the rocks',
 cutthroat:'The cutties are rising up in Alpine Creek',
 perch:'A big school of perch is roaming the weed edge',
 walleye:'The ’eyes slide up onto the rocky point when the light gets low',
 pike:'The pike are lurking along the weed line',
 laker:'The lakers are down deep where the water is cold',
 bluecat:'The blue cats are prowling the old river channel',
 redfish:'Reds are cruising the surf trough',
 seatrout:'Specks are chasing shrimp around the pier',
 flounder:'The flounder are lying in ambush on the sandy bottom',
 sheeps:'Sheepshead are crunching barnacles off the pilings',
 spanish:'Spanish macks are blitzing bait off the end of the pier',
 bonefish:'The bones are tailing on the flat',
 tarpon:'Tarpon are rolling in the channel',
 snook:'The snook are tucked up in the mangrove roots',
 cuda:'’Cudas are patrolling the flat',
 mahi:'Mahi are hanging under the floating weed line',
 wahoo:'Wahoo are ripping along the ledge',
 yft:'Yellowfin are busting bait on the ledge',
 sailfish:'Sails are herding bait balls out in the blue water',
 sword:'Swordfish rise up from the deep to feed at night',
 halibut:'The halibut are lying flat on the bottom by the wreck'};
const GREET={'Bucky Shoals':'Howdy, partner!','Captain Lou':'Ahoy there, deckhand!','Reel Rita':'Hey hey, fellow angler!',
 'Hank Hooks':'Well, look who’s here!','Minnow Mike':'Oh hey! Hi! Hello!','Skeeter Jones':'Psst — over here!',
 'Tackle Tina':'Hi there, sharp-hooks!','Old Salt Sam':'Ahoy, young angler…','Lefty Lures':'Yo! Got a sec?',
 'Gill Gordon':'Good day to ya!','Marlin Mae':'Hey there, sunshine!'};
const AV={'Bucky Shoals':'🤠','Captain Lou':'⚓','Reel Rita':'👩','Hank Hooks':'👨','Minnow Mike':'🧒','Skeeter Jones':'🧑',
 'Tackle Tina':'👧','Old Salt Sam':'🧔','Lefty Lures':'😎','Gill Gordon':'👴','Marlin Mae':'👩‍🦰'};
const THANKS=['Now THAT’s how it’s done!','You’re a natural — thanks a bunch!','Tight lines, friend. Here’s your pay!',
 'Wow, nice work! I knew you could do it.','That’s a job well done. You earned this!'];
const PER={dawn:'at dawn',dusk:'at dusk',night:'at night'};
const PER_HRS={dawn:'5–8 AM',dusk:'5–8:30 PM',night:'8:30 PM–5 AM'};
const WHEN={day:'during the day',dawn:'at dawn',dusk:'at dusk',night:'at night',any:'any time'};

/* ---------------- small helpers ---------------- */
const rn=(a,b)=>a+Math.random()*(b-a);
const ri=(a,b)=>Math.floor(rn(a,b+1));
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
function wpick(list,wf){let sum=0;const ws=list.map(x=>{const w=Math.max(0,wf(x));sum+=w;return w});let r=Math.random()*sum;for(let i=0;i<list.length;i++){r-=ws[i];if(r<=0&&ws[i]>0)return list[i]}return list[list.length-1]}
const keyOf=(loc,name)=>loc+'|'+name;
const tier=loc=>Math.max(0,LOCS.findIndex(l=>l.id===loc));
const nick=s=>NICK[s.id]||s.n;
function fmtW(w){if(w<1)return Math.round(w*16)+' oz';return(Math.abs(w-Math.round(w))<.01?Math.round(w):w.toFixed(1))+' lb'}
function niceMoney(m){const st=m<100?5:m<1000?10:m<10000?50:m<100000?100:1000;return Math.max(st,Math.round(m/st)*st)}
function val(s,w){try{if(typeof fishValue==='function')return fishValue(s,w)}catch(e){}return Math.round(s.ppl*w+s.base)}
const ESC=s=>(typeof esc==='function'?esc(s):String(s));
function say(t,c){try{if(typeof notify==='function')notify(t,c)}catch(e){}}
const sayNow=say;
function sfx(k){try{SFX[k]()}catch(e){}}
function cap1(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function fishOn(){try{return typeof F!=='undefined'&&F.st==='fight'}catch(e){return false}}

/* ---------------- state ---------------- */
function st(){
 let q=S.quests;if(!q||typeof q!=='object'||Array.isArray(q))q=S.quests={};
 if(!Array.isArray(q.active))q.active=[];
 if(!q.offers||typeof q.offers!=='object')q.offers={};
 if(!q.cool||typeof q.cool!=='object')q.cool={};
 if(typeof q.done!=='number')q.done=0;
 if(typeof q.seq!=='number')q.seq=0;
 return q;
}
const activeFor=k=>st().active.find(q=>q.key===k);
function prog(q){
 if(q.type==='release')return cl((S.releases||0)-q.base,0,q.n);
 if(q.type==='deliver')return Math.min(q.n,(S.cooler||[]).filter(f=>f.id===q.sp).length);
 return Math.min(q.n,q.prog||0);
}
const isDone=q=>prog(q)>=q.n;

/* ---------------- job generation ---------------- */
// fish from this island that a player there can really catch: no protected fish, prefer rarity ≤ 3
function pool(loc){let p=SPECIES.filter(s=>s.loc===loc&&!s.prot&&s.r<=3);if(!p.length)p=SPECIES.filter(s=>s.loc===loc&&!s.prot);return p}
// value of a "typical" fish from this island (rewards are 3–6 of these)
function typical(loc){const p=pool(loc);if(!p.length)return 20;return p.reduce((a,s)=>a+val(s,s.min+(s.max-s.min)*.22),0)/p.length}
// a realistic target weight: between the species' usual minimum and ~60% of the way to its max
function targetW(s,frac){
 const lo=s.min,hi=s.min+(s.max-s.min)*.6,raw=cl(s.min+(s.max-s.min)*frac,lo,hi);
 const step=raw<1?.25:raw<5?.5:raw<20?1:raw<60?5:raw<200?10:25;
 let w=Math.floor(raw/step)*step;if(w<=lo+1e-6)w=Math.round(raw*16)/16;
 if(w<=lo)w=Math.round((lo+(hi-lo)*.15)*16)/16;
 return w;
}
// the spot on this island where a species bites best
function bestSpot(s){let b=null,bm=1.05;for(const sp of SPOTS){if(sp.loc!==s.loc)continue;const m=(sp.mods||{})[s.id]||1;if(m>bm){bm=m;b=sp}}return b}
function tipFor(s){
 const lures=s.lures.slice(0,3).map(id=>LURE[id]?LURE[id].ic+' '+LURE[id].name:id).join(', ');
 const sp=bestSpot(s);
 return s.n+' bite best '+WHEN[s.t]+' on '+lures+'.'+(sp?' Try '+sp.ic+' '+sp.name+'.':'');
}
function goodLure(loc,s){
 if(s&&s.lures.length){const nb=s.lures.filter(id=>LURE[id]&&!LURE[id].bait);return pick(nb.length&&Math.random()<.6?nb:s.lures)}
 const cnt={};pool(loc).forEach(sp=>sp.lures.forEach(id=>cnt[id]=(cnt[id]||0)+1));
 return Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||'worm';
}
function gen(loc,name){
 const Q=st(),P=pool(loc);if(!P.length)return null;
 const act=Q.active,actT={},actSp={};act.forEach(q=>{actT[q.type]=(actT[q.type]||0)+1;if(q.sp)actSp[q.sp]=1});
 const perEnd={dawn:8,dusk:20.5,night:29},hNow=hour()<5?hour()+24:hour(),almostOver=p=>period()===p&&(perEnd[p]-hNow)<1; // don't offer a time job in its last game hour (~30 real seconds)
 const timeP=P.filter(s=>PER[s.t]&&!almostOver(s.t)),keepP=P.filter(s=>!s.cr&&s.id!=='cuda'),spots=SPOTS.filter(s=>s.loc===loc);
 const types=[['catch',3],['big',3],['spot',spots.length?2:0],['time',timeP.length?2:0],['release',1.4],['deliver',keepP.length?2.4:0]];
 const type=wpick(types,t=>t[1]*(actT[t[0]==='big'?'catch':t[0]]?.35:1))[0];
 const spW=s=>Math.pow(RW[s.r]||1,.6)*(actSp[s.id]?.3:1);
 const q={id:++Q.seq,key:keyOf(loc,name),loc,npc:name,type,n:1,w:0,prog:0,lp:0,t:Date.now()};
 let s=null,diff=4,line='';
 const first=!(Q.done|0)&&!act.length&&tier(loc)===0&&!Object.values(Q.offers||{}).some(o=>o&&o.first);
 if(first){q.first=1; // the very first job: a quick one that teaches the loop
  const easy=P.filter(x=>x.r<=1&&x.lures.includes('worm'));s=easy.length?pick(easy):wpick(P,spW);q.type='catch';q.sp=s.id;q.n=2;diff=3;
  line=SCENE[s.id]+'. Catch me 2 '+nick(s)+' and I’ll pay you — worms work great!';
 }else if(type==='catch'||type==='big'){
  s=wpick(P,spW);q.type='catch';q.sp=s.id;
  if(type==='big'){const f=rn(.2,.4);q.w=targetW(s,f);if(tier(loc)===0&&q.w>8)q.w=8;diff=3.6+f*4+(s.r-1)*.5;
   line=pick([SCENE[s.id]+'. I bet you can’t land a '+s.n+' over '+fmtW(q.w)+'!',SCENE[s.id]+'! Show me a '+s.n+' over '+fmtW(q.w)+' and I’ll pay up.'])}
  else{q.n=s.r<=1?ri(2,4):s.r===2?ri(2,3):ri(1,2);if(q.n===1||Math.random()<.4){q.w=targetW(s,rn(.06,.12));if(q.n>2)q.n--}diff=2.4+q.n*.6+(q.w?.6:0)+(s.r-1)*.5;
   const what=(q.n===1?'a '+s.n:q.n+' '+nick(s))+(q.w?' over '+fmtW(q.w):'');
   line=pick([SCENE[s.id]+' — catch me '+what+'!',SCENE[s.id]+'. Go get '+what+' and I’ll make it worth your while.'])}
 }else if(type==='spot'){
  const sp=pick(spots);q.spot=sp.id;q.n=ri(2,4);diff=2.4+q.n*.6;
  line=sp.ic+' '+sp.name+' is on fire right now. '+sp.d+' Catch '+q.n+' fish there for me!';
 }else if(type==='time'){
  s=wpick(timeP,spW);q.sp=s.id;q.per=s.t;diff=4+(s.r-1)*.5;
  line='Every old-timer knows '+nick(s)+' bite best '+PER[s.t]+'. Catch me a '+s.n+' '+PER[s.t]+' — daytime fish don’t count!';
 }else if(type==='release'){
  q.n=ri(3,5);q.base=S.releases||0;diff=2.4+q.n*.45;
  line=pick(['Good anglers let ’em go so they can grow up big. Release '+q.n+' fish and I’ll pay you — you’ll earn ⭐ too!','Catch and release keeps this place full of fish. Let '+q.n+' fish go for me!']);
 }else{ // deliver
  s=wpick(keepP,spW);q.sp=s.id;q.n=Math.min(s.r<=1?ri(2,3):s.r===2?ri(1,2):1,Math.max(1,coolerCap()-1));diff=3+q.n*.7+(s.r-1)*.5;
  const what=q.n===1?'a '+s.n:q.n+' '+nick(s);
  line=pick(['I’m cooking a fish fry for the whole dock tonight! Bring me '+what+' in your cooler.','My customers keep asking for fresh '+nick(s)+'. Bring '+what+' in your cooler and I’ll buy ’em!']);
 }
 diff=cl(diff,3,6);
 const t=tier(loc);
 q.money=niceMoney(typical(loc)*diff);
 q.rep=Math.max(1,Math.round((2+t*3)*diff/4.5*(q.type==='release'?1.5:1)));
 if(Math.random()<.4){const id=goodLure(loc,s);if(LURE[id]){q.lure=id;q.lq=LURE[id].qty}}
 q.say=line;
 return q;
}

/* ---------------- text for a job ---------------- */
function desc(q){
 const s=SP[q.sp];
 if(q.type==='catch')return'Catch '+(q.n===1?'a '+s.n:q.n+' '+s.n)+(q.w?' over '+fmtW(q.w):'');
 if(q.type==='spot'){const sp=SPOT[q.spot];return'Catch '+q.n+' fish at '+(sp?sp.ic+' '+sp.name:'the spot')}
 if(q.type==='time')return'Catch a '+s.n+' '+PER[q.per];
 if(q.type==='release')return'Release '+q.n+' fish';
 if(q.type==='deliver')return'Bring '+(q.n===1?'a '+s.n:q.n+' '+s.n)+' in your cooler';
 return'?';
}
function short(q){
 const s=SP[q.sp];
 if(q.type==='spot'){const sp=SPOT[q.spot];return'fish at '+(sp?sp.name:'the spot')}
 if(q.type==='release')return'fish released';
 if(q.type==='deliver')return s.n.toLowerCase()+' in your cooler';
 if(q.type==='time')return s.n.toLowerCase()+' '+PER[q.per];
 return s.n.toLowerCase()+(q.w?' over '+fmtW(q.w):'');
}
const qIcon=q=>q.type==='spot'?(SPOT[q.spot]||{}).ic||'📍':q.type==='release'?'🌊':q.type==='deliver'?'🧊':q.type==='time'?(q.per==='night'?'🌙':q.per==='dawn'?'🌅':'🌇'):'🎣';
function whereTxt(q){const L=LOC[q.loc];return L?L.icon+' '+L.name:q.loc}
function rewardHtml(q){
 let h='<span class="money">💰 '+fmt(q.money)+'</span><span>⭐ +'+q.rep+'</span>';
 if(q.lure&&LURE[q.lure])h+='<span>🎁 '+q.lq+'× '+LURE[q.lure].ic+' '+ESC(LURE[q.lure].name)+'</span>';
 return h;
}
function hintFor(q){
 const s=SP[q.sp];
 if(q.type==='time')return'⏰ '+cap1(PER[q.per])+' is '+PER_HRS[q.per]+' on the game clock (⏩ skips an hour). '+tipFor(s);
 if(q.type==='spot'){const sp=SPOT[q.spot];return sp?'📍 Walk to the '+sp.ic+' '+sp.name+' marker by the water.':''}
 if(q.type==='release')return'🌊 After you land a fish, pick “Release”. Releasing also earns ⭐ reputation.';
 if(q.type==='deliver')return'🧊 Pick “Keep in cooler” after the catch — don’t sell them before you turn in! '+tipFor(s);
 return s?'💡 '+tipFor(s):'';
}

/* ---------------- styles (only for our own elements) ---------------- */
function css(){
 if(document.getElementById('qStyle'))return;
 const el=document.createElement('style');el.id='qStyle';el.textContent=`
.q-wrap{position:relative}
.q-x{position:absolute;top:-6px;right:-6px;z-index:2;width:44px;height:44px;min-height:0;padding:0;border-radius:50%;font-size:20px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.15)}
.q-x:hover{background:#7a2b2b}
.q-head{display:flex;align-items:center;gap:12px;padding-right:48px}
.q-av{flex:none;width:58px;height:58px;border-radius:50%;background:var(--panel2,#1b4161);border:3px solid var(--acc,#ffc94a);display:flex;align-items:center;justify-content:center;font-size:32px}
.q-head h2{margin:0;font-size:22px}
.q-where{color:var(--muted,#9fc0d6);font-size:14px;font-weight:600}
.q-say{position:relative;margin:16px 0 12px;background:#fffdf3;color:#2a2018;border:2px solid #3d2412;border-radius:14px;padding:12px 14px;font-size:17px;line-height:1.45}
.q-say:before{content:"";position:absolute;left:22px;top:-11px;border:10px solid transparent;border-top:0;border-bottom:11px solid #3d2412}
.q-say:after{content:"";position:absolute;left:24px;top:-8px;border:8px solid transparent;border-top:0;border-bottom:9px solid #fffdf3}
.q-say b{color:#8a4b00}
.q-job{display:flex;gap:12px;align-items:center;background:var(--panel2,#1b4161);border-radius:14px;padding:12px;border:1px solid rgba(255,255,255,.06)}
.q-pic{flex:none;width:150px;height:66px;border-radius:10px;background:linear-gradient(#1b5b86,#0b2c48);display:flex;align-items:center;justify-content:center;font-size:40px}
.q-pic canvas{width:150px;height:66px;display:block}
.q-job .q-t{font-size:18px;font-weight:800;line-height:1.3}
.q-lab{color:var(--acc,#ffc94a);font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
.q-tip{color:var(--muted,#9fc0d6);font-size:14px;margin-top:4px;line-height:1.4}
.q-rew{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}
.q-rew span{background:var(--panel3,#0f2638);border-radius:999px;padding:7px 13px;font-weight:800;font-size:15px}
.q-btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.q-btns button{flex:1 1 150px;min-height:54px;font-size:18px}
.q-btns button.q-small{flex:0 1 auto;min-height:44px;font-size:15px}
.q-note{margin-top:12px;background:#4a3410;border-left:4px solid var(--acc,#ffc94a);padding:8px 12px;border-radius:8px;font-weight:600}
.q-bar{height:14px;background:var(--panel3,#0f2638);border-radius:8px;overflow:hidden;margin-top:8px}
.q-bar>i{display:block;height:100%;background:var(--good,#4cd187);border-radius:8px;transition:width .3s}
.q-ok{color:var(--good,#4cd187);font-weight:800}
.q-list{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.q-item{background:var(--panel2,#1b4161);border-radius:14px;padding:12px;display:flex;gap:12px;align-items:flex-start}
.q-item.done{outline:2px solid var(--good,#4cd187)}
.q-item .q-ic{font-size:30px;line-height:1;flex:none;width:40px;text-align:center}
.q-item .q-body{flex:1;min-width:0}
.q-item .q-who{color:var(--muted,#9fc0d6);font-size:14px}
.q-empty{text-align:center;color:var(--muted,#9fc0d6);padding:18px 8px;font-size:16px}
.q-empty .big{font-size:56px}
.q-big{font-size:34px;font-weight:900;color:var(--acc,#ffc94a);text-align:center;margin:6px 0}
#sQuest{order:2}
#sQuest.ready{background:#1f6b40;border-color:#7dffb0;color:#eafff2;animation:qPulse 1.3s ease-in-out infinite}
@keyframes qPulse{0%,100%{box-shadow:0 0 0 0 rgba(125,255,176,.0)}50%{box-shadow:0 0 0 4px rgba(125,255,176,.35)}}
@media (max-width:480px){.q-pic,.q-pic canvas{width:104px;height:50px}.q-job{gap:10px;padding:10px}.q-say{font-size:16px}.q-btns button{font-size:17px}}
`;document.head.appendChild(el);
}

/* ---------------- HUD chip ---------------- */
let chip=null,chipTxt='';
function ensureChip(){
 if(chip&&document.body.contains(chip))return chip;
 const stats=document.querySelector('#hud .stats');if(!stats)return null;
 chip=document.getElementById('sQuest');
 if(!chip){chip=document.createElement('span');chip.id='sQuest';chip.className='chip tap';chip.setAttribute('role','button');chip.tabIndex=0;
  const after=document.getElementById('sCooler');if(after&&after.parentNode===stats)after.after(chip);else stats.appendChild(chip);
  chip.addEventListener('click',openLog);chip.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLog()}})}
 chipTxt='';return chip;
}
function updChip(){
 const c=ensureChip();if(!c)return;const a=st().active,ready=a.filter(isDone).length;
 const txt='📜 '+a.length+(ready?' ✓':'');
 if(txt!==chipTxt){chipTxt=txt;c.textContent=txt;c.classList.toggle('ready',ready>0);
  c.title=a.length?a.length+' fishing job'+(a.length>1?'s':'')+(ready?' — '+ready+' ready to turn in!':'')+' (click for the list)':'Fishing jobs — talk to anglers with a ! over their head'}
}

/* ---------------- progress notifications ---------------- */
function progNote(q,p,say){
 if(p>=q.n){say('📜 Quest done! Talk to '+q.npc+(q.loc!==S.loc?' on '+whereTxt(q):''),'#7dffb0');sfx('buy')}
 else say('📜 '+p+'/'+q.n+' '+short(q),'#ffe08a');
}
function onCatch(s,w){
 if(!s)return;const Q=st(),out=[];
 // queue the toasts: land() opens the catch pop-up right after this call, so they show on top of it
 const say=(t,c)=>out.push([t,c]);const spot=(typeof F!=='undefined'&&F.spot)?F.spot.id:null;
 for(const q of Q.active){
  if(q.type==='release'||q.type==='deliver'||isDone(q))continue;
  let hit=false;
  if(q.type==='catch'&&q.sp===s.id){if(!q.w||w>=q.w)hit=true;else say('📜 Close! That one is '+lbOz(w)+' — '+q.npc+' wants one over '+fmtW(q.w)+'.','#ffd27d')}
  else if(q.type==='spot'&&spot===q.spot)hit=true;
  else if(q.type==='time'&&q.sp===s.id){const p=period();if(p===q.per)hit=true;else say('📜 '+q.npc+' wants it caught '+PER[q.per]+' ('+PER_HRS[q.per]+') — it’s '+p+' now.','#ffd27d')}
  if(hit){q.prog=(q.prog||0)+1;const p=prog(q);q.lp=p;progNote(q,p,say)}
 }
 if(out.length)setTimeout(()=>out.forEach(([t,c])=>sayNow(t,c)),0);
 updChip();
}
let acc=0,errOnce=false;
function update(dt){
 acc+=dt||0;if(acc<.25)return;acc=0;
 try{
  const Q=st();
  for(const q of Q.active){
   const p=prog(q),lp=q.lp||0;if(p===lp)continue;
   if(p>lp)progNote(q,p,say);
   else if(lp>=q.n&&q.type==='deliver')say('📜 '+q.npc+' still needs '+q.n+' '+SP[q.sp].n+' in your cooler ('+p+'/'+q.n+')','#ffd27d');
   q.lp=p;
  }
  updChip();
 }catch(e){if(!errOnce){errOnce=true;console.error(e)}}
}

/* ---------------- world hooks ---------------- */
// "!" = this angler has a job for you, "?" = your job for them is done, '' = nothing
function mark(loc,name){
 const Q=st(),k=keyOf(loc,name),a=Q.active.find(q=>q.key===k);
 if(a)return isDone(a)?'?':'';
 if(Q.active.length>=MAX)return''; // job log is full: don't wave new jobs at the player
 if(Q.offers[k])return'!';
 if((Q.cool[k]||0)<=Date.now()){const o=gen(loc,name);if(o){Q.offers[k]=o;return'!'}}
 return'';
}
// speech-bubble line when you walk near an angler with a mark
function hook(loc,name,touch){
 const m=mark(loc,name),how=touch?'tap to talk':'press E';
 if(m==='!')return(GREET[name]||'Hey there!')+' I’ve got a fishing job for you — '+how+'!';
 if(m==='?')return'You did it?! Come show me — '+how+'!';
 return null;
}

/* ---------------- dialogs ---------------- */
function head(name,loc){
 return'<button class="ownClose q-x" id="qX" title="Close" aria-label="Close">✕</button>'+
  '<div class="q-head"><div class="q-av">'+(AV[name]||'🎣')+'</div><div><h2>'+ESC(name)+'</h2><div class="q-where">'+ESC(whereTxt({loc}))+' angler</div></div></div>';
}
function jobBox(q,label,showBar){
 const p=prog(q),pct=Math.round(p/q.n*100);
 return'<div class="q-job"><div class="q-pic" data-fish="'+(q.sp||'')+'">'+(q.sp?'':qIcon(q))+'</div><div style="flex:1;min-width:0">'+
  '<div class="q-lab">'+label+'</div><div class="q-t">'+qIcon(q)+' '+ESC(desc(q))+'</div>'+
  (showBar?'<div class="q-bar"><i style="width:'+pct+'%"></i></div><div class="q-tip">'+(p>=q.n?'<span class="q-ok">✅ Done! '+p+'/'+q.n+'</span>':'Progress: <b>'+p+'/'+q.n+'</b>')+'</div>':'')+
  '<div class="q-tip">'+ESC(hintFor(q))+'</div></div></div>'+
  '<div class="q-rew">'+rewardHtml(q)+'</div>';
}
function drawPics(){
 document.querySelectorAll('#mbox .q-pic[data-fish]').forEach(el=>{
  const s=SP[el.dataset.fish];if(!s||typeof drawFish!=='function')return;
  const c=document.createElement('canvas');c.width=300;c.height=132;el.textContent='';el.appendChild(c);
  try{const x=c.getContext('2d');const long=/bill|sail|sword|long/.test(s.look.shape);drawFish(x,s,150,68,long?250:220,1,1,false)}catch(e){}
 });
}
function wire(map){const X=document.getElementById('qX');if(X)X.onclick=()=>closeModal();for(const id in map){const b=document.getElementById(id);if(b)b.onclick=map[id]}}
function show(html){css();openModal('<div class="q-wrap">'+html+'</div>');drawPics()}

function talk(loc,name){
 if(typeof openModal!=='function')return false;
 if(fishOn())return false;
 const Q=st(),k=keyOf(loc,name),a=Q.active.find(q=>q.key===k);
 if(a)return showActive(a),true;
 if(mark(loc,name)==='!')return showOffer(Q.offers[k]),true;
 showWait(loc,name);return true;
}
function showOffer(o){
 const full=st().active.length>=MAX;
 show(head(o.npc,o.loc)+'<div class="q-say">'+ESC(GREET[o.npc]||'Hey there!')+' '+ESC(o.say)+'</div>'+jobBox(o,'New job',false)+
  (full?'<div class="q-note">📜 You already have '+MAX+' jobs going. Finish one first, then come back!</div>':'')+
  '<div class="q-btns"><button class="buy" id="qAccept"'+(full?' disabled':'')+'>✅ Accept job</button><button id="qLater">Not now</button></div>');
 wire({qAccept:()=>accept(o.key),qLater:()=>closeModal()});
}
function showActive(q){
 const done=isDone(q),s=SP[q.sp];
 const line=done?(q.type==='deliver'?'Ooh, are those '+nick(s)+' in your cooler? Let me see!':'You did it? Let me hear all about it!')
  :pick(['How’s it going out there? Here’s what I need again:','No rush — the fish aren’t going anywhere. Remember:','Still working on it? You got this!']);
 show(head(q.npc,q.loc)+'<div class="q-say">'+ESC(line)+'</div>'+jobBox(q,done?'Ready to turn in':'Your job',true)+
  '<div class="q-btns">'+(done?'<button class="gold" id="qTurn">🎉 Turn in</button>':'<button class="buy" id="qOk">👍 On it!</button>')+
  '<button class="danger q-small" id="qDrop" title="Give up this job">Give up</button></div>');
 wire({qTurn:()=>turnIn(q.key),qOk:()=>closeModal(),qDrop:()=>drop(q.key)});
}
function showWait(loc,name){
 const Q=st(),k=keyOf(loc,name),left=Math.max(0,Math.ceil(((Q.cool[k]||0)-Date.now())/1000));
 let tip='';try{tip=pick(TIPS).replace(/<[^>]+>/g,'')}catch(e){}
 show(head(name,loc)+'<div class="q-say">Thanks again for the help! I don’t have a new job yet — come back in about <b>'+(left>=60?Math.ceil(left/60)+' min':left+' s')+'</b>.'+
  (tip?'<br><br>💡 '+ESC(tip):'')+'</div><div class="q-btns"><button id="qOk">👋 See ya!</button></div>');
 wire({qOk:()=>closeModal()});
}

/* ---------------- actions ---------------- */
function accept(k){
 const Q=st(),o=Q.offers[k];if(!o||Q.active.length>=MAX||Q.active.some(q=>q.key===k))return false;
 delete Q.offers[k];
 if(o.type==='release')o.base=S.releases||0;
 o.prog=0;o.lp=prog(o);o.t=Date.now();Q.active.push(o);
 sfx('buy');say('📜 New job: '+desc(o)+' ('+o.npc+')','#ffe08a');
 {const sp=o.sp&&SP[o.sp];if(!Q.gifted||typeof Q.gifted!=='object')Q.gifted={};if(sp&&sp.lures.length&&!Q.gifted[sp.id]&&!sp.lures.some(id=>(S.lures[id]||0)>0)){Q.gifted[sp.id]=1;const id=sp.lures.find(x=>LURE[x]&&LURE[x].bait)||sp.lures[0],l=LURE[id];if(l){S.lures[id]=(S.lures[id]||0)+(l.qty||1);try{if(typeof renderLureSel==='function')renderLureSel()}catch(e){}setTimeout(()=>say('🎁 '+o.npc+' gave you '+(l.qty||1)+'× '+l.ic+' '+l.name+' — '+nick(sp)+' love it!','#c9ffe0'),900)}}}
 closeModal();updChip();try{save()}catch(e){}
 return true;
}
function turnIn(k){
 const Q=st(),i=Q.active.findIndex(q=>q.key===k);if(i<0)return false;const q=Q.active[i];
 if(!isDone(q))return false;
 if(q.type==='deliver'){ // hand over the smallest ones, keep the big ones to sell
  const mine=S.cooler.map((f,j)=>[f,j]).filter(([f])=>f.id===q.sp).sort((a,b)=>a[0].w-b[0].w).slice(0,q.n).map(x=>x[1]);
  S.cooler=S.cooler.filter((f,j)=>!mine.includes(j));
 }
 Q.active.splice(i,1);Q.done++;Q.cool[k]=Date.now()+COOL;delete Q.offers[k];
 addMoney(q.money);S.rep+=q.rep;
 if(q.lure&&LURE[q.lure]){S.lures[q.lure]=(S.lures[q.lure]||0)+(q.lq||LURE[q.lure].qty);try{if(typeof renderLureSel==='function')renderLureSel()}catch(e){}}
 sfx('win');
 say('📜 Job complete! +'+fmt(q.money)+' · +'+q.rep+' ⭐'+(q.lure&&LURE[q.lure]?' · '+q.lq+'× '+LURE[q.lure].ic:''),'#7dffb0');
 try{if(typeof checkAch==='function')checkAch()}catch(e){}
 try{if(typeof updTop==='function')updTop()}catch(e){}
 updChip();try{save()}catch(e){}
 show(head(q.npc,q.loc)+'<div class="q-say">'+ESC(pick(THANKS))+'</div><div class="q-big">+'+fmt(q.money)+'</div>'+
  '<div class="q-rew" style="justify-content:center">'+rewardHtml(q)+'</div>'+
  '<p class="q-tip" style="text-align:center">Jobs completed: <b>'+Q.done+'</b> · '+ESC(q.npc)+' will have a new job for you in about a minute.</p>'+
  '<div class="q-btns"><button class="gold" id="qOk">🎉 Awesome!</button></div>');
 wire({qOk:()=>closeModal()});
 return true;
}
function drop(k,fromLog){
 const Q=st(),i=Q.active.findIndex(q=>q.key===k);if(i<0)return;
 const q=Q.active[i];if(!confirm('Give up “'+desc(q)+'” for '+q.npc+'?'))return;
 Q.active.splice(i,1);Q.cool[k]=Date.now()+COOL_DROP;updChip();try{save()}catch(e){}
 say('📜 Job dropped. '+q.npc+' will think of something else.','#ffd27d');
 if(fromLog)openLog();else closeModal();
}

/* ---------------- quest log (HUD chip) ---------------- */
function openLog(){
 if(fishOn()){say('Not now — you have a fish on! 🎣','#ffb3b3');return}
 if(typeof openModal!=='function')return;
 const Q=st(),a=Q.active;
 const here=Object.keys(Q.offers).filter(k=>k.split('|')[0]===S.loc).length;
 let h='<button class="ownClose q-x" id="qX" title="Close" aria-label="Close">✕</button><h2>📜 Fishing Jobs <small style="font-size:15px;color:var(--muted,#9fc0d6)">'+a.length+'/'+MAX+' active · '+Q.done+' done</small></h2>'+
  '<p class="q-tip" style="margin:0">Anglers with a <b style="color:#ffd23f">❗</b> over their head have a job for you. A <b style="color:#4cd187">❓</b> means your job is done — go turn it in!</p>';
 if(!a.length)h+='<div class="q-empty"><div class="big">🎣</div>No jobs yet.'+(here?' <b>'+here+'</b> angler'+(here>1?'s':'')+' on this island '+(here>1?'have':'has')+' work for you!':' Walk up to an angler and talk to them.')+'</div>';
 else{h+='<div class="q-list">'+a.map(q=>{const p=prog(q),d=p>=q.n;
  return'<div class="q-item'+(d?' done':'')+'"><div class="q-ic">'+qIcon(q)+'</div><div class="q-body"><div class="q-t" style="font-weight:800;font-size:17px">'+ESC(desc(q))+'</div>'+
   '<div class="q-who">for '+ESC(q.npc)+' · '+ESC(whereTxt(q))+'</div>'+
   '<div class="q-bar"><i style="width:'+Math.round(p/q.n*100)+'%"></i></div>'+
   '<div class="q-tip">'+(d?'<span class="q-ok">✅ Done! Talk to '+ESC(q.npc)+(q.loc!==S.loc?' on '+ESC(whereTxt(q)):'')+'</span>':p+'/'+q.n+' · '+ESC(hintFor(q)))+'</div>'+
   '<div class="q-rew" style="margin-top:8px">'+rewardHtml(q)+'</div></div>'+
   '<button class="danger q-small" data-qdrop="'+ESC(q.key)+'" title="Give up this job" style="flex:none">✖</button></div>'}).join('')+'</div>'}
 css();openModal('<div class="q-wrap">'+h+'</div>');
 wire({});
 document.querySelectorAll('#mbox [data-qdrop]').forEach(b=>b.onclick=()=>drop(b.dataset.qdrop,true));
}

/* ---------------- init ---------------- */
function init(){
 if(S.quests===undefined)S.quests={active:[],offers:{},cool:{},done:0,seq:0};
 st();css();ensureChip();updChip();
}

return{init,update,onCatch,talk,mark,hook,openLog,
 // for tests / other modules
 accept,turnIn,isDone,prog,desc,_gen:gen,_st:st,MAX};
})();
