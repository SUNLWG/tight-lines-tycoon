"use strict";
/* ================= app modes & main loop =================
 APP.mode: 'world' (walking around the island) or 'fish' (full-screen fishing at a spot). */
const APP={mode:'world'};
const modalEl=$('modal');let bgSkip=0;
let lastT=performance.now(),tacc=0,isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0;
function enterFishing(spotId){
 if(APP.mode==='fish')return;
 F.spot=SPOT[spotId]||null;fishKeysDown.clear();F.st='idle';F.fight=null;F.reeling=false;
 APP.mode='fish';document.body.classList.add('fishing');$('fishView').classList.remove('hidden');
 resetDecor();fishResize();renderLureSel();setAct();
 msg((F.spot?F.spot.ic+' '+F.spot.name:LOC[S.loc].name),'#fff',2.2);
}
function exitFishing(){
 if(F.st==='fight'){msg('You can’t leave — you have a fish on!','#ffb3b3');return false}
 F.st='idle';F.fight=null;F.reeling=false;APP.mode='world';
 document.body.classList.remove('fishing');$('fishView').classList.add('hidden');
 return true;
}
/* frame-time watcher: when more than half of the frames in a 3-second window take over 40 ms (under 25 fps: a slow Chromebook,
 tablet or phone), switch on low-power mode for the rest of this visit (dprCap() in core.js, body.lowfx in style.css).
 Fast devices never change; 30 fps power-saving screens (~33 ms frames) don't count as slow. */
const PERF={warm:4,n:0,slow:0,ms:0};
function perfWatch(ms){
 if(LOWFX||document.hidden||ms>1500)return;          // ignore tab switches
 if(PERF.warm>0){PERF.warm-=ms/1000;return}           // let the game finish starting up
 PERF.n++;PERF.ms+=ms;if(ms>40)PERF.slow++;
 if(PERF.ms<3000)return;
 if(PERF.slow*2>PERF.n){LOWFX=true;document.body.classList.add('lowfx');dispatchEvent(new Event('resize'))}
 PERF.n=PERF.slow=PERF.ms=0;
}
function loop(now){
 perfWatch(now-lastT);
 const dt=Math.min(.05,(now-lastT)/1000);lastT=now;const t=now/1000;
 advance(dt*2);
 addMoney(income()*dt);
 if(S.lucky>0)S.lucky=Math.max(0,S.lucky-dt);
 if(S.tour&&Date.now()>=S.tour.end)tourEnd();
 // while a pop-up's dark backdrop covers the view, repaint the view behind it at ~15 fps (it only shows dimmed at the edges)
 const bg=modalEl.classList.contains('hidden')||(++bgSkip&3)===0;
 if(APP.mode==='fish'){fishUpdate(dt);if(bg)draw(t)}
 else{World.update(dt);if(bg)World.draw(t)}
 uiTick(dt,t);
 if(typeof Quests!=='undefined')Quests.update(dt);
 if(typeof Ambience!=='undefined')Ambience.update(dt);
 tacc+=dt;if(tacc>.25){tacc=0;updTop();if(APP.mode==='fish')setAct()}
 requestAnimationFrame(loop);
}
(function start(){
 if(!['sun','cloud','rain','wind'].includes(S.weather))S.weather='sun';
 World.init();fishInit();uiBoot();
 if(typeof Quests!=='undefined')Quests.init();
 if(typeof Ambience!=='undefined')Ambience.init();
 World.load(S.loc);
 requestAnimationFrame(t=>{lastT=t;requestAnimationFrame(loop)});
 // test hooks for screenshots: #shot=fish:pond_lily | #shot=panel:shop | #shot=trivia | #shot=world:river
 const m=location.hash.match(/^#shot=(\w+)(?::(\w+))?/);
 if(m){S.seenHelp=true;closeModal();const[,k,v]=m;
  if(/^http/.test(location.protocol)){const im=new Image();im.src='/__delay?'+Math.random();document.body.appendChild(im);im.style.display='none'} // test server holds the load event so screenshots see drawn frames
  if(k==='world'&&LOC[v]){S.loc=v;World.load(v)}
  if(k==='fish'&&SPOT[v]){S.loc=SPOT[v].loc;World.load(S.loc);enterFishing(v)}
  if(k==='panel')openPanel(v);
  if(k==='trivia')Trivia.open();}
 window.__game={S,F,APP,SP,SPECIES,SPOT,drawFish,hookSet,land,lose,updFight,gear,dragLb,lineCap,biteWeights,tourEnd,enterFishing,exitFishing,openPanel,World,Trivia,fishUpdate};
})();
