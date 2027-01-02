"use strict";
/* ================= 🌐 online play with friends (owner: net.js) =================
 Exposes ONE global: Net {addDraw, drawTop, onCatch, inRoom}.
 - GitHub Pages can't run a server, and some networks block public matchmaking servers, so players
   connect browser-to-browser (WebRTC) with copy-paste codes, the same way as the Ashfall game:
   the host makes an INVITE code → the friend pastes it and gets an ANSWER code → the host pastes that
   back → connected. Only a STUN helper (Google) is used to find a route; no game data goes to any server.
 - One host, up to 7 friends. Friends connect to the host, and the host passes messages on to everyone.
 - Kid-safe by design: nothing typed is ever sent. Names are picked from two word lists and sent as
   numbers; chat is a fixed list of phrases, also sent as numbers.
 - What's shared: your name, outfit, island, position, whether you're fishing, catch count, biggest fish,
   tournament points. Friends on the same island walk around with you; big catches are announced.
 - Room tournaments (5 min, "trophy points" so beginners and pros can play together), gifts (fish, bait,
   gear, cash) and a room leaderboard. */
const Net=(()=>{
 const MAXU=8,TOUR_MS=5*60*1000;
 const ICE=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}];
 const ADJ=['Speedy','Sneaky','Mighty','Lucky','Sunny','Stormy','Salty','Rusty','Jolly','Brave','Clever','Sleepy','Giant','Tiny','Wild','Cool','Happy','Swift','Silver','Golden','Muddy','Misty','Fuzzy','Zippy','Rocky','Bouncy','Frosty','Shiny','Noble','Epic'];
 const NOUN=['Walleye','Bluegill','Muskie','Pike','Bass','Trout','Catfish','Crappie','Perch','Tarpon','Bonefish','Permit','Marlin','Tuna','Wahoo','Mahi','Snook','Redfish','Sturgeon','Salmon','Grouper','Halibut','Sailfish','Angler','Bobber','Lure','Jig','Spinner','Skipper','Captain'];
 const SAY=['👋 Hi!','🎣 Fish on!','🎉 Nice catch!','😮 Whoa, huge!','🏝️ Come to my island!','🐟 Where are they biting?','👍 OK!','⏳ Be right back','😂 Haha!','🏆 Good game!','🙏 Thanks!','👋 Bye!'];
 const SAYS_FISH=1;
 // role: 'off' | 'host' | 'guest' (guest = waiting for or connected to a host)
 let role='off',myId='',hostConn=null,invite=null,guestSetup=null,tourSt=null,hostName='';
 let lastSent='',lastSentT=0,view='main',giftTo='',err='',joinedAt=0,linkCode='';
 const conns=new Map();   // host only: friend id → conn
 const others=new Map();  // id → {p, x, y, ph, bub:{i,t}, lastCatchT}
 const pending=new Map(); // gift id → {refund, t, name}
 const seenGift=new Set();
 const now=()=>Date.now();
 const rid=()=>Math.random().toString(36).slice(2,10);
 const nick=(a,b)=>(ADJ[a]||'Mystery')+' '+(NOUN[b]||'Angler');
 function me(){if(!S.net||typeof S.net!=='object')S.net={};const n=S.net;
  if(!(n.a>=0&&n.a<ADJ.length))n.a=Math.floor(Math.random()*ADJ.length);if(!(n.b>=0&&n.b<NOUN.length))n.b=Math.floor(Math.random()*NOUN.length);
  if(!n.med)n.med={g:0,s:0,b:0};return n}
 const myName=()=>{const n=me();return nick(n.a,n.b)};
 const live=()=>role==='host'||(role==='guest'&&hostConn&&hostConn.open);
 const inRoom=()=>role!=='off';
 const num=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
 const int=(v,lo,hi,d)=>Math.round(num(v,lo,hi,d));
 const sid=v=>typeof v==='string'&&/^[a-z0-9]{4,12}$/.test(v)?v:'';

 /* ---------- invite / answer codes: the WebRTC offer/answer, squeezed into a short text ---------- */
 const b64u=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
 const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
 async function pipe(u8,T){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(T)).arrayBuffer())}
 async function encCode(kind,desc){
  const sdp=desc.sdp.split(/\r?\n/).filter(l=>l&&!/^a=(extmap|rtcp-fb|ssrc|msid)/.test(l)).join('\n');
  const raw=new TextEncoder().encode(JSON.stringify({k:kind,s:sdp}));
  if(typeof CompressionStream==='function')try{return(kind==='o'?'FISH-':'BACK-')+'1'+b64u(await pipe(raw,new CompressionStream('deflate-raw')))}catch(e){}
  return(kind==='o'?'FISH-':'BACK-')+'0'+b64u(raw);
 }
 async function decCode(code,want){
  code=String(code||'').replace(/\s+/g,'');const m=code.match(/#tlt=([A-Za-z0-9_\-]+)/);if(m)code='FISH-'+m[1];
  const pre=want==='o'?'FISH-':'BACK-';
  if(!code.startsWith(pre))throw new Error(want==='o'?'That isn’t an invite code. Invite codes start with FISH-':'That isn’t an answer code. Answer codes start with BACK-');
  const v=code[pre.length],body=code.slice(pre.length+1);let u8;
  try{u8=unb64u(body);if(v==='1')u8=await pipe(u8,new DecompressionStream('deflate-raw'))}catch(e){throw new Error('The code is broken or cut off. Copy the whole thing again.')}
  let o;try{o=JSON.parse(new TextDecoder().decode(u8))}catch(e){throw new Error('The code is broken or cut off. Copy the whole thing again.')}
  if(!o||o.k!==want||typeof o.s!=='string')throw new Error('That code doesn’t look right.');
  return{type:want==='o'?'offer':'answer',sdp:o.s.split('\n').join('\r\n')+'\r\n'};
 }
 function gathered(pc){return new Promise((res,rej)=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(()=>res(),4000); // enough candidates by then
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}})})}

 /* ---------- connections ---------- */
 function mkConn(pc){
  const c={pc,dc:null,open:false,id:'',t0:now()};
  pc.onconnectionstatechange=()=>{const st=pc.connectionState;if(st==='failed'||st==='closed')dropConn(c);
   else if(st==='disconnected')setTimeout(()=>{if(pc.connectionState==='disconnected')dropConn(c)},8000)}; // a friend who vanished (closed the tab, lost Wi-Fi)
  return c;
 }
 function wireDc(c,dc){
  c.dc=dc;
  dc.onopen=()=>{c.open=true;rawSend(c,{k:'hi',from:myId,name:[me().a,me().b]});
   if(role==='guest'&&c===hostConn){notify('🌐 Connected to the room!','#7dffb0');SFX.buy();sendPres(true);refresh(true)}};
  dc.onclose=()=>dropConn(c);
  dc.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m&&typeof m==='object')onMsg(m,c)};
 }
 function rawSend(c,m){try{if(c&&c.dc&&c.dc.readyState==='open')c.dc.send(JSON.stringify(m))}catch(e){}}
 function send(m){
  m.from=myId;
  if(role==='host'){if(m.to){const c=conns.get(m.to);if(c)rawSend(c,m)}else for(const c of conns.values())rawSend(c,m)}
  else if(role==='guest'&&hostConn)rawSend(hostConn,m);
 }
 function dropConn(c){
  if(c.dead)return;c.dead=true;try{c.pc.close()}catch(e){}
  if(role==='host'){if(invite&&invite.c===c){invite=null}
   if(c.id&&conns.get(c.id)===c){conns.delete(c.id);byeOf(c.id);for(const o of conns.values())rawSend(o,{k:'bye',from:c.id})}}
  else if(role==='guest'&&c===hostConn){const was=c.open;hostConn=null;guestSetup=null;others.clear();role='off';if(was)notify('🌐 The room closed (the host left or the connection dropped).','#ffb3b3');refundAll()}
  refresh(true);
 }
 function byeOf(id){const o=others.get(id);if(o){others.delete(id);notify('👋 '+nick(o.p.a,o.p.b)+' left the room','#cfe6f5')}refresh()}
 function refundAll(){for(const[gid,g]of pending){g.refund();pending.delete(gid)}}

 // HOST: start a room (you're alone until someone answers an invite)
 function host(){if(role!=='off')return;myId=rid();role='host';joinedAt=now();hostName=myName();tourSt=null;err='';refresh(true);notify('🏠 Your room is open! Tap ➕ Invite a friend.','#9fe7ff')}
 // HOST: make an invite code for one friend
 async function makeInvite(){
  if(role!=='host')return;if(conns.size>=MAXU-1){err='The room is full (8 players).';refresh(true);return}
  if(invite&&!invite.c.open){try{invite.c.pc.close()}catch(e){}}
  const pc=new RTCPeerConnection({iceServers:ICE}),c=mkConn(pc);invite={c,code:'',busy:true};refresh(true);
  try{wireDc(c,pc.createDataChannel('fish',{ordered:true}));await pc.setLocalDescription(await pc.createOffer());await gathered(pc);
   if(invite&&invite.c===c){invite.code=await encCode('o',pc.localDescription);invite.busy=false}}
  catch(e){invite=null;err='Couldn’t make an invite code on this browser.'}
  refresh(true);
 }
 // HOST: paste the friend's answer code
 async function acceptAnswer(code){
  if(role!=='host'||!invite||!invite.code)return;err='';
  try{const d=await decCode(code,'a');await invite.c.pc.setRemoteDescription(d);invite.waiting=true;notify('🔌 Connecting…','#cfe6f5');
   const c=invite.c;setTimeout(()=>{if(!c.open&&invite&&invite.c===c){err='Still not connected. Some Wi-Fi networks block direct connections — try a new invite, or a different network.';refresh(true)}},15000)}
  catch(e){err=e.message}
  refresh(true);
 }
 // GUEST: paste the host's invite code → returns the answer code to send back
 async function acceptInvite(code){
  if(role==='host')return;err='';
  let d;try{d=await decCode(code,'o')}catch(e){err=e.message;refresh(true);return}
  if(hostConn)try{hostConn.pc.close()}catch(e){}
  myId=rid();role='guest';joinedAt=now();others.clear();tourSt=null;
  const pc=new RTCPeerConnection({iceServers:ICE}),c=mkConn(pc);hostConn=c;guestSetup={code:'',busy:true};
  pc.ondatachannel=e=>wireDc(c,e.channel);refresh(true);
  try{await pc.setRemoteDescription(d);await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);
   if(hostConn===c){guestSetup={code:await encCode('a',pc.localDescription),busy:false}}}
  catch(e){err='Couldn’t use that invite code. Ask your friend for a fresh one.';hostConn=null;guestSetup=null;role='off';try{pc.close()}catch(x){}}
  refresh(true);
 }
 function leave(quiet){
  if(role==='host'){const all=[...conns.values()];for(const c of all)rawSend(c,{k:'close',from:myId});setTimeout(()=>{for(const c of all)try{c.pc.close()}catch(e){}},500);conns.clear();/* give the goodbye a moment to arrive */if(invite)try{invite.c.pc.close()}catch(e){}invite=null}
  if(hostConn){const h=hostConn;h.dead=true;rawSend(h,{k:'bye',from:myId});setTimeout(()=>{try{h.pc.close()}catch(e){}},500);hostConn=null}
  role='off';guestSetup=null;others.clear();tourSt=null;lastSent='';refundAll();
  if(!quiet)notify('You left the room.','#cfe6f5');refresh(true);
 }
 addEventListener('pagehide',()=>{if(role!=='off')try{leave(true)}catch(e){}});

 /* ---------- messages ---------- */
 function onMsg(m,c){
  if(role==='host'){
   if(m.k==='hi'){const id=sid(m.from);if(!id||c.id)return;if(conns.size>=MAXU-1){rawSend(c,{k:'close',from:myId,why:'full'});return}
    c.id=id;conns.set(id,c);if(invite&&invite.c===c)invite=null;
    // catch the newcomer up: everyone's presence and the tournament
    rawSend(c,{k:'p',from:myId,p:myPres()});for(const[oid,o]of others)if(oid!==id)rawSend(c,{k:'p',from:oid,p:o.p});
    if(tourSt&&tourSt.end>now())rawSend(c,{k:'tour',from:myId,t:tourSt});
    refresh(true);return}
   if(!c.id)return;m.from=c.id; // a friend can only speak for themselves
   if(m.to){const t=sid(m.to);if(t&&t!==myId){const tc=conns.get(t);if(tc)rawSend(tc,m);return}}
   else for(const[oid,oc]of conns)if(oid!==c.id)rawSend(oc,m);
  }
  else if(m.k==='close'){notify(m.why==='full'?'🌐 That room is full.':'🌐 The host closed the room.','#ffb3b3');if(hostConn)dropConn(hostConn);return}
  handle(m);
 }
 function handle(m){
  const from=sid(m.from);if(!from||from===myId)return;
  switch(m.k){
   case'p':{const p=clean(m.p);if(!p)return;let o=others.get(from);
    if(!o){o={p,x:p.x,y:p.y,ph:0,bub:null,lastCatchT:0};others.set(from,o);notify('🌐 '+nick(p.a,p.b)+' is in the room!','#9fe7ff');SFX.buy();refresh()}
    else{const moved=o.p.l!==p.l;o.p=p;if(moved){o.x=p.x;o.y=p.y}refreshSoon()}break}
   case'bye':byeOf(from);break;
   case'say':{const o=others.get(from),i=int(m.i,0,SAY.length-1,-1);if(!o||i<0)return;if(o.bub&&now()-o.bub.t<1200)return;o.bub={i,t:now()};notify(nick(o.p.a,o.p.b)+': '+SAY[i],'#e8fbff');break}
   case'catch':{const o=others.get(from);if(!o)return;const s=SP[m.id],w=num(m.w,0,5000,0);if(!s||!w)return;if(now()-o.lastCatchT<3000)return;o.lastCatchT=now();
    notify('🎣 '+nick(o.p.a,o.p.b)+' caught a '+lbOz(w)+' '+s.n+(m.r?' — WORLD RECORD!':m.n?' (new species!)':'!'),'#9fe7ff');break}
   case'tour':{const t=m.t;if(!t||typeof t!=='object')return;const id=String(t.id||'').slice(0,12),end=num(t.end,0,now()+TOUR_MS+60000,0);if(!id||end<=now())return;
    if(tourSt&&tourSt.id===id)return;tourSt={id,end};if(!S.net.tb||S.net.tb.id!==id){S.net.tb={id,pts:[]};notify('🏆 Room tournament started! 5 minutes — catch your 3 best fish!','#ffd84a');SFX.win()}refresh();break}
   case'gift':onGift(m,from);break;
   case'gack':onAck(m);break;
  }
 }

 /* ---------- what we share about ourselves ---------- */
 function bestFish(){let bi='',bw=0;for(const id in S.dex){const d=S.dex[id];if(d&&d.best>bw&&SP[id]){bw=d.best;bi=id}}return[bi,bw]}
 function myPres(){
  const n=me(),P=World.me(),[bi,bw]=bestFish(),T=tourSt,tb=S.net.tb;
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
  if(!live())return;const p=myPres(),s=JSON.stringify(p),t=now();
  if(!force&&(s===lastSent||t-lastSentT<120))return;
  lastSent=s;lastSentT=t;send({k:'p',p});
 }

 /* ---------- catches & tournament points ---------- */
 function trophyPts(s,w){return Math.max(1,Math.min(200,Math.round(100*w/s.max)))}
 function onCatch(s,w,o){
  if(!live())return;o=o||{};
  const T=tourSt;
  if(T&&T.end>now()){const tb=S.net.tb&&S.net.tb.id===T.id?S.net.tb:(S.net.tb={id:T.id,pts:[]});tb.pts.push(trophyPts(s,w));tb.pts.sort((a,b)=>b-a);tb.pts.length=Math.min(3,tb.pts.length);refreshSoon()}
  const notable=o.record||o.first||o.pb||w>=s.min+(s.max-s.min)*.6;
  if(notable)send({k:'catch',id:s.id,w:Math.round(w*100)/100,r:o.record?1:0,n:o.first?1:0});
  sendPres(true);
 }
 function tourRows(T){
  const rows=[];const mine=S.net.tb&&S.net.tb.id===T.id?S.net.tb.pts:[];
  rows.push({name:myName()+' (you)',s:mine.reduce((a,b)=>a+b,0),n:mine.length,me:1});
  for(const o of others.values())rows.push(o.p.tp&&o.p.tp.id===T.id?{name:nick(o.p.a,o.p.b),s:o.p.tp.s,n:o.p.tp.n}:{name:nick(o.p.a,o.p.b),s:0,n:0});
  rows.sort((a,b)=>b.s-a.s||(b.me?1:0)-(a.me?1:0));return rows;
 }
 function tourTick(){
  const T=tourSt;if(!T||!live())return;
  if(T.end<=now()&&me().lastTour!==T.id){S.net.lastTour=T.id;
   const rows=tourRows(T).filter(r=>r.n>0),place=rows.findIndex(r=>r.me)+1,players=rows.length;
   if(!rows.length){notify('🏆 Room tournament over — nobody caught a fish!','#ffd84a');refresh();return}
   let txt='🏆 Tournament over! Winner: '+rows[0].name.replace(' (you)','')+' with '+rows[0].s+' pts.';
   if(place>0&&place<=3&&players>=2){const k=['g','s','b'][place-1],prize=[1000,500,250][place-1];me().med[k]++;addMoney(prize);txt+=' You got '+['🥇','🥈','🥉'][place-1]+' and +'+fmt(prize)+'!';SFX.win()}
   else if(place>0)txt+=' You were #'+place+'.';
   notify(txt,'#ffd84a');refresh();
  }
 }
 function startTour(){
  if(!live()||(tourSt&&tourSt.end>now()))return;
  tourSt={id:rid(),end:now()+TOUR_MS};S.net.tb={id:tourSt.id,pts:[]};
  send({k:'tour',t:tourSt});send({k:'say',i:SAYS_FISH});
  notify('🏆 You started a 5-minute room tournament! Catch your 3 best fish!','#ffd84a');refresh();
 }

 /* ---------- gifts ---------- */
 function giveOptions(){
  const fish=S.cooler.map(f=>({k:'fish',id:f.id,w:f.w,label:(SP[f.id]?SP[f.id].n:'Fish')+' · '+lbOz(f.w)}));
  const bait=Object.keys(S.lures).filter(id=>LURE[id]&&S.lures[id]>0&&!(id==='worm'&&S.lures[id]<=5)).map(id=>({k:'bait',id,q:Math.min(5,S.lures[id]),label:LURE[id].ic+' '+LURE[id].name+' ×'+Math.min(5,S.lures[id])}));
  const gear=Object.keys(S.owned).filter(id=>GEAR[id]&&S.owned[id]&&!Object.values(S.gear).includes(id)&&GEAR[id].price>0).map(id=>({k:'gear',id,label:GEAR[id].name}));
  const cash=[100,1000,10000].filter(q=>S.money>=q).map(q=>({k:'cash',q,label:fmt(q)}));
  return{fish,bait,gear,cash};
 }
 function sendGift(to,g){
  if(!live()||!others.has(to))return;const o=others.get(to),name=nick(o.p.a,o.p.b);let refund,msg;
  if(g.k==='fish'){const i=S.cooler.findIndex(f=>f.id===g.id&&f.w===g.w);if(i<0)return;const f=S.cooler.splice(i,1)[0];refund=()=>S.cooler.push(f);msg={k:'gift',g:'fish',id:f.id,w:f.w}}
  else if(g.k==='bait'){if((S.lures[g.id]||0)<g.q)return;S.lures[g.id]-=g.q;refund=()=>S.lures[g.id]=(S.lures[g.id]||0)+g.q;msg={k:'gift',g:'bait',id:g.id,q:g.q};if(typeof renderLureSel==='function')renderLureSel()}
  else if(g.k==='gear'){if(!S.owned[g.id]||Object.values(S.gear).includes(g.id))return;delete S.owned[g.id];refund=()=>S.owned[g.id]=1;msg={k:'gift',g:'gear',id:g.id}}
  else if(g.k==='cash'){if(S.money<g.q)return;S.money-=g.q;refund=()=>S.money+=g.q;msg={k:'gift',g:'cash',q:g.q}}
  else return;
  const id=rid();msg.gid=id;msg.to=to;pending.set(id,{refund,t:now(),name});
  send(msg);SFX.click();notify('🎁 Sending to '+name+'…','#cfe6f5');
  setTimeout(()=>{const p=pending.get(id);if(p){pending.delete(id);p.refund();notify('🎁 '+name+' didn’t get your gift — it’s back in your stuff.','#ffb3b3');refresh()}},12000);
  updTop();
 }
 function onGift(d,fromId){
  if(d.to!==myId||typeof d.gid!=='string'||seenGift.has(d.gid))return;seenGift.add(d.gid);
  const o=others.get(fromId),from=o?nick(o.p.a,o.p.b):'A friend';let ok=true,why='',what='';
  if(d.g==='fish'){const s=SP[d.id],w=num(d.w,0,s?s.rec*1.5:0,0);if(!s||!w||s.prot){ok=false;why='that fish can’t be given'}else if(S.cooler.length>=coolerCap()){ok=false;why='their cooler is full'}else{S.cooler.push({id:s.id,w});what='a '+lbOz(w)+' '+s.n+' (in your cooler)'}}
  else if(d.g==='bait'){const l=LURE[d.id],q=int(d.q,1,50,0);if(!l||!q){ok=false;why='bad gift'}else{S.lures[l.id]=(S.lures[l.id]||0)+q;what=q+' '+l.ic+' '+l.name;if(typeof renderLureSel==='function')renderLureSel()}}
  else if(d.g==='gear'){const g=GEAR[d.id];if(!g){ok=false;why='bad gift'}else if(S.owned[g.id]){ok=false;why='they already have it'}else{S.owned[g.id]=1;what='a '+g.name+' (equip it in 🧰 Tackle)'}}
  else if(d.g==='cash'){const q=[100,1000,10000].includes(+d.q)?+d.q:0;if(!q){ok=false;why='bad gift'}else{addMoney(q);what=fmt(q)}}
  else{ok=false;why='bad gift'}
  send({k:'gack',gid:d.gid,to:fromId,ok:ok?1:0,why});
  if(ok){notify('🎁 '+from+' sent you '+what+'!','#7dffb0');SFX.win();save();updTop();refresh()}
 }
 function onAck(d){
  if(d.to!==myId)return;const p=pending.get(d.gid);if(!p)return;pending.delete(d.gid);
  if(d.ok){notify('🎁 '+p.name+' got your gift!','#7dffb0');save()}else{p.refund();notify('🎁 Gift came back: '+String(d.why||'').slice(0,40),'#ffb3b3')}
  updTop();refresh();
 }

 /* ---------- drawing friends on the island (hooks in world.js) ---------- */
 let lastDrawT=0;
 function addDraw(list,drawPerson){
  if(!others.size||typeof drawPerson!=='function')return;
  const t=performance.now(),dt=Math.min(.1,(t-lastDrawT)/1000||0);lastDrawT=t;
  for(const o of others.values()){const p=o.p;if(p.l!==S.loc)continue;
   const k=1-Math.exp(-dt*10);o.x+=(p.x-o.x)*k;o.y+=(p.y-o.y)*k;if(Math.hypot(p.x-o.x,p.y-o.y)>400){o.x=p.x;o.y=p.y}
   if(p.m)o.ph+=dt*10;
   const of=OUTFIT[p.o]||OUTFITS[0],seed=(p.a*7+p.b)%13;
   list.push({y:o.y,fn:(c,tt)=>drawPerson(c,o.x,o.y,{dir:p.d,moving:!!p.m,ph:o.ph,shirt:of.shirt,pants:of.pants,hat:of.hat,hatType:'bucket',skin:['#f1c9a5','#d9a07a','#a8714f','#7a4f35','#f5d6b8'][seed%5],hair:['#6b4423','#1a1a1a','#c8a060','#3b2a1a'][seed%4],vest:'#c8b27a',rod:true,seed:seed+1},tt)});
  }
 }
 function drawMini(c,t,x,y,f,sc){ // green dots for friends on this island
  if(!others.size)return;
  for(const o of others.values()){if(o.p.l!==S.loc)continue;c.fillStyle='#5dff8a';ell2(c,x+o.x*f,y+o.y*f,sc+1.4);c.fill();c.strokeStyle='#063';c.lineWidth=1.2;c.stroke()}
 }
 const ell2=(c,x,y,r)=>{c.beginPath();c.ellipse(x,y,r,r,0,0,Math.PI*2)};
 function goTo(id){const o=others.get(id);if(!o)return;const l=o.p.l;if(!LOC[l]||!S.unlocked[l]||l===S.loc)return;closeModal();World.travelTo(l)}
 function drawTop(c,t,toScr,pill){
  if(!others.size)return;
  for(const o of others.values()){const p=o.p;if(p.l!==S.loc)continue;const[sx,sy]=toScr(o.x,o.y-48*1.35);
   pill(c,(p.st?'🐟 ':p.f?'🎣 ':'🌐 ')+nick(p.a,p.b),sx,sy,{fs:12,padY:3,padX:7,bg:p.st?'rgba(200,60,40,.9)':'rgba(20,90,140,.88)',r:999,border:'rgba(255,255,255,.6)'});
   if(o.bub&&now()-o.bub.t<4000){c.globalAlpha=Math.min(1,(4000-(now()-o.bub.t))/500);pill(c,SAY[o.bub.i],sx,sy-26,{fs:14,padY:5,padX:9,bg:'#fff',col:'#123',r:12,border:'#123'});c.globalAlpha=1}
  }
 }

 /* ---------- HUD: 🌐 button + room chip ---------- */
 let btn=null,chip=null,chipTxt='';
 function makeHud(){
  const menu=document.querySelector('#hud .menu');
  if(menu&&!document.getElementById('btnNet')){btn=document.createElement('button');btn.id='btnNet';btn.type='button';btn.textContent='🌐';btn.title='Play online with friends';btn.dataset.label='Play online';btn.setAttribute('aria-label','Play online with friends');
   const d=document.getElementById('btnDaily')||document.getElementById('btnGoals');if(d&&d.parentNode===menu)menu.insertBefore(btn,d.nextSibling);else menu.appendChild(btn);
   btn.addEventListener('click',()=>{view='main';openPanel('online')})}
  const stats=document.querySelector('#hud .stats');
  if(stats&&!document.getElementById('sNet')){chip=document.createElement('span');chip.className='chip hidden tap';chip.id='sNet';chip.title='Online room';stats.insertBefore(chip,stats.firstChild);chip.onclick=()=>{view='main';openPanel('online')}}
 }
 function hudTick(){
  if(!chip)return;const on=role!=='off';chip.classList.toggle('hidden',!on);if(btn)btn.classList.toggle('on',live());if(!on)return;
  const T=tourSt,left=T&&T.end>now()?Math.ceil((T.end-now())/1000):0;
  const s='🌐 '+(live()?(others.size+1):'…')+(left?' · 🏆 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'');
  if(s!==chipTxt){chipTxt=s;chip.textContent=s}
 }

 /* ---------- 🌐 panel ---------- */
 let refT=0;
 function refresh(force){if(typeof uiPanel!=='undefined'&&uiPanel==='online'){const a=document.activeElement;if(!force&&a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'))return;uiRefresh()}}
 function refreshSoon(){if(!refT)refT=setTimeout(()=>{refT=0;refresh()},900)}
 function where(p){const L=LOC[p.l];return L?L.icon+' '+L.name:'somewhere'}
 const codeBox=(id,val,ro,ph)=>`<textarea id="${id}" class="netBox" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" ${ro?'readonly':''} placeholder="${ph||''}">${esc(val||'')}</textarea>`;
 const shareBtns=(what)=>`<button class="buy" data-copy="${what}">📋 Copy</button>${navigator.share?` <button data-share="${what}">📤 Share</button>`:''}`;
 function panelHtml(){
  const n=me();
  if(view==='gift'&&others.has(giftTo))return giftHtml();
  const errH=err?`<p class="warn">⚠️ ${esc(err)}</p>`:'';
  if(role==='off'){
   return uiHead('🌐 Play online','Fish with your friends! One person hosts a room and invites the others with a code.')+
    `<div class="card"><h4>Your angler name</h4><div class="row"><b style="font-size:20px">${esc(myName())}</b><button id="netRe" title="Pick a new random name">🎲 New name</button></div></div>`+errH+
    `<div class="grid"><div class="card"><h4>🏠 Host a room</h4><div class="d">You make invite codes and send them to your friends (up to 7).</div><div class="row"><span></span><button class="buy big" id="netHost">Host a room</button></div></div>
     <div class="card"><h4>🔑 Join a friend</h4><div class="d">Paste the invite code your friend sent you (it starts with <b>FISH-</b>).</div>${codeBox('netInv',linkCode,false,'FISH-…')}<div class="row"><span></span><button class="buy big" id="netJoin">Join</button></div></div></div>`+
    `<p class="sub">🔌 How it works: the host sends you an <b>invite code</b>, you send back an <b>answer code</b>, and your games connect straight to each other — no server in the middle. Send codes any way you like: a message, email or chat.</p>`+
    `<p class="sub">🛡️ Only play with friends you know. There’s no typing chat — just friendly buttons.</p>`+
    `<p class="sub">🏅 Your tournament medals: 🥇 ${n.med.g} · 🥈 ${n.med.s} · 🥉 ${n.med.b}</p>`;
  }
  if(role==='guest'&&!live()){
   const g=guestSetup;
   return uiHead('🔑 Joining your friend','Almost there — one more step!')+errH+
    (!g||g.busy?`<p class="sub">⏳ Making your answer code…</p>`:
     `<div class="card live"><h4>Step 2: send this answer code back to your friend</h4><div class="d">Your friend pastes it into <b>“Paste your friend’s answer”</b>. Then you’re connected!</div>${codeBox('netAns',g.code,true)}<div class="row"><span class="sub" id="netWait">⏳ Waiting for your friend…</span><span>${shareBtns('ans')}</span></div></div>`)+
    `<div class="btns"><button id="netLeave">✖ Cancel</button></div>`;
  }
  const T=tourSt,liveT=T&&T.end>now();
  const people=[{me:1,p:clean(myPres())}].concat([...others.entries()].map(([id,o])=>({id,p:o.p})));
  const list=people.map(({me:isMe,id,p})=>`<div class="card ${isMe?'eq':''}"><h4>${p.st?'🐟':p.f?'🎣':'🚶'} ${esc(nick(p.a,p.b))}${isMe?' (you)':''}</h4><div class="d">${where(p)}${p.st?' · <b>fighting a fish!</b>':p.f?' · fishing':''}<br>🐟 ${p.c} caught · 📘 ${p.dx} species${p.bi?` · biggest: ${lbOz(p.bw)} ${esc(SP[p.bi].n)}`:''}</div>${isMe?'':`<div class="row">${p.l===S.loc?'<span class="pill r2">📍 On your island</span>':LOC[p.l]&&S.unlocked[p.l]?`<button data-go="${esc(id)}">🚤 Go there</button>`:`<span class="pill">🔒 ${esc(LOC[p.l]?LOC[p.l].name:'')} not unlocked</span>`}<button data-gift="${esc(id)}">🎁 Send a gift</button></div>`}</div>`).join('');
  const lb=people.filter(x=>x.p.bi).sort((a,b)=>b.p.bw-a.p.bw).slice(0,8).map((x,i)=>`<tr><td>${['🥇','🥈','🥉'][i]||'#'+(i+1)}</td><td>${esc(nick(x.p.a,x.p.b))}${x.me?' (you)':''}</td><td><b>${lbOz(x.p.bw)}</b></td><td>${esc(SP[x.p.bi].n)}</td></tr>`).join('');
  let tourH;
  if(liveT){const left=Math.ceil((T.end-now())/1000),rows=tourRows(T);
   tourH=`<div class="card live"><h4>🏆 Room tournament — ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} left</h4><div class="d">Catch your 3 best fish anywhere. Each fish scores <b>trophy points</b>: 100 = as big as that fish usually gets (giants score more).</div><table class="netT">${rows.map((r,i)=>`<tr class="${r.me?'me':''}"><td>${['🥇','🥈','🥉'][i]||'#'+(i+1)}</td><td>${esc(r.name)}</td><td>${r.n}/3 fish</td><td><b>${r.s} pts</b></td></tr>`).join('')}</table></div>`}
  else tourH=`<div class="card"><h4>🏆 Room tournament</h4><div class="d">5 minutes. Everyone's 3 best fish score trophy points — small fish can win if they're big for their kind! Top 3 win medals and cash (needs 2+ players).</div><div class="row"><span></span><button class="buy" id="netTour" ${others.size?'':'disabled'}>Start a tournament</button></div></div>`;
  let inv='';
  if(role==='host'){
   if(!invite)inv=`<div class="card"><h4>➕ Invite a friend</h4><div class="d">Makes an invite code for <b>one</b> friend. Do it again for each friend.</div><div class="row"><span></span><button class="buy big" id="netInvite" ${conns.size>=MAXU-1?'disabled':''}>➕ Invite a friend</button></div></div>`;
   else if(invite.busy)inv=`<div class="card live"><h4>➕ Invite a friend</h4><p class="sub">⏳ Making the invite code…</p></div>`;
   else inv=`<div class="card live"><h4>➕ Invite a friend</h4>
    <div class="d"><b>Step 1:</b> send this invite code (or the link) to your friend.</div>${codeBox('netOff',invite.code,true)}<div class="row"><span>${shareBtns('link')}</span><span>${shareBtns('inv')}</span></div>
    <div class="d" style="margin-top:8px"><b>Step 3:</b> paste your friend’s answer code here (it starts with <b>BACK-</b>).</div>${codeBox('netAnsIn','',false,'BACK-…')}
    <div class="row"><button id="netInvCancel">✖ Cancel invite</button><button class="buy big" id="netConnect">🔌 Connect</button></div></div>`;
  }
  const title=role==='host'?'🌐 Your room':'🌐 Room';
  return uiHead(title,`${people.length}/${MAXU} players. Friends on your island show up next to you.`)+errH+inv+
   `<h3>👥 Players (${people.length}/${MAXU})</h3><div class="grid">${list}</div>`+
   (others.size?`<h3>💬 Say something</h3><div class="netSay">${SAY.map((s,i)=>`<button data-say="${i}">${esc(s)}</button>`).join('')}</div>`:'')+
   `<h3>🏆 Tournament</h3>${tourH}`+
   (lb?`<h3>📏 Biggest fish in the room</h3><table class="netT">${lb}</table>`:'')+
   `<p class="sub">🏅 Your medals: 🥇 ${n.med.g} · 🥈 ${n.med.s} · 🥉 ${n.med.b}</p>`+
   `<div class="btns"><button id="netLeave">🚪 ${role==='host'?'Close the room':'Leave room'}</button></div>`;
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
 const inviteLink=()=>invite&&invite.code?location.href.split('#')[0]+'#tlt='+invite.code.slice(5):'';
 function shareText(what){if(what==='ans')return guestSetup&&guestSetup.code||'';if(what==='inv')return invite&&invite.code||'';if(what==='link')return inviteLink();return''}
 async function copy(text,btnEl){
  let ok=false;try{await navigator.clipboard.writeText(text);ok=true}catch(e){}
  if(!ok){const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{ok=document.execCommand('copy')}catch(e){}ta.remove()}
  if(btnEl){const t=btnEl.textContent;btnEl.textContent=ok?'✔ Copied!':'Select it and copy';setTimeout(()=>{btnEl.textContent=t},1500)}
 }
 function wire(el){
  const q=s=>el.querySelector(s);
  el.querySelectorAll('textarea,input').forEach(t=>{['keydown','keyup','keypress'].forEach(ev=>t.addEventListener(ev,e=>e.stopPropagation()));if(t.readOnly)t.onfocus=()=>t.select()});
  if(q('#netRe'))q('#netRe').onclick=()=>{const n=me();n.a=Math.floor(Math.random()*ADJ.length);n.b=Math.floor(Math.random()*NOUN.length);SFX.click();save();uiRefresh()};
  if(q('#netHost'))q('#netHost').onclick=()=>{SFX.click();host()};
  if(q('#netJoin'))q('#netJoin').onclick=()=>{SFX.click();const v=q('#netInv').value;linkCode='';acceptInvite(v)};
  if(q('#netInvite'))q('#netInvite').onclick=()=>{SFX.click();err='';makeInvite()};
  if(q('#netInvCancel'))q('#netInvCancel').onclick=()=>{SFX.click();if(invite)try{invite.c.pc.close()}catch(e){}invite=null;err='';uiRefresh()};
  if(q('#netConnect'))q('#netConnect').onclick=()=>{SFX.click();acceptAnswer(q('#netAnsIn').value)};
  if(q('#netLeave'))q('#netLeave').onclick=()=>{SFX.click();leave()};
  if(q('#netTour'))q('#netTour').onclick=()=>{SFX.click();startTour()};
  if(q('#netBack'))q('#netBack').onclick=()=>{view='main';SFX.click();uiRefresh()};
  el.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{SFX.click();copy(shareText(b.dataset.copy),b)});
  el.querySelectorAll('[data-share]').forEach(b=>b.onclick=()=>{SFX.click();const w=b.dataset.share,t=shareText(w);
   navigator.share(w==='link'?{title:'Fish with me in Tight Lines Tycoon!',url:t}:{title:'Tight Lines Tycoon',text:t}).catch(()=>{})});
  el.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{const i=+b.dataset.say;if(live()&&others.size){send({k:'say',i});SFX.click();notify('You: '+SAY[i],'#e8fbff')}});
  el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{SFX.click();goTo(b.dataset.go)});
  el.querySelectorAll('[data-gift]').forEach(b=>b.onclick=()=>{giftTo=b.dataset.gift;view='gift';SFX.click();uiRefresh()});
  el.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>{const[k,i]=b.dataset.give.split(':'),G=giftHtml.opts||giveOptions(),arr=G[k],g=arr&&arr[+i];if(g){sendGift(giftTo,g);view='main';uiRefresh()}});
 }
 function css(){
  if(document.getElementById('netCss'))return;const st=document.createElement('style');st.id='netCss';
  st.textContent=`.netSay{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.netSay button{min-height:40px}
.netBox{display:block;width:100%;box-sizing:border-box;margin:6px 0;font:13px/1.3 ui-monospace,Menlo,monospace;word-break:break-all;border-radius:10px;border:2px solid #9fc8e8;padding:6px;background:#fff;color:#123;resize:vertical}
table.netT{width:100%;border-collapse:collapse;margin:4px 0 10px}table.netT td{padding:5px 6px;border-bottom:1px solid rgba(255,255,255,.12)}table.netT tr.me td{background:rgba(255,215,94,.15)}
#sNet{cursor:pointer}`;
  document.head.appendChild(st);
 }

 /* ---------- boot ---------- */
 function init(){
  me();css();makeHud();
  if(typeof UI_PANELS!=='undefined')UI_PANELS.online={wide:true,html:panelHtml,wire,onClose(){view='main'}};
  setInterval(()=>{try{sendPres();tourTick();hudTick()}catch(e){console.error(e)}},150);
  setInterval(()=>{if(live()&&uiPanel==='online'&&view==='main')refreshSoon()},3000);
  // an invite link (…#tlt=CODE) opens the join screen with the code filled in
  const m=location.hash.match(/#tlt=([A-Za-z0-9_\-]+)/);
  if(m){linkCode='FISH-'+m[1];try{history.replaceState(null,'',location.href.split('#')[0])}catch(e){}
   setTimeout(()=>{S.seenHelp=true;if(typeof closeModal==='function')closeModal();view='main';openPanel('online');notify('🎣 You got an invite! Tap Join.','#9fe7ff')},900)}
 }
 init();
 return{myName:()=>{const n=me();return[n.a,n.b]},nameOf:(a,b)=>(ADJ[a]||'Mystery')+' '+(NOUN[b]||'Angler'),addDraw,drawTop,drawMini,onCatch,inRoom,goTo,_dbg:{host,makeInvite,acceptAnswer,acceptInvite,leave,get role(){return role},get live(){return live()},others,conns,startTour,sendGift,giveOptions,
  get myId(){return myId},get invite(){return invite&&invite.code},get answer(){return guestSetup&&guestSetup.code},get err(){return err},say:i=>send({k:'say',i}),tourRows:()=>tourSt&&tourRows(tourSt),get tour(){return tourSt}}};
})();
