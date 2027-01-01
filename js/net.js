"use strict";
/* ================= 🌐 online play with friends (owner: net.js) =================
 Exposes ONE global: Net {addDraw, drawTop, onCatch, inRoom}.
 - GitHub Pages can't run a server, so players connect browser-to-browser (WebRTC). A room code is the
   meeting place: js/vendor/p2p.js (Trystero, MIT) finds the other players through public Nostr relays,
   then everything goes directly between the players. The library is only loaded when you open 🌐.
 - Kid-safe by design: nothing typed is ever sent. Names are picked from two word lists and sent as
   numbers; chat is a fixed list of phrases, also sent as numbers. Rooms hold up to 8 players.
 - What's shared: your name, outfit, island, position, whether you're fishing, catch count, biggest fish,
   tournament points. Friends on the same island walk around with you; big catches are announced.
 - Room tournaments (5 min, "trophy points" so beginners and pros can play together), gifts (fish, bait,
   gear, cash) and a room leaderboard. */
const Net=(()=>{
 const APP_ID='sunlwg-tight-lines-tycoon-v1',MAXU=8,CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',TOUR_MS=5*60*1000;
 const ADJ=['Speedy','Sneaky','Mighty','Lucky','Sunny','Stormy','Salty','Rusty','Jolly','Brave','Clever','Sleepy','Giant','Tiny','Wild','Cool','Happy','Swift','Silver','Golden','Muddy','Misty','Fuzzy','Zippy','Rocky','Bouncy','Frosty','Shiny','Noble','Epic'];
 const NOUN=['Walleye','Bluegill','Muskie','Pike','Bass','Trout','Catfish','Crappie','Perch','Tarpon','Bonefish','Permit','Marlin','Tuna','Wahoo','Mahi','Snook','Redfish','Sturgeon','Salmon','Grouper','Halibut','Sailfish','Angler','Bobber','Lure','Jig','Spinner','Skipper','Captain'];
 const SAY=['👋 Hi!','🎣 Fish on!','🎉 Nice catch!','😮 Whoa, huge!','🏝️ Come to my island!','🐟 Where are they biting?','👍 OK!','⏳ Be right back','😂 Haha!','🏆 Good game!','🙏 Thanks!','👋 Bye!'];
 const SAYS_FISH=1;
 let lib=null,room=null,code='',status='off',myId='',pres=null,tour=null,aCatch=null,aSay=null,aGift=null,aAck=null;
 let joinedAt=0,lastSent='',lastSentT=0,view='main',giftTo='',err='';
 const others=new Map();  // userId → {p, x, y, ph, bub:{i,t}, lastCatchT}
 const pending=new Map(); // gift id → {refund, t, name}
 const seenGift=new Set();
 const now=()=>Date.now();
 const nick=(a,b)=>(ADJ[a]||'Mystery')+' '+(NOUN[b]||'Angler');
 function me(){if(!S.net||typeof S.net!=='object')S.net={};const n=S.net;
  if(!(n.a>=0&&n.a<ADJ.length))n.a=Math.floor(Math.random()*ADJ.length);if(!(n.b>=0&&n.b<NOUN.length))n.b=Math.floor(Math.random()*NOUN.length);
  if(!n.med)n.med={g:0,s:0,b:0};return n}
 const myName=()=>{const n=me();return nick(n.a,n.b)};
 const inRoom=()=>status==='on'||status==='joining';
 const num=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
 const int=(v,lo,hi,d)=>Math.round(num(v,lo,hi,d));

 /* ---------- library (loaded on demand) ---------- */
 function loadLib(){
  if(lib)return Promise.resolve(lib);
  if(window.TLTP2P&&window.TLTP2P.joinRoom)return Promise.resolve(lib=window.TLTP2P);
  return new Promise((res,rej)=>{const s=document.createElement('script');s.src='js/vendor/p2p.js';s.async=true;
   s.onload=()=>window.TLTP2P&&window.TLTP2P.joinRoom?res(lib=window.TLTP2P):rej(new Error('no lib'));s.onerror=()=>rej(new Error('load failed'));document.head.appendChild(s)});
 }

 /* ---------- what we share about ourselves ---------- */
 function bestFish(){let bi='',bw=0;for(const id in S.dex){const d=S.dex[id];if(d&&d.best>bw&&SP[id]){bw=d.best;bi=id}}return[bi,bw]}
 function myPres(){
  const n=me(),P=World.me(),[bi,bw]=bestFish(),T=tour&&tour.get(),tb=S.net.tb;
  return{v:1,a:n.a,b:n.b,o:S.outfit,l:S.loc,x:Math.round(P.x),y:Math.round(P.y),d:P.dir,m:P.moving?1:0,
   f:APP.mode==='fish'?1:0,st:typeof F!=='undefined'&&F.st==='fight'?1:0,c:S.catches|0,dx:Object.keys(S.dex).length,bi,bw:Math.round(bw*100)/100,
   tp:T&&tb&&tb.id===T.id?{id:T.id,s:tb.pts.reduce((a,b)=>a+b,0),n:tb.pts.length}:null}
 }
 // everything another player sends is cleaned before we use it
 function clean(p){
  if(!p||typeof p!=='object')return null;
  const tp=p.tp&&typeof p.tp==='object'?{id:String(p.tp.id||'').slice(0,12),s:int(p.tp.s,0,600,0),n:int(p.tp.n,0,3,0)}:null;
  return{a:int(p.a,0,ADJ.length-1,0),b:int(p.b,0,NOUN.length-1,0),o:OUTFIT[p.o]?p.o:'flannel',l:LOC[p.l]?p.l:'',x:num(p.x,-1e5,1e5,0),y:num(p.y,-1e5,1e5,0),
   d:['u','d','l','r'].includes(p.d)?p.d:'d',m:p.m?1:0,f:p.f?1:0,st:p.st?1:0,c:int(p.c,0,1e7,0),dx:int(p.dx,0,500,0),bi:SP[p.bi]?p.bi:'',bw:num(p.bw,0,5000,0),tp}
 }
 function sendPres(force){
  if(status!=='on'||!pres)return;const p=myPres(),s=JSON.stringify(p),t=now();
  if(s===lastSent&&!force)return;if(!force&&t-lastSentT<120)return;
  lastSent=s;lastSentT=t;pres.set(p).catch(()=>{});
 }

 /* ---------- joining & leaving ---------- */
 function newCode(){let s='';for(let i=0;i<5;i++)s+=CODE_CH[Math.floor(Math.random()*CODE_CH.length)];return s}
 async function join(c){
  c=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
  if(c.length!==5){err='Room codes have 5 letters and numbers.';refresh(true);return}
  if(room)await leave(true);
  err='';status='joining';code=c;joinedAt=now();refresh();
  try{await loadLib()}catch(e){status='off';err='Couldn’t load online play. Check your internet and try again.';refresh();return}
  try{
   // more relays than the default 5, so one or two being down doesn't matter (window.__NET_RELAYS is for local tests only)
   room=lib.joinRoom({appId:APP_ID,password:'tlt-'+c,maxUsers:MAXU,relayConfig:window.__NET_RELAYS?{urls:window.__NET_RELAYS}:{redundancy:8}},'room-'+c);
  }catch(e){status='off';err='Couldn’t open the room. Try again in a moment.';room=null;refresh();return}
  me().last=c;
  pres=room.makeUserState('p',null,{maxBytes:1024});
  tour=room.makeState('tour',null,{maxBytes:256});
  aCatch=room.makeAction('catch');aSay=room.makeAction('say');aGift=room.makeAction('gift');aAck=room.makeAction('gack');
  room.getSelf().then(s=>{myId=s.userId}).catch(()=>{});
  pres.onChange((v,ctx)=>{if(ctx.self)return;const id=ctx.userId;
   if(ctx.removed||!ctx.online||!v){const o=others.get(id);if(o){others.delete(id);if(status==='on')notify('👋 '+nick(o.p.a,o.p.b)+' left the room','#cfe6f5')}refresh();return}
   const p=clean(v);if(!p)return;let o=others.get(id);
   if(!o){o={p,x:p.x,y:p.y,ph:0,bub:null,lastCatchT:0};others.set(id,o);notify('🌐 '+nick(p.a,p.b)+' joined the room!','#9fe7ff');SFX.buy();refresh()}
   else{const moved=o.p.l!==p.l;o.p=p;if(moved){o.x=p.x;o.y=p.y}refreshSoon()}
  });
  tour.onChange(()=>{const T=tour.get();if(T&&T.end>now()&&(!S.net.tb||S.net.tb.id!==T.id)){S.net.tb={id:T.id,pts:[]};notify('🏆 Room tournament started! 5 minutes — catch your 3 best fish!','#ffd84a');SFX.win()}refresh()});
  aCatch.onMessage((d,ctx)=>{const o=others.get(ctx.userId);if(!o||!d)return;const s=SP[d.id],w=num(d.w,0,5000,0);if(!s||!w)return;
   if(now()-o.lastCatchT<3000)return;o.lastCatchT=now();
   notify('🎣 '+nick(o.p.a,o.p.b)+' caught a '+lbOz(w)+' '+s.n+(d.r?' — WORLD RECORD!':d.n?' (new species!)':'!'),'#9fe7ff')});
  aSay.onMessage((d,ctx)=>{const o=others.get(ctx.userId);const i=int(d&&d.i,0,SAY.length-1,-1);if(!o||i<0)return;
   if(o.bub&&now()-o.bub.t<1200)return;o.bub={i,t:now()};notify(nick(o.p.a,o.p.b)+': '+SAY[i],'#e8fbff')});
  aGift.onMessage((d,ctx)=>onGift(d,ctx));
  aAck.onMessage((d)=>onAck(d));
  room.onError(e=>{if(e&&e.code==='room-full'&&!others.size){err='That room is full (8 players).';leave(true)}});
  status='on';sendPres(true);refresh();
  notify('🌐 You’re in room '+c+'. Tell your friends the code!','#9fe7ff');
 }
 async function leave(quiet){
  const r=room;room=null;pres=tour=aCatch=aSay=aGift=aAck=null;status='off';others.clear();lastSent='';
  for(const[gid,g]of pending){g.refund();pending.delete(gid)}
  if(r)try{await r.leave()}catch(e){}
  if(!quiet)notify('You left the room.','#cfe6f5');refresh();
 }
 addEventListener('pagehide',()=>{if(room)try{room.leave()}catch(e){}});

 /* ---------- catches & tournament points ---------- */
 function trophyPts(s,w){return Math.max(1,Math.min(200,Math.round(100*w/s.max)))}
 function onCatch(s,w,o){
  if(status!=='on')return;o=o||{};
  const T=tour&&tour.get();
  if(T&&T.end>now()){const tb=S.net.tb&&S.net.tb.id===T.id?S.net.tb:(S.net.tb={id:T.id,pts:[]});const p=trophyPts(s,w);tb.pts.push(p);tb.pts.sort((a,b)=>b-a);tb.pts.length=Math.min(3,tb.pts.length);refreshSoon()}
  const notable=o.record||o.first||o.pb||w>=s.min+(s.max-s.min)*.6;
  if(notable&&aCatch)aCatch.send({id:s.id,w:Math.round(w*100)/100,r:o.record?1:0,n:o.first?1:0}).catch(()=>{});
  sendPres(true);
 }
 function tourRows(T){
  const rows=[];const mine=S.net.tb&&S.net.tb.id===T.id?S.net.tb.pts:[];
  rows.push({name:myName()+' (you)',s:mine.reduce((a,b)=>a+b,0),n:mine.length,me:1});
  for(const o of others.values())if(o.p.tp&&o.p.tp.id===T.id)rows.push({name:nick(o.p.a,o.p.b),s:o.p.tp.s,n:o.p.tp.n});else rows.push({name:nick(o.p.a,o.p.b),s:0,n:0});
  rows.sort((a,b)=>b.s-a.s||(b.me?1:0)-(a.me?1:0));return rows;
 }
 function tourTick(){
  if(status!=='on'||!tour)return;const T=tour.get();if(!T||!T.id)return;
  if(T.end<=now()&&me().lastTour!==T.id){S.net.lastTour=T.id;
   const rows=tourRows(T).filter(r=>r.n>0),place=rows.findIndex(r=>r.me)+1,players=rows.length;
   const winner=rows[0];
   if(!rows.length){notify('🏆 Room tournament over — nobody caught a fish!','#ffd84a');refresh();return}
   let txt='🏆 Tournament over! Winner: '+winner.name.replace(' (you)','')+' with '+winner.s+' pts.';
   if(place>0&&place<=3&&players>=2){const k=['g','s','b'][place-1],prize=[1000,500,250][place-1];me().med[k]++;addMoney(prize);txt+=' You got '+['🥇','🥈','🥉'][place-1]+' and +'+fmt(prize)+'!';SFX.win()}
   else if(place>0)txt+=' You were #'+place+'.';
   notify(txt,'#ffd84a');refresh();
  }
 }
 function startTour(){
  if(!tour)return;const T=tour.get();if(T&&T.end>now())return;
  const id=Math.random().toString(36).slice(2,10);S.net.tb={id,pts:[]};
  tour.set({id,end:now()+TOUR_MS}).then(()=>{if(aSay)aSay.send({i:SAYS_FISH}).catch(()=>{})}).catch(()=>{});
  notify('🏆 You started a 5-minute room tournament! Catch your 3 best fish!','#ffd84a');refresh();
 }

 /* ---------- gifts ---------- */
 function gid(){return Math.random().toString(36).slice(2,10)}
 function giveOptions(){
  const fish=S.cooler.map((f,i)=>({k:'fish',i,id:f.id,w:f.w,label:(SP[f.id]?SP[f.id].n:'Fish')+' · '+lbOz(f.w)}));
  const bait=Object.keys(S.lures).filter(id=>LURE[id]&&S.lures[id]>0&&!(id==='worm'&&S.lures[id]<=5)).map(id=>({k:'bait',id,q:Math.min(5,S.lures[id]),label:LURE[id].ic+' '+LURE[id].name+' ×'+Math.min(5,S.lures[id])}));
  const gear=Object.keys(S.owned).filter(id=>GEAR[id]&&S.owned[id]&&!Object.values(S.gear).includes(id)&&GEAR[id].price>0).map(id=>({k:'gear',id,label:GEAR[id].name}));
  const cash=[100,1000,10000].filter(q=>S.money>=q).map(q=>({k:'cash',q,label:fmt(q)}));
  return{fish,bait,gear,cash};
 }
 function sendGift(to,g){
  if(!aGift||!others.has(to))return;const o=others.get(to),name=nick(o.p.a,o.p.b);let refund,msg;
  if(g.k==='fish'){const i=S.cooler.findIndex(f=>f.id===g.id&&f.w===g.w);if(i<0)return;const f=S.cooler.splice(i,1)[0];refund=()=>S.cooler.push(f);msg={k:'fish',id:f.id,w:f.w}}
  else if(g.k==='bait'){if((S.lures[g.id]||0)<g.q)return;S.lures[g.id]-=g.q;refund=()=>S.lures[g.id]=(S.lures[g.id]||0)+g.q;msg={k:'bait',id:g.id,q:g.q};if(typeof renderLureSel==='function')renderLureSel()}
  else if(g.k==='gear'){if(!S.owned[g.id]||Object.values(S.gear).includes(g.id))return;delete S.owned[g.id];refund=()=>S.owned[g.id]=1;msg={k:'gear',id:g.id}}
  else if(g.k==='cash'){if(S.money<g.q)return;S.money-=g.q;refund=()=>S.money+=g.q;msg={k:'cash',q:g.q}}
  else return;
  const id=gid();msg.gid=id;msg.to=to;pending.set(id,{refund,t:now(),name});
  aGift.send(msg).catch(()=>{});SFX.click();notify('🎁 Sending to '+name+'…','#cfe6f5');
  setTimeout(()=>{const p=pending.get(id);if(p){pending.delete(id);p.refund();notify('🎁 '+name+' didn’t get your gift — it’s back in your stuff.','#ffb3b3');refresh()}},12000);
  updTop();
 }
 function onGift(d,ctx){
  if(!d||d.to!==myId||typeof d.gid!=='string'||seenGift.has(d.gid))return;seenGift.add(d.gid);
  const o=others.get(ctx.userId),from=o?nick(o.p.a,o.p.b):'A friend';let ok=true,why='',what='';
  if(d.k==='fish'){const s=SP[d.id],w=num(d.w,0,s?s.rec*1.5:0,0);if(!s||!w||s.prot){ok=false;why='that fish can’t be given'}else if(S.cooler.length>=coolerCap()){ok=false;why='their cooler is full'}else{S.cooler.push({id:s.id,w});what='a '+lbOz(w)+' '+s.n+' (in your cooler)'}}
  else if(d.k==='bait'){const l=LURE[d.id],q=int(d.q,1,50,0);if(!l||!q){ok=false;why='bad gift'}else{S.lures[l.id]=(S.lures[l.id]||0)+q;what=q+' '+l.ic+' '+l.name;if(typeof renderLureSel==='function')renderLureSel()}}
  else if(d.k==='gear'){const g=GEAR[d.id];if(!g){ok=false;why='bad gift'}else if(S.owned[g.id]){ok=false;why='they already have it'}else{S.owned[g.id]=1;what='a '+g.name+' (equip it in 🧰 Tackle)'}}
  else if(d.k==='cash'){const q=[100,1000,10000].includes(+d.q)?+d.q:0;if(!q){ok=false;why='bad gift'}else{addMoney(q);what=fmt(q)}}
  else{ok=false;why='bad gift'}
  if(aAck)aAck.send({gid:d.gid,to:ctx.userId,ok:ok?1:0,why}).catch(()=>{});
  if(ok){notify('🎁 '+from+' sent you '+what+'!','#7dffb0');SFX.win();save();updTop();refresh()}
 }
 function onAck(d){
  if(!d||d.to!==myId)return;const p=pending.get(d.gid);if(!p)return;pending.delete(d.gid);
  if(d.ok){notify('🎁 '+p.name+' got your gift!','#7dffb0');save()}else{p.refund();notify('🎁 Gift came back: '+String(d.why||'').slice(0,40),'#ffb3b3')}
  updTop();refresh();
 }

 /* ---------- drawing friends on the island (hooks in world.js) ---------- */
 let lastDrawT=0;
 function addDraw(list,drawPerson){
  if(status!=='on'||!others.size||typeof drawPerson!=='function')return;
  const t=performance.now(),dt=Math.min(.1,(t-lastDrawT)/1000||0);lastDrawT=t;
  for(const o of others.values()){const p=o.p;if(p.l!==S.loc)continue;
   const k=1-Math.exp(-dt*10);o.x+=(p.x-o.x)*k;o.y+=(p.y-o.y)*k;if(Math.hypot(p.x-o.x,p.y-o.y)>400){o.x=p.x;o.y=p.y}
   if(p.m)o.ph+=dt*10;
   const of=OUTFIT[p.o]||OUTFITS[0],seed=(p.a*7+p.b)%13;
   list.push({y:o.y,fn:(c,tt)=>drawPerson(c,o.x,o.y,{dir:p.d,moving:!!p.m,ph:o.ph,shirt:of.shirt,pants:of.pants,hat:of.hat,hatType:'bucket',skin:['#f1c9a5','#d9a07a','#a8714f','#7a4f35','#f5d6b8'][seed%5],hair:['#6b4423','#1a1a1a','#c8a060','#3b2a1a'][seed%4],vest:'#c8b27a',rod:true,seed:seed+1},tt)});
  }
 }
 function drawTop(c,t,toScr,pill){
  if(status!=='on'||!others.size)return;
  for(const o of others.values()){const p=o.p;if(p.l!==S.loc)continue;const[sx,sy]=toScr(o.x,o.y-48*1.35);
   const tag=(p.st?'🐟 ':p.f?'🎣 ':'🌐 ')+nick(p.a,p.b);
   pill(c,tag,sx,sy,{fs:12,padY:3,padX:7,bg:p.st?'rgba(200,60,40,.9)':'rgba(20,90,140,.88)',r:999,border:'rgba(255,255,255,.6)'});
   if(o.bub&&now()-o.bub.t<4000){c.globalAlpha=Math.min(1,(4000-(now()-o.bub.t))/500);pill(c,SAY[o.bub.i],sx,sy-26,{fs:14,padY:5,padX:9,bg:'#fff',col:'#123',r:12,border:'#123'});c.globalAlpha=1}
  }
 }

 /* ---------- HUD: 🌐 button + room chip ---------- */
 let btn=null,chip=null;
 function makeHud(){
  const menu=document.querySelector('#hud .menu');
  if(menu&&!document.getElementById('btnNet')){btn=document.createElement('button');btn.id='btnNet';btn.type='button';btn.textContent='🌐';btn.title='Play online with friends';btn.dataset.label='Play online';btn.setAttribute('aria-label','Play online with friends');
   const d=document.getElementById('btnDaily')||document.getElementById('btnGoals');if(d&&d.parentNode===menu)menu.insertBefore(btn,d.nextSibling);else menu.appendChild(btn);
   btn.addEventListener('click',()=>{view='main';openPanel('online')})}
  const stats=document.querySelector('#hud .stats');
  if(stats&&!document.getElementById('sNet')){chip=document.createElement('span');chip.className='chip hidden tap';chip.id='sNet';chip.title='Online room';stats.insertBefore(chip,stats.firstChild);chip.onclick=()=>{view='main';openPanel('online')}}
 }
 let chipTxt='';
 function hudTick(){
  if(!chip)return;const on=status!=='off';chip.classList.toggle('hidden',!on);if(!on)return;
  const T=tour&&tour.get(),left=T&&T.end>now()?Math.ceil((T.end-now())/1000):0;
  const s='🌐 '+(status==='joining'?'…':(others.size+1))+(left?' · 🏆 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'');
  if(s!==chipTxt){chipTxt=s;chip.textContent=s}
  if(btn)btn.classList.toggle('on',status==='on');
 }

 /* ---------- 🌐 panel ---------- */
 let refT=0;
 function refresh(force){if(typeof uiPanel!=='undefined'&&uiPanel==='online'){const a=document.activeElement;if(!force&&a&&a.id==='netCode')return;uiRefresh()}}
 function refreshSoon(){if(!refT)refT=setTimeout(()=>{refT=0;refresh()},900)}
 function where(p){const L=LOC[p.l];return L?L.icon+' '+L.name:'somewhere'}
 function panelHtml(){
  const n=me();
  if(view==='gift'&&others.has(giftTo))return giftHtml();
  if(status==='off'){
   return uiHead('🌐 Play online','Fish with your friends! One person makes a room, everyone else types the code.')+
    `<div class="card"><h4>Your angler name</h4><div class="row"><b style="font-size:20px">${esc(myName())}</b><button id="netRe" title="Pick a new random name">🎲 New name</button></div></div>`+
    (err?`<p class="warn">⚠️ ${esc(err)}</p>`:'')+
    `<div class="grid"><div class="card"><h4>🏠 Make a room</h4><div class="d">Get a code to share with your friends.</div><div class="row"><span></span><button class="buy big" id="netMake">Make a room</button></div></div>
     <div class="card"><h4>🔑 Join a room</h4><div class="d">Type the code your friend got.</div><div class="row"><input id="netCode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" value="${esc(n.last||'')}" style="font-size:22px;width:7.5em;text-transform:uppercase;letter-spacing:3px;text-align:center;padding:6px;border-radius:10px;border:2px solid #9fc8e8"><button class="buy big" id="netJoin">Join</button></div></div></div>`+
    `<p class="sub">🛡️ Only share your code with friends you know. There’s no typing chat — just friendly buttons. Your money and gear stay yours unless you send a gift.</p>`+
    `<p class="sub">🏅 Your tournament medals: 🥇 ${n.med.g} · 🥈 ${n.med.s} · 🥉 ${n.med.b}</p>`;
  }
  const T=tour&&tour.get(),live=T&&T.end>now(),wait=status==='joining'||(!others.size&&now()-joinedAt<15000);
  const people=[{me:1,p:clean(myPres())}].concat([...others.entries()].map(([id,o])=>({id,p:o.p})));
  const list=people.map(({me:isMe,id,p})=>`<div class="card ${isMe?'eq':''}"><h4>${p.st?'🐟':p.f?'🎣':'🚶'} ${esc(nick(p.a,p.b))}${isMe?' (you)':''}</h4><div class="d">${where(p)}${p.st?' · <b>fighting a fish!</b>':p.f?' · fishing':''}<br>🐟 ${p.c} caught · 📘 ${p.dx} species${p.bi?` · biggest: ${lbOz(p.bw)} ${esc(SP[p.bi].n)}`:''}</div>${isMe?'':`<div class="row"><span></span><button data-gift="${esc(id)}">🎁 Send a gift</button></div>`}</div>`).join('');
  const lb=people.filter(x=>x.p.bi).sort((a,b)=>b.p.bw-a.p.bw).slice(0,8).map((x,i)=>`<tr><td>${['🥇','🥈','🥉'][i]||'#'+(i+1)}</td><td>${esc(nick(x.p.a,x.p.b))}${x.me?' (you)':''}</td><td><b>${lbOz(x.p.bw)}</b></td><td>${esc(SP[x.p.bi].n)}</td></tr>`).join('');
  let tourH;
  if(live){const left=Math.ceil((T.end-now())/1000),rows=tourRows(T);
   tourH=`<div class="card live"><h4>🏆 Room tournament — ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} left</h4><div class="d">Catch your 3 best fish anywhere. Each fish scores <b>trophy points</b>: 100 = as big as that fish usually gets (giants score more).</div><table class="netT">${rows.map((r,i)=>`<tr class="${r.me?'me':''}"><td>${['🥇','🥈','🥉'][i]||'#'+(i+1)}</td><td>${esc(r.name)}</td><td>${r.n}/3 fish</td><td><b>${r.s} pts</b></td></tr>`).join('')}</table></div>`}
  else tourH=`<div class="card"><h4>🏆 Room tournament</h4><div class="d">5 minutes. Everyone's 3 best fish score trophy points — small fish can win if they're big for their kind! Top 3 win medals and cash (needs 2+ players).</div><div class="row"><span></span><button class="buy" id="netTour" ${others.size?'':'disabled'}>Start a tournament</button></div></div>`;
  return uiHead('🌐 Room '+esc(code),wait?'⏳ Looking for friends… tell them the code <b>'+esc(code)+'</b>':'Friends on your island show up next to you.',`<div class="netCode">${esc(code)}</div>`)+
   (err?`<p class="warn">⚠️ ${esc(err)}</p>`:'')+
   (!others.size&&now()-joinedAt>=15000?`<p class="sub">Nobody here yet. Make sure your friend typed <b>${esc(code)}</b> exactly. Some school or work Wi-Fi blocks online play — home Wi-Fi works best.</p>`:'')+
   `<h3>👥 Players (${people.length}/${MAXU})</h3><div class="grid">${list}</div>`+
   `<h3>💬 Say something</h3><div class="netSay">${SAY.map((s,i)=>`<button data-say="${i}" ${others.size?'':'disabled'}>${esc(s)}</button>`).join('')}</div>`+
   `<h3>🏆 Tournament</h3>${tourH}`+
   (lb?`<h3>📏 Biggest fish in the room</h3><table class="netT">${lb}</table>`:'')+
   `<p class="sub">🏅 Your medals: 🥇 ${n.med.g} · 🥈 ${n.med.s} · 🥉 ${n.med.b}</p>`+
   `<div class="btns"><button id="netLeave">🚪 Leave room</button></div>`;
 }
 function giftHtml(){
  const o=others.get(giftTo),name=nick(o.p.a,o.p.b),G=giveOptions();
  const sec=(t,arr,empty)=>`<h3>${t}</h3>${arr.length?`<div class="netSay">${arr.map((g,i)=>`<button data-give="${g.k}:${i}">${esc(g.label)}</button>`).join('')}</div>`:`<p class="sub">${empty}</p>`}`;
  giftHtml.opts=G;
  return uiHead('🎁 Gift for '+esc(name),'Tap something to send it. It leaves your stuff and goes to theirs.')+
   sec('🧊 Fish from your cooler',G.fish,'Your cooler is empty.')+
   sec('🪱 Bait & lures (5 at a time)',G.bait,'No spare bait or lures.')+
   sec('🎣 Spare gear (not the gear you’re using)',G.gear,'No spare gear — only gear you’re not using can be given.')+
   sec('💵 Cash',G.cash,'Not enough money.')+
   `<div class="btns"><button id="netBack">⬅ Back</button></div>`;
 }
 function wire(el){
  const q=s=>el.querySelector(s);
  if(q('#netRe'))q('#netRe').onclick=()=>{const n=me();n.a=Math.floor(Math.random()*ADJ.length);n.b=Math.floor(Math.random()*NOUN.length);SFX.click();save();uiRefresh()};
  if(q('#netMake'))q('#netMake').onclick=()=>{SFX.click();join(newCode())};
  const inp=q('#netCode');
  if(inp){inp.oninput=()=>{const v=inp.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);if(v!==inp.value)inp.value=v};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){inp.blur();join(inp.value)}};inp.onkeyup=e=>e.stopPropagation()}
  if(q('#netJoin'))q('#netJoin').onclick=()=>{SFX.click();const v=inp?inp.value:'';if(inp)inp.blur();join(v)};
  if(q('#netLeave'))q('#netLeave').onclick=()=>{SFX.click();leave()};
  if(q('#netTour'))q('#netTour').onclick=()=>{SFX.click();startTour()};
  if(q('#netBack'))q('#netBack').onclick=()=>{view='main';SFX.click();uiRefresh()};
  el.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{const i=+b.dataset.say;if(aSay&&others.size){aSay.send({i}).catch(()=>{});SFX.click();notify('You: '+SAY[i],'#e8fbff')}});
  el.querySelectorAll('[data-gift]').forEach(b=>b.onclick=()=>{giftTo=b.dataset.gift;view='gift';SFX.click();uiRefresh()});
  el.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>{const[k,i]=b.dataset.give.split(':'),G=giftHtml.opts||giveOptions(),arr={fish:G.fish,bait:G.bait,gear:G.gear,cash:G.cash}[k],g=arr&&arr[+i];if(g){sendGift(giftTo,g);view='main';uiRefresh()}});
 }
 function css(){
  if(document.getElementById('netCss'))return;const st=document.createElement('style');st.id='netCss';
  st.textContent=`.netCode{display:inline-block;margin-top:6px;font:900 30px/1 ui-monospace,Menlo,monospace;letter-spacing:6px;background:#fff7e0;color:#3a2300;border-radius:12px;padding:8px 14px;border:3px dashed #b8741a}
.netSay{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.netSay button{min-height:40px}
table.netT{width:100%;border-collapse:collapse;margin:4px 0 10px}table.netT td{padding:5px 6px;border-bottom:1px solid rgba(255,255,255,.12)}table.netT tr.me td{background:rgba(255,215,94,.15)}
#sNet{cursor:pointer}`;
  document.head.appendChild(st);
 }

 /* ---------- boot ---------- */
 function init(){
  me();css();makeHud();
  if(typeof UI_PANELS!=='undefined')UI_PANELS.online={wide:true,html:panelHtml,wire,onClose(){view='main'}};
  setInterval(()=>{try{sendPres();tourTick();hudTick()}catch(e){console.error(e)}},150);
  setInterval(()=>{if(status==='on'&&(uiPanel==='online')&&view==='main')refreshSoon()},3000);
 }
 init();
 return{addDraw,drawTop,onCatch,inRoom,_dbg:{get room(){return room},join,leave,get status(){return status},get code(){return code},others,startTour,sendGift,giveOptions,get myId(){return myId},say:i=>aSay&&aSay.send({i}),tourRows:()=>tour&&tour.get()&&tourRows(tour.get()),get tour(){return tour&&tour.get()}}};
})();
