"use strict";
/* ================= 👤 Accounts: log in + cloud save =================
 Server: Cloudflare Worker "tight-lines-accounts" (source kept outside this repo, in ~/tight-lines-server).
 Kid-safe: a username + password only (no email, no real name), and other players never see usernames.
 The password is stretched here (PBKDF2) before it is sent, so the server never sees the password itself.
 This device remembers the login in localStorage 'tightLinesTycoon.acct' = {u, t, rev, h}:
   rev = the cloud save version this device last saw, h = fingerprint of the game at that moment
   (so we can tell whether this device or another one changed the game since).
 Exposes Account = {open, user, _dbg}. */
const Account=(()=>{
 const API=()=>(window.TLT_ACCOUNT_URL||'https://tight-lines-accounts.sunhyungpak.workers.dev')+'/v1/'; /* tests point this at a local stand-in server */
 const AK='tightLinesTycoon.acct',USER=/^[a-z0-9_]{3,16}$/;
 let A=null;try{A=JSON.parse(localStorage.getItem(AK)||'null')}catch(e){}
 if(!A||typeof A.u!=='string'||typeof A.t!=='string')A=null;
 const keep=()=>{try{if(A)localStorage.setItem(AK,JSON.stringify(A));else localStorage.removeItem(AK)}catch(e){}};
 const snap=o=>{const c=Object.assign({},o||S);delete c.last;return JSON.stringify(c)}; // S.last ticks on every save, so it doesn't count as a change
 const fp=s=>hash(s)+':'+s.length;
 const startFp=fp(snap()); // the game as it was loaded, before this visit changed anything
 let redraw=false,shown='',view='login',busy=false,err='',info='',code='',cloud=null,lastAt=0,saving=false;

 const MSG={wrong:'Wrong username or password.',none:'There’s no account with that username. Check the spelling, or make a new account.',exists:'That username is taken — try another one.',
  locked:'Too many wrong tries. Wait 15 minutes, then try again.',slow_down:'Slow down a little — try again in a minute.',offline:'Can’t reach the save server. Check your internet and try again.',
  session:'You were logged out. Please log in again.',bad_request:'Usernames are 3–16 letters, numbers or _ (no spaces).',server:'The save server had a problem. Try again soon.',too_large:'Your save is too big to upload.'};
 async function post(p,b,ka){let r;try{r=await fetch(API()+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b),keepalive:!!ka})}catch(e){return{error:'offline'}}
  let j={};try{j=await r.json()}catch(e){}if(!r.ok&&!j.error)j.error='server';return j||{error:'server'}}
 async function stretch(u,pw){const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(pw),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:e.encode('tight-lines-tycoon:'+u),iterations:150000,hash:'SHA-256'},k,256);
  return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 const readSave=str=>{try{const o=JSON.parse(str);if(!o||typeof o!=='object'||Array.isArray(o)||typeof o.money!=='number'||!isFinite(o.money)||typeof o.dex!=='object'||!o.gear)return null;return o}catch(e){return null}};
 /* same game, just a little further along (income and the clock tick all the time): same catches, species and islands, clocks within 4 game hours */
 const sameGame=o=>o.catches===S.catches&&o.releases===S.releases&&Object.keys(o.dex||{}).length===Object.keys(S.dex||{}).length&&Object.keys(o.unlocked||{}).length===Object.keys(S.unlocked||{}).length&&Math.abs((o.time||0)-(S.time||0))<240;
 const isNew=()=>!(S.catches>0)&&!(S.earned>0);
 const ago=t=>{if(!t)return'';const s=Math.max(0,(Date.now()-t)/1000);return s<60?'just now':s<3600?Math.floor(s/60)+' min ago':s<86400?Math.floor(s/3600)+' h ago':Math.floor(s/86400)+' days ago'};
 const sum=o=>fmt(o.money||0)+' · Day '+(o.day||1)+' · '+(o.catches||0)+' fish · '+Object.keys(o.dex||{}).length+' species · '+Object.keys(o.unlocked||{}).length+' islands';

 /* replace this device's game with the account's one (then reload, like loading a save code) */
 function adopt(str,rev,at){const o=readSave(str);if(!o){err='The account’s save looks broken, so it wasn’t loaded.';return refresh()}
  S=Object.assign(fresh(),o);A.rev=rev;A.h=fp(snap());keep();try{sessionStorage.setItem('tltAcctMsg','☁️ Loaded your game from your account ('+A.u+')')}catch(e){}
  save();location.reload()}
 /* upload this device's game. force = overwrite even if another device saved since */
 async function push(force,ka){if(!A||saving)return false;const s=snap();if(!force&&fp(s)===A.h)return true;
  const body=JSON.stringify(S);if(ka&&body.length>60000)return false;saving=true;
  const r=await post('save',{user:A.u,token:A.t,base:A.rev,save:body,force:!!force},ka);saving=false;if(!A)return false;
  if(!r.error&&r.rev){A.rev=r.rev;A.h=fp(s);keep();lastAt=r.at||Date.now();refresh();return true}
  if(r.error==='conflict'){await check(true);return false}
  if(r.error==='session'){A=null;keep();notify('👤 You were logged out. Log in again to keep saving your game.','#ffb3b3');refresh()}
  return false}
 /* is the account's save newer than this device's? ask or load */
 async function check(conflict){if(!A)return;const r=await post('load',{user:A.u,token:A.t});if(!A)return;
  if(r.error==='session'){A=null;keep();refresh();return}if(r.error)return;lastAt=r.at||lastAt;
  if(!r.save){await push(true);return} // empty account: put this game in it
  if(r.rev===A.rev&&!conflict)return;
  const o=readSave(r.save);if(!o)return;
  if(snap(o)===snap()){A.rev=r.rev;A.h=fp(snap());keep();return}
  if(sameGame(o)){A.rev=r.rev;keep();await push(true);return}
  if(!conflict&&startFp===A.h&&!A.fresh){adopt(r.save,r.rev,r.at);return} // this device hadn't changed: just take the newer one
  cloud={save:r.save,rev:r.rev,at:r.at,o};view='choose';
  if(!uiIsOpen()||uiPanel==='account')show();else notify('☁️ Your account has a different saved game — tap 👤 to choose which one to keep.','#9fe7ff')}

 async function doLogin(u,pw){u=u.trim().toLowerCase();if(!USER.test(u)){err=MSG.bad_request;return refresh()}if(!pw){err='Type your password.';return refresh()}
  busy=true;err='';refresh();const r=await post('login',{user:u,key:await stretch(u,pw)});busy=false;
  if(r.error){err=MSG[r.error]||MSG.server;return refresh()}
  A={u,t:r.token,rev:-1,h:''};keep();view='main';info='';setTimeout(sendBests,2500);setTimeout(loadDerby,3500);
  const l=await post('load',{user:u,token:r.token});if(!A)return;
  if(l.error){refresh();return}
  lastAt=l.at||0;
  if(!l.save){A.rev=l.rev||0;keep();await push(true);notify('👤 Logged in as '+u+' — your game now saves to your account.','#9fe7ff');return refresh()}
  const o=readSave(l.save);
  if(o&&(snap(o)===snap()||sameGame(o))){A.rev=l.rev;A.h=fp(snap());keep();if(snap(o)!==snap())await push(true);notify('👤 Logged in as '+u,'#9fe7ff');return refresh()}
  if(isNew()&&o){adopt(l.save,l.rev,l.at);return}
  cloud={save:l.save,rev:l.rev,at:l.at,o};view='choose';refresh()}
 async function doRegister(u,pw,pw2){u=u.trim().toLowerCase();
  if(!USER.test(u)){err=MSG.bad_request;return refresh()}
  if(pw.length<6){err='Pick a password with at least 6 characters.';return refresh()}
  if(pw!==pw2){err='The two passwords don’t match.';return refresh()}
  if(pw.toLowerCase()===u){err='Your password can’t be the same as your username.';return refresh()}
  busy=true;err='';refresh();const r=await post('register',{user:u,key:await stretch(u,pw)});busy=false;
  if(r.error){err=MSG[r.error]||MSG.server;return refresh()}
  A={u,t:r.token,rev:r.rev||0,h:''};keep();code=r.code;view='code';refresh();await push(true);sendBests()}
 async function doReset(u,c,pw){u=u.trim().toLowerCase();if(!USER.test(u)){err=MSG.bad_request;return refresh()}
  if(pw.length<6){err='Pick a new password with at least 6 characters.';return refresh()}
  busy=true;err='';refresh();const r=await post('reset',{user:u,code:c,key:await stretch(u,pw)});busy=false;
  if(r.error){err=r.error==='wrong'?'That recovery code isn’t right for this username.':MSG[r.error]||MSG.server;return refresh()}
  A={u,t:r.token,rev:r.rev,h:'',fresh:1};keep();code=r.code;view='code';info='Password changed! Here is your NEW recovery code (the old one won’t work any more).';refresh();check(true)}
 async function doLogout(){if(!A)return;await push(false);const a=A;A=null;keep();view='login';post('logout',{user:a.u,token:a.t});notify('👋 Logged out. Your game is still saved on this device.','#c9ffe0');refresh()}
 async function doDelete(){if(!A)return;const t=prompt('This deletes your account and its cloud save forever (the game on this device stays). Type your username to confirm:');
  if(t===null)return;if(t.trim().toLowerCase()!==A.u){err='The username didn’t match, so nothing was deleted.';return refresh()}
  const r=await post('delete',{user:A.u,token:A.t});if(r.error){err=MSG[r.error]||MSG.server;return refresh()}A=null;keep();view='login';notify('🗑️ Account deleted.','#ffb3b3');refresh()}

 /* ---------- 🌍 World Records board: the top 10 of each species, by fishing name (never usernames) ---------- */
 const myName=()=>{try{return Net.myName()}catch(e){return[0,0]}},nameOf=(a,b)=>{try{return Net.nameOf(a,b)}catch(e){return'Angler'}};
 let board=null,boardAt=0,boardErr='',boardBusy=false;
 async function sendBests(){if(!A)return;const list=Object.keys(S.dex||{}).filter(id=>SP[id]&&S.dex[id].best>0).map(id=>[id,S.dex[id].best]);if(!list.length)return;
  const[a,b]=myName();const r=await post('catch',{user:A.u,token:A.t,a,b,list});if(r.ranks)boardAt=0}
 function onCatch(s,w,o){derbyCatch(s,w);if(!A||!(o&&(o.first||o.pb)))return;const[a,b]=myName();
  post('catch',{user:A.u,token:A.t,sp:s.id,w,a,b}).then(r=>{if(r&&r.rank>=1){boardAt=0;setTimeout(()=>notify('🌍 Your '+s.n+' is #'+r.rank+' on the World Records board!','#ffd86b'),1500)}})}
 async function loadBoard(){if(boardBusy)return;boardBusy=true;const r=await post('board',{});boardBusy=false;
  if(r.top){board=r.top;boardErr=''}else boardErr=MSG[r.error]||MSG.server;boardAt=Date.now();
  if(typeof uiPanel!=='undefined'&&uiPanel==='worldrec'&&uiIsOpen())openPanel('worldrec',true)}
 function boardHtml(){if(!boardAt||Date.now()-boardAt>60000)setTimeout(loadBoard,0);
  const[ma,mb]=myName();let h=uiHead('🌍 World Records','The biggest fish caught by Tight Lines players everywhere. Players show up by their fishing name ('+esc(nameOf(ma,mb))+' is yours — change it with 🎲 in 🌐 Play online).'+
   (A?' Your biggest fish go on the board by themselves.':' <b>👤 Log in to put your biggest fish on the board.</b>'));
  h+=derbyHtml();
  if(!board)return h+'<p>'+(boardErr?'❌ '+esc(boardErr):'Loading the board…')+'</p><div class="btns"><button id="wrBack">← Fishdex</button><button class="buy" id="mClose">Close</button></div>';
  if(boardErr)h+='<p class="acErr">'+esc(boardErr)+'</p>';
  h+=LOCS.map(l=>'<h3>'+l.icon+' '+esc(l.name)+'</h3>'+SPECIES.filter(s=>s.loc===l.id).map(s=>{const L=board[s.id]||[],known=!!S.dex[s.id],mine=e=>A&&e[0]===ma&&e[1]===mb&&known&&Math.abs(e[2]-S.dex[s.id].best)<.04;
   const row=(e,i)=>'<li'+(mine(e)?' class="me"':'')+'><span>'+(i<3?['🥇','🥈','🥉'][i]:'#'+(i+1))+' '+esc(nameOf(e[0],e[1]))+(mine(e)?' ⭐ you':'')+'</span><b class="nw">'+lbOz(e[2])+'</b></li>';
   return'<details class="wrRow"><summary><b class="r'+s.r+'">'+(known?esc(s.n):'???')+'</b> <span>'+(L.length?'🥇 '+esc(nameOf(L[0][0],L[0][1]))+' — <span class="nw">'+lbOz(L[0][2])+'</span>':'No one yet — be the first!')+'</span></summary>'+
    (L.length?'<ol>'+L.map(row).join('')+'</ol>':'')+'</details>'}).join('')).join('');
  return h+'<div class="btns"><button id="wrBack">← Fishdex</button><button class="buy" id="mClose">Close</button></div>'}
/* ---------- 🏁 Weekly World Derby: two featured fish a week (server picks them), weekly top 10, prizes after the week ends ---------- */
 const PRIZE=[2500,1500,1000];const prizeOf=r=>r>=1&&r<=3?PRIZE[r-1]:r>=4&&r<=10?300:0;
 let derby=null,derbyAt=0,derbyBusy=false,skew=0;
 const dnow=()=>Date.now()+skew,isDerby=id=>!!(derby&&derby.cur&&derby.cur.sp.includes(id)&&dnow()<derby.cur.ends);
 const left=t=>{const s=Math.max(0,(t-dnow())/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?d+' d '+h+' h':h?h+' h '+m+' min':m+' min'};
 async function loadDerby(){if(derbyBusy)return;derbyBusy=true;const r=await post('derby',A?{user:A.u,token:A.t}:{});derbyBusy=false;derbyAt=Date.now();
  if(!r.cur)return;derby=r;skew=(r.now||Date.now())-Date.now();
  /* prizes for last week (paid once per account game; the save remembers) */
  if(A&&r.last){S.derbyPaid=S.derbyPaid||{};for(const sp of r.last.sp){const k=r.last.week+':'+sp,rk=r.last.me[sp],p=prizeOf(rk);
   if(p&&!S.derbyPaid[k]&&SP[sp]){S.derbyPaid[k]=1;addMoney(p);S.rep+=rk<=3?10:3;save();updTop();SFX.buy();setTimeout(()=>notify('🏁 Last week’s World Derby: your '+SP[sp].n+' placed #'+rk+'! +'+fmt(p)+' prize','#ffd86b'),2500)}}}
  if(S.derbySeen!==r.cur.week&&S.seenHelp){S.derbySeen=r.cur.week;setTimeout(()=>notify('🏁 This week’s World Derby: '+r.cur.sp.map(id=>SP[id]?SP[id].n:id).join(' & ')+'! See 🌍 World Records in the 📘 Fishdex.','#ffd86b'),4000)}
  if(typeof uiPanel!=='undefined'&&uiPanel==='worldrec'&&uiIsOpen())openPanel('worldrec',true)}
 function derbyCatch(s,w){if(!A||!isDerby(s.id))return;const wk=derby.cur.week;S.derbyBest=S.derbyBest&&S.derbyBest.wk===wk?S.derbyBest:{wk,b:{}};
  if(w<=(S.derbyBest.b[s.id]||0))return;S.derbyBest.b[s.id]=w;const[a,b]=myName();
  post('derby_catch',{user:A.u,token:A.t,sp:s.id,w,a,b}).then(r=>{if(r&&r.rank>=1){derbyAt=0;if(derby.cur.me)derby.cur.me[s.id]=r.rank;setTimeout(()=>notify('🏁 World Derby: your '+s.n+' is #'+r.rank+' this week!','#ffd86b'),3000)}})}
 function derbyHtml(){if(!derby){if(!derbyAt)setTimeout(loadDerby,0);return''}if(Date.now()-derbyAt>60000)setTimeout(loadDerby,0);
  const c=derby.cur,L=derby.last,row=(e,i,me)=>'<li'+(me?' class="me"':'')+'><span>'+(i<3?['🥇','🥈','🥉'][i]:'#'+(i+1))+' '+esc(nameOf(e[0],e[1]))+'</span><b class="nw">'+lbOz(e[2])+'</b></li>';
  const[ma,mb]=myName();
  let h='<div class="derby"><h3>🏁 This week’s World Derby <small>ends in '+left(c.ends)+'</small></h3><div class="dbGrid">'+c.sp.map(id=>{const s=SP[id];if(!s)return'';const T=c.top[id]||[],me=c.me&&c.me[id];
   return'<div class="dbFish">'+uiFishCv(id,120,52)+'<b class="r'+s.r+'">'+esc(s.n)+'</b><small>'+LOC[s.loc].icon+' '+esc(LOC[s.loc].name)+(S.unlocked[s.loc]?'':' 🔒')+'</small>'+
    (T.length?'<ol>'+T.slice(0,5).map((e,i)=>row(e,i,A&&me===i+1&&e[0]===ma&&e[1]===mb)).join('')+'</ol>':'<p class="sub">No one yet — be the first!</p>')+
    '<small class="dbMe">'+(A?(me?'⭐ You are #'+me:'Catch one to enter!'):'👤 Log in to enter')+'</small></div>'}).join('')+'</div>'+
   '<p class="sub">The biggest one you catch this week counts. When the week ends, the top 10 win prize money: 🥇 $2,500 · 🥈 $1,500 · 🥉 $1,000 · #4–10 $300.</p>';
  const lw=L&&L.sp.filter(id=>(L.top[id]||[]).length);if(lw&&lw.length)h+='<p class="sub">Last week’s winners: '+lw.map(id=>(SP[id]?esc(SP[id].n):id)+' — 🥇 '+esc(nameOf(L.top[id][0][0],L.top[id][0][1]))+' ('+lbOz(L.top[id][0][2])+')').join(' · ')+'</p>';
  return h+'</div>'}
 if(typeof UI_PANELS!=='undefined')UI_PANELS.worldrec={wide:false,html:boardHtml,wire(){$('mClose').onclick=closeModal;$('wrBack').onclick=()=>{SFX.click();openPanel('dex')}}};

 /* ---------- panel ---------- */
 const field=(id,label,type,extra)=>'<label class="acF"><span>'+label+'</span><input id="'+id+'" type="'+type+'" '+(extra||'')+'></label>';
 const userField=v=>field('acU','Username','text','autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" value="'+esc(v||'')+'"');
 const key=()=>view+'|'+!!A+'|'+busy+'|'+err+'|'+!!cloud;
 function html(){shown=key();
  let h='<div class="acct"><h2>👤 Account</h2>';
  if(A&&view==='code')return h+(info?'<p>'+esc(info)+'</p>':'<p>✅ Your account <b>'+esc(A.u)+'</b> is ready, and your game is saving to it.</p>')+
   '<div class="acCode"><small>✍️ Your recovery code — write it down and keep it safe!</small><b id="acCodeTxt">'+esc(code)+'</b></div>'+
   '<p class="sub">If you ever forget your password, this code is the <b>only</b> way back into your account. Don’t share it with anyone.</p>'+
   '<div class="btns"><button id="acCopy">📋 Copy code</button><button class="buy big" id="acDone">I wrote it down ✔</button></div></div>';
  if(A&&view==='choose'&&cloud)return h+'<p>Your account has a different saved game than this device. Which one do you want to keep?</p>'+
   '<div class="acPick"><button class="buy" id="acCloud"><b>☁️ My account’s game</b><small>'+esc(sum(cloud.o))+'</small><small>saved '+ago(cloud.at)+'</small></button>'+
   '<button id="acLocal"><b>💻 This device’s game</b><small>'+esc(sum(S))+'</small><small>playing now</small></button></div>'+
   '<p class="sub">The one you don’t pick is replaced.</p></div>';
  if(A)return h+'<p>Logged in as <b>'+esc(A.u)+'</b>. ☁️ Your game saves to your account by itself, so you can keep playing on any computer or phone — just log in there.</p>'+
   '<p class="sub" id="acStat">'+(saving?'Saving…':lastAt?'Last saved to your account: '+ago(lastAt):'')+'</p>'+(err?'<p class="acErr">'+esc(err)+'</p>':'')+
   '<div class="btns"><button class="buy" id="acSave">☁️ Save now</button><button id="acOut">Log out</button></div>'+
   '<p class="sub" style="margin-top:14px"><a href="#" id="acDel">Delete my account</a></p></div>';
  const tab=(v,t)=>'<button class="'+(view===v?'on':'')+'" data-acv="'+v+'">'+t+'</button>';
  h+='<p>Log in to keep your game safe and play it on any computer or phone.</p><div class="acTabs">'+tab('login','Log in')+tab('new','Make an account')+'</div><form id="acForm" autocomplete="on">';
  if(view==='new')h+=userField()+field('acP','Password (6+ characters)','password','autocomplete="new-password"')+field('acP2','Password again','password','autocomplete="new-password"')+
   '<p class="sub">🔒 No email needed. Don’t use your real name or email as your username — pick a fishing name like <i>bass_boss</i>.</p>';
  else if(view==='forgot')h+=userField()+field('acC','Recovery code','text','autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH-JKLM-NPQR"')+field('acP','New password','password','autocomplete="new-password"');
  else h+=userField()+field('acP','Password','password','autocomplete="current-password"');
  h+=(err?'<p class="acErr" role="alert">'+esc(err)+'</p>':'')+'<div class="btns"><button class="buy big" type="submit" id="acGo"'+(busy?' disabled':'')+'>'+(busy?'Please wait…':view==='new'?'Make my account':view==='forgot'?'Reset password':'Log in')+'</button></div></form>'+
   (view==='login'?'<p class="sub"><a href="#" id="acForgot">Forgot your password?</a></p>':'')+'</div>';
  return h}
 function wire(){const q=id=>document.getElementById(id);
  document.querySelectorAll('[data-acv]').forEach(b=>b.onclick=()=>{view=b.dataset.acv;err='';SFX.click();refresh(true)});
  if(q('acForgot'))q('acForgot').onclick=e=>{e.preventDefault();view='forgot';err='';refresh(true)};
  const f=q('acForm');if(f)f.onsubmit=e=>{e.preventDefault();if(busy)return;const u=q('acU').value,p=q('acP').value;
   if(view==='new')doRegister(u,p,q('acP2').value);else if(view==='forgot')doReset(u,q('acC').value,p);else doLogin(u,p)};
  if(q('acCopy'))q('acCopy').onclick=()=>{try{navigator.clipboard.writeText(code).then(()=>notify('📋 Copied!','#c9ffe0'))}catch(e){}};
  if(q('acDone'))q('acDone').onclick=()=>{code='';info='';view='main';refresh(true)};
  if(q('acCloud'))q('acCloud').onclick=()=>{const c=cloud;cloud=null;adopt(c.save,c.rev,c.at)};
  if(q('acLocal'))q('acLocal').onclick=async()=>{cloud=null;view='main';refresh(true);await push(true);notify('☁️ This device’s game is now saved to your account.','#9fe7ff')};
  if(q('acSave'))q('acSave').onclick=async()=>{err='';saving=true;refresh(true);saving=false;const ok=await push(true);if(ok)notify('☁️ Saved to your account!','#9fe7ff');else if(A&&!cloud){err=MSG.offline;refresh(true)}};
  if(q('acOut'))q('acOut').onclick=doLogout;
  if(q('acDel'))q('acDel').onclick=e=>{e.preventDefault();doDelete()};
  const u=q('acU');if(u&&!u.value&&!('ontouchstart' in window))u.focus()}
 /* open or redraw the account panel without running its own close-cleanup (that is only for a real close) */
 function show(keepScroll){redraw=true;try{openPanel('account',keepScroll)}finally{redraw=false}}
 function refresh(force){if(typeof uiPanel!=='undefined'&&uiPanel==='account'&&uiIsOpen()){
  const a=document.activeElement;if(!force&&shown===key()){const s=document.getElementById('acStat');if(s)s.textContent=lastAt?'Last saved to your account: '+ago(lastAt):'';return}
  const keepVals={};document.querySelectorAll('.acct input').forEach(i=>{if(i.type!=='password')keepVals[i.id]=i.value});
  show(true);for(const id in keepVals){const i=document.getElementById(id);if(i)i.value=keepVals[id]}}
  if(btn){btn.classList.toggle('on',!!A);btn.title=A?'Account: '+A.u:'Log in / make an account'}}
 if(typeof UI_PANELS!=='undefined')UI_PANELS.account={wide:false,html,wire,onClose(){if(redraw)return; /* a redraw is not a close */if(view==='code'&&A){code='';info='';view='main'}if(view==='choose'&&cloud)view='main';err=''}};

 /* ---------- HUD button, autosave ---------- */
 let btn=null;
 function init(){
  const menu=document.querySelector('#hud .menu');
  if(menu&&!document.getElementById('btnAcct')){btn=document.createElement('button');btn.id='btnAcct';btn.type='button';btn.textContent='👤';btn.dataset.label='Account';btn.setAttribute('aria-label','Account');
   const h=document.getElementById('btnHelp');if(h&&h.parentNode===menu)menu.insertBefore(btn,h);else menu.appendChild(btn);
   btn.addEventListener('click',()=>{if(!A&&view!=='new'&&view!=='forgot')view='login';if(A&&view!=='choose'&&view!=='code')view='main';err='';show()})}
  refresh();
  try{const m=sessionStorage.getItem('tltAcctMsg');if(m){sessionStorage.removeItem('tltAcctMsg');setTimeout(()=>notify(m,'#9fe7ff'),1200)}}catch(e){}
  if(A){view='main';setTimeout(()=>check(false),1500);setTimeout(sendBests,6000)}
  setTimeout(loadDerby,3000);setInterval(()=>{if(!document.hidden&&Date.now()-derbyAt>15*60e3)loadDerby()},60e3);
  setInterval(()=>{if(A&&!document.hidden&&view!=='choose')push(false)},45000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&A&&view!=='choose'){save();push(false,true)}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else setTimeout(init,0);
 /* #1 of one species on the world board (board fetched at most once a minute) */
 async function worldTop(sp){if(!board||Date.now()-boardAt>60000)await loadBoard();const e=board&&board[sp]&&board[sp][0];return e?{name:nameOf(e[0],e[1]),w:e[2]}:null}
 return{open(){if(btn)btn.click()},user:()=>A&&A.u,onCatch,worldTop,isDerby,_dbg:{push,check,sendBests,loadBoard,loadDerby,get board(){return board},get derby(){return derby},get A(){return A},get view(){return view},get err(){return err},get code(){return code},stretch}};
})();
