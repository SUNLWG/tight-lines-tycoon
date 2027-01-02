"use strict";
/* =====================================================================
   Tight Lines Tycoon v2 — UI layer (owner: ui.js / css/style.css)
   HUD bar, toasts, the modal/panel system and every panel:
   shop · market · dock · office · aquarium · board · dex · goals · help
   Public API (see SPEC): updTop, uiTick, uiBoot, openPanel, openModal,
   closeModal, notify, tourEnd, tourAdd, checkAch, showHelp.
   Other top-level names are prefixed "ui…" (plus the v1 data tables
   TOURS / RIVALS / ACH and helpers dexInfo / drawAq / aqFish / nSp).
   ===================================================================== */

/* ================= small helpers ================= */
const uiIsOpen=()=>!$('modal').classList.contains('hidden');
const uiFishOn=()=>typeof F!=='undefined'&&F.st==='fight';
function uiMMSS(sec){sec=Math.max(0,Math.ceil(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function uiLureSel(){if(typeof renderLureSel==='function')try{renderLureSel()}catch(e){}}
function uiRate(v){return v<10?'$'+v.toFixed(v<1?2:1):fmt(v)}
function uiNum(n){return Math.floor(n).toLocaleString('en-US')}
const uiLongShape=s=>['bill','sail','sword'].includes(s.look.shape);

/* A little <canvas> that uiPaint() later fills with a drawFish() picture. */
function uiFishCv(id,w,h,sil){return`<canvas class="fishCv" width="${w*2}" height="${h*2}" style="width:${w}px;height:${h}px" data-fish="${id}" data-sil="${sil?1:0}"></canvas>`}
function uiPaintFishCv(c){const s=SP[c.dataset.fish];if(!s||typeof drawFish!=='function')return;const x=c.getContext('2d'),W2=c.width,H2=c.height;
 x.clearRect(0,0,W2,H2);try{drawFish(x,s,W2*.5,H2*(s.look.shape==='sail'?.6:.5),W2*(uiLongShape(s)?.58:.65),1,1,c.dataset.sil==='1')}catch(e){}}
function uiPaint(root){root.querySelectorAll('canvas[data-fish]').forEach(uiPaintFishCv);root.querySelectorAll('canvas[data-outfit]').forEach(c=>uiDrawAngler(c,OUTFIT[c.dataset.outfit]))}

/* Original kid-angler portrait (bucket hat, fishing vest, rod) in outfit colors. */
function uiDrawAngler(c,o){if(!o)return;const x=c.getContext('2d'),w=c.width,h=c.height;const k=h/130;
 x.setTransform(k,0,0,k,(w-110*k)/2,0);x.clearRect(-50,-10,300,300);
 const g=x.createRadialGradient(55,72,10,55,72,70);g.addColorStop(0,'rgba(120,200,255,.35)');g.addColorStop(1,'rgba(120,200,255,0)');x.fillStyle=g;x.fillRect(-20,0,150,130);
 const skin='#f1c39a',dark=typeof shade==='function'?shade:(c=>c);
 // rod + line
 x.strokeStyle='#5b3b1e';x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(80,92);x.lineTo(104,18);x.stroke();
 x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1;x.beginPath();x.moveTo(104,18);x.quadraticCurveTo(110,60,102,96);x.stroke();
 x.fillStyle='#ff5a4f';x.beginPath();x.arc(102,98,3.5,0,7);x.fill();
 // shadow
 x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.ellipse(55,124,26,5,0,0,7);x.fill();
 // legs + shoes
 x.fillStyle=o.pants;x.fillRect(42,92,11,28);x.fillRect(57,92,11,28);
 x.fillStyle='#3a2b20';x.beginPath();x.ellipse(47,121,8,4,0,0,7);x.ellipse(63,121,8,4,0,0,7);x.fill();
 // arms (sleeves) + hands
 x.fillStyle=o.shirt;x.save();x.translate(36,62);x.rotate(.25);x.fillRect(-5,0,10,26);x.restore();x.save();x.translate(74,62);x.rotate(-.55);x.fillRect(-5,0,10,26);x.restore();
 x.fillStyle=skin;x.beginPath();x.arc(30,88,5,0,7);x.arc(84,88,5,0,7);x.fill();
 // body: shirt + open khaki vest with pockets
 x.fillStyle=o.shirt;x.beginPath();x.roundRect?x.roundRect(36,56,38,40,8):x.rect(36,56,38,40);x.fill();
 if(o.id==='flannel'){x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=2;for(let i=0;i<4;i++){x.beginPath();x.moveTo(38,62+i*9);x.lineTo(72,62+i*9);x.stroke()}x.beginPath();x.moveTo(55,58);x.lineTo(55,95);x.stroke()}
 x.fillStyle='#b99a62';x.fillRect(36,58,12,38);x.fillRect(62,58,12,38);
 x.fillStyle='#9c7f4c';x.fillRect(38,72,8,7);x.fillRect(64,72,8,7);x.fillRect(38,84,8,7);x.fillRect(64,84,8,7);
 // head
 x.fillStyle=skin;x.beginPath();x.arc(55,42,15,0,7);x.fill();
 x.fillStyle='#2b2b2b';x.beginPath();x.arc(50,43,1.8,0,7);x.arc(60,43,1.8,0,7);x.fill();
 x.strokeStyle='#8a4b33';x.lineWidth=1.6;x.beginPath();x.arc(55,47,4.5,.2,Math.PI-.2);x.stroke();
 x.fillStyle='rgba(255,120,120,.35)';x.beginPath();x.arc(46,48,3,0,7);x.arc(64,48,3,0,7);x.fill();
 // bucket hat
 x.fillStyle=dark(o.hat,-.18);x.beginPath();x.ellipse(55,33,24,6,0,0,7);x.fill();
 x.fillStyle=o.hat;x.beginPath();x.moveTo(41,33);x.quadraticCurveTo(43,16,55,16);x.quadraticCurveTo(67,16,69,33);x.closePath();x.fill();
 x.fillStyle='rgba(0,0,0,.18)';x.fillRect(42,28,26,3);
 x.setTransform(1,0,0,1,0,0);
}

/* ================= toasts & notify ================= */
function notify(text,color){
 // While fishing (and nothing covers the canvas) use the in-scene message line.
 if(typeof APP!=='undefined'&&APP.mode==='fish'&&!uiIsOpen()&&typeof msg==='function'){msg(text,color||'#fff',3);return}
 const box=$('toasts');if(!box)return;
 const d=document.createElement('div');d.className='toast';d.textContent=text;if(color)d.style.setProperty('--tc',color);
 box.appendChild(d);const mx=uiIsOpen()||innerHeight<500?2:4;while(box.children.length>mx)box.firstChild.remove(); // fewer at once over a pop-up or on short screens
 setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),450)},3000);
}

/* ================= modal system =================
 openModal(html, opts)  opts: false → not closable (no ✕, Esc or backdrop) — used by the catch pop-up;
                        or {closable=true, wide=false, onClose, panel} */
let uiPanel=null,uiOpts={};const uiQueue=[];
/* #modal > .mwrap > [✕ button, #mbox]. #mbox is the padded scroll area (others may write into it
   directly, like v1); the ✕ sits on the wrapper so it never scrolls away. */
function uiModalDom(){let w=document.querySelector('#modal>.mwrap');if(w)return w;
 const box=$('mbox');w=document.createElement('div');w.className='mwrap';box.parentNode.insertBefore(w,box);w.appendChild(box);
 const x=document.createElement('button');x.className='mX';x.id='mX';x.title='Close (Esc)';x.setAttribute('aria-label','Close');x.textContent='✕';x.onclick=()=>closeModal();w.appendChild(x);
 // content that brings its own close button (e.g. the trivia hut) hides ours so they don't overlap
 new MutationObserver(()=>w.classList.toggle('ownX',!!box.querySelector('.tv-x,.ownClose'))).observe(box,{childList:true});
 return w}
function openModal(html,opts){
 if(opts===false)opts={closable:false};opts=Object.assign({closable:true,wide:false},opts||{});
 const prev=uiIsOpen()&&uiOpts.onClose;uiOpts=opts;uiPanel=opts.panel||null;
 if(prev)try{prev()}catch(e){console.error(e)} // the pop-up being replaced counts as closed
 const w=uiModalDom(),box=$('mbox');w.className='mwrap'+(opts.wide?' wide':'')+(opts.cls?' '+opts.cls:'')+(opts.closable?'':' noX');
 box.innerHTML=html;box.scrollTop=0;
 $('modal').classList.remove('hidden');document.body.classList.add('modalOpen');
 if(typeof F!=='undefined')F.reeling=false;
 const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur();
 uiMenu(false);
}
function closeModal(){
 const was=uiIsOpen();const cb=uiOpts.onClose;
 $('modal').classList.add('hidden');$('mbox').innerHTML='';$('mbox').scrollTop=0;document.body.classList.remove('modalOpen');uiPanel=null;uiOpts={};
 if(was&&cb)try{cb()}catch(e){console.error(e)}
 if(uiQueue.length)setTimeout(uiNextQueued,300);
}
function uiNextQueued(){if(!uiIsOpen()&&uiQueue.length)uiQueue.shift()()}
/* Show a pop-up now, or as soon as the current one is closed (never covers the catch pop-up). */
function uiWhenFree(fn){if(uiIsOpen())uiQueue.push(fn);else fn()}

/* ================= panels ================= */
let uiShopTab='bait';
const UI_PANELS={};
function openPanel(kind,keepScroll){
 if(kind==='outfits'){uiShopTab='outfits';kind='shop'}
 const P=UI_PANELS[kind];if(!P)return;
 if(uiFishOn()&&kind!=='help'){notify('Not now — you have a fish on! 🎣','#ffb3b3');return}
 const y=keepScroll&&uiPanel===kind?$('mbox').scrollTop:0;
 openModal(P.html(),{wide:P.wide!==false,panel:kind,cls:'p-'+kind,onClose:P.onClose,backdrop:P.backdrop});
 const body=$('mbox');uiPaint(body);if(P.wire)P.wire(body);body.scrollTop=y;
 uiLive();
}
/* re-render the open panel, keeping the scroll position */
function uiRefresh(){if(uiPanel)openPanel(uiPanel,true);updTop()}
function uiHead(title,sub,extra){return`<div class="pHead"><h2>${title}</h2>${sub?`<div class="sub">${sub}</div>`:''}${extra||''}</div>`}
const uiMoney=()=>`<b class="money" data-live="money">${fmt(S.money)}</b>`;
/* buttons with data-cost (and optional data-rep) are enabled/disabled live as money changes */
function uiBuyBtn(label,cost,attrs,cls='buy',rep=0){return`<button class="${cls}" data-cost="${cost}"${rep?` data-rep="${rep}"`:''} ${attrs} ${S.money<cost||S.rep<rep?'disabled':''}>${label}</button>`}
function uiPay(cost){if(S.money<cost){SFX.lose();notify('Not enough money!','#ffb3b3');return false}S.money-=cost;SFX.buy();return true}

/* ---------- 🛒 Tackle Shop ---------- */
const UI_SHOP_TABS=[['bait','🪱 Bait & Lures'],['rods','🎣 Rods'],['reels','🌀 Reels'],['line','🧵 Line'],['extras','🧰 Extras'],['coolers','🧊 Coolers'],['outfits','👕 Outfits']];
const UI_COOLER_IC=['🪣','🧊','🧊','🐟','⚓','🚢'];
function gearCard(g,cat,stat){const owned=S.owned[g.id],eq=S.gear[cat]===g.id;
 return`<div class="card ${eq?'eq':owned?'own':''}"><h4>${esc(g.name)}</h4><div class="d">${esc(g.d)}<br><b>${stat}</b></div><div class="row"><span class="price">${g.price?fmt(g.price):'Free'}</span>${eq?'<span class="pill r2">✔ Equipped</span>':owned?`<button data-eq="${cat}:${g.id}">Equip</button>`:uiBuyBtn('Buy',g.price,`data-buy="${cat}:${g.id}"`)}</div></div>`}
function uiShopBody(){const disc=discount(),here=LOC[S.loc];
 switch(uiShopTab){
 case'bait':return`<p class="sub">⭐ <b>Good here</b> = fish on ${here.icon} ${esc(here.name)} love it. Bait gets used up when a fish bites; lures are reusable unless the line breaks.</p><div class="grid">${LURES.map(l=>{const p=Math.ceil(l.price*(1-disc));
   const fans=[...new Set(SPECIES.filter(s=>s.lures.includes(l.id)).map(s=>S.dex[s.id]?s.n:'???'))];const good=SPECIES.some(s=>s.loc===S.loc&&s.lures.includes(l.id));
   return`<div class="card ${good?'hot':''}"><h4>${l.ic} ${esc(l.name)} <span class="pill">${l.bait?'bait':'lure'}</span>${good?' <span class="pill r5">⭐ Good here</span>':''}</h4><div class="d">${esc(l.d)}<br><small>Bites: ${fans.slice(0,6).join(', ')}${fans.length>6?'…':''}</small></div><div class="row"><span>You have <b>${S.lures[l.id]||0}</b></span>${uiBuyBtn(`${l.qty} for ${fmt(p)}`,p,`data-lure="${l.id}"`)}</div></div>`}).join('')}</div>`;
 case'rods':return`<div class="grid">${RODS.map(g=>gearCard(g,'rod',`Hook-set window ${g.win} ms · Power ×${g.pow} · Shock absorb ${Math.round(g.abs*100)}%`)).join('')}</div>`;
 case'reels':return`<div class="grid">${REELS.map(g=>gearCard(g,'reel',`Max drag ${g.drag} lb · Speed ${g.spd} yd/s · Holds ~${g.cap} yd (20 lb mono)`)).join('')}</div>`;
 case'line':return`<p class="sub">Your reel holds <b>${lineCap()} yd</b> of your current line.</p><div class="grid">${LINES.map(g=>gearCard(g,'line',`${g.test} lb test · ${g.type==='braid'?'Braid':g.type==='fluoro'?'Fluorocarbon':'Monofilament'}`)).join('')}</div>`;
 case'extras':return`<div class="grid">${EXTRAS.map(x=>`<div class="card ${S.extras[x.id]?'own':''}"><h4>${x.ic} ${esc(x.name)}</h4><div class="d">${esc(x.d)}</div><div class="row"><span class="price">${fmt(x.price)}</span>${S.extras[x.id]?'<span class="pill r2">✔ Owned</span>':uiBuyBtn('Buy',x.price,`data-x="${x.id}"`)}</div></div>`).join('')}</div>`;
 case'coolers':return`<p class="sub">Your cooler is how many fish you can carry to the 🐟 Fish Market. Right now: <b>${S.cooler.length}/${coolerCap()}</b>.</p><div class="grid">${COOLERS.map((c,i)=>{const cur=i===S.coolerLvl,old=i<S.coolerLvl;
   return`<div class="card ${cur?'eq':old?'own old':''}"><h4>${UI_COOLER_IC[i]||'🧊'} ${esc(c.name)}</h4><div class="d">Carries up to <b>${c.cap} fish</b>.${i?'':' Everyone starts with one!'}</div><div class="row"><span class="price">${c.price?fmt(c.price):'Free'}</span>${cur?'<span class="pill r2">✔ In use</span>':old?'<span class="pill">Upgraded</span>':uiBuyBtn('Upgrade',c.price,`data-cool="${i}"`)}</div></div>`}).join('')}</div>`;
 case'pets':return typeof Pets!=='undefined'?Pets.shopHtml():''; // PETS hook
 case'outfits':return`<p class="sub">Change how your angler looks on the islands and at the fishing spots.</p><div class="grid outfits">${OUTFITS.map(o=>{const own=S.outfits[o.id],wear=S.outfit===o.id;
   return`<div class="card ${wear?'eq':own?'own':''}"><canvas class="angler" width="220" height="260" data-outfit="${o.id}"></canvas><h4>${esc(o.name)}</h4><div class="row"><span class="price">${o.price?fmt(o.price):'Free'}</span>${wear?'<span class="pill r2">✔ Wearing</span>':own?`<button data-wear="${o.id}">Wear</button>`:uiBuyBtn('Buy',o.price,`data-outfit-buy="${o.id}"`)}</div></div>`}).join('')}</div>`;
 }return''}
UI_PANELS.shop={
 html(){const disc=discount();return uiHead(`🛒 Tackle Shop`,`Money: ${uiMoney()}${disc?` · 🏷️ <b>${Math.round(disc*100)}% off</b> bait & lures`:''}`,
  `<div class="segs">${UI_SHOP_TABS.map(([k,n])=>`<button data-seg="${k}" class="${uiShopTab===k?'on':''}">${n}</button>`).join('')}</div>`)+uiShopBody()},
 wire(el){
  el.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>{uiShopTab=b.dataset.seg;openPanel('shop');const on=$('mbox').querySelector('.segs .on');on&&on.scrollIntoView&&on.scrollIntoView({block:'nearest',inline:'center'})});
  el.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const[cat,id]=b.dataset.buy.split(':');const g=GEAR[id];if(!uiPay(g.price))return;S.owned[id]=1;S.gear[cat]=id;notify('🎣 New '+g.name+'!','#c9ffe0');uiLureSel();uiRefresh()});
  el.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{const[cat,id]=b.dataset.eq.split(':');S.gear[cat]=id;SFX.click();uiLureSel();uiRefresh()});
  el.querySelectorAll('[data-lure]').forEach(b=>b.onclick=()=>{const l=LURE[b.dataset.lure];const p=Math.ceil(l.price*(1-discount()));if(!uiPay(p))return;S.lures[l.id]=(S.lures[l.id]||0)+l.qty;notify(`+${l.qty} ${l.ic} ${l.name}`,'#c9ffe0');uiLureSel();uiRefresh()});
  el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const x=EXTRA[b.dataset.x];if(!uiPay(x.price))return;S.extras[x.id]=1;if(x.id==='leader')S.leader=true;notify(x.ic+' '+x.name+' bought!','#c9ffe0');uiLureSel();uiRefresh()});
  el.querySelectorAll('[data-cool]').forEach(b=>b.onclick=()=>{const i=+b.dataset.cool,c=COOLERS[i];if(!c||i<=S.coolerLvl||!uiPay(c.price))return;S.coolerLvl=i;notify(`🧊 ${c.name}! Now you can carry ${c.cap} fish.`,'#9fe7ff');checkAch();uiRefresh()});
  el.querySelectorAll('[data-outfit-buy]').forEach(b=>b.onclick=()=>{const o=OUTFIT[b.dataset.outfitBuy];if(!o||!uiPay(o.price))return;S.outfits[o.id]=1;S.outfit=o.id;notify('👕 Looking sharp in the '+o.name+'!','#c9ffe0');checkAch();uiRefresh()});
  el.querySelectorAll('[data-wear]').forEach(b=>b.onclick=()=>{S.outfit=b.dataset.wear;SFX.click();uiRefresh()});
 }
};

/* ---------- 🐟 Fish Market (sell the cooler) ---------- */
function uiCoolerFish(){return S.cooler.filter(f=>SP[f.id])}
// fish an active delivery job is waiting for: "Sell all" keeps them (the smallest ones that fill each job)
function uiJobHold(){const hold=new Set();let act=[];try{act=(typeof Quests!=='undefined'&&Quests._st().active)||[]}catch(e){}
 const need={};for(const q of act)if(q.type==='deliver'&&q.sp)need[q.sp]=(need[q.sp]||0)+(q.n||1);
 for(const id in need){S.cooler.filter(f=>f.id===id).sort((a,b)=>a.w-b.w).slice(0,need[id]).forEach(f=>hold.add(f))}return hold}
UI_PANELS.market={
 html(){const fish=uiCoolerFish(),cap=coolerCap(),hold=uiJobHold(),sell=fish.filter(f=>!hold.has(f)),tot=sell.reduce((a,f)=>a+fishValue(SP[f.id],f.w),0);
  const bonus=[S.biz.stall?`Market Stall Lv ${S.biz.stall} +${S.biz.stall*12}%`:'',S.extras.ice?'🧊 Slush ice +15%':''].filter(Boolean).join(' · ');
  const order=fish.map((f,i)=>({f,i:S.cooler.indexOf(f),v:fishValue(SP[f.id],f.w)})).sort((a,b)=>b.v-a.v);
  return uiHead(`🐟 Fish Market`,`Money: ${uiMoney()} · Prices <b>×${sellMult().toFixed(2)}</b>`)+
  `<p class="sub">${bonus?'Price bonus: '+bonus+'.':'Tip: upgrade your 🏢 Market Stall or buy 🧊 slush ice to get more for every fish.'}</p><div class="coolerBar"><span>🧊 <b>${COOLERS[Math.min(S.coolerLvl,COOLERS.length-1)].name}</b> · ${fish.length}/${cap} fish</span><div class="bar"><i style="width:${Math.min(100,fish.length/cap*100)}%;${fish.length>=cap?'background:var(--bad)':''}"></i></div></div>`+
  (fish.length?`<div class="fishList">${order.map(({f,i,v})=>{const s=SP[f.id];const gr=typeof grade==='function'?grade(s,f.w):null;
   return`<div class="fishRow">${uiFishCv(s.id,120,56)}<div class="fInfo"><b>${esc(s.n)}</b><div><span class="pill r${s.r}">${RARITY[s.r]}</span>${gr?` <span class="pill ${gr[1]}">${gr[0]}</span>`:''}${hold.has(f)?' <span class="pill r3" title="Saved for a delivery job">📜 for a job</span>':''}</div><small>${lbOz(f.w)}${typeof lenIn==='function'?' · '+lenIn(s,f.w)+' in':''}</small></div><div class="fSell"><b class="money">${fmt(v)}</b><button class="gold" data-sell="${i}">Sell</button></div></div>`}).join('')}</div>
   <div class="pFoot">${hold.size?`<p class="sub">📜 ${hold.size} fish saved for a delivery job — Sell all keeps them.</p>`:''}${sell.length?`<button class="gold big" id="sellAll">💰 Sell all ${sell.length} fish for ${fmt(tot)}</button>`:''}</div>`:
   `<div class="empty"><div class="big">🧊</div><p><b>Your cooler is empty!</b></p><p class="sub">Walk to a 🎣 fishing spot, catch something, and choose <b>🧊 Keep in cooler</b>. Then bring your catch back here to sell it.</p></div>`)},
 wire(el){
  el.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{const f=S.cooler[+b.dataset.sell];if(!f)return;S.cooler.splice(+b.dataset.sell,1);const v=SP[f.id]?fishValue(SP[f.id],f.w):0;addMoney(v);SFX.buy();notify(`Sold ${SP[f.id]?SP[f.id].n:'fish'} +${fmt(v)}`,'#ffd84a');checkAch();uiRefresh()});
  if($('sellAll'))$('sellAll').onclick=()=>{const hold=uiJobHold(),fish=uiCoolerFish().filter(f=>!hold.has(f));const tot=fish.reduce((a,f)=>a+fishValue(SP[f.id],f.w),0);S.cooler=S.cooler.filter(f=>hold.has(f));addMoney(tot);SFX.buy();if(tot>=100)setTimeout(SFX.win,150);notify(`💰 Sold ${fish.length} fish for ${fmt(tot)}!`,'#ffd84a');checkAch();uiRefresh()};
 }
};

/* ---------- ⛵ Boat Dock (travel / unlock islands) ---------- */
function uiTravel(id){if(typeof World==='undefined'||World.isBusy&&World.isBusy())return;closeModal();try{return World.travelTo(id)}catch(e){console.error(e)}}
UI_PANELS.dock={
 html(){return uiHead(`⛵ Boat Dock`,`Money: ${uiMoney()} · ⭐ ${Math.floor(S.rep)} rep`)+`<p class="sub">Sail to another island, or unlock a new one with money and ⭐ reputation (release fish to earn rep).</p>`+
  (S.tour?`<p class="warn">🏆 You’re in the <b>${esc(S.tour.name)}</b> at ${LOC[S.tour.loc].icon} ${esc(LOC[S.tour.loc].name)}. Sailing somewhere else forfeits it!</p>`:'')+
  `<div class="grid islands">${LOCS.map(l=>{const un=S.unlocked[l.id],here=S.loc===l.id;const sp=SPECIES.filter(s=>s.loc===l.id);const caught=sp.filter(s=>S.dex[s.id]).length;
   const spots=SPOTS.filter(p=>p.loc===l.id).map(p=>p.ic+' '+esc(p.name)).join(' · ');
   const need=!un&&(S.rep<l.rep?`Need ${Math.ceil(l.rep-S.rep)} more ⭐`:S.money<l.cost?`Need ${fmt(l.cost-S.money)} more`:'');
   return`<div class="card island ${here?'eq':un?'own':'locked'}"><h4><span class="isl">${l.icon}</span> ${esc(l.name)}</h4><div class="d">${esc(l.desc)}<br><small><b>Spots:</b> ${spots}</small><br><small>📘 Species found: <b>${caught}/${sp.length}</b></small></div>
   <div class="row">${un?(here?'<span class="pill r2">📍 You are here</span>':`<span>Unlocked</span><button class="buy" data-go="${l.id}">⛵ Sail there</button>`):`<span>${fmt(l.cost)} · ⭐ ${l.rep}${need?`<br><small class="needs">${need}</small>`:''}</span>${uiBuyBtn('🔓 Unlock',l.cost,`data-un="${l.id}"`,'gold',l.rep)}`}</div></div>`}).join('')}</div>`},
 wire(el){
  el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>uiTravel(b.dataset.go));
  el.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>{const l=LOC[b.dataset.un];if(S.money<l.cost||S.rep<l.rep)return;S.money-=l.cost;S.unlocked[l.id]=1;SFX.win();notify(`🔓 ${l.icon} ${l.name} unlocked!`,'#ffd84a');checkAch();updTop();uiTravel(l.id)});
 }
};

/* ---------- 🏢 Office (business) & 🐠 Aquarium ---------- */
function uiBizCosts(){const b=S.biz;return{shop:Math.round(300*Math.pow(1.7,b.shop)),boat:Math.round(4000*Math.pow(1.9,b.boats)),stall:Math.round(800*Math.pow(2.1,b.stall)),aqBuild:b.aqSlots?Math.round(1500*Math.pow(1.8,b.aqSlots/3)):1500,aqUp:AQ_COST[b.aqLvl+1]}}
function uiAqCard(){const b=S.biz,c=uiBizCosts();
 return`<div class="card"><h4>🐠 Public Aquarium — ${S.aq.length}/${b.aqSlots} fish</h4><div class="d">Visitors pay to see your fish! Rarer fish earn way more. Tanks fit fish up to <b>${uiNum(AQ_LIMIT[b.aqLvl])} lb</b>.<br><b>Earns ${uiRate(S.aq.reduce((a,f)=>a+aqVal(f),0)*repMult())}/s</b></div>
  <div class="row"><span class="price">${fmt(c.aqBuild)}</span>${uiBuyBtn(b.aqSlots?'+3 tank spots':'Build aquarium',c.aqBuild,'data-biz="aq"')}</div>
  ${b.aqSlots&&c.aqUp?`<div class="row"><span class="price">${fmt(c.aqUp)}</span>${uiBuyBtn(`Bigger tanks (${uiNum(AQ_LIMIT[b.aqLvl+1])} lb)`,c.aqUp,'data-biz="aqL"')}</div>`:''}</div>`}
function uiWireBiz(el){const b=S.biz,c=uiBizCosts();
 const act={shop:()=>{if(!uiPay(c.shop))return;b.shop++;notify('🪝 Bait shop is now level '+b.shop+'!','#c9ffe0')},
  boat:()=>{if(b.boats>=10||!S.unlocked.lake||!uiPay(c.boat))return;b.boats++;notify('🚤 New charter boat hired!','#c9ffe0')},
  stall:()=>{if(b.stall>=10||!uiPay(c.stall))return;b.stall++;notify('🐟 Market stall upgraded — fish sell for more!','#c9ffe0')},
  aq:()=>{if(!uiPay(c.aqBuild))return;b.aqSlots+=3;aqFish=[];notify(b.aqSlots===3?'🐠 Your aquarium is open!':'🐠 +3 tank spots','#9fe7ff')},
  aqL:()=>{if(!c.aqUp||!uiPay(c.aqUp))return;b.aqLvl++;notify('🐠 Bigger tanks installed!','#9fe7ff')}};
 el.querySelectorAll('[data-biz]').forEach(x=>x.onclick=()=>{act[x.dataset.biz]();checkAch();uiRefresh()});
}
UI_PANELS.office={
 html(){const b=S.biz,c=uiBizCosts(),nLoc=Object.keys(S.unlocked).length;const rm=repMult();
  return uiHead(`🏢 Your Fishing Business`,`Money: ${uiMoney()} · Income <b class="good">${uiRate(income())}/s</b> · ⭐ bonus ×${rm.toFixed(2)}`)+
  `<p class="sub">Your businesses earn money all the time — even while you’re away (at half speed, for up to 4 hours). ⭐ Reputation boosts all of it!</p>${/* hook: trophy room button (js/trophy.js) */typeof Trophy!=='undefined'?Trophy.officeBtn():''}<div class="grid">
  <div class="card"><h4>🪝 Bait & Tackle Shop — Lv ${b.shop}</h4><div class="d">Sells bait to other anglers. Each level also gives you 5% off bait & lures (up to 50%).<br><b>Earns ${uiRate(bizShopInc()*rm)}/s</b></div><div class="row"><span class="price">${fmt(c.shop)}</span>${uiBuyBtn(b.shop?'Upgrade':'Open shop',c.shop,'data-biz="shop"')}</div></div>
  <div class="card ${S.unlocked.lake?'':'locked'}"><h4>🚤 Charter Fleet — ${b.boats} boat${b.boats===1?'':'s'}</h4><div class="d">Hire captains to guide customers. Each boat earns more for every island you’ve unlocked (${nLoc}).${S.unlocked.lake?'':'<br><b>Unlock 🌲 Big North Lake first.</b>'}<br><b>Earns ${uiRate(bizBoatInc()*rm)}/s</b></div><div class="row"><span class="price">${b.boats>=10?'Max fleet':fmt(c.boat)}</span>${!S.unlocked.lake||b.boats>=10?'<button disabled>Hire boat</button>':uiBuyBtn('Hire boat',c.boat,'data-biz="boat"')}</div></div>
  <div class="card"><h4>🐟 Fish Market Stall — Lv ${b.stall}</h4><div class="d">Sell your catch straight to restaurants. +15% sell price per level.<br><b>Sell prices ×${sellMult().toFixed(2)}</b></div><div class="row"><span class="price">${b.stall>=10?'Max':fmt(c.stall)}</span>${b.stall>=10?'<button disabled>Upgrade</button>':uiBuyBtn('Upgrade',c.stall,'data-biz="stall"')}</div></div>
  ${uiAqCard()}</div>
  <h3>📊 Your stats</h3><div class="statGrid"><div><b>${fmt(S.earned)}</b><small>total earned</small></div><div><b>${uiNum(S.catches)}</b><small>fish caught</small></div><div><b>${uiNum(S.releases)}</b><small>released</small></div><div><b>${uiNum(S.lost)}</b><small>got away</small></div><div><b>${Object.keys(S.dex).length}/${SPECIES.length}</b><small>species</small></div><div><b>${S.tourWins}</b><small>tournaments won</small></div><div><b>${Object.keys(S.records).length}</b><small>world records</small></div></div>`},
 wire:uiWireBiz
};
let aqFish=[];
function uiAqSync(){if(aqFish.length!==S.aq.length||aqFish.some((a,i)=>a.f!==S.aq[i]))aqFish=S.aq.map(f=>({f,x:rnd(80,880),y:rnd(50,225),v:rnd(20,45),dir:Math.random()<.5?1:-1,ph:rnd(0,6)}))}
UI_PANELS.aquarium={
 html(){const b=S.biz;
  if(!b.aqSlots)return uiHead(`🐠 Public Aquarium`,`Money: ${uiMoney()}`)+`<div class="empty"><div class="big">🐠</div><p><b>No aquarium yet!</b> Build one and visitors will pay to see the fish you catch. Rare fish earn the most.</p></div><div class="grid">${uiAqCard()}</div>`;
  const list=S.aq.map((f,i)=>({f,i})).filter(o=>SP[o.f.id]).sort((a,c)=>SP[c.f.id].r-SP[a.f.id].r||c.f.w-a.f.w);
  return uiHead(`🐠 Public Aquarium`,`Money: ${uiMoney()} · ${S.aq.length}/${b.aqSlots} fish · Earns <b class="good">${uiRate(S.aq.reduce((a,f)=>a+aqVal(f),0)*repMult())}/s</b>`)+
  `${/* hook: animated tank (js/tank.js) */typeof Tank!=='undefined'?Tank.html():'<canvas id="aqCv" width="1920" height="600"></canvas>'}
  <h3>Your fish <small>tanks hold fish up to ${uiNum(AQ_LIMIT[b.aqLvl])} lb</small></h3><div class="grid">${list.map(({f,i})=>{const s=SP[f.id];return`<div class="card aqCard"><div class="aqTop">${uiFishCv(s.id,110,52)}<div class="fInfo"><b>${esc(s.n)}</b><div><span class="pill r${s.r}">${RARITY[s.r]}</span></div><small>${lbOz(f.w)}</small></div></div><div class="row"><span class="good"><b>+${uiRate(aqVal(f)*repMult())}/s</b></span><button class="gold" data-aqs="${i}">Sell ${fmt(fishValue(s,f.w))}</button></div></div>`}).join('')||'<p class="sub">Empty! Catch a fish and choose 🐠 Aquarium.</p>'}</div>
  <h3>Upgrades</h3><div class="grid">${uiAqCard()}</div>`},
 wire(el){uiWireBiz(el);uiAqSync();
  el.querySelectorAll('[data-aqs]').forEach(x=>x.onclick=()=>{const f=S.aq.splice(+x.dataset.aqs,1)[0];if(!f)return;const v=SP[f.id]?fishValue(SP[f.id],f.w):0;addMoney(v);SFX.buy();notify(`Sold ${SP[f.id]?SP[f.id].n:'fish'} +${fmt(v)}`,'#ffd84a');uiRefresh()});
  if($('aqCv'))drawAq(performance.now()/1000,0);
  if(typeof Tank!=='undefined')Tank.mount(el); // hook: animated tank (js/tank.js)
 }
};
function drawAq(t,dt){const c=$('aqCv');if(!c)return;uiAqSync();const x=c.getContext('2d');x.setTransform(c.width/960,0,0,c.height/300,0,0);
 const g=x.createLinearGradient(0,0,0,300);g.addColorStop(0,'#2a90c0');g.addColorStop(1,'#0a3350');x.fillStyle=g;x.fillRect(0,0,960,300);
 x.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<6;i++){x.beginPath();x.moveTo(100+i*160+Math.sin(t+i)*20,0);x.lineTo(160+i*160,300);x.lineTo(130+i*160,300);x.fill()}
 // sand, rocks, a little sunken boat and swaying plants
 x.fillStyle='#d8c38f';x.beginPath();x.moveTo(0,272);for(let i=0;i<=960;i+=60)x.lineTo(i,268+Math.sin(i*.02)*5);x.lineTo(960,300);x.lineTo(0,300);x.fill();
 x.fillStyle='#7c7468';x.beginPath();x.ellipse(160,275,40,18,0,Math.PI,0);x.ellipse(205,278,26,12,0,Math.PI,0);x.ellipse(760,276,34,16,0,Math.PI,0);x.fill();
 x.fillStyle='#6b4a2b';x.save();x.translate(560,268);x.rotate(-.12);x.beginPath();x.moveTo(-60,0);x.lineTo(60,0);x.lineTo(44,-22);x.lineTo(-48,-22);x.closePath();x.fill();x.fillStyle='#4e3520';x.fillRect(-4,-70,6,50);x.restore();
 for(let i=0;i<14;i++){const bx=30+i*70;x.fillStyle=i%3?'#2f7a3f':'#3f9a4a';x.beginPath();x.moveTo(bx,280);x.quadraticCurveTo(bx+Math.sin(t*1.5+i)*12,225,bx+4,185+(i%3)*20);x.lineTo(bx+8,280);x.fill()}
 x.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<12;i++){const by=300-((t*40+i*47)%300);x.beginPath();x.arc(40+i*80+Math.sin(t*2+i)*6,by,3,0,7);x.fill()}
 const maxW=Math.max(1,...S.aq.map(f=>f.w));
 for(const a of aqFish){const s=SP[a.f.id];if(!s)continue;a.x+=a.v*a.dir*(dt||0);if(a.x<60)a.dir=1;if(a.x>900)a.dir=-1;const L=30+Math.pow(a.f.w/maxW,.5)*130;
  if(typeof drawFish==='function')try{drawFish(x,s,a.x,a.y+Math.sin(t+a.ph)*8,L,a.dir,1,false)}catch(e){}}
 // glass shine
 x.fillStyle='rgba(255,255,255,.07)';x.fillRect(0,0,960,8);x.setTransform(1,0,0,1,0,0);
}

/* ---------- 🏆 Tournament Board ---------- */
const TOURS=[
 {id:'gill',name:'Panfish Bash',loc:'pond',sp:['bluegill','crappie'],n:8,fee:0,prizes:[300,150,75],rep:[4,2,1],hr:7,d:'Heaviest 8 bluegill or crappie wins. A great first tournament!'},
 {id:'bass',name:'Farm Pond Bass Classic',loc:'pond',sp:['lmb'],n:5,fee:100,prizes:[600,300,150],rep:[12,6,3],hr:5.5,d:'Heaviest 5 largemouth bass. Starts at dawn — topwater time!'},
 {id:'trout',name:'Trout Stream Derby',loc:'river',sp:['rainbow','brown','brook','cutthroat','golden'],n:3,fee:300,prizes:[1800,800,400],rep:[18,9,4],hr:6,d:'Heaviest 3 trout of any kind.'},
 {id:'eye',name:'Walleye Night Bite',loc:'lake',sp:['walleye'],n:5,fee:1000,prizes:[6000,2800,1300],rep:[30,15,6],hr:19.5,d:'Starts at dusk. Heaviest 5 walleye.'},
 {id:'red',name:'Redfish Rodeo',loc:'pier',sp:['redfish'],n:2,fee:3000,prizes:[18000,8000,4000],rep:[50,25,10],hr:7,d:'Best 2 redfish. Big “bull reds” win this.'},
 {id:'tarpon',name:'Silver King Classic',loc:'flats',sp:['tarpon'],n:1,fee:10000,prizes:[60000,28000,13000],rep:[90,45,20],hr:18,d:'Single heaviest tarpon takes it all.'},
 {id:'bill',name:'Billfish Bonanza',loc:'off',sp:['sailfish','marlin'],n:2,fee:30000,prizes:[180000,80000,40000],rep:[160,80,35],hr:8,d:'Heaviest 2 sailfish or blue marlin. A marlin almost always wins it!'},
 {id:'tuna',name:'Giant Bluefin Showdown',loc:'deep',sp:['bluefin'],n:1,fee:100000,prizes:[600000,260000,130000],rep:[300,150,60],hr:5.5,d:'One fish. The biggest bluefin wins.'}
];
const RIVALS=['Bucky Shoals','Captain Lou','Reel Rita','Hank Hooks','Minnow Mike','Skeeter Jones','Big Bass Betty','Tackle Tina','Old Salt Sam','Lefty Lures','Gill Gordon','Marlin Mae'];
/* the fishing spot on the tournament island with the best bite bonus for the target fish */
function uiHotSpot(t){const ps=SPOTS.filter(p=>p.loc===t.loc);if(!ps.length)return null;return ps.map(p=>[p,t.sp.reduce((a,id)=>a+(p.mods[id]||1),0)]).sort((a,b)=>b[1]-a[1])[0][0]}
function uiTourStatus(){const T=S.tour;if(!T)return'';const pl=uiTourPlace();return`${uiMMSS((T.end-Date.now())/1000)} left · ${T.bag.length}/${T.n} fish · ${lbOz(T.bag.reduce((a,b)=>a+b,0))}${pl?` · you’re #${pl.place} of ${pl.of}${pl.place>1?` (leader ${pl.lead.name} ${lbOz(pl.lead.w)})`:''}`:''}`}
UI_PANELS.board={
 html(){return uiHead(`🏆 Tournament Board`,`Money: ${uiMoney()} · 🥇 Won: <b>${S.tourWins}</b>`)+`<p class="sub">Pay the entry fee, then you get <b>3 minutes</b> to catch the heaviest “bag” of the target fish. Released fish still count — they get weighed first!</p>`+
  (S.tour?`<div class="card eq live"><h4>🏆 In progress: ${esc(S.tour.name)} — ${LOC[S.tour.loc].icon} ${esc(LOC[S.tour.loc].name)}</h4><div class="row"><span data-live="tour">${uiTourStatus()}</span><button class="buy" id="tGo">🎣 Go fish!</button></div></div>`:'')+
  `<div class="grid">${TOURS.map(t=>{const un=S.unlocked[t.loc],hs=uiHotSpot(t);
   return`<div class="card ${un?'':'locked'}"><h4>${LOC[t.loc].icon} ${esc(t.name)}</h4><div class="d">${esc(t.d)}<br>🎯 Target: ${t.sp.map(id=>S.dex[id]?SP[id].n:'???').join(', ')} · Bag: ${t.n}<br><b>🥇 ${fmt(t.prizes[0])}</b> · 🥈 ${fmt(t.prizes[1])} · 🥉 ${fmt(t.prizes[2])}${hs&&un?`<br>🔥 Hot spot: ${hs.ic} ${esc(hs.name)}`:''}${t.loc!==S.loc&&un?`<br><small>⛵ You’ll sail to ${esc(LOC[t.loc].name)} first.</small>`:''}</div>
   <div class="row"><span class="price">Entry ${t.fee?fmt(t.fee):'FREE'}</span>${un?(uiTourWait(t)>0?`<button class="gold" disabled>Next in ${uiMMSS(uiTourWait(t)/1000)}</button>`:S.tour?'<button class="gold" disabled>Enter</button>':uiBuyBtn('Enter',t.fee,`data-t="${t.id}"`,'gold')):`<span class="pill">🔒 Unlock ${esc(LOC[t.loc].name)}</span>`}</div></div>`}).join('')}</div>`},
 wire(el){
  if($('tGo'))$('tGo').onclick=()=>{const T=S.tour;if(T&&T.loc!==S.loc)uiTravel(T.loc);else{closeModal();const t=T&&TOURS.find(x=>x.id===T.id),hs=t&&uiHotSpot(t);if(hs)notify('🔥 Hot spot: '+hs.ic+' '+hs.name,'#ffd84a')}};
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>uiEnterTour(TOURS.find(x=>x.id===b.dataset.t)));
 }
};
const TOUR_COOLDOWN=10*60*1000;
function uiTourWait(t){const n=(S.tourNext||{})[t.id]||0;return Math.max(0,n-Date.now())}
async function uiEnterTour(t){
 if(!t||S.tour||!S.unlocked[t.loc])return;
 if(uiTourWait(t)>0){notify('The '+t.name+' is being set up again — come back in '+uiMMSS(uiTourWait(t)/1000)+'.','#ffd27d');return}
 if(S.money<t.fee){notify('Not enough money for the entry fee!','#ffb3b3');return}
 if(t.loc!==S.loc){let ok;try{ok=await uiTravel(t.loc)}catch(e){ok=false}if(ok===false||S.loc!==t.loc)return}
 if(S.tour||S.money<t.fee)return;
 S.money-=t.fee;
 S.tourNext=S.tourNext||{};S.tourNext[t.id]=Date.now()+180000+TOUR_COOLDOWN;
 S.tour={id:t.id,name:t.name,loc:t.loc,sp:t.sp,n:t.n,bag:[],end:Date.now()+180000,rivals:uiTourRivals(t)};
 const day0=Math.floor(S.time/1440);S.time=day0*1440+t.hr*60+(hour()>t.hr?1440:0);const day=Math.floor(S.time/1440)+1;if(day!==S.day){S.day=day} // the jump to start time is a shortcut: keep today's catches so a Grand Slam in progress isn't lost
 if(typeof resetDecor==='function')try{resetDecor()}catch(e){}
 if(uiPanel==='board')closeModal();
 SFX.win();notify('🏆 '+t.name+' — GO! You have 3 minutes!','#ffd84a');
 const hs=uiHotSpot(t);if(hs)setTimeout(()=>notify('🔥 Hot spot: '+hs.ic+' '+hs.name,'#ffd84a'),900);
 updTop();
}
function tourAdd(s,w){const T=S.tour;if(!T)return;T.bag.push(w);T.bag.sort((a,b)=>b-a);const culled=T.bag.length>T.n?T.bag.pop():null;
 if(culled!==null&&culled===w)notify('Too small for your bag — culled.','#ffd27d');else if(culled!==null)notify('Culled a '+lbOz(culled)+' fish — bag upgraded! 📈','#c9ffe0');
 else notify(`🏆 Bag: ${T.bag.length}/${T.n} fish · ${lbOz(T.bag.reduce((a,b)=>a+b,0))}`,'#ffd84a');updTop()}
function uiTourRivals(def){
 const pickW=()=>{const ws=def.sp.map(id=>RW[SP[id].r]);let r=Math.random()*ws.reduce((a,b)=>a+b,0);for(let i=0;i<ws.length;i++){r-=ws[i];if(r<=0)return SP[def.sp[i]]}return SP[def.sp[0]]};
 return[...RIVALS].sort(()=>Math.random()-.5).slice(0,6).map(name=>{const skill=rnd(.6,1.02);const cnt=Math.random()<.15?Math.max(1,Math.floor(def.n*rnd(.3,.8))):def.n+2;const fish=[];
  for(let i=0;i<cnt;i++){const s=pickW();fish.push({w:s.min+(s.max-s.min)*Math.pow(Math.random(),2.4)*skill,t:Math.random()})}return{name,fish}})}
// standings at fraction p (0..1) of the tournament: each rival's best n fish caught so far
function uiTourBoard(T,p){const def=TOURS.find(x=>x.id===T.id)||{n:T.n};const rv=T.rivals||[];
 const rows=rv.map(r=>({name:r.name,w:r.fish.filter(f=>f.t<=p).map(f=>f.w).sort((a,b)=>b-a).slice(0,def.n||T.n).reduce((a,b)=>a+b,0)}));
 rows.push({name:'YOU',w:T.bag.reduce((a,b)=>a+b,0),me:1});return rows.sort((a,b)=>b.w-a.w||(a.me?-1:1))}
function uiTourPlace(){const T=S.tour;if(!T||!T.rivals)return null;const p=clamp(1-(T.end-Date.now())/180000,0,1),b=uiTourBoard(T,p),i=b.findIndex(x=>x.me);return{place:i+1,of:b.length,lead:b[0],me:b[i]}}
function tourEnd(){const T=S.tour;if(!T)return;const def=TOURS.find(x=>x.id===T.id);S.tour=null;if(!def)return;
 if(typeof F!=='undefined'&&F.st==='fight'){F.st='idle';F.fight=null;F.reeling=false;if(typeof setAct==='function')setAct();notify('Time’s up! The fish on your line doesn’t count.','#ffd27d')}
 const mine=T.bag.reduce((a,b)=>a+b,0);
 if(!T.rivals)T.rivals=uiTourRivals(def); // older saves: rivals made at the weigh-in
 const all=uiTourBoard(T,1).map(a=>({...a,w:Math.round(a.w*16)/16}));const place=all.findIndex(x=>x.me)+1;
 const prize=place<=3&&mine>0?def.prizes[place-1]:0;const rep=place<=3&&mine>0?def.rep[place-1]:0;
 const refund=def.fee>=30000&&!T.bag.length?Math.round(def.fee/2):0; // big-game events: no target fish hooked = half the fee back
 addMoney(prize+refund);S.rep+=rep;if(place===1&&mine>0)S.tourWins++;checkAch();updTop();
 notify('🏆 Time’s up! Weigh-in time…','#ffd84a');
 uiWhenFree(()=>{openModal(`<h2>🏆 ${esc(def.name)} — Weigh-in!</h2><table class="weigh"><tr><th>#</th><th>Angler</th><th>Bag weight</th></tr>${all.map((a,i)=>`<tr class="${a.me?'me':''}"><td>${['🥇','🥈','🥉'][i]||i+1}</td><td>${a.me?'⭐ You':esc(a.name)}</td><td>${lbOz(a.w)}</td></tr>`).join('')}</table>
  <p class="result">${place===1&&mine>0?'🥇 YOU WON!':place<=3&&mine>0?(place===2?'🥈 Second place!':'🥉 Third place!'):'No prize this time — keep practicing!'}${refund?' The captains refunded half your entry fee (<b class="money">'+fmt(refund)+'</b>) because you didn’t weigh in a fish.':''} ${prize?'You earned <b class="money">'+fmt(prize)+'</b> and +'+rep+' ⭐':''}</p><div class="btns"><button class="buy" id="mClose">OK</button></div>`);
  if(prize)SFX.win();$('mClose').onclick=()=>{closeModal();if(typeof F!=='undefined'&&F.st==='result'&&!uiIsOpen())F.st='idle'}});
}

/* ---------- 📘 Fishdex ---------- */
UI_PANELS.dex={
 html(){const n=SPECIES.filter(s=>S.dex[s.id]).length;
  return uiHead(`📘 Fishdex — ${n}/${SPECIES.length} species`,`Tap a fish to see its favorite baits, best time, best spot and world record.<div class="bar big"><i style="width:${n/SPECIES.length*100}%"></i></div>`,'<div class="btns" style="margin-top:6px"><button id="dexLog">📓 Angler’s Logbook</button><button id="dexWorld">🌍 World Records</button></div>')+
  LOCS.map(l=>{const sp=SPECIES.filter(s=>s.loc===l.id);return`<h3>${l.icon} ${esc(l.name)} <small>${sp.filter(s=>S.dex[s.id]).length}/${sp.length}</small></h3><div class="grid dex">${sp.map(s=>{const d=S.dex[s.id];
   return`<div class="card ${d?'':'unk'}" data-sp="${s.id}" tabindex="0">${uiFishCv(s.id,130,62,!d)}<b>${d?esc(s.n):'???'}</b><small class="r${s.r}">${RARITY[s.r]}</small><small>${d?'Caught '+d.n+' · best <span class="nw">'+lbOz(d.best)+'</span>':'Not caught yet'}</small></div>`}).join('')}</div>`}).join('')},
 wire(el){el.querySelectorAll('[data-sp]').forEach(c=>c.onclick=()=>dexInfo(SP[c.dataset.sp]));const b=$('dexLog');if(b)b.onclick=()=>{SFX.click();openPanel('log')};const wb=$('dexWorld');if(wb)wb.onclick=()=>{SFX.click();openPanel('worldrec')}}
};
/* ---------- 📓 Angler's Logbook (S.log, newest first — filled in by land() in fishing.js) ---------- */
function logBand(tm){const h=(tm%1440)/60;return h>=5&&h<8?'dawn':h>=8&&h<17?'day':h>=17&&h<20?'dusk':'night'}
const LOG_BAND={dawn:'🌅 Dawn',day:'☀️ Daytime',dusk:'🌇 Dusk',night:'🌙 Night'};
const LOG_FATE={keep:'🧊 kept',aq:'🐠 to the aquarium',rel:'🐟 released',photo:'📸 photo + release'};
function logTop(L,key){const n={};L.forEach(e=>{const k=key(e);if(k)n[k]=(n[k]||0)+1});let best=null;for(const k in n)if(!best||n[k]>n[best])best=k;return best?[best,n[best]]:null}
function logTime(tm){const d=Math.floor(tm/1440)+1,h=Math.floor((tm%1440)/60),m=Math.floor(tm%60);return'Day '+d+' · '+((h%12)||12)+':'+String(m).padStart(2,'0')+(h<12?' AM':' PM')}
UI_PANELS.log={wide:false,
 html(){const L=(Array.isArray(S.log)?S.log:[]).filter(e=>e&&SP[e.s]);
  const bait=logTop(L,e=>LURE[e.l]&&e.l),band=logTop(L,e=>logBand(e.tm)),wx=logTop(L,e=>WX[e.wx]&&e.wx),big=L.reduce((b,e)=>!b||e.w/SP[e.s].rec>b.w/SP[b.s].rec?e:b,null);
  const stat=(k,v)=>'<div class="lgStat"><small>'+k+'</small><b>'+v+'</b></div>';
  let h=uiHead('📓 Angler’s Logbook','Real anglers keep a log to learn what works. Your last '+LOG_MAX+' catches are written down here.');
  if(!L.length)return h+'<p>No catches written down yet. Go catch a fish! 🎣</p><div class="btns"><button id="logBack">← Fishdex</button><button class="buy" id="mClose">Close</button></div>';
  h+='<div class="lgStats">'+stat('Fish caught (all time)',(S.catches||0).toLocaleString('en-US'))+stat('Released (all time)',(S.releases||0).toLocaleString('en-US'))+
   (bait?stat('Best bait lately',LURE[bait[0]].ic+' '+esc(LURE[bait[0]].name)+' <small>('+bait[1]+')</small>'):'')+(band?stat('Best time lately',LOG_BAND[band[0]]+' <small>('+band[1]+')</small>'):'')+
   (wx?stat('Best weather lately',WX[wx[0]].ic+' '+WX[wx[0]].n+' <small>('+wx[1]+')</small>'):'')+(big?stat('Closest to a record',esc(SP[big.s].n)+' <small>'+Math.round(big.w/SP[big.s].rec*100)+'%</small>'):'')+'</div>';
  h+='<div class="lgList">'+L.map(e=>{const s=SP[e.s],p=SPOT[e.sp],lu=LURE[e.l],tag=e.g==='wr'?'🏆 ':e.g==='new'?'🆕 ':e.g==='pb'?'📈 ':'';
   return'<div class="lgRow"><div><b class="r'+s.r+'">'+tag+esc(s.n)+'</b> — <span class="nw">'+lbOz(e.w)+'</span> <small class="nw">('+lenIn(s,e.w)+' in)</small></div><small>'+
    [lu?lu.ic+' '+esc(lu.name):'',p?p.ic+' '+esc(p.name):LOC[s.loc].icon+' '+esc(LOC[s.loc].name),logTime(e.tm),WX[e.wx]?WX[e.wx].ic+' '+WX[e.wx].n:'',LOG_FATE[e.f]||''].filter(Boolean).join(' · ')+'</small></div>'}).join('')+'</div>';
  return h+'<div class="btns"><button id="logBack">← Fishdex</button><button class="buy" id="mClose">Close</button></div>'},
 wire(){$('mClose').onclick=closeModal;$('logBack').onclick=()=>{SFX.click();openPanel('dex')}}
};
function dexInfo(s){const d=S.dex[s.id];const known=!!d;const fromDex=uiPanel==='dex';const y=fromDex?$('mbox').scrollTop:0;
 const tm={dawn:'Dawn 🌅',day:'Daytime ☀️',dusk:'Dusk 🌇',night:'Night 🌙',any:'Any time'}[s.t];
 const spots=SPOTS.filter(p=>p.loc===s.loc&&p.mods[s.id]).sort((a,b)=>b.mods[s.id]-a.mods[s.id]).map(p=>p.ic+' '+esc(p.name));
 openModal(`<h2>${known?esc(s.n):'??? (not caught yet)'}</h2><canvas id="dexCv" width="920" height="380"></canvas>
 <table>${known?`<tr><td>Scientific name</td><td><i>${esc(s.sci)}</i></td></tr>`:''}<tr><td>Where</td><td>${LOC[s.loc].icon} ${esc(LOC[s.loc].name)}</td></tr>${spots.length?`<tr><td>Best spot</td><td>${spots.join(', ')}</td></tr>`:''}<tr><td>Rarity</td><td class="r${s.r}">${RARITY[s.r]}</td></tr>
 <tr><td>Best time</td><td>${tm}</td></tr><tr><td>Favorite baits</td><td>${s.lures.map(id=>LURE[id].ic+' '+esc(LURE[id].name)).join(', ')}</td></tr>
 <tr><td>Special</td><td>${[s.teeth&&'🦷 Sharp teeth — use a wire leader',s.wary&&'👀 Line-shy — fluorocarbon helps',s.jump&&'🦘 Jumper — stop reeling on jumps',s.deep&&'⬇️ Lives deep — cast far',s.prot&&'🛡️ Protected — must release'].filter(Boolean).join('<br>')||'—'}</td></tr>
 <tr><td>Usual size</td><td>${lbOz(s.min)} – ${lbOz(s.max)}</td></tr><tr><td>World record</td><td>${esc(s.recT)}</td></tr>
 ${known?'<tr id="dexWR" class="hidden"><td>🌍 Players’ best</td><td></td></tr>':''}${known?`<tr><td>Your catches</td><td>${d.n} caught · ${d.rel} released · best ${lbOz(d.best)}${S.records[s.id]?' · 🏆 WORLD RECORD!':''}</td></tr>`:''}</table>
 ${known?`<p class="fact">💡 ${esc(s.fact)}</p>`:''}<div class="btns">${fromDex?'<button id="mBack">← Back to Fishdex</button>':''}<button class="buy" id="mClose">Close</button></div>`);
 const c=$('dexCv').getContext('2d');const g=c.createLinearGradient(0,0,0,380);g.addColorStop(0,'#1b5b86');g.addColorStop(1,'#0b2c48');c.fillStyle=g;c.fillRect(0,0,920,380);
 c.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<9;i++){c.beginPath();c.arc(60+i*100,40+(i*97)%300,3+(i%3)*2,0,7);c.fill()}
 if(typeof drawFish==='function')try{drawFish(c,s,450,s.look.shape==='sail'?220:190,uiLongShape(s)?560:540,1,1,!known)}catch(e){}
 if(known&&typeof Account!=='undefined'&&Account.worldTop)Account.worldTop(s.id).then(e=>{const r=$('dexWR');if(!r||!e)return;r.lastElementChild.textContent='🥇 '+e.name+' — '+lbOz(e.w);r.classList.remove('hidden')}).catch(()=>{});
 $('mClose').onclick=closeModal;if($('mBack'))$('mBack').onclick=()=>{openPanel('dex');$('mbox').scrollTop=y};
}

/* ---------- 🎯 Goals ---------- */
function nSp(){return Object.keys(S.dex).length}
const ACH=[
 {id:'first',ic:'🎣',n:'First Fish!',d:'Catch your first fish.',r:50,c:()=>S.catches>=1},
 {id:'cooler',ic:'🧊',n:'Full Cooler',d:'Fill your cooler all the way to the top.',r:200,c:()=>S.cooler.length>=coolerCap(),p:()=>[S.cooler.length,coolerCap()]},
 {id:'quiz1',ic:'❓',n:'Quiz Rookie',d:'Answer your first question right at the ❓ Trivia Hut.',r:100,c:()=>S.quizRight>=1},
 {id:'outfit',ic:'👕',n:'Looking Sharp',d:'Buy a new outfit at the 🛒 Tackle Shop.',r:300,c:()=>Object.keys(S.outfits||{}).length>=2},
 {id:'sp5',ic:'📘',n:'Species Hunter',d:'Catch 5 different species.',r:500,c:()=>nSp()>=5,p:()=>[nSp(),5]},
 {id:'quiz10',ic:'🧠',n:'Fish Brain',d:'Answer 10 trivia questions right.',r:250,c:()=>S.quizRight>=10,p:()=>[S.quizRight,10]},
 {id:'sp15',ic:'📗',n:'Multi-Species Angler',d:'Catch 15 different species.',r:5000,c:()=>nSp()>=15,p:()=>[nSp(),15]},
 {id:'sp30',ic:'📕',n:'Ichthyologist',d:'Catch 30 different species.',r:100000,c:()=>nSp()>=30,p:()=>[nSp(),30]},
 {id:'sp40',ic:'👑',n:'Fishdex Master',d:`Catch all ${SPECIES.length} species.`,r:2000000,c:()=>nSp()>=SPECIES.length,p:()=>[nSp(),SPECIES.length]},
 {id:'rel10',ic:'🌊',n:'Catch & Release',d:'Release 10 fish.',r:500,c:()=>S.releases>=10,p:()=>[S.releases,10]},
 {id:'rel100',ic:'💚',n:'Conservation Hero',d:'Release 100 fish.',r:25000,c:()=>S.releases>=100,p:()=>[S.releases,100]},
 {id:'bass5',ic:'🐟',n:'Lunker!',d:'Catch a largemouth bass over 5 lb.',r:400,c:()=>(S.dex.lmb||{}).best>=5},
 {id:'bass10',ic:'🔟',n:'Double-Digit Bass',d:'Catch a largemouth bass over 10 lb.',r:4000,c:()=>(S.dex.lmb||{}).best>=10},
 {id:'trout',ic:'🏔️',n:'Trout Slam',d:'Catch a rainbow, brown, brook and cutthroat trout.',r:3000,c:()=>['rainbow','brown','brook','cutthroat'].every(i=>S.dex[i]),p:()=>[['rainbow','brown','brook','cutthroat'].filter(i=>S.dex[i]).length,4]},
 {id:'musky',ic:'🦈',n:'10,000 Casts',d:'Catch a muskellunge.',r:5000,c:()=>!!S.dex.musky},
 {id:'inshore',ic:'🎯',n:'Inshore Slam',d:'Catch a redfish, spotted seatrout and snook in the same day.',r:20000,c:()=>S.daySp.redfish&&S.daySp.seatrout&&S.daySp.snook},
 {id:'grand',ic:'🏅',n:'Flats Grand Slam',d:'Catch a bonefish, permit and tarpon in the same day!',r:60000,c:()=>S.daySp.bonefish&&S.daySp.permit&&S.daySp.tarpon},
 {id:'grander',ic:'💎',n:'Grander',d:'Catch a blue marlin over 1,000 lb.',r:500000,c:()=>(S.dex.marlin||{}).best>=1000},
 {id:'fossil',ic:'🦕',n:'Living Fossil',d:'Catch the mythic coelacanth.',r:1000000,c:()=>!!S.dex.coela},
 {id:'record',ic:'🏆',n:'World Record!',d:'Beat a real all-tackle world record.',r:0,c:()=>Object.keys(S.records).length>0},
 {id:'shop',ic:'🪝',n:'Shop Owner',d:'Open your bait & tackle shop in the 🏢 Office.',r:200,c:()=>S.biz.shop>=1},
 {id:'fleet',ic:'🚤',n:'Charter Captain',d:'Own 5 charter boats.',r:50000,c:()=>S.biz.boats>=5,p:()=>[S.biz.boats,5]},
 {id:'job1',ic:'❗',n:'Helping Hand',d:'Finish a job for one of the island locals.',r:200,c:()=>((S.quests||{}).done||0)>=1},
 {id:'job10',ic:'📜',n:'Hired Gun',d:'Finish 10 jobs for the locals.',r:1500,c:()=>((S.quests||{}).done||0)>=10,p:()=>[((S.quests||{}).done||0),10]},
 {id:'job25',ic:'🌟',n:'Local Legend',d:'Finish 25 jobs for the locals.',r:6000,c:()=>((S.quests||{}).done||0)>=25,p:()=>[((S.quests||{}).done||0),25]},
 {id:'champ',ic:'🥇',n:'Tournament Champ',d:'Win a tournament.',r:1000,c:()=>S.tourWins>=1},
 {id:'allspots',ic:'🗺️',n:'World Traveler',d:'Unlock every island.',r:250000,c:()=>Object.keys(S.unlocked).length>=LOCS.length,p:()=>[Object.keys(S.unlocked).length,LOCS.length]},
 {id:'mil',ic:'💰',n:'Millionaire',d:'Earn $1,000,000 in total.',r:0,c:()=>S.earned>=1e6}
];
function checkAch(){for(const a of ACH){let ok=false;try{ok=!S.ach[a.id]&&a.c()}catch(e){}if(ok){S.ach[a.id]=1;addMoney(a.r);SFX.buy();notify('🎯 Goal complete: '+a.n+(a.r?' (+'+fmt(a.r)+')':''),'#7dffb0')}}}
UI_PANELS.goals={
 html(){const n=ACH.filter(a=>S.ach[a.id]).length;
  return uiHead(`🎯 Goals — ${n}/${ACH.length}`,`Caught ${S.catches} fish · Released ${S.releases} · Lost ${S.lost} · Islands ${Object.keys(S.unlocked).length}/${LOCS.length} · Trivia right ${S.quizRight}<div class="bar big"><i style="width:${n/ACH.length*100}%"></i></div>`)+
  `<div class="grid">${ACH.map(a=>{const done=S.ach[a.id];let pr='';if(!done&&a.p){try{const[c,m]=a.p();pr=`<div class="bar"><i style="width:${Math.min(100,c/m*100)}%"></i></div><small>${Math.min(c,m)}/${m}</small>`}catch(e){}}
   return`<div class="card ach ${done?'done':''}"><span class="ic">${done?a.ic:'🔒'}</span><div><b>${a.n}</b><div class="d">${a.d}${a.r?' Reward: <b class="money">'+fmt(a.r)+'</b>':''}</div>${pr}</div></div>`}).join('')}</div>
  <h3>⚙️ Game</h3><p class="sub">Your game saves automatically on this device. To move it to another device (or keep a backup), make a <b>save code</b> and load it there.</p><div class="btns"><button id="saveExp">💾 Make save code</button><button id="saveDl">⬇️ Download backup</button><button id="saveImp">📂 Load a save code</button></div><div id="saveBox" class="hidden"><textarea id="saveTxt" rows="4" spellcheck="false" style="width:100%;font:12px monospace;margin-top:8px"></textarea><div class="btns"><button id="saveCopy">📋 Copy</button><button id="saveLoad" class="gold">✅ Load this code</button></div><p class="sub" id="saveMsg"></p></div><p style="margin-top:12px"><button id="resetBtn" class="danger">Start over (erase save)</button></p>`},
 wire(){$('resetBtn').onclick=()=>{if(!confirm('Erase ALL progress and start over?'))return;S=fresh();save();location.reload()};uiWireSaveCode()}
};

/* ---------- 💾 save codes (move a game between devices) ---------- */
function uiSaveCode(){save();return'TLT1:'+btoa(unescape(encodeURIComponent(JSON.stringify(S))))}
function uiReadSaveCode(txt){const m=String(txt||'').replace(/\s+/g,'').match(/^TLT1:([A-Za-z0-9+/=]+)$/);if(!m)return null;
 try{const o=JSON.parse(decodeURIComponent(escape(atob(m[1]))));if(!o||typeof o!=='object'||Array.isArray(o)||typeof o.money!=='number'||!isFinite(o.money)||typeof o.dex!=='object'||!o.gear||typeof o.gear!=='object')return null;return o}catch(e){return null}}
function uiWireSaveCode(){const box=$('saveBox'),ta=$('saveTxt'),msg=$('saveMsg');if(!box)return;const say=t=>{msg.textContent=t};
 $('saveExp').onclick=()=>{box.classList.remove('hidden');ta.value=uiSaveCode();ta.focus();ta.select();say('This is your whole game as a code. Copy it somewhere safe, then use “Load a save code” on the other device.')};
 $('saveDl').onclick=()=>{const blob=new Blob([uiSaveCode()],{type:'text/plain'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='tight-lines-save-'+new Date().toISOString().slice(0,10)+'.txt';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);notify('⬇️ Backup downloaded','#c9ffe0')};
 $('saveImp').onclick=()=>{box.classList.remove('hidden');ta.value='';ta.focus();say('Paste a save code (it starts with TLT1:) and press “Load this code”.')};
 $('saveCopy').onclick=()=>{ta.select();const done=()=>say('📋 Copied!');try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(done,()=>{document.execCommand('copy');done()});else{document.execCommand('copy');done()}}catch(e){say('Select the code and copy it yourself.')}};
 $('saveLoad').onclick=()=>{const o=uiReadSaveCode(ta.value);if(!o){SFX.lose();say('❌ That doesn’t look like a save code. Copy the whole thing, starting with TLT1:');return}
  if(!confirm('Load this save? Your game on this device will be replaced.'))return;S=Object.assign(fresh(),o);save();location.reload()};
}

/* ---------- 🧰 Tackle box: swap your own rods, reels and lines right at the fishing spot ---------- */
function uiTackleRow(g,cat,stat){const eq=S.gear[cat]===g.id;
 return`<div class="tbRow ${eq?'eq':''}"><div><b>${esc(g.name)}</b><br><small>${stat}</small></div>${eq?'<span class="pill r2">✔ On</span>':`<button data-tb="${cat}:${g.id}">Use</button>`}</div>`}
UI_PANELS.tackle={wide:false,
 html(){const own=a=>a.filter(g=>S.owned[g.id]),l=gear('line'),lt=l.test<=30;
  const sec=(t,list,cat,st)=>`<h3 class="tbH">${t}</h3>${own(list).map(g=>uiTackleRow(g,cat,st(g))).join('')}`;
  return uiHead('🧰 Tackle box',`Your reel holds <b>${lineCap()} yd</b> of this line.`)+
   `<p class="sub">${lt?'🎖️ Your line is light tackle (30 lb or less): land a fish over twice its rating for a bonus!':'💪 Heavy line: built for big game. Switch to 30 lb or lighter to try for the 🎖️ light-tackle bonus.'} More gear is at the 🛒 Tackle Shop.</p>`+
   sec('🎣 Rods',RODS,'rod',g=>`Hook-set ${g.win} ms · Power ×${g.pow}`)+
   sec('🌀 Reels',REELS,'reel',g=>`Max drag ${g.drag} lb · ${g.spd} yd/s`)+
   sec('🧵 Line',LINES,'line',g=>`${g.test} lb ${g.type==='braid'?'braid':g.type==='fluoro'?'fluoro':'mono'}`)},
 wire(el){el.querySelectorAll('[data-tb]').forEach(b=>b.onclick=()=>{const[cat,id]=b.dataset.tb.split(':');if(!S.owned[id])return;S.gear[cat]=id;SFX.click();uiLureSel();openPanel('tackle',true)})}};
/* ---------- first-run intro: 3 short cards (the full guide stays under ❓) ---------- */
let uiIntroStep=0;
UI_PANELS.intro={wide:false,backdrop:false,
 html(){const touch=typeof isTouch!=='undefined'&&isTouch,k=s=>'<span class="kbd">'+s+'</span>';
  const cards=[
   ['🚶','Walk around the island',touch?'Tap where you want to go, or drag the <b>joystick</b> in the bottom-left corner.':'Walk with '+k('W')+k('A')+k('S')+k('D')+' or the arrow keys — or click where you want to go.'],
   ['🎣','Find a fishing spot','Follow the green <b>🎣 arrow</b> to a fishing spot, then '+(touch?'tap the big <b>Fish</b> button':'press '+k('E'))+'.'],
   ['🐟','Cast, hook, reel!',(touch?'<b>Hold</b> the button':'<b>Hold</b> '+k('Space'))+' and let go to cast. When the bobber goes <b>all the way under</b>, press fast to set the hook — then <b>keep holding</b> to reel. Let go when the fish jumps!']];
  const i=Math.min(uiIntroStep,cards.length-1),c=cards[i];
  return'<div class="intro" style="text-align:center"><div style="font-size:64px;line-height:1.1">'+c[0]+'</div><h2>'+c[1]+'</h2><p style="font-size:17px">'+c[2]+'</p>'+
   '<p class="sub">'+cards.map((_,j)=>j===i?'●':'○').join(' ')+'</p><div class="btns" style="justify-content:center">'+
   (i<cards.length-1?'<button class="buy big" id="introNext">Next ➜</button>':'<button class="buy big" id="introGo">Let’s fish! 🎣</button>')+
   '</div><p class="sub" style="margin-top:10px">Sell your catch at the 🐟 Market, upgrade gear at the 🛒 Shop. The full guide is under ❓ at the top.</p></div>'},
 wire(){const n=$('introNext'),g=$('introGo');if(n)n.onclick=()=>{uiIntroStep++;SFX.click();openPanel('intro')};if(g)g.onclick=()=>closeModal()},
 onClose(){S.seenHelp=true} // (re-opening for the next card also lands here, so the step is not reset here)
};

/* ---------- ✨ What's new ---------- */
UI_PANELS.news={wide:false,
 html(){return'<div class="news"><h2>✨ What’s new</h2><p class="sub">You’re playing <b>v'+GAME_VERSION+'</b>.</p>'+
  CHANGELOG.map(([v,items],i)=>'<h3>v'+v+(i===0?' — newest':'')+'</h3><ul>'+items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>').join('')+
  '<div class="btns"><button class="buy big" id="mClose">Back to fishing 🎣</button></div></div>'},
 wire(){$('mClose').onclick=closeModal}
};

/* ---------- ❓ Help ---------- */
UI_PANELS.help={wide:false,
 html(){const k=s=>`<span class="kbd">${s}</span>`;return`<h2>🎣 How to play Tight Lines Tycoon</h2>
 <p>You’re a young fishing pro with a big dream: catch every fish in the 📘 Fishdex and build a fishing empire!</p>
 <h3>🚶 Explore the island</h3><ul>
 <li><b>Walk</b> with ${k('W')}${k('A')}${k('S')}${k('D')} or the ${k('←')}${k('↑')}${k('↓')}${k('→')} arrow keys${typeof isTouch!=='undefined'&&isTouch?' — or drag the <b>joystick</b> in the bottom-left corner':''}.</li>
 <li>Walk up to something and press ${k('E')} (or ${k('Enter')} / ${k('Space')}), or tap the big button that pops up.</li>
 <li>Every island has: 🎣 <b>fishing spots</b>, a 🐟 <b>Fish Market</b>, a 🛒 <b>Tackle Shop</b>, a ⛵ <b>Boat Dock</b>, a ❓ <b>Trivia Hut</b> and a 🏆 <b>Tournament Board</b>. Your home island, 🌾 Farm Pond, also has your 🏢 <b>Office</b> and 🐠 <b>Aquarium</b>.</li></ul>
 <h3>🎣 Fishing</h3><ol>
 <li><b>Cast:</b> hold the button (or ${k('Space')}), let go at the power you want. Farther = deeper water.</li>
 <li><b>Wait:</b> the bobber twitches on nibbles — ignore those! When it goes <b>all the way under</b> and you see <b>!</b>, tap fast to set the hook.</li>
 <li><b>Fight:</b> hold to reel. Watch the <b>tension bar</b>: the yellow mark is your <b>drag</b> (${k('↑')}${k('↓')} changes it). If tension hits the end, your line <b>snaps</b>.</li>
 <li><b>Jumps:</b> stop reeling when the fish jumps. <b>Slack:</b> keep reeling when it swims toward you.</li>
 <li><b>Line out:</b> if a fish takes all your line you get <b>spooled</b>. Bigger reels and braid hold more.</li>
 <li>🎖️ <b>Light tackle:</b> land a fish more than twice as heavy as your line is rated for (like a 13 lb bass on 6 lb line) on light line (30 lb test or less) for a bonus! Real anglers chase “line-class” records the same way.</li>
 <li>🧰 <b>Tackle box:</b> tap <b>🧰 Tackle</b> on the fishing bar to switch between the rods, reels and lines you own, without walking back to the shop. Light line for the bonus, heavy line for marlin!</li>
 <li>Press ${k('Esc')} or 🚶 <b>Leave spot</b> to walk away.</li></ol>
 <h3>🧊 Cooler → 💰 Market</h3><ul>
 <li>After a catch choose <b>🧊 Keep in cooler</b>, <b>🌊 Release</b> (earns ⭐ reputation) or <b>🐠 Aquarium</b> (earns money every second — open it to watch your fish swim, and tap one for a fun fact).</li>
 <li>Carry your cooler to the <b>🐟 Fish Market</b> and sell your fish. When the 🧊 chip turns red your cooler is full — buy a bigger one at the 🛒 Tackle Shop!</li></ul>
 <h3>🌟 Grow your empire</h3><ul>
 <li>❓ <b>Trivia Hut:</b> answer fishing questions to earn cash and 🍀 <b>Lucky</b> time — rare fish bite twice as often!</li>
 <li>❗ <b>Jobs:</b> locals with a <b>!</b> over their head have a job for you. Catch what they ask for, then go back when the mark turns into a <b>?</b> to get paid. Your jobs show in the 📜 chip at the top.</li>
 <li>🐦 <b>Feeding frenzy:</b> when birds start diving over a spot (look for the orange tag), hurry there — bites come twice as fast for about 2 minutes!</li>
 <li>🐾 <b>Pets:</b> adopt a dog or cat, or befriend a wild river otter or brown pelican, at the 🛒 Tackle Shop. Your buddy follows you everywhere and helps out. Tap it (or press <b>P</b>) for a trick!</li>
 <li>📅 <b>Daily challenges:</b> 3 new ones every day (tap 📅 at the top). Finish all 3 for a bonus and keep your 🔥 streak going!</li>
 <li>🌐 <b>Play online:</b> tap 🌐 and host a room, then ➕ invite each friend: send them the invite code, they send back an answer code, and you paste it in. Friends on your island walk around with you. Start a 5-minute room tournament, send gifts, and use the friendly chat buttons (there’s no typing chat).</li>
 <li>🏆 <b>Trophy Room:</b> in your 🏢 Office — a wall with your biggest fish of each kind, and how close you are to the world record.</li>
 <li>⛵ <b>Boat Dock:</b> unlock new islands with money and ⭐ reputation and sail to them.</li>
 <li>🏢 <b>Office:</b> open a bait shop, hire charter boats and upgrade your market stall for income.</li>
 <li>🏆 <b>Tournaments:</b> 3 minutes to catch the heaviest bag. Beat the other anglers for big prizes!</li>
 <li>Check the 📘 Fishdex for each fish’s favorite bait, best time of day and best spot.</li></ul>
 <p class="sub">👤 <b>Account:</b> log in (a username and password — no email) and your game saves online, so you can play it on any computer or phone.</p>
 <p class="sub">Top bar: 📘 Fishdex · 🎯 Goals · ⏩ wait one hour · 📅 daily challenges · 🔊 sound · 🎵 music · ⛶ full screen · ❓ this help. Your game saves automatically.</p>
 <p class="sub">Tight Lines Tycoon <b>v${GAME_VERSION}</b> — the number goes up every time the game gets an update. <a href="#" id="helpNews">See what’s new ✨</a></p>
 <div class="btns"><button class="buy big" id="mClose">Let’s fish! 🎣</button></div>`},
 wire(){$('mClose').onclick=closeModal;const n=$('helpNews');if(n)n.onclick=e=>{e.preventDefault();SFX.click();openPanel('news')}},
 onClose(){S.seenHelp=true}
};
function showHelp(){openPanel('help')}

/* ================= HUD ================= */
// write text only when it changed: an unchanged write still replaces the text node and makes the browser restyle/relayout the HUD
function uiTxt(el,t){if(el&&el.textContent!==t)el.textContent=t}
function updTop(){
 uiTxt($('sMoney'),fmt(S.money));uiTxt($('sRep'),'⭐ '+uiNum(S.rep));
 const n=S.cooler.length,cap=coolerCap();const cc=$('sCooler');uiTxt(cc,'🧊 '+n+'/'+cap);cc.classList.toggle('full',n>=cap);
 const lk=$('sLucky');lk.classList.toggle('hidden',!(S.lucky>0));if(S.lucky>0)uiTxt(lk,'🍀 '+uiMMSS(S.lucky));
 const tc=$('sTour');tc.classList.toggle('hidden',!S.tour);if(S.tour){const T=S.tour;const pl=uiTourPlace();uiTxt(tc,`🏆 ${uiMMSS((T.end-Date.now())/1000)} · ${pl?['🥇','🥈','🥉'][pl.place-1]||'#'+pl.place:''} ${T.bag.length}/${T.n}${T.loc!==S.loc?' · go to '+LOC[T.loc].icon:''}`);tc.classList.toggle('hurry',T.end-Date.now()<30000)}
 uiTxt($('sIncome'),'+'+uiRate(income())+'/s');uiTxt($('sClock'),clockTxt());
 const wx=WX[S.weather]||WX.sun,td=tide();uiTxt($('sWeather'),wx.ic+' '+wx.n+(td?' · '+td.chip:''));{const ti=td?'Tide: '+td.n+(td.good?' — fish bite faster':' — slower bite'):'Weather';if($('sWeather').title!==ti)$('sWeather').title=ti}
 uiTxt($('btnSound'),S.sound?'🔊':'🔇');
 uiLive();
}
/* live-update money labels, affordable buttons and tournament status inside an open panel */
function uiLive(){if(!uiPanel)return;const box=$('mbox');
 const m=fmt(S.money);box.querySelectorAll('[data-live=money]').forEach(e=>uiTxt(e,m));
 box.querySelectorAll('[data-live=tour]').forEach(e=>uiTxt(e,uiTourStatus()));
 box.querySelectorAll('button[data-cost]').forEach(b=>{const off=S.money<+b.dataset.cost||S.rep<+(b.dataset.rep||0);if(b.disabled!==off)b.disabled=off});
}
function uiTick(dt,t){if(uiPanel==='aquarium')drawAq(t,dt)}

/* fullscreen (real browser fullscreen, with webkit fallbacks) */
const uiFsEl=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
function uiFsOk(){const d=document.documentElement;return!!((document.fullscreenEnabled||document.webkitFullscreenEnabled)&&(d.requestFullscreen||d.webkitRequestFullscreen))}
function uiToggleFull(){const d=document.documentElement;try{
 if(uiFsEl()){const r=(document.exitFullscreen||document.webkitExitFullscreen).call(document);if(r&&r.catch)r.catch(()=>{})}
 else{const r=(d.requestFullscreen||d.webkitRequestFullscreen).call(d);if(r&&r.catch)r.catch(()=>notify('Your browser blocked full screen','#ffd27d'))}}catch(e){}}
const UI_FS_SVG='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="fsIn" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="fsOut" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
function uiFsUpd(){const b=$('btnFull'),on=!!uiFsEl();b.classList.toggle('on',on);b.title=on?'Exit full screen':'Full screen';b.dataset.label=on?'Exit full screen':'Full screen'}

/* narrow screens: the menu buttons fold into a ☰ drop-down */
function uiMenu(open){const h=$('hud');if(h)h.classList.toggle('menuOpen',open===undefined?!h.classList.contains('menuOpen'):open)}

function uiBoot(){
 // defaults for fields older saves may lack
 if(!Array.isArray(S.cooler))S.cooler=[];if(!S.outfits)S.outfits={flannel:1};if(S.lucky===undefined)S.lucky=0;if(S.quizRight===undefined)S.quizRight=0;
 uiModalDom();
 // HUD menu
 const labels={btnDex:'Fishdex',btnGoals:'Goals',btnSkip:'Wait 1 hour',btnSound:'Sound',btnFull:'Full screen',btnHelp:'How to play'};
 for(const id in labels)if($(id))$(id).dataset.label=labels[id];
 const menu=document.querySelector('#hud .menu');
 if(menu&&!$('btnMenu')){const m=document.createElement('button');m.id='btnMenu';m.title='Menu';m.setAttribute('aria-label','Menu');m.textContent='☰';menu.parentNode.insertBefore(m,menu);m.onclick=e=>{e.stopPropagation();uiMenu()}}
 if(menu)menu.addEventListener('click',()=>uiMenu(false));
 // a tap outside the open ☰ menu only closes it (capture phase, so the tap never reaches the game)
 document.addEventListener('pointerdown',e=>{if(e.target.closest('#hud'))return;if($('hud').classList.contains('menuOpen')){uiMenu(false);e.stopPropagation();e.preventDefault()}},true);
 // don't leave keyboard focus on HUD buttons (Enter would press them again)
 $('hud').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setTimeout(()=>b.blur(),0)});
 $('btnDex').onclick=()=>openPanel('dex');
 $('btnGoals').onclick=()=>openPanel('goals');
 $('btnHelp').onclick=showHelp;
 $('btnSkip').onclick=()=>{if(uiFishOn()){notify('Not now — you have a fish on! 🎣','#ffb3b3');return}advance(60);notify('⏩ One hour later… '+clockTxt().split('· ')[1],'#cfe6f5');updTop()};
 $('btnSound').onclick=()=>{S.sound=!S.sound;updTop();if(S.sound)SFX.click()};
 if(uiFsOk()){$('btnFull').innerHTML=UI_FS_SVG;$('btnFull').onclick=uiToggleFull;document.addEventListener('fullscreenchange',uiFsUpd);document.addEventListener('webkitfullscreenchange',uiFsUpd);uiFsUpd()}else $('btnFull').classList.add('hidden');
 // HUD chips
 $('sCooler').onclick=()=>{const fish=S.cooler.filter(f=>SP[f.id]);const v=fish.reduce((a,f)=>a+fishValue(SP[f.id],f.w),0);
  notify(fish.length?`🧊 ${fish.length}/${coolerCap()} fish worth about ${fmt(v)} — sell them at the 🐟 Fish Market`:'🧊 Your cooler is empty — go catch something!','#9fe7ff')};
 $('sLucky').onclick=()=>notify('🍀 Lucky for '+uiMMSS(S.lucky)+' — rare fish bite twice as often!','#7dffb0');
 $('sTour').onclick=()=>{if(S.tour)notify(`🏆 ${S.tour.name}: ${uiTourStatus()}`,'#ffd84a')};
 $('sIncome').onclick=()=>notify(`🏢 Your business earns ${uiRate(income())} every second`,'#7dffb0');
 ['sMoney','sRep','sCooler','sLucky','sTour','sIncome'].forEach(id=>$(id)&&$(id).classList.add('tap'));
 // modal: backdrop click + Esc (captured first so the fishing view doesn't also treat Esc as "leave spot")
 let downOnBackdrop=false;
 $('modal').addEventListener('pointerdown',e=>{downOnBackdrop=e.target===$('modal')});
 $('modal').addEventListener('click',e=>{if(e.target===$('modal')&&downOnBackdrop&&uiOpts.closable&&uiOpts.backdrop!==false)closeModal();downOnBackdrop=false});
 addEventListener('keydown',e=>{if(e.key!=='Escape'&&e.code!=='Escape')return;
  if($('hud').classList.contains('menuOpen')){uiMenu(false);e.preventDefault();e.stopPropagation();return}
  if(uiIsOpen()){e.preventDefault();e.stopPropagation();if(uiOpts.closable)closeModal()}},true);
 setInterval(checkAch,3000);setTimeout(checkAch,1500);
 updTop();
 // first run → help; returning player → "welcome back" offline earnings
 {const g=$('gVer'),b=g&&g.parentNode;if(g){g.textContent='v'+GAME_VERSION;b.title='Version '+GAME_VERSION+' — tap to see what’s new';b.onclick=()=>{if(typeof SFX!=='undefined')SFX.click();openPanel('news')}}}
 const oldVer=S.ver;S.ver=GAME_VERSION;
 if(!S.seenHelp){openPanel('intro');S.last=Date.now()}
 else{uiAwayPay();if(oldVer!==GAME_VERSION)setTimeout(()=>notify('✨ Game updated to v'+GAME_VERSION+'! Tap v'+GAME_VERSION+' at the top to see what’s new.','#9fe7ff'),1800)}
}
/* pay business income for time away (closed tab or hidden tab), half speed, up to 4 hours */
function uiAwayPay(){
 const away=Math.min(Date.now()-(S.last||Date.now()),4*3600*1000)/1000;const earn=income()*away*.5;S.last=Date.now();
 if(earn>=1&&away>=60){addMoney(earn);updTop();const h=Math.floor(away/3600),m=Math.floor(away%3600/60);
  uiWhenFree(()=>{openModal(`<h2>👋 Welcome back!</h2><p>You were away for <b>${h?h+' h ':''}${m} min</b>. Your fishing business kept running at half speed and earned:</p><p class="bigMoney">+${fmt(earn)}</p><div class="btns"><button class="buy big" id="mClose">Let’s fish! 🎣</button></div>`);
  $('mClose').onclick=closeModal;SFX.buy()})}
}
