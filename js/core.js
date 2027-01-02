"use strict";
/* ================= helpers ================= */
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pick=a=>a[Math.floor(Math.random()*a.length)];
function fmt(n){n=Math.floor(n);const s=n<0?'-':'';n=Math.abs(n);if(n>=1e9)return s+'$'+(n/1e9).toFixed(2)+'B';if(n>=1e6)return s+'$'+(n/1e6).toFixed(2)+'M';if(n>=1e4)return s+'$'+(n/1e3).toFixed(1)+'K';return s+'$'+n.toLocaleString('en-US')}
function lbOz(w){if(w>=100)return Math.round(w).toLocaleString('en-US')+' lb';let lb=Math.floor(w),oz=Math.round((w-lb)*16);if(oz===16){lb++;oz=0}return lb?lb+' lb '+oz+' oz':oz+' oz'}
function hash(s){let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h}
function srand(seed){let s=seed%233280;return()=>{s=(s*9301+49297)%233280;return s/233280}}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}

/* ================= save state ================= */
const GAME_VERSION='3.9'; /* bump with every update, and add a line to CHANGELOG */
const LOG_MAX=25; /* catches kept in the 📓 logbook */
const CHANGELOG=[
 ['3.9',['🌙 The night-time moon now shows the real moon phase for today — new, crescent, half, gibbous or full — and the fishing screen names it','✨ A sunny night now says “Clear” instead of “Sunny”']],
 ['3.8',['🏁 Weekly World Derby: two featured fish every week (one from the first three islands, one big-game fish). Log in with 👤 and your biggest one goes on the weekly top 10 — the top 10 win prize money when the week ends','Find it at the top of 🌍 World Records in the 📘 Fishdex']],
 ['3.7',['📸 Save a trophy photo of any catch (button on the catch picture)','🌍 Each fish’s 📘 Fishdex page shows the players’ biggest one from the World Records board']],
 ['3.6',['🌍 World Records board: the biggest fish caught by players everywhere, top 10 of every species. Log in with 👤 and your biggest fish go on it by themselves. Open it from the 📘 Fishdex']],
 ['3.5',['👤 Accounts! Log in with a username and password (no email needed) and your game saves online — play it on any computer or phone','🔑 A recovery code gets you back in if you forget your password']],
 ['3.4',['🖼️ “Which fish is this?” picture questions in the ❓ Trivia Hut — one for every species in the game']],
 ['3.3',['🌊 Real tides on the ⚓ Coastal Pier and 🌴 Mangrove Flats: fish bite faster when the tide is rising or falling and slower at slack high or low tide. Check the tide next to the weather at the top']],
 ['3.2',['📓 Angler’s Logbook: your last 25 catches with the bait, spot, time and weather — plus your best bait and best time. Open it from the 📘 Fishdex']],
 ['3.1',['✨ This “What’s new” list — tap the version number at the top any time']],
 ['3.0',['🌐 Play online with friends: send an invite code, see each other fishing on the island','🗺️ Friends show up on the minimap — tap 🚤 Go there to join them','🏆 Room tournaments, 🎁 gifts and quick chat','🔢 The game version now shows next to the title']],
 ['2.9',['🎵 More natural music: guitar, kalimba, flute and soft pads with little breaks between songs']],
 ['2.8',['🧰 Tackle box: swap rods, reels and lines right from the fishing bar','🪝 LEADER! finish when a tired 40+ lb fish reaches the boat','🪶 Light-tackle bonus for landing a fish heavier than your line is rated for','📸 Catch photo shows your fish next to you, to scale','⚡ Big speed-up so the game lags less']],
 ['2.7',['🏆 Tournaments with live standings','👋 Short intro for new players','💾 Save codes to move your game to another device']],
 ['2.6',['📅 Daily challenges','🏅 Trophy Room']],
 ['2.5',['🐶 Pets','🐟 Feeding frenzies','🐠 Animated aquarium tank']],
 ['2.4',['📋 Island jobs from the locals','🎶 Ambient sounds and music']],
 ['2.0',['🏝️ Walkable islands','🎣 Full-screen fishing','🧊 Cooler + 🐟 Fish Market','❓ Trivia Hut']]];
const KEY='tightLinesTycoon.v1';
function fresh(){return{money:60,rep:0,earned:0,gear:{rod:'r1',reel:'e1',line:'l1'},owned:{r1:1,e1:1,l1:1},extras:{},lures:{worm:20,spinner:1},lure:'worm',drag:30,leader:false,loc:'pond',unlocked:{pond:1},dex:{},aq:[],biz:{shop:0,boats:0,stall:0,aqSlots:0,aqLvl:0},ach:{},releases:0,catches:0,lost:0,time:360,day:1,weather:'sun',wxNext:600,daySp:{},records:{},last:Date.now(),sound:true,seenHelp:false,tour:null,tourWins:0,digT:0,cooler:[],coolerLvl:0,outfit:'flannel',outfits:{flannel:1},lucky:0,quizStreak:0,quizRight:0,quizSeen:[]}}
let S=fresh();
try{const raw=localStorage.getItem(KEY);if(raw){S=Object.assign(fresh(),JSON.parse(raw));if(S.tour&&!(S.tour.end>0&&Array.isArray(S.tour.bag)))S.tour=null}}catch(e){}
// migrate older saves
if(S.extras.cooler){S.extras.ice=1;delete S.extras.cooler}
if(!OUTFIT[S.outfit])S.outfit='flannel';
const coolerCap=()=>COOLERS[Math.min(S.coolerLvl,COOLERS.length-1)].cap;
const outfit=()=>OUTFIT[S.outfit]||OUTFITS[0];
function save(){if(!document.hidden)S.last=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
setInterval(save,5000);addEventListener('beforeunload',save);
// while the tab is hidden the game loop stops; pay that time like offline time when the player comes back
addEventListener('visibilitychange',()=>{if(document.hidden){S.last=Date.now();save()}else if(typeof uiAwayPay==='function')uiAwayPay()});

const gear=k=>GEAR[S.gear[k]];
const leaderOn=()=>!!(S.extras.leader&&S.leader);
function lineCap(){const r=gear('reel'),l=gear('line');return Math.round(r.cap*(l.type==='braid'?1.7:1)*clamp(Math.sqrt(20/l.test),.55,1.6))}
function dragLb(){return Math.min(S.drag/100*gear('line').test,gear('reel').drag)}
function discount(){return Math.min(.5,S.biz.shop*.05)}
function sellMult(){return(1+.15*S.biz.stall)*(S.extras.ice?1.15:1)*(typeof Pets!=='undefined'?Pets.sellMult():1)} // PETS hook: cat +5%
function repMult(){return 1+Math.min(S.rep,1200)/400} // capped at ×4 so late-game idle income can't outrun real fishing
const AQ_LIMIT=[15,80,400,2500];const AQ_COST=[0,6000,45000,300000];
/* aquarium income per second: rarer, bigger fish from farther islands draw more visitors */
function aqVal(f){const s=SP[f.id];const tier=LOCS.findIndex(l=>l.id===s.loc)+1;return .15*Math.pow(s.r,2.2)*(1+Math.log10(1+f.w))*tier/4}
function bizShopInc(){const l=S.biz.shop;return l?.35*l*Math.pow(1.15,l):0} // idle income stays well below what active fishing earns
function bizBoatInc(){return S.biz.boats*1.2*Object.keys(S.unlocked).length}
function income(){const b=S.biz;const shop=bizShopInc();const boats=bizBoatInc();const aq=S.aq.reduce((a,f)=>a+aqVal(f),0);return(shop+boats+aq)*repMult()}
function addMoney(v){S.money+=v;if(v>0)S.earned+=v}

/* ================= time & weather ================= */
const WX={sun:{n:'Sunny',ic:'☀️',m:.9},cloud:{n:'Cloudy',ic:'☁️',m:1.2},rain:{n:'Rain',ic:'🌧️',m:1.35},wind:{n:'Windy',ic:'💨',m:1.1}};
function hour(){return(S.time%1440)/60}
/* 🌙 the real moon phase for today's date (looks only — it doesn't change bites).
   Synodic month 29.530589 days from the new moon of 6 Jan 2000 18:14 UTC; the four main phases are shown for about a day each side. */
function moonPhase(t){const syn=29.530588853,age=((((t||Date.now())-Date.UTC(2000,0,6,18,14))/864e5)%syn+syn)%syn,f=age/syn,d=1/syn;
 const i=f<d||f>1-d?0:f<.25-d?1:f<.25+d?2:f<.5-d?3:f<.5+d?4:f<.75-d?5:f<.75+d?6:7;
 return{f,age,lit:(1-Math.cos(2*Math.PI*f))/2,ic:['🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘'][i],n:['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'][i]}}
/* 🌊 tides on the inshore saltwater islands: two highs and two lows a day (12 h 25 min apart), like most real coasts.
   Moving water (rising or falling) pushes bait around and fish feed; slack water near high or low is slower. */
const TIDE_LOCS={pier:1,flats:1},TIDE_MIN=745;
function tide(loc){if(!TIDE_LOCS[loc||S.loc])return null;const p=(((S.time%TIDE_MIN)+TIDE_MIN)%TIDE_MIN)/TIDE_MIN; /* 0 = high tide, 0.5 = low tide */
 const st=p<.05||p>=.95?'high':Math.abs(p-.5)<.05?'low':p<.5?'falling':'rising',good=st==='falling'||st==='rising';
 const end={high:p<.05?.05:1.05,low:.55,falling:.5,rising:1}[st]; /* when this part of the tide ends */
 return{st,good,m:good?1.25:.8,ic:{high:'🌊',low:'🌊',rising:'🌊↑',falling:'🌊↓'}[st],chip:{high:'🌊 High',low:'🌊 Low',rising:'🌊↑',falling:'🌊↓'}[st],
  n:{high:'High tide (slack)',low:'Low tide (slack)',rising:'Rising tide',falling:'Falling tide'}[st],inMin:Math.max(1,Math.round((end-p)*TIDE_MIN))}}
function tideTxt(t){t=t||tide();if(!t)return'';const h=Math.floor(t.inMin/60),m=t.inMin%60,tm=(h?h+' h ':'')+m+' min';
 return t.ic+' '+t.n+(t.good?' — fish are biting! '+(t.st==='falling'?'Low':'High')+' tide in '+tm:' — slow bite. Tide starts moving in '+tm)}
/* weather as shown: a sunny night is a clear night */
function wxNow(){const w=WX[S.weather]||WX.sun;return S.weather==='sun'&&period()==='night'?{n:'Clear',ic:'✨',m:w.m}:w}
function period(h=hour()){if(h>=5&&h<8)return'dawn';if(h>=8&&h<17)return'day';if(h>=17&&h<20.5)return'dusk';return'night'}
function timeMult(s){if(s.t==='any')return 1;const p=period();if(p===s.t)return 2.6;if(s.t==='night'&&p==='dusk'||s.t==='dusk'&&p==='night'||s.t==='dawn'&&p==='dusk'||s.t==='dusk'&&p==='dawn')return 1.4;if(s.t==='day'&&p==='night')return .4;if(s.t==='night'&&p==='day')return .45;return .8}
function advance(min){const before=S.time;S.time+=min;if(Math.floor(S.time/1440)>Math.floor(before/1440)){S.day=Math.floor(S.time/1440)+1;S.daySp={}}S.wxNext-=min;if(S.wxNext<=0){S.wxNext=rnd(180,420);const r=Math.random();S.weather=r<.42?'sun':r<.7?'cloud':r<.85?'rain':'wind'}}
function clockTxt(){const h=Math.floor(hour()),m=Math.floor(S.time%60);const h12=(h%12)||12;return'Day '+S.day+' · '+h12+':'+String(m).padStart(2,'0')+(h<12?' AM':' PM')}

/* ================= audio ================= */
let AC=null;function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f,d,type='sine',vol=.12,slide=0,delay=0){if(!S.sound)return;const a=ac();if(!a)return;const t=a.currentTime+delay;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.02)}
let NB=null;function noise(d,vol=.15,freq=2000){if(!S.sound)return;const a=ac();if(!a)return;if(!NB){NB=a.createBuffer(1,a.sampleRate*.5,a.sampleRate);const c=NB.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=Math.random()*2-1}const s=a.createBufferSource();s.buffer=NB;const fl=a.createBiquadFilter();fl.type='bandpass';fl.frequency.value=freq;const g=a.createGain();g.gain.setValueAtTime(vol,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+d);s.connect(fl);fl.connect(g);g.connect(a.destination);s.start();s.stop(a.currentTime+d+.02)}
const SFX={plop:()=>{tone(500,.18,'sine',.12,-300)},bite:()=>{tone(220,.25,'triangle',.18,-120);noise(.2,.12,600)},nib:()=>tone(700,.05,'sine',.05),click:()=>noise(.018,.09,3500),reel:()=>noise(.012,.04,1800),snap:()=>{noise(.35,.35,1200);tone(180,.3,'sawtooth',.08,-120)},win:()=>{[523,659,784,1046].forEach((f,i)=>tone(f,.22,'triangle',.12,0,i*.1))},buy:()=>{tone(880,.08,'square',.05);tone(1320,.1,'square',.05,0,.08)},splash:()=>noise(.35,.2,900),lose:()=>{tone(300,.3,'triangle',.1,-150)}};


// phone notch / rounded corners: CSS safe-area insets in px, for things drawn on canvas (cached, refreshed on resize)
let _safe=null;function safeIns(){if(_safe)return _safe;const d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.appendChild(d);const cs=getComputedStyle(d);_safe={t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0};d.remove();return _safe}
addEventListener('resize',()=>{_safe=null});addEventListener('orientationchange',()=>{_safe=null});

/* low-power mode: switched on by the frame-time watcher in main.js when this device can't keep up.
 Canvases then use at most 1.5 device pixels per CSS pixel, and the live blur behind the HUD and fishing controls is turned off (body.lowfx in style.css). */
let LOWFX=false;
function dprCap(max){return Math.min(LOWFX?Math.min(max,1.5):max,window.devicePixelRatio||1)}
