"use strict";
/* =====================================================================
   Tight Lines Tycoon — 🏆 Trophy Room (owner: trophy.js)
   Global Trophy:
     Trophy.officeBtn()  markup for the "🏆 Trophy Room" button in the 🏢 Office
                         panel (one hook line in ui.js). Any element with
                         [data-trophy-open] opens the room (delegated click here).
     Trophy.open()       open the trophy wall panel (UI_PANELS.trophy)
     Trophy.scan()       compare S.dex bests with the last look (runs every 1 s)
   A wooden wall with one mounted plaque per species you have caught, showing
   your personal best (S.dex[id].best), its grade, and how close it is to the
   real all-tackle world record (species rec in data.js). Species you haven't
   caught on unlocked islands hang as dark "???" silhouettes.
   Save data: S.trophy = {pbAt:{speciesId: time of last personal best (ms)}}
   (added here with a safe default, so old saves load fine). Plaques with a
   personal best in the last 10 minutes wear a ✨ NEW ribbon.
   Fish art comes from ui.js uiFishCv() (fishing.js drawFish), painted once
   each time the panel opens. All styles live here (no shared css changes).
   ===================================================================== */
const Trophy=(()=>{
 const NEW_MS=10*60*1000;
 let seenS=null,seen={};   // the S object we last looked at + its dex bests at that time
 let wood=null;            // cached plaque wood texture (data URL), made once

 function ensure(){if(typeof S==='undefined'||!S)return null;
  if(!S.trophy||typeof S.trophy!=='object')S.trophy={pbAt:{}};
  if(!S.trophy.pbAt||typeof S.trophy.pbAt!=='object')S.trophy.pbAt={};
  return S.trophy}

 /* ---------- personal-best watcher: diff S.dex bests every second ---------- */
 function scan(){const t=ensure();if(!t||!S.dex)return;
  if(seenS!==S){seenS=S;seen={};for(const id in S.dex)seen[id]=+S.dex[id].best||0;return} // new game / loaded save: just remember
  for(const id in S.dex){const b=+S.dex[id].best||0;if(b>(seen[id]||0)){t.pbAt[id]=Date.now();seen[id]=b}}
 }
 const isNew=id=>{const t=ensure(),at=t&&t.pbAt[id];return!!at&&Date.now()-at<NEW_MS};

 /* ---------- original wood-grain texture for the plaques (canvas, drawn once) ---------- */
 function woodTex(){if(wood)return wood;try{
  const c=document.createElement('canvas');c.width=240;c.height=160;const x=c.getContext('2d');let s=1234567;
  const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const g=x.createLinearGradient(0,0,0,160);g.addColorStop(0,'#9a6332');g.addColorStop(.5,'#8a5428');g.addColorStop(1,'#7a4920');x.fillStyle=g;x.fillRect(0,0,240,160);
  for(let i=0;i<46;i++){const y0=r()*170-5,a=.05+r()*.14,amp=1+r()*3.5,f=.01+r()*.03,ph=r()*6;
   x.strokeStyle=r()<.5?`rgba(60,30,10,${a})`:`rgba(205,150,90,${a*.8})`;x.lineWidth=.6+r()*1.6;x.beginPath();
   for(let px=-4;px<=244;px+=6){const y=y0+Math.sin(px*f+ph)*amp;px<0?x.moveTo(px,y):x.lineTo(px,y)}x.stroke()}
  for(let k=0;k<2;k++){const kx=30+r()*180,ky=25+r()*110;// knots
   for(let j=5;j>0;j--){x.strokeStyle=`rgba(70,35,12,${.12+j*.03})`;x.lineWidth=1;x.beginPath();x.ellipse(kx,ky,j*3.2,j*1.4,0,0,7);x.stroke()}}
  wood=c.toDataURL('image/png')}catch(e){wood=''}return wood}

 /* ---------- styles (kept here so no shared css file has to change) ---------- */
 function css(){if(document.getElementById('trophyCss'))return;const st=document.createElement('style');st.id='trophyCss';st.textContent=`
.tpOpen{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:0 0 12px;min-height:48px;font-size:17px;color:#3b2306;
 background:linear-gradient(#f7dc8c,#d9a845 55%,#b8862e);border:2px solid #7a5418;box-shadow:inset 0 1px 0 #fff6,0 3px 8px #0005}
.tpOpen small{font-weight:700;color:#5a3a0c;font-size:13px}
.tpHead{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:6px}
.tpHead button{min-height:40px;padding:7px 12px}
.tpWall{border-radius:14px;padding:12px 12px 16px;border:3px solid #24140a;box-shadow:inset 0 0 30px #000a;
 background:linear-gradient(rgba(0,0,0,.18),rgba(0,0,0,0) 30%,rgba(0,0,0,.25)),repeating-linear-gradient(90deg,#4a2c17 0 56px,#3d2312 56px 58px,#45291a 58px 118px,#2e190c 118px 120px)}
.tpWall h3.tpIsl{margin:14px 2px 8px;color:#ffe7b0;text-shadow:0 2px 3px #000a;font-size:17px}
.tpWall h3.tpIsl:first-child{margin-top:2px}
.tpWall h3.tpIsl small{color:#e8c98e}
.tpGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:14px 12px}
.tpPlq{--fr:#5a3416;position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 8px 9px;border-radius:14px 14px 12px 12px;
 background:#8a5428 var(--wood) center/240px 160px;border:3px solid var(--fr);box-shadow:inset 0 0 0 2px rgba(255,220,160,.25),inset 0 -6px 12px rgba(0,0,0,.35),0 6px 10px rgba(0,0,0,.55);color:#2b1806}
.tpPlq::before{content:'';position:absolute;top:-9px;left:50%;width:18px;height:9px;margin-left:-9px;border:3px solid #b9913d;border-bottom:0;border-radius:9px 9px 0 0}
.tpPlq.r3{--fr:#3a6b8c}.tpPlq.r4{--fr:#7a4fa8}.tpPlq.r5,.tpPlq.r6{--fr:#d9a92e;box-shadow:inset 0 0 0 2px rgba(255,230,150,.5),inset 0 -6px 12px rgba(0,0,0,.35),0 0 12px rgba(255,200,60,.45),0 6px 10px rgba(0,0,0,.55)}
.tpPlq canvas{width:100%!important;height:auto!important;max-width:220px;filter:drop-shadow(2px 4px 2px rgba(0,0,0,.55))}
.tpBrass{position:relative;width:100%;text-align:center;padding:5px 14px 6px;border-radius:6px;line-height:1.25;
 background:linear-gradient(#fbe7a4,#d8ab4a 45%,#f0cf73 60%,#b0822c);border:1px solid #6f4d14;box-shadow:inset 0 1px 0 #fff8,0 2px 3px #0006}
.tpBrass::before,.tpBrass::after{content:'';position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3c4,#8a6420 70%)}
.tpBrass::before{left:5px}.tpBrass::after{right:5px}
.tpBrass b{display:block;font-size:14px;color:#2b1806;overflow-wrap:anywhere}
.tpBrass .tpW{display:block;font-size:13.5px;font-weight:800;color:#4a2c08;white-space:nowrap}
.tpGr{display:inline-block;margin-top:2px;padding:0 7px;border-radius:999px;font-size:11.5px;font-weight:800;background:#2b1806;white-space:nowrap}
.tpRec{width:100%;font-size:11.5px;font-weight:700;color:#fff3dc;text-shadow:0 1px 2px #000c;text-align:center}
.tpBar{height:8px;margin:0 2px 3px;border-radius:5px;background:rgba(0,0,0,.45);overflow:hidden;box-shadow:inset 0 1px 2px #000a}
.tpBar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#4cd187,#ffd34a)}
.tpBar.wr i{background:linear-gradient(90deg,#ffd34a,#fff3b0,#ffb22e)}
.tpRib{position:absolute;z-index:1;top:6px;left:-6px;padding:2px 9px 2px 8px;font-size:12px;font-weight:800;color:#fff;background:#e0336b;border-radius:3px 8px 8px 3px;box-shadow:0 2px 4px #0007}
.tpWR{position:absolute;top:4px;right:6px;font-size:20px;filter:drop-shadow(0 1px 2px #000a)}
.tpPB{font-size:12px;font-weight:800;color:#ffe680;text-shadow:0 1px 2px #000}
.tpPlq.isNew{animation:tpGlow 1.6s ease-in-out infinite alternate}
@keyframes tpGlow{from{box-shadow:inset 0 0 0 2px rgba(255,220,160,.25),0 6px 10px rgba(0,0,0,.55)}to{box-shadow:inset 0 0 0 2px rgba(255,240,180,.6),0 0 16px rgba(255,120,180,.75)}}
.tpPlq.unk{background:#3a2414;filter:saturate(.6)}
.tpPlq.unk canvas{opacity:.7;filter:none}
.tpPlq.unk .tpBrass{background:linear-gradient(#8f8366,#6d6249);border-color:#433b29;box-shadow:none}
.tpPlq.unk .tpBrass b,.tpPlq.unk .tpBrass .tpW{color:#2a2417}
.tpLock{margin:14px 2px 0;color:#e8c98e;font-weight:700;text-align:center}
.tpEmpty{color:#ffe7b0;text-align:center;padding:8px 6px 14px;font-weight:700}
@media (prefers-reduced-motion:reduce){.tpPlq.isNew{animation:none}}
@media (max-width:600px){
 .tpWall{padding:10px 8px 12px;margin:0 -4px}
 .tpGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 8px}
 .tpPlq{padding:9px 6px 8px}
 .tpBrass{padding:4px 12px 5px}.tpBrass b{font-size:13px}
}`;document.head.appendChild(st)}

 /* ---------- panel ---------- */
 const recOk=s=>s.rec>0&&s.rec<9000; // coelacanth has no game-fish record
 function plaque(s){const d=S.dex[s.id];
  if(!d||!(d.best>0))return`<div class="tpPlq unk" aria-label="Not caught yet">${uiFishCv(s.id,150,70,true)}<div class="tpBrass"><b>???</b><span class="tpW">Not caught yet</span></div><div class="tpRec">${RARITY[s.r]||''}</div></div>`;
  const w=d.best,gr=typeof grade==='function'?grade(s,w):null,nw=isNew(s.id),wr=!!(S.records&&S.records[s.id]);
  const pct=recOk(s)?w/s.rec*100:null;
  const recTxt=pct===null?'No world record — not a game fish!':wr||pct>=100?'🏆 Beat the world record!':(pct<1?'<1':Math.floor(pct))+'% of world record';
  return`<div class="tpPlq r${s.r}${nw?' isNew':''}" title="${esc(s.n)} — best ${esc(lbOz(w))}${recOk(s)?' · world record '+esc(s.recT):''}">
  ${nw?'<span class="tpRib">✨ NEW</span>':''}${wr?'<span class="tpWR" title="World record!">🏆</span>':''}
  ${uiFishCv(s.id,150,70)}
  <div class="tpBrass"><b>${esc(s.n)}</b><span class="tpW">${lbOz(w)}</span>${gr?`<span class="tpGr ${gr[1]}">${esc(gr[0])}</span>`:''}</div>
  <div class="tpRec">${pct!==null?`<div class="tpBar${pct>=100?' wr':''}" role="img" aria-label="${Math.floor(pct)} percent of the world record"><i style="width:${Math.min(100,Math.max(2,pct)).toFixed(1)}%"></i></div>`:''}${recTxt}${pct!==null&&pct<100?`<br><span style="opacity:.8">record: ${esc(s.recT?s.recT.split(' — ')[0]:lbOz(s.rec))}</span>`:''}</div>
  ${nw?'<span class="tpPB">New personal best!</span>':''}</div>`}

 function html(){scan();
  const caught=SPECIES.filter(s=>S.dex[s.id]&&S.dex[s.id].best>0);
  let best=null;for(const s of caught){if(!recOk(s))continue;const p=S.dex[s.id].best/s.rec;if(!best||p>best.p)best={s,p}}
  const nNew=caught.filter(s=>isNew(s.id)).length;
  const sub=`<b>${caught.length}</b> of ${SPECIES.length} species mounted${best?best.p>=1?` · 🏆 your <b>${esc(best.s.n)}</b> beat the world record!`:` · closest to a world record: <b>${esc(best.s.n)}</b> (${Math.floor(best.p*100)}%)`:''}${nNew?` · <b style="color:#ff8ab4">✨ ${nNew} new</b>`:''}`;
  const head=uiHead('🏆 Trophy Room',sub,`<div class="tpHead"><button data-tp-back>← Back to Office</button></div>`);
  const isl=LOCS.filter(l=>S.unlocked[l.id]||SPECIES.some(s=>s.loc===l.id&&S.dex[s.id]));
  const byR=(a,b)=>b.r-a.r||S.dex[b.id].best-S.dex[a.id].best;
  const groups=isl.map(l=>{const sp=SPECIES.filter(s=>s.loc===l.id);const got=sp.filter(s=>S.dex[s.id]&&S.dex[s.id].best>0).sort(byR);
   const not=sp.filter(s=>!got.includes(s)).sort((a,b)=>a.r-b.r);
   return`<h3 class="tpIsl">${l.icon} ${esc(l.name)} <small>${got.length}/${sp.length} mounted</small></h3><div class="tpGrid">${got.concat(not).map(plaque).join('')}</div>`}).join('');
  const locked=LOCS.length-isl.length;
  return head+`<div class="tpWall" style="--wood:url(${woodTex()})">${caught.length?'':'<div class="tpEmpty">Your wall is empty! Catch a fish and its plaque goes up here. 🎣</div>'}${groups}${locked?`<div class="tpLock">🔒 ${locked} more island${locked===1?'':'s'} to unlock — more trophies to hunt!</div>`:''}</div>`}

 function wire(el){const b=el.querySelector('[data-tp-back]');if(b)b.onclick=()=>{if(typeof SFX!=='undefined')try{SFX.click()}catch(e){}openPanel('office')}}

 function officeBtn(){ensure();const n=SPECIES.filter(s=>S.dex[s.id]&&S.dex[s.id].best>0).length;
  return`<button class="tpOpen" data-trophy-open>🏆 Trophy Room <small>${n} plaque${n===1?'':'s'}</small></button>`}
 function open(){css();openPanel('trophy')}

 /* ---------- boot ---------- */
 css();ensure();scan();
 if(typeof UI_PANELS!=='undefined')UI_PANELS.trophy={html,wire};
 setInterval(()=>{try{scan()}catch(e){}},1000);
 document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-trophy-open]');if(!b)return;
  if(typeof SFX!=='undefined')try{SFX.click()}catch(er){}open()});
 return{officeBtn,open,scan,isNew,NEW_MS};
})();
