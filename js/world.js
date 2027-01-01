"use strict";
/* =====================================================================
   world.js — the walkable, full-screen top-down island world.
   Seven hand-designed islands (one per LOCS entry), player movement with
   collision, camera, interactions (#prompt), touch joystick (#joy),
   NPC anglers with tips, buildings, fishing-spot markers, animated water,
   ambient life, day/night + weather tint, minimap and boat travel.
   Everything lives inside this IIFE; the only global is `World`.
   ===================================================================== */
const World=(()=>{

/* ---------------- constants ---------------- */
const TS=48;                    // world px per tile
const SPEED=4.5*TS;             // player walk speed (px/s)
const HUD_H=56;                 // CSS px covered by the HUD bar
const TRAVEL_DUR=1.6;           // seconds for the boat-crossing transition
const REACH=1.5*TS;             // default interaction radius
// tile ids
const OUT=0,INW=1,GRASS=2,SAND=3,PATH=4,PLANK=5,BRIDGE=6,STONE=7,CONC=8,CLIFF=9,SNOW=10,FIELD=11,MUD=12;
const WALK=[0,0,1,1,1,1,1,1,1,0,0,1,1];
const isWater=t=>t===OUT||t===INW;

/* ---------------- small utils ---------------- */
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const lerp=(a,b,t)=>a+(b-a)*t;
const cl=(v,a,b)=>v<a?a:v>b?b:v;
function hex2rgb(h){const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]}
function mixc(a,b,t){const A=hex2rgb(a),B=hex2rgb(b);return'rgb('+Math.round(A[0]+(B[0]-A[0])*t)+','+Math.round(A[1]+(B[1]-A[1])*t)+','+Math.round(A[2]+(B[2]-A[2])*t)+')'}
function shd(h,amt){const[r,g,b]=hex2rgb(h);const f=v=>Math.max(0,Math.min(255,Math.round(amt<0?v*(1+amt):v+(255-v)*amt)));return'#'+((1<<24)+(f(r)<<16)+(f(g)<<8)+f(b)).toString(16).slice(1)}
function rgba(h,a){const[r,g,b]=hex2rgb(h);return'rgba('+r+','+g+','+b+','+a+')'}
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function ell(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2)}
const stripTags=s=>String(s).replace(/<[^>]+>/g,'');
const hasFn=n=>typeof window[n]==='function';
function touchDev(){try{if(typeof isTouch!=='undefined')return!!isTouch}catch(e){}return('ontouchstart' in window)||navigator.maxTouchPoints>0}
function modalOpen(){const m=document.getElementById('modal');return!!(m&&!m.classList.contains('hidden'))}
function gameMode(){try{return APP.mode}catch(e){return'world'}}
function nightAmt(){try{if(typeof darkness==='function')return darkness(hour())}catch(e){}const h=hour();if(h>=7&&h<=18)return 0;if(h>=21||h<4.5)return .5;if(h<7)return .5*(7-h)/2.5;return .5*(h-18)/3}
function say(text,color){if(hasFn('notify'))notify(text,color)}

/* ---------------- island looks ---------------- */
const PAL={
 pond:{out:['#69b8b0','#2b7c8a'],inw:['#6a9a62','#2f5b44'],grass:'#7cc35a',grassD:'#5ea242',shore:'#b99567',wet:'#8a6d45',path:'#d2ab70',pathD:'#a8824e',stone:'#a9a39a',conc:'#c9c4b8',cliff:'#8d8478',field:'#7a5634',
  wall:{c:'#f2e8d4',tex:'boards',trim:'#8b5a2b'},life:['butterfly','duck','firefly'],npcs:['Bucky Shoals','Minnow Mike','Skeeter Jones'],seed:11},
 river:{out:['#7fc7d4','#2f7aa0'],inw:['#8fd6e0','#3d93b4'],grass:'#88c86a',grassD:'#68a84e',shore:'#bdb29c',wet:'#8f866f',path:'#c9ad7c',pathD:'#9c8256',stone:'#b5b0a6',conc:'#c9c4b8',cliff:'#8c8680',field:'#7a5634',
  wall:{c:'#9b6b3f',tex:'logs',trim:'#5e3d20'},life:['butterfly','bird','firefly'],npcs:['Hank Hooks','Lefty Lures','Gill Gordon'],seed:23},
 lake:{out:['#5f9fc8','#1b4a78'],inw:['#5f9fc8','#1b4a78'],grass:'#62a85a',grassD:'#4a8a45',shore:'#c2ab80',wet:'#927b55',path:'#b99a6a',pathD:'#8e7247',stone:'#a7a39d',conc:'#c9c4b8',cliff:'#8a857f',field:'#7a5634',
  wall:{c:'#7e5535',tex:'logs',trim:'#4b3019'},life:['loon','bird','firefly'],npcs:['Reel Rita','Gill Gordon','Hank Hooks','Skeeter Jones'],seed:37},
 pier:{out:['#63d2cf','#1d6aa0'],inw:['#63d2cf','#1d6aa0'],grass:'#9cc56a',grassD:'#7fa852',shore:'#f0dba3',wet:'#d1b67c',path:'#e5cf98',pathD:'#c4aa72',stone:'#b0aaa0',conc:'#d6d2c8',cliff:'#8c867e',field:'#7a5634',
  wall:{c:'#bfe3f0',tex:'boards',trim:'#ffffff'},life:['gull','crab'],npcs:['Old Salt Sam','Tackle Tina','Minnow Mike'],seed:41},
 flats:{out:['#8eeedd','#21a2b4'],inw:['#8eeedd','#21a2b4'],grass:'#8fcf6a',grassD:'#6fae52',shore:'#f8eccb',wet:'#ddc995',path:'#efdcac',pathD:'#cdb680',stone:'#c4bdb0',conc:'#d6d2c8',cliff:'#8c867e',field:'#7a5634',
  wall:{c:'#ffe2a8',tex:'boards',trim:'#ffffff'},life:['gull','heron','crab'],npcs:['Marlin Mae','Lefty Lures','Bucky Shoals'],seed:53},
 off:{out:['#3aa3d8','#0a3a84'],inw:['#3aa3d8','#0a3a84'],grass:'#7bbf5a',grassD:'#5e9e45',shore:'#a9adb2',wet:'#7e848b',path:'#c9b58e',pathD:'#a08c66',stone:'#9a9690',conc:'#d3d6da',cliff:'#7e7a74',field:'#7a5634',
  wall:{c:'#f4f6f8',tex:'plaster',trim:'#1d4f7a'},life:['gull','dolphin'],npcs:['Captain Lou','Marlin Mae','Tackle Tina'],seed:67},
 deep:{out:['#3b7fb2','#051c48'],inw:['#3b7fb2','#051c48'],grass:'#6f9b4e',grassD:'#557c3b',shore:'#4d4744',wet:'#36312f',path:'#8a7a68',pathD:'#665848',stone:'#6c6562',conc:'#a6a6a2',cliff:'#5a524e',field:'#7a5634',
  wall:{c:'#8f8b86',tex:'stone',trim:'#4a4542'},life:['gull','dolphin'],npcs:['Captain Lou','Old Salt Sam','Reel Rita'],seed:79}
};
const BLD={
 market:{ic:'🐟',name:'Fish Market',roof:'#2f78bd',awn:['#e74c3c','#ffffff']},
 shop:{ic:'🛒',name:'Tackle Shop',roof:'#2e9156',awn:['#2f6fd0','#ffffff']},
 trivia:{ic:'❓',name:'Trivia Hut',roof:'#d8b25a'},
 office:{ic:'🏢',name:'Office',roof:'#6b4a35'},
 aquarium:{ic:'🐠',name:'Aquarium',roof:'#64c8e8'}
};
const HINTS=[
 'Fill your 🧊 cooler, then carry it to the 🐟 Fish Market to sell your catch!',
 'The ❓ Trivia Hut gives you 🍀 Lucky time when you answer right. Rare fish bite more!',
 'A bigger cooler from the 🛒 Tackle Shop lets you carry more fish to market.',
 'Hop on the boat at the ⛵ Boat Dock to visit new fishing islands.',
 'Check the 🏆 Tournament Board — win a tournament for big prize money!',
 'Each fishing spot has its own fish. Read the spot sign, then pick the right bait!'
];

/* ---------------- state ---------------- */
let cv=null,ctx=null,promptEl=null,joyEl=null,knobEl=null;
let vw=800,vh=600,dpr=1,z=1;           // viewport CSS size, device pixel ratio, zoom (CSS px per world px)
let M=null;                             // current map
const maps={};                          // built maps by locId (data only; caches are rebuilt on load)
const P={x:0,y:0,dir:'u',ph:0,moving:false,path:null,goal:null,auto:null,idle:0};
const cam={x:0,y:0,init:false};
const keys=new Set();
const joy={on:false,id:null,dx:0,dy:0};
let curInter=null,promptKey='';
let travel=null;
let fx=[];                              // transient effects (splashes, jumps, smoke…)
let life=[];                            // ambient creatures
let clouds=[];
let rain=[],rainT=0; // rain streaks; rainT = time of the last rain step (moves by real time, so it keeps speed at any frame rate)
let lmCanvas=null;                      // night light-map (screen sized)
let tNow=0,fishJumpT=2,lifeT=0;
let talkNpc=null;

/* =====================================================================
   MAP BUILDER
   ===================================================================== */
function newMap(id,w,h){
 const n=w*h;
 return{id,w,h,pal:PAL[id],t:new Uint8Array(n),base:new Uint8Array(n),obst:new Uint8Array(n),resv:new Uint8Array(n),bias:new Float32Array(n),
  objs:[],flat:[],spots:[],inter:[],npcs:[],lights:[],labels:[],spawn:{x:0,y:0},dockSpot:null};
}
let BM=null; // map being built (or queried)
function withMap(m,fn){const old=BM;BM=m;try{return fn()}finally{BM=old}}
const idx=(x,y)=>y*BM.w+x;
const inB=(x,y)=>x>=0&&y>=0&&x<BM.w&&y<BM.h;
function setT(x,y,t){if(!inB(x,y))return;const i=idx(x,y);BM.t[i]=t;BM.base[i]=t}
function getT(x,y){return inB(x,y)?BM.t[idx(x,y)]:OUT}
function getB(x,y){return inB(x,y)?BM.base[idx(x,y)]:OUT}
function fill(t){BM.t.fill(t);BM.base.fill(t)}
function blob(cx,cy,rx,ry,t,seed,amp=.1,only,pw=2){
 const r=rng(seed),p0=r()*6.28,p1=r()*6.28,p2=r()*6.28;
 for(let y=Math.floor(cy-ry*1.3);y<=Math.ceil(cy+ry*1.3);y++)for(let x=Math.floor(cx-rx*1.3);x<=Math.ceil(cx+rx*1.3);x++){
  if(!inB(x,y))continue;const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,a=Math.atan2(dy,dx);
  const k=1+amp*(Math.sin(3*a+p0)*.6+Math.sin(5*a+p1)*.3+Math.sin(2*a+p2)*.4);
  if(Math.pow(Math.abs(dx),pw)+Math.pow(Math.abs(dy),pw)<=Math.pow(k,pw)&&(!only||only.includes(getB(x,y))))setT(x,y,t);
 }
}
function rect(x,y,w,h,t,only){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(!only||only.includes(getB(i,j)))setT(i,j,t)}
function segD(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=cl(t,0,1);const qx=ax+t*dx-px,qy=ay+t*dy-py;return Math.sqrt(qx*qx+qy*qy)}
function line(pts,wd,t,only){
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;pts.forEach(p=>{x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])});
 for(let y=Math.floor(y0-wd);y<=Math.ceil(y1+wd);y++)for(let x=Math.floor(x0-wd);x<=Math.ceil(x1+wd);x++){
  if(!inB(x,y))continue;let d=1e9;for(let k=0;k<pts.length-1;k++)d=Math.min(d,segD(x+.5,y+.5,pts[k][0],pts[k][1],pts[k+1][0],pts[k+1][1]));
  if(d<=wd/2&&(!only||only.includes(getB(x,y))))setT(x,y,t);
 }
}
// distance (in tiles, 8-neighbour) from the nearest tile matching pred
function distField(pred){
 const n=BM.w*BM.h,d=new Float32Array(n).fill(1e9),q=[];
 for(let y=0;y<BM.h;y++)for(let x=0;x<BM.w;x++)if(pred(x,y)){d[idx(x,y)]=0;q.push(x,y)}
 for(let h=0;h<q.length;h+=2){const x=q[h],y=q[h+1],cd=d[idx(x,y)];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(!inB(nx,ny))continue;const nd=cd+(dx&&dy?1.4:1),j=idx(nx,ny);if(nd<d[j]){d[j]=nd;q.push(nx,ny)}}}
 return d;
}
// turn land tiles (of types `from`) within `wd` of water (of types `water`) into `t`
function beach(wd,t,water=[OUT,INW],from=[GRASS]){
 const d=distField((x,y)=>water.includes(getB(x,y)));
 for(let y=0;y<BM.h;y++)for(let x=0;x<BM.w;x++){const i=idx(x,y);if(from.includes(BM.base[i])&&d[i]<=wd)setT(x,y,t)}
}
// planks over water only (keeps base); pass land=true to also plank over land
function planks(x,y,w,h,kind=PLANK,land=false){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){if(!inB(i,j))continue;const k=idx(i,j);if(land||isWater(BM.base[k])){BM.t[k]=kind;BM.resv[k]=1}}}
function resv(x,y,w,h){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(inB(i,j))BM.resv[idx(i,j)]=1}
function solid(x,y,w=1,h=1){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(inB(i,j))BM.obst[idx(i,j)]=1}
function bias(cx,cy,rx,ry,v){for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){if(!inB(x,y))continue;const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,q=dx*dx+dy*dy;if(q<=1)BM.bias[idx(x,y)]+=v*(1-q*.6)}}

/* ---- objects (positions given in tiles, stored in px) ---- */
function obj(k,x,y,o={}){const ob=Object.assign({k,x:x*TS,y:y*TS,ph:Math.random()*6.28},o);BM.objs.push(ob);return ob}
function flat(k,x,y,o={}){BM.flat.push(Object.assign({k,x:x*TS,y:y*TS},o))}
function light(x,y,r,col='#ffd27a',on='night'){BM.lights.push({x:x*TS,y:y*TS,r:r*TS,col,on})}
function inter(kind,x,y,o){const it=Object.assign({kind,x:x*TS,y:y*TS,r:REACH},o);BM.inter.push(it);return it}
function tree(k,x,y,o){if(!inB(Math.floor(x),Math.floor(y)))return;obj(k,x,y,o);solid(Math.floor(x),Math.floor(y))}
function building(type,x,y,w,h){
 const b=obj('bld',x,y,{type,w:w*TS,h:h*TS,tw:w,th:h});solid(x,y,w,h);resv(x-1,y-1,w+2,h+2);
 rect(x,y,w,h,GRASS,[OUT,INW,SAND,MUD,CLIFF,SNOW,FIELD]);
 const dx=x+w/2,dy=y+h+.55;b.door={x:dx*TS,y:(y+h)*TS};
 const B=BLD[type];inter(type,dx,dy,{ic:B.ic,label:B.name,b});
 // windows glow at night
 light(dx,y+h-.6,2.2,'#ffcf7a');
 return b;
}
function board(x,y){const b=obj('board',x,y,{w:2*TS});solid(x,y,2,1);resv(x-1,y-1,4,3);inter('board',x+1,y+1.35,{ic:'🏆',label:'Tournament Board',b});return b}
function spot(id,sx,sy,wx,wy,style='bank',o={}){
 const s=SPOT[id];if(!s)return;
 const sp=Object.assign({id,s,x:sx*TS,y:sy*TS,wx:wx*TS,wy:wy*TS,style},o);BM.spots.push(sp);
 resv(Math.floor(sx)-1,Math.floor(sy)-1,3,3);
 inter('spot',sx,sy,{ic:'🎣',label:'Fish at '+s.name,spot:sp,r:1.35*TS});
 if(style==='rock')rect(Math.floor(sx)-1,Math.floor(sy)-1,2,2,STONE,[GRASS,SAND,MUD]);
 return sp;
}
// travel dock: walk from (x,y) in direction (dx,dy) until water, then lay `len` planks
function travelDock(x,y,dx,dy,len=4){
 x=Math.floor(x);y=Math.floor(y);
 let px=x,py=y,guard=0;while(!isWater(getB(px,py))&&guard++<60){px+=dx;py+=dy}
 const lx=px-dx,ly=py-dy;                                // last land tile
 const perp=dx?[0,1]:[1,0];
 const landT=WALK[getT(lx,ly)]?getB(lx,ly):PATH;[[lx,ly],[lx+perp[0],ly+perp[1]]].forEach(([qx,qy])=>{if(!WALK[getT(qx,qy)])setT(qx,qy,landT)});
 for(let k=0;k<len;k++){const tx=px+dx*k,ty=py+dy*k;planks(tx,ty,1,1,PLANK,true);planks(tx+perp[0],ty+perp[1],1,1,PLANK,true)}
 resv(lx-1,ly-1,3+perp[0],3+perp[1]);
 const ex=px+dx*(len-1)+.5+perp[0]*.5,ey=py+dy*(len-1)+.5+perp[1]*.5;   // centre of dock end
 const boatX=ex+(dx?dx*1.9:1.75),boatY=ey+(dy?dy*1.9:.15);
 obj('boat',boatX,boatY,{len:2.6,col:'#e8e2d0',trim:'#2c6fb0',rot:dx?0:Math.PI/2,kind:'skiff',bob:1});
 BM.spawn={x:(lx+.5+perp[0]*.5)*TS,y:(ly+.5+perp[1]*.5)*TS,dir:dy>0?'u':dy<0?'d':dx>0?'l':'r'};
 inter('dock',ex-dx*1,ey-dy*1,{ic:'⛵',label:'Boat Dock — travel',r:1.7*TS});
 BM.labels.push({x:ex*TS,y:(ey-.6)*TS,text:'⛵ Boat Dock',kind:'sign'});
 light(ex-dx*.2,ey-dy*.2,2,'#ffe2a0');
 obj('lamp',lx+.5+perp[0]*1.4,ly+.2+perp[1]*1.4);
}
function npc(name,x,y,o={}){BM.npcs.push(Object.assign({name,hx:x*TS,hy:y*TS,x:x*TS,y:y*TS,dir:'d',mode:'stand'},o));resv(Math.floor(x)-1,Math.floor(y)-1,3,3)}
// random decorations on allowed tiles
function scatter(k,n,x0,y0,x1,y1,allowed,o={}){
 const r=rng(hash(BM.id+k+x0+y0)),sp=o.space||1.4,placed=[];let tries=n*12;
 while(placed.length<n&&tries-->0){
  const x=x0+r()*(x1-x0),y=y0+r()*(y1-y0),tx=Math.floor(x),ty=Math.floor(y);
  if(!inB(tx,ty))continue;const i=idx(tx,ty);
  if(!allowed.includes(BM.t[i])||BM.obst[i])continue;
  if(!o.flat&&BM.resv[i])continue;                 // solid things never block reserved corridors
  if(placed.some(p=>(p[0]-x)**2+(p[1]-y)**2<sp*sp))continue;
  placed.push([x,y]);
  const extra=o.make?o.make(r):{};
  if(o.flat)flat(k,x,y,extra);else tree(k,tx+.5+(r()-.5)*.3,ty+.75,extra);
 }
}

/* ---- path reservation: keep corridors from spawn to every interaction free of scattered stuff ---- */
function walkableTile(x,y,useObst){if(!inB(x,y))return false;const i=idx(x,y);return WALK[BM.t[i]]&&(!useObst||!BM.obst[i])}
function bfs(sx,sy,useObst){
 const n=BM.w*BM.h,prev=new Int32Array(n).fill(-2),q=[idx(sx,sy)];prev[q[0]]=-1;
 for(let h=0;h<q.length;h++){const c=q[h],x=c%BM.w,y=(c/BM.w)|0;
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(!walkableTile(nx,ny,useObst))continue;const j=idx(nx,ny);if(prev[j]!==-2)continue;prev[j]=c;q.push(j)}}
 return prev;
}
function reserveCorridors(){
 const sx=Math.floor(BM.spawn.x/TS),sy=Math.floor(BM.spawn.y/TS),prev=bfs(sx,sy,true);
 const targets=BM.inter.map(it=>standTile(it,false)).filter(Boolean);
 BM.npcs.forEach(n=>targets.push([Math.floor(n.hx/TS),Math.floor(n.hy/TS)]));
 for(const[tx,ty]of targets){let c=idx(tx,ty);if(prev[c]===-2)continue;while(c>=0){BM.resv[c]=1;c=prev[c]}}
}
// the walkable tile a player should stand on to use an interaction
function standTile(it,useObst=true){
 let best=null,bd=1e9;const cx=it.x/TS,cy=it.y/TS;
 for(let y=Math.floor(cy-2);y<=cy+2;y++)for(let x=Math.floor(cx-2);x<=cx+2;x++){if(!walkableTile(x,y,useObst))continue;const d=(x+.5-cx)**2+(y+.5-cy)**2;if(d<bd&&Math.sqrt(d)*TS<it.r){bd=d;best=[x,y]}}
 return best;
}
function checkConnect(){
 const sx=Math.floor(BM.spawn.x/TS),sy=Math.floor(BM.spawn.y/TS),prev=bfs(sx,sy,true),bad=[];
 if(!walkableTile(sx,sy,true))bad.push('spawn blocked');
 BM.inter.forEach(it=>{const st=standTile(it);if(!st||prev[idx(st[0],st[1])]===-2)bad.push(it.kind+(it.spot?':'+it.spot.id:''))});
 BM.unreach=bad;if(bad.length)console.warn('[world] '+BM.id+' unreachable:',bad.join(', '));
}

/* =====================================================================
   ISLAND DESIGNS  (46 × 37 tiles each; rows 34+ are open water)
   ===================================================================== */
const DESIGN={
/* ---------- 🌾 Farm Pond (home) ---------- */
pond(){
 fill(OUT);
 blob(23,17,20.5,14.2,GRASS,3,.07);
 blob(24,12.6,7.6,4.7,INW,12,.1);
 beach(1,SAND,[OUT]);beach(1,MUD,[INW]);
 // roads
 line([[6,25],[41,25]],2,PATH);                 // main street (rows 24-25)
 line([[23.5,18],[23.5,31]],2,PATH);            // pond → street → dock
 line([[23.5,19.4],[15,19.4],[13.5,17],[13.5,12.5]],1.6,PATH,[GRASS,MUD]); // to lily cove
 line([[23.5,19.4],[27.5,19.4]],1.6,PATH,[GRASS,MUD]);
 line([[39,25],[39,8.5],[33,6.6]],1.7,PATH,[GRASS,SAND,MUD]); // east lane to office/aquarium/deep end
 line([[31,6.6],[31,8.5]],1.4,PATH,[GRASS,MUD]);
 line([[23.5,25],[23.5,24]],2,PATH);
 // fields + pasture
 rect(5,18,7,4,FIELD);
 // buildings along main street
 building('market',8,21,4,3);
 building('shop',14,21,4,3);
 building('trivia',27,21,3,3);
 board(31,23);
 building('office',34,13,4,4);
 building('aquarium',34,19,4,3);
 // spots
 spot('pond_lily',14.5,12.5,17.6,12.6,'bank');
 planks(26,15,1,4);                              // the old wooden dock
 spot('pond_dock',26.5,15.5,26.6,13.1,'dock');
 spot('pond_deep',31.5,7.5,29.2,9.4,'rock');bias(28.6,10,2.6,2,3.5);
 travelDock(23,30,0,1,4);
 // farm decor
 obj('barn',5,7,{w:5*TS,h:4*TS});solid(5,7,5,4);resv(4,6,7,6);
 obj('silo',11.3,10.6);solid(11,9,1,2);resv(10,8,3,4);
 obj('windmill',17.5,5.4);solid(17,4,1,2);resv(16,3,3,4);
 // fenced pasture with cows
 for(let x=4;x<=12;x++){flat('fenceH',x,12);flat('fenceH',x,17)}
 for(let y=12;y<17;y++){flat('fenceV',4,y);flat('fenceV',12,y)}
 solid(4,12,9,1);solid(4,17,9,1);solid(4,12,1,6);solid(12,12,1,6);resv(3,11,11,8);
 obj('cow',7,14.6,{dir:1});obj('cow',9.6,15.8,{dir:-1});obj('cow',6.2,16.4,{dir:1,spots:1});
 [[13.3,18.4],[13.4,20.5],[4.2,22.6]].forEach(p=>{obj('hay',p[0],p[1]);solid(Math.floor(p[0]),Math.floor(p[1]))});
 resv(5,18,7,4);
 // lily pads & reeds
 const r=rng(5);for(let i=0;i<16;i++)flat('lily',17.2+r()*3.2,10.6+r()*4.6,{s:.6+r()*.5,flower:r()<.3,rot:r()*6});
 for(let i=0;i<10;i++)flat('reed',19+r()*9,16.8+r()*.6);for(let i=0;i<8;i++)flat('reed',29.5+r()*1.6,10+r()*5.5);
 // street lamps
 [[12.6,26.2],[20.4,26.2],[27,26.2],[33.6,26.2]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 obj('mailbox',21.8,28.4);
 // NPCs
 npc('Bucky Shoals',20.6,18.2,{mode:'fish',dir:'u',bob:[20.4,15.6],tipSpot:'pond_dock'});
 npc('Minnow Mike',18.5,26.6,{mode:'wander',r:3});
 npc('Skeeter Jones',36.5,26.5,{mode:'fish',dir:'d',bob:[38.2,29]});
 reserveCorridors();
 scatter('oak',26,4,3,44,32,[GRASS],{space:2.4});
 scatter('pine',6,24,2,44,8,[GRASS],{space:2.6});
 scatter('bush',22,3,3,44,32,[GRASS],{space:2});
 scatter('flower',140,3,3,44,32,[GRASS],{flat:true,space:.6,make:r=>({c:['#ffeb3b','#ff6fae','#ffffff','#b48cff','#ff8a3d'][Math.floor(r()*5)]})});
},
/* ---------- 🏔️ Mountain River ---------- */
river(){
 fill(OUT);
 blob(23,17,21.5,15,GRASS,7,.04,null,3.5);
 // snowy mountains along the top
 for(let x=0;x<46;x++){const e=6.4+1.5*Math.sin(x*.55)+1*Math.sin(x*1.3+1);for(let y=0;y<e;y++)if(getB(x,y)!==OUT)setT(x,y,y<e-2.6?SNOW:CLIFF)}
 // the river
 line([[27,1],[27.5,8],[25,11.5],[20,13.8],[15.5,17],[13.6,21.5],[12.4,26],[9.5,30],[7.5,34]],3.1,INW);
 // alpine creek tumbling out of the mountains
 line([[36,2],[36.4,6.5],[35,9.6],[31,11.8],[26.6,12.2]],1.5,INW);
 beach(1,STONE,[INW]);beach(1,SAND,[OUT]);
 // paths
 line([[33.5,31],[33.5,23.5],[18,23.5]],1.8,PATH,[GRASS,STONE,SAND]);
 line([[11,23.5],[5,23.5],[5,17]],1.8,PATH,[GRASS,STONE,SAND]);
 line([[33.5,23.5],[33.5,16],[36.5,13.4],[38,10]],1.6,PATH,[GRASS,STONE,SAND]);
 line([[33.5,19],[24,19],[22.6,17.2]],1.4,PATH,[GRASS,STONE]);
 // log bridge over the river + plank footbridge over the creek
 for(let y=23;y<25;y++)for(let x=9;x<17;x++)if(getB(x,y)===INW||getB(x,y)===STONE){BM.t[idx(x,y)]=BRIDGE;BM.resv[idx(x,y)]=1}
 planks(32,10,1,4,BRIDGE);
 // buildings
 building('market',26,19,4,3);
 building('shop',35,19,4,3);
 building('trivia',3,19,3,3);
 board(7,21);
 // spots
 spot('river_riffle',23.2,16.2,20.6,14.9,'rock');
 spot('river_bank',16,27.2,13.2,26.4,'bank');
 spot('river_alpine',38,7.6,36.6,7,'rock');
 travelDock(33,29,0,1,4);
 // riffle rocks
 const r=rng(9);for(let i=0;i<9;i++)flat('rockw',17.5+r()*5,13.2+r()*3.2,{s:.4+r()*.5});
 for(let i=0;i<7;i++)flat('riffle',17.6+r()*5,13.4+r()*3);
 for(let i=0;i<5;i++)flat('riffle',35.4+r()*1.4,3+r()*5);
 obj('bigtree',14.9,28.2);solid(14,27,1,1);
 obj('cabin',39,27,{w:4*TS,h:3*TS});solid(39,24,4,3);resv(38,23,6,5);
 obj('tent',8,14.4);solid(7,13,2,1);resv(6,12,4,4);obj('fire',10,15,{});resv(9,14,2,2);
 [[19.5,24.8],[27.5,24.8],[34.8,27.4]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 light(10,15,2.4,'#ff9a40');
 npc('Hank Hooks',21.6,15.2,{mode:'fish',dir:'l',bob:[19.2,14.6],tipSpot:'river_riffle',hat:'straw'});
 npc('Lefty Lures',29.4,25.6,{mode:'wander',r:3});
 npc('Gill Gordon',11.4,29.6,{mode:'fish',dir:'r',bob:[11.4,28.2]});
 reserveCorridors();
 scatter('pine',64,1,4,45,33,[GRASS],{space:1.9});
 scatter('rock',22,1,4,45,33,[GRASS,STONE],{space:2.2});
 scatter('flower',170,1,4,45,33,[GRASS],{flat:true,space:.55,make:r=>({c:['#ffffff','#b48cff','#ffd400','#ff5c8a','#5fb6ff'][Math.floor(r()*5)]})});
 scatter('tuft',80,1,4,45,33,[GRASS],{flat:true,space:.7});
},
/* ---------- 🌲 Big North Lake ---------- */
lake(){
 fill(OUT);
 blob(23,3,30,11.5,GRASS,21,.05);                     // north shore
 blob(5,20,8.5,12,GRASS,22,.1);                       // west arm
 line([[21,12],[25.5,17],[29.5,21]],3,GRASS);         // Rocky Point peninsula
 blob(36,27,3.2,2.4,GRASS,24,.2);                     // little islet
 beach(1,SAND,[OUT]);
 rect(28,19,3,3,STONE,[GRASS,SAND]);blob(29.6,21.4,1.9,1.6,STONE,25,.1);
 // road
 line([[6,28],[6,11],[42,11]],2,PATH,[GRASS,SAND]);
 line([[22,11],[27.2,18.6]],1.5,PATH,[GRASS,SAND,STONE]);
 // buildings north of the road
 building('market',12,7,4,3);
 building('shop',17,7,4,3);
 building('trivia',23,7,3,3);
 board(28,9);
 obj('cabin',2,7,{w:4*TS,h:3*TS});solid(2,4,4,3);resv(1,3,6,6);
 // spots
 spot('lake_weeds',12.6,22.5,15.6,22.8,'bank');
 const r=rng(31);for(let i=0;i<22;i++)flat('weed',14.4+r()*3.4,19+r()*8,{s:.6+r()*.6});
 spot('lake_point',29.6,21.6,31.6,23.2,'rock');
 planks(38,9,2,13);                                   // long dock out to the deep basin
 spot('lake_basin',39,21.4,39,24.4,'dock');bias(39,27,6,5,5);
 travelDock(8,27,1,0,4);
 obj('boat',40.9,18.6,{len:2.4,col:'#c0392b',trim:'#f2f2f2',rot:Math.PI/2,kind:'canoe',bob:1});
 flat('canoe',12.6,17.4,{rot:1.2});
 [[11,12.4],[22,12.4],[33,12.4]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 obj('fire',3.6,10.6);light(3.6,10.4,2.4,'#ff9a40');resv(2,9,3,3);
 npc('Reel Rita',24,15.2,{mode:'fish',dir:'r',bob:[27.6,16.4],tipSpot:'lake_point'});
 npc('Gill Gordon',11.8,25.4,{mode:'fish',dir:'r',bob:[14.4,26.6],tipSpot:'lake_weeds'});
 npc('Hank Hooks',33,11.5,{mode:'wander',r:3});
 reserveCorridors();
 scatter('pine',95,0,0,46,34,[GRASS],{space:1.55});
 scatter('rock',14,0,0,46,34,[GRASS,SAND,STONE],{space:2.4});
 scatter('tuft',60,0,0,46,34,[GRASS],{flat:true,space:.8});
 scatter('flower',40,0,0,46,34,[GRASS],{flat:true,space:.9,make:r=>({c:['#ffffff','#ffd400','#b48cff'][Math.floor(r()*3)]})});
},
/* ---------- ⚓ Coastal Pier ---------- */
pier(){
 fill(OUT);
 blob(23,4,27,15.5,GRASS,41,.05);
 beach(7.6,SAND,[OUT]);
 blob(5.5,15,2.6,2.4,STONE,42,.15);                  // lighthouse rocks
 // boardwalk + roads
 planks(4,10,38,2,PLANK,true);
 line([[23,12],[23,6.5]],1.8,PATH,[GRASS,SAND]);
 // pier: long + T-head
 planks(24,17,2,13);planks(24,9,2,8,PLANK,true);planks(20,29,10,2);
 // buildings above the boardwalk
 building('market',9,6,4,3);
 building('shop',15,6,4,3);
 building('trivia',28,6,3,3);
 board(33,8);
 obj('lighthouse',5.5,15.3);solid(4,13,3,3);resv(3,12,5,5);
 // spots
 spot('pier_pilings',24.5,21.5,22.4,22.2,'dock');
 spot('pier_end',28.5,30,30.4,31.4,'dock');
 spot('pier_surf',37,16.6,37.2,19.6,'bank');bias(37,22.5,9,1,-2.5);
 travelDock(13,13,0,1,5);
 // beach life
 const r=rng(44);
 for(let x=2;x<44;x+=.7){const tx=Math.floor(x);let y=12;while(y<20&&getT(tx,y)!==SAND)y++;if(getT(tx,y)===SAND&&getT(tx,y+1)===SAND&&!BM.resv[idx(tx,y)])flat('oats',x,y+.2+r()*.9)}
 [[18,14.6,'#ff6f61'],[30,14.2,'#ffd23f'],[33.4,15.2,'#4aa8ff']].forEach((p,i)=>{obj('umbrella',p[0],p[1],{c:p[2]});flat('towel',p[0]+.5,p[1]+.6,{c:['#3fa7d6','#ff6fae','#7bd389'][i]})});
 for(let i=0;i<14;i++){const x=6+r()*36,y=13.5+r()*2.5;if(getT(Math.floor(x),Math.floor(y))===SAND)flat(r()<.5?'shell':'starfish',x,y,{rot:r()*6})}
 [[8,12.3],[19,12.3],[27,12.3],[38,12.3]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 obj('lamp',25.9,29.1);light(25.9,28.2,2.4);
 npc('Old Salt Sam',25.6,26.4,{mode:'fish',dir:'r',bob:[27.6,26.6],tipSpot:'pier_end',beard:1,hat:'captain'});
 npc('Tackle Tina',21,11.2,{mode:'wander',r:4});
 npc('Minnow Mike',33,16.8,{mode:'fish',dir:'d',bob:[33.2,19.6],tipSpot:'pier_surf',hat:'cap'});
 reserveCorridors();
 scatter('palm',16,2,1,45,13,[GRASS,SAND],{space:3});
 scatter('bush',18,2,0,45,9,[GRASS],{space:2.2});
 scatter('flower',60,2,0,45,9,[GRASS],{flat:true,space:.8,make:r=>({c:['#ff6fae','#ffffff','#ffd400'][Math.floor(r()*3)]})});
},
/* ---------- 🌴 Mangrove Flats ---------- */
flats(){
 fill(OUT);
 blob(12,11,9.5,6.5,SAND,51,.12);          // main cay
 blob(32,9,7,4.6,SAND,52,.14);             // north-east cay
 blob(24,24,8,4.6,SAND,53,.12);            // south cay
 blob(40.5,24.5,2.8,2,SAND,54,.2);         // tiny cay
 blob(12,10.4,6,3.6,GRASS,55,.15,[SAND]);blob(32.4,8.6,3.6,2.2,GRASS,56,.2,[SAND]);blob(24,23.4,4.4,2.2,GRASS,57,.2,[SAND]);
 // boardwalks
 planks(21,9,6,2,PLANK);                    // main → NE cay
 planks(17,12,2,9,PLANK);planks(17,19,3,2,PLANK); // main → south cay
 planks(6,17,2,6,PLANK);                    // mangrove spur
 planks(32,13,2,6,PLANK);                   // NE cay → channel
 planks(34,17,5,1,PLANK);                   // to the stilt house
 // buildings
 building('market',6,7,4,3);
 building('shop',12,6,4,3);
 building('trivia',30,6,3,3);
 board(34,10);
 obj('stilt',40.7,18.6,{w:3*TS,h:3*TS});
 // spots
 spot('flats_flat',24,27.6,24.4,30.6,'bank');bias(24,31,10,3,-1.2);
 spot('flats_mangrove',7,21.6,9.6,22.8,'dock');
 spot('flats_channel',33,18.5,31.4,20.8,'dock');bias(28,19,14,2.2,3.8);
 travelDock(37,10,1,0,3);
 // mangroves around the edges
 [[3.6,16],[9.4,19.4],[10.4,21.2],[4.4,19.8],[21.4,15.6],[15.8,22.8],[31.6,26.8],[37.8,8.2],[26.4,5.8],[30,15.6],[42.6,22.8]].forEach(p=>obj('mangrove',p[0],p[1],{s:.8+((p[0]*7)%5)/10}));
 const r=rng(57);
 for(let i=0;i<16;i++){const x=2+r()*42,y=2+r()*30;if(isWater(getB(Math.floor(x),Math.floor(y))))flat('grassw',x,y,{s:.6+r()*.7})}
 for(let i=0;i<14;i++){const x=4+r()*38,y=4+r()*24;if(getT(Math.floor(x),Math.floor(y))===SAND)flat(r()<.5?'shell':'starfish',x,y,{rot:r()*6})}
 [[10.4,10.6],[17.4,15.4],[28.4,22.6]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 npc('Marlin Mae',26.4,27.2,{mode:'fish',dir:'d',bob:[26.6,30.2],tipSpot:'flats_flat',hat:'cap'});
 npc('Lefty Lures',14.6,13.6,{mode:'wander',r:2.5});
 npc('Bucky Shoals',33.4,14.6,{mode:'fish',dir:'l',bob:[30.6,14.6],tipSpot:'flats_channel'});
 reserveCorridors();
 scatter('palm',22,0,0,46,34,[SAND,GRASS],{space:2.6});
 scatter('bush',12,0,0,46,34,[GRASS],{space:2});
},
/* ---------- 🌊 Blue Water Offshore (marina) ---------- */
off(){
 fill(OUT);
 rect(0,0,46,9,CONC);
 line([[0,9.5],[46,9.5]],1.2,CONC);
 rect(2,1,10,3,GRASS);rect(34,1,10,3,GRASS);
 // breakwaters
 line([[1,9],[1.5,28],[14,29.5]],2,CLIFF);line([[45,9],[44.5,28],[32,29.5]],2,CLIFF);
 // docks: main walkway + 3 piers with slips
 [10,22,34].forEach((x,i)=>{planks(x,10,2,12,PLANK);for(let y=12;y<20;y+=4){planks(x-3,y,3,1,PLANK);planks(x+2,y,3,1,PLANK)}});
 // buildings on the quay
 building('market',4,4,4,3);
 building('shop',13,4,4,3);
 building('trivia',26,4,3,3);
 board(31,6);
 obj('tower',39.5,7.2);solid(38,5,3,2);resv(37,4,5,5);
 // spots = charter boats at the end of each pier
 const ids=['off_weeds','off_ledge','off_blue'];
 [10,22,34].forEach((x,i)=>{
  spot(ids[i],x+1,21.4,x+1,27.6,'boat');
  obj('boat',x+1,24.4,{len:4.2,col:'#ffffff',trim:['#1d4f7a','#b23a3a','#2a8a5a'][i],rot:Math.PI/2,kind:'charter',bob:1,name:SPOT[ids[i]].name});
  // sportfishing boats in slips
  [[x-1.6,13.2,Math.PI],[x+3.6,13.2,0],[x-1.6,17.2,Math.PI],[x+3.6,17.2,0]].forEach((p,k)=>{if((i+k)%3!==2)obj('boat',p[0],p[1],{len:2.7,col:'#f6f6f6',trim:['#2c6fb0','#c0392b','#16a085','#8e44ad'][(i+k)%4],rot:p[2],kind:'sport',bob:1})});
 });
 travelDock(41,8,0,1,5);
 [[9,9.4],[21,9.4],[33,9.4],[44,9.4]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 obj('lamp',2,9.4);
 [[18.6,6.5],[23.6,6.5],[29.4,8],[36.5,8]].forEach(p=>tree('palm',p[0],p[1]));
 [[19.4,8.4],[20.3,8.6],[37.4,9.2]].forEach(p=>obj('crate',p[0],p[1]));
 npc('Captain Lou',23.6,15.6,{mode:'stand',dir:'l',beard:1,hat:'captain',tipSpot:'off_ledge'});
 npc('Marlin Mae',35.6,19.6,{mode:'fish',dir:'r',bob:[37.8,20.4],tipSpot:'off_blue',hat:'cap'});
 npc('Tackle Tina',16,8,{mode:'wander',r:3});
 reserveCorridors();
 scatter('palm',8,2,1,44,4,[GRASS],{space:2.4});
 scatter('bush',10,2,1,44,4,[GRASS],{space:1.6});
 scatter('flower',30,2,1,44,4,[GRASS],{flat:true,space:.6,make:r=>({c:['#ff6fae','#ffffff','#ffd400'][Math.floor(r()*3)]})});
},
/* ---------- 🦑 Deep Sea Canyon ---------- */
deep(){
 fill(OUT);
 blob(22,14,18,12,STONE,71,.1);
 blob(17,15,7,4.5,GRASS,72,.25,[STONE]);blob(29,18,5,3,GRASS,73,.25,[STONE]);
 blob(20,7,5.5,3.6,CLIFF,74,.12);                    // the old volcano
 flat('crater',20,6.7);light(20,6.4,3.2,'#ff7a2a');
 beach(1,SAND,[OUT],[STONE,GRASS]);
 line([[11,19],[6.5,24.5]],2,STONE);                    // rocky jetty
 rect(20,22,11,3,CONC,[STONE,SAND,GRASS,OUT]);          // harbor quay
 bias(43,14,4,14,6);                                     // canyon drop-off (east)
 // paths
 line([[25,22],[25,19.5],[12,19.5],[9,21.5]],1.6,PATH,[STONE,GRASS,SAND]);
 line([[25,19.5],[35,13.5],[37.5,13.5]],1.5,PATH,[STONE,GRASS,SAND]);
 line([[12,19.5],[8.5,12.5]],1.4,PATH,[STONE,GRASS,SAND]);
 // buildings
 building('market',13,15,4,3);
 building('shop',20,15,4,3);
 building('trivia',27,14,3,3);
 board(32,17);
 obj('lighthouse',34,7.6);solid(33,5,3,3);resv(32,4,5,5);
 // spots
 spot('deep_wreck',7.2,23.8,4.8,26.2,'rock');
 flat('wreck',3.6,28,{});
 spot('deep_wall',38.2,13.6,40.4,13.8,'rock');
 planks(4,12,4,2,PLANK);
 spot('deep_drift',4.6,12.5,2.6,15.2,'boat');
 obj('boat',2.4,14.6,{len:3,col:'#d8d2c0',trim:'#7a2a1a',rot:Math.PI/2,kind:'sport',bob:1});
 travelDock(29,23,0,1,3);
 obj('ship',22,27.4,{len:9});
 [[21,22.6],[27,22.6],[19,20.4],[31,20.4]].forEach(p=>{obj('lamp',p[0],p[1]);light(p[0],p[1]-1,2.6)});
 [[21.6,23.6],[22.5,23.4],[24.4,23.5]].forEach(p=>obj('crate',p[0],p[1]));
 npc('Captain Lou',27.4,23.4,{mode:'wander',r:2,beard:1,hat:'captain'});
 npc('Old Salt Sam',36.8,11.8,{mode:'fish',dir:'r',bob:[40,12.4],tipSpot:'deep_wall',beard:1,hat:'beanie'});
 npc('Reel Rita',9.4,22,{mode:'fish',dir:'d',bob:[9.4,25.2],tipSpot:'deep_wreck'});
 reserveCorridors();
 scatter('rock',40,3,2,43,27,[STONE,SAND],{space:1.8});
 scatter('pine',10,3,2,43,27,[GRASS],{space:2.2});
 scatter('bush',16,3,2,43,27,[GRASS,STONE],{space:1.8});
 scatter('tuft',40,3,2,43,27,[GRASS],{flat:true,space:.8});
}
};

function build(id){
 const m=newMap(id,46,37);BM=m;
 (DESIGN[id]||DESIGN.pond)();
 // NPC chatter lists
 m.npcs.forEach((n,i)=>{
  const r=rng(hash(n.name+id));const pool=TIPS.map(stripTags).concat(HINTS);
  for(let k=pool.length-1;k>0;k--){const j=Math.floor(r()*(k+1));[pool[k],pool[j]]=[pool[j],pool[k]]}
  if(n.tipSpot&&SPOT[n.tipSpot])pool.unshift(SPOT[n.tipSpot].ic+' '+SPOT[n.tipSpot].name+': '+SPOT[n.tipSpot].d);
  n.lines=pool;n.tip=0;n.seed=r()*10;n.look=npcLook(n.name,n);n.ph=0;n.moving=false;n.wt=r()*3;n.catchT=8+r()*20;n.st='wait';n.stT=0;
 });
 // water depth (tiles from land) for colouring
 m.dist=distField((x,y)=>!isWater(m.base[idx(x,y)]));
 checkConnect();
 BM=null;return m;
}

/* =====================================================================
   CACHED LAYERS  (water colours, ground, foam ring, minimap)
   ===================================================================== */
function tAt(m,x,y){return x<0||y<0||x>=m.w||y>=m.h?OUT:m.t[y*m.w+x]}
function bAt(m,x,y){return x<0||y<0||x>=m.w||y>=m.h?OUT:m.base[y*m.w+x]}
// draw every tile that satisfies `inC` as one smooth shape (rounded convex corners + concave fillets)
function drawClass(c,m,inC,col,ins=0){
 const R=TS*.5,F=TS*.3;c.fillStyle=col;c.beginPath();
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  const X=x*TS,Y=y*TS;
  if(inC(x,y)){
   const l=!inC(x-1,y),r=!inC(x+1,y),t=!inC(x,y-1),b=!inC(x,y+1);
   const x0=X+(l?ins:0),x1=X+TS-(r?ins:0),y0=Y+(t?ins:0),y1=Y+TS-(b?ins:0);
   const tl=l&&t?R-ins*.5:0,tr=r&&t?R-ins*.5:0,br=r&&b?R-ins*.5:0,bl=l&&b?R-ins*.5:0;
   c.moveTo(x0+tl,y0);c.lineTo(x1-tr,y0);if(tr)c.arcTo(x1,y0,x1,y0+tr,tr);else c.lineTo(x1,y0);
   c.lineTo(x1,y1-br);if(br)c.arcTo(x1,y1,x1-br,y1,br);else c.lineTo(x1,y1);
   c.lineTo(x0+bl,y1);if(bl)c.arcTo(x0,y1,x0,y1-bl,bl);else c.lineTo(x0,y1);
   c.lineTo(x0,y0+tl);if(tl)c.arcTo(x0,y0,x0+tl,y0,tl);else c.lineTo(x0,y0);c.closePath();
  }else{
   // fillets in concave corners
   const f=F+Math.max(0,ins)*0+(ins<0?-ins:0);const o=ins>0?ins:0;
   const L=inC(x-1,y),Rr=inC(x+1,y),T=inC(x,y-1),Bb=inC(x,y+1);
   if(L&&T&&inC(x-1,y-1)){const cx=X-o,cy=Y-o;c.moveTo(cx,cy);c.lineTo(cx+f,cy);c.arcTo(cx,cy,cx,cy+f,f);c.closePath()}
   if(Rr&&T&&inC(x+1,y-1)){const cx=X+TS+o,cy=Y-o;c.moveTo(cx,cy);c.lineTo(cx,cy+f);c.arcTo(cx,cy,cx-f,cy,f);c.closePath()}
   if(Rr&&Bb&&inC(x+1,y+1)){const cx=X+TS+o,cy=Y+TS+o;c.moveTo(cx,cy);c.lineTo(cx-f,cy);c.arcTo(cx,cy,cx,cy-f,f);c.closePath()}
   if(L&&Bb&&inC(x-1,y+1)){const cx=X-o,cy=Y+TS+o;c.moveTo(cx,cy);c.lineTo(cx,cy-f);c.arcTo(cx,cy,cx+f,cy,f);c.closePath()}
  }
 }
 c.fill();
}
function renderCaches(m){
 const p=m.pal;
 // --- water colour field (1 px per tile, smoothed when scaled up) ---
 const wc=mkCanvas(m.w,m.h),wx=wc.getContext('2d'),img=wx.createImageData(m.w,m.h);
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  const i=y*m.w+x,b=m.base[i];let col;
  if(isWater(b)){const pal=b===INW?p.inw:p.out;const d=cl((m.dist[i]-.6+m.bias[i])/(b===INW?3.2:5.5),0,1);col=hex2rgb(pal[0]).map((v,k)=>v+(hex2rgb(pal[1])[k]-v)*d)}
  else col=hex2rgb(p.out[0]);
  img.data[i*4]=col[0];img.data[i*4+1]=col[1];img.data[i*4+2]=col[2];img.data[i*4+3]=255;
 }
 wx.putImageData(img,0,0);m.water=wc;
 // --- ground cache ---
 const cs=m.cs,g=mkCanvas(m.w*TS*cs,m.h*TS*cs),c=g.getContext('2d');c.scale(cs,cs);
 const land=(x,y)=>!isWater(bAt(m,x,y));
 const is=(...ts)=>(x,y)=>ts.includes(bAt(m,x,y));
 // underwater shelf shadow just outside land
 drawClass(c,m,land,'rgba(0,30,40,.10)',-10);
 drawClass(c,m,land,p.wet,0);
 drawClass(c,m,land,p.shore,5);
 texture(c,m,(x,y)=>bAt(m,x,y)===SAND||bAt(m,x,y)===MUD,'sand');
 drawClass(c,m,is(GRASS,FIELD),p.grassD,0);
 drawClass(c,m,is(GRASS,FIELD),p.grass,3);
 texture(c,m,is(GRASS),'grass');
 drawClass(c,m,is(FIELD),'#6b4a2c',4);texture(c,m,is(FIELD),'field');
 drawClass(c,m,is(STONE),shd(p.stone,-.18),0);drawClass(c,m,is(STONE),p.stone,3);texture(c,m,is(STONE),'stone');
 drawClass(c,m,is(CONC),shd(p.conc,-.2),0);drawClass(c,m,is(CONC),p.conc,2);texture(c,m,is(CONC),'conc');
 drawClass(c,m,is(PATH),p.pathD,0);drawClass(c,m,is(PATH),p.path,2.5);texture(c,m,is(PATH),'path');
 drawCliffs(c,m);
 drawPlanks(c,m);
 // flat decorations
 m.flat.forEach(f=>drawFlat(c,f,m));
 // static object shadows are drawn live with the objects
 m.ground=g;
 // --- foam ring (half resolution) ---
 const fs=.5,fc=mkCanvas(m.w*TS*fs,m.h*TS*fs),f=fc.getContext('2d');f.scale(fs,fs);
 drawClass(f,m,land,'#ffffff',-7);f.globalCompositeOperation='destination-out';drawClass(f,m,land,'#000',0);
 m.foam=fc;
 // --- minimap (3 px / tile) ---
 const mm=mkCanvas(m.w*3,m.h*3),mx=mm.getContext('2d');
 mx.drawImage(wc,0,0,m.w*3,m.h*3);
 const colOf=t=>({[GRASS]:p.grass,[SAND]:p.shore,[MUD]:p.shore,[PATH]:p.path,[PLANK]:'#9a6a3a',[BRIDGE]:'#8a5a2a',[STONE]:p.stone,[CONC]:p.conc,[CLIFF]:p.cliff,[SNOW]:'#f4f8ff',[FIELD]:'#7a5634'})[t];
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const t=m.t[y*m.w+x];const col=colOf(t);if(col){mx.fillStyle=col;mx.fillRect(x*3,y*3,3,3)}if(m.obst[y*m.w+x]&&(t===GRASS||t===SAND||t===STONE)){mx.fillStyle='rgba(20,60,20,.45)';mx.fillRect(x*3,y*3,3,3)}}
 m.objs.forEach(o=>{if(o.k==='bld'||o.k==='barn'||o.k==='cabin'){mx.fillStyle='#6d4c3a';mx.fillRect(o.x/TS*3,o.y/TS*3,(o.w||TS)/TS*3,(o.h||TS)/TS*3)}});
 m.mini=mm;
}
function texture(c,m,inC,kind){
 const p=m.pal;
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  if(!inC(x,y))continue;const r=rng(x*928371+y*1237+kind.length*17+3),X=x*TS,Y=y*TS;
  if(kind==='grass'){
   if(r()<.5){c.fillStyle=rgba(shd(p.grass,r()<.5?.12:-.1),.5);ell(c,X+r()*TS,Y+r()*TS,8+r()*12,5+r()*7);c.fill()}
   c.strokeStyle=shd(p.grass,-.22);c.lineWidth=1.6;c.lineCap='round';
   for(let k=0;k<3;k++){const tx=X+6+r()*(TS-12),ty=Y+8+r()*(TS-12);c.beginPath();c.moveTo(tx-3,ty-4);c.lineTo(tx,ty);c.lineTo(tx+3,ty-5);c.moveTo(tx,ty);c.lineTo(tx,ty-6);c.stroke()}
  }else if(kind==='sand'){
   c.fillStyle=shd(p.shore,-.12);for(let k=0;k<5;k++){c.fillRect(X+r()*TS,Y+r()*TS,2,2)}
   c.fillStyle=shd(p.shore,.25);for(let k=0;k<3;k++){c.fillRect(X+r()*TS,Y+r()*TS,2,2)}
  }else if(kind==='path'){
   c.fillStyle=shd(p.path,-.18);for(let k=0;k<4;k++){ell(c,X+4+r()*(TS-8),Y+4+r()*(TS-8),1.5+r()*2,1.2+r()*1.5);c.fill()}
  }else if(kind==='stone'){
   c.strokeStyle=shd(p.stone,-.25);c.lineWidth=1.2;if(r()<.7){c.beginPath();const sx=X+r()*TS,sy=Y+r()*TS;c.moveTo(sx,sy);c.lineTo(sx+8-r()*16,sy+6);c.lineTo(sx+12-r()*24,sy+12);c.stroke()}
   c.fillStyle=shd(p.stone,.15);for(let k=0;k<2;k++){ell(c,X+r()*TS,Y+r()*TS,3+r()*3,2+r()*2);c.fill()}
  }else if(kind==='conc'){
   c.strokeStyle=shd(p.conc,-.12);c.lineWidth=1;c.strokeRect(X+.5,Y+.5,TS-1,TS-1);
   if(r()<.15){c.fillStyle='rgba(0,0,0,.06)';ell(c,X+r()*TS,Y+r()*TS,6,4);c.fill()}
  }else if(kind==='field'){
   for(let k=0;k<3;k++){const ry=Y+8+k*16;c.fillStyle='#5a3c22';c.fillRect(X,ry+6,TS,3);
    for(let q=0;q<4;q++){const px=X+6+q*12+(k%2)*4;c.fillStyle='#4f9a3a';ell(c,px,ry+2,4,4);c.fill();c.fillStyle='#6cc04a';ell(c,px-1,ry,2.2,2.2);c.fill()}}
  }
 }
}
function drawCliffs(c,m){
 const p=m.pal,isC=(x,y)=>{const b=bAt(m,x,y);return b===CLIFF||b===SNOW};
 // rocky south faces
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  if(!isC(x,y)||isC(x,y+1))continue;const X=x*TS,Y=y*TS;
  c.fillStyle=shd(p.cliff,-.35);rr(c,X-1,Y+TS*.35,TS+2,TS*.75,10);c.fill();
  c.strokeStyle=shd(p.cliff,-.5);c.lineWidth=2;c.beginPath();for(let k=1;k<4;k++){c.moveTo(X+k*12,Y+TS*.45);c.lineTo(X+k*12-3,Y+TS*1.02)}c.stroke();
 }
 drawClass(c,m,isC,shd(p.cliff,-.15),0);drawClass(c,m,isC,p.cliff,3);
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){if(!isC(x,y))continue;const r=rng(x*77+y*991),X=x*TS,Y=y*TS;
  c.fillStyle=shd(p.cliff,.18);for(let k=0;k<3;k++){const px=X+r()*TS,py=Y+r()*TS;c.beginPath();c.moveTo(px,py-6);c.lineTo(px+7,py+4);c.lineTo(px-7,py+4);c.closePath();c.fill()}
  c.fillStyle=shd(p.cliff,-.28);for(let k=0;k<2;k++){ell(c,X+r()*TS,Y+r()*TS,3,2);c.fill()}}
 const isS=(x,y)=>bAt(m,x,y)===SNOW;
 if(m.id==='deep'){ // volcano crater with lava
  drawClass(c,m,isS,'#3a2a26',0);drawClass(c,m,isS,'#b8401c',6);drawClass(c,m,isS,'#ff8a2a',14);
 }else{drawClass(c,m,isS,'#d9e6f2',0);drawClass(c,m,isS,'#f7fbff',4);
  for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){if(!isS(x,y))continue;const r=rng(x*31+y*7);c.fillStyle='rgba(150,180,210,.35)';ell(c,x*TS+r()*TS,y*TS+r()*TS,8,3);c.fill()}}
}
function drawPlanks(c,m){
 const isP=(x,y)=>{const t=tAt(m,x,y);return t===PLANK||t===BRIDGE};
 // shadows on the water first
 c.fillStyle='rgba(0,20,40,.28)';
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(isP(x,y)&&isWater(bAt(m,x,y)))c.fillRect(x*TS+5,y*TS+8,TS,TS);
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  const t=tAt(m,x,y);if(t!==PLANK&&t!==BRIDGE)continue;const X=x*TS,Y=y*TS;
  // boards run across the longer direction of the dock
  const run=(dx,dy)=>{let n=0,qx=x+dx,qy=y+dy;while(n<30&&isP(qx,qy)){n++;qx+=dx;qy+=dy}return n};
  const across=run(0,-1)+run(0,1)>run(-1,0)+run(1,0)?'h':'v';
  if(t===BRIDGE){
   c.fillStyle='#7a5230';c.fillRect(X,Y,TS,TS);
   const n=4;for(let k=0;k<n;k++){c.fillStyle=k%2?'#9b6a3c':'#8c5e34';if(across==='h'){rr(c,X-1,Y+k*TS/n+1,TS+2,TS/n-2,5)}else{rr(c,X+k*TS/n+1,Y-1,TS/n-2,TS+2,5)}c.fill();
    c.fillStyle='rgba(255,230,180,.18)';if(across==='h')c.fillRect(X,Y+k*TS/n+3,TS,2);else c.fillRect(X+k*TS/n+3,Y,2,TS)}
   c.fillStyle='#4e3219';
   if(across==='h'){if(!isP(x-1,y))c.fillRect(X,Y,5,TS);if(!isP(x+1,y))c.fillRect(X+TS-5,Y,5,TS)}else{if(!isP(x,y-1))c.fillRect(X,Y,TS,5);if(!isP(x,y+1))c.fillRect(X,Y+TS-5,TS,5)}
   continue;
  }
  const r=rng(x*13+y*7919);
  c.fillStyle='#8a5c33';c.fillRect(X,Y,TS,TS);
  const n=5;for(let k=0;k<n;k++){const sh=['#b58350','#a8784a','#bb8a56','#a37346','#b07f4e'][(k+x*3+y)%5];c.fillStyle=sh;
   if(across==='h')c.fillRect(X,Y+k*TS/n+.8,TS,TS/n-1.6);else c.fillRect(X+k*TS/n+.8,Y,TS/n-1.6,TS);}
  c.fillStyle='rgba(60,35,15,.55)';for(let k=0;k<n;k++){if(across==='h'){c.fillRect(X+3,Y+k*TS/n+4,2,2);c.fillRect(X+TS-5,Y+k*TS/n+4,2,2)}else{c.fillRect(X+k*TS/n+4,Y+3,2,2);c.fillRect(X+k*TS/n+4,Y+TS-5,2,2)}}
  if(r()<.3){c.fillStyle='rgba(70,40,20,.25)';c.fillRect(X+r()*TS*.7,Y+r()*TS*.7,10,2)}
  // posts where the dock meets water
  if(isWater(bAt(m,x,y))){c.fillStyle='#4a2f18';const post=(px,py)=>{ell(c,px,py,4.2,4.2);c.fill()};
   if(!isP(x-1,y)&&!(!isWater(bAt(m,x-1,y)))){post(X+4,Y+6);post(X+4,Y+TS-6)}
   if(!isP(x+1,y)&&isWater(bAt(m,x+1,y))){post(X+TS-4,Y+6);post(X+TS-4,Y+TS-6)}
   if(!isP(x,y+1)&&isWater(bAt(m,x,y+1))){post(X+6,Y+TS-4);post(X+TS-6,Y+TS-4)}}
 }
}
function drawFlat(c,f,m){
 const x=f.x,y=f.y;c.save();
 switch(f.k){
  case'flower':c.fillStyle='#3f8a2e';c.fillRect(x-.5,y-1,1,5);c.fillStyle=f.c;for(let k=0;k<5;k++){const a=k*1.2566;ell(c,x+Math.cos(a)*2.4,y-2+Math.sin(a)*2.4,1.9,1.9);c.fill()}c.fillStyle='#ffcc33';ell(c,x,y-2,1.3,1.3);c.fill();break;
  case'tuft':c.strokeStyle=shd(m.pal.grass,-.3);c.lineWidth=1.8;c.lineCap='round';c.beginPath();c.moveTo(x-5,y-6);c.lineTo(x-1,y+1);c.moveTo(x,y-9);c.lineTo(x,y+1);c.moveTo(x+5,y-6);c.lineTo(x+1,y+1);c.stroke();break;
  case'lily':{c.translate(x,y);c.rotate(f.rot);const s=f.s*12;c.fillStyle='#3e8f3a';c.beginPath();c.moveTo(0,0);c.arc(0,0,s,.35,Math.PI*2-.05);c.closePath();c.fill();c.strokeStyle='#2e6f2a';c.lineWidth=1;c.stroke();c.strokeStyle='rgba(255,255,255,.18)';c.beginPath();c.arc(0,0,s*.6,1,2.6);c.stroke();
   if(f.flower){c.rotate(-f.rot);for(let k=0;k<6;k++){const a=k*1.047;c.fillStyle=k%2?'#ffffff':'#ffc3de';ell(c,Math.cos(a)*3.5,-3+Math.sin(a)*3.5,3,2);c.fill()}c.fillStyle='#ffd24a';ell(c,0,-3,2,2);c.fill()}break}
  case'reed':c.strokeStyle='#4f7a2a';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x-2,y-20);c.moveTo(x+3,y);c.lineTo(x+5,y-16);c.moveTo(x-3,y);c.lineTo(x-7,y-13);c.stroke();c.fillStyle='#6b4226';rr(c,x-4.5,y-25,5,10,2.5);c.fill();break;
  case'oats':c.strokeStyle='#b39b55';c.lineWidth=1.5;c.beginPath();for(let k=-2;k<=2;k++){c.moveTo(x+k*2,y);c.quadraticCurveTo(x+k*3,y-10,x+k*5+2,y-16)}c.stroke();c.fillStyle='#d8c27a';for(let k=-2;k<=2;k+=2){ell(c,x+k*5+2,y-16,1.6,3.5);c.fill()}break;
  case'shell':c.translate(x,y);c.rotate(f.rot);c.fillStyle='#fff1e0';c.beginPath();c.moveTo(0,4);c.arc(0,0,5,Math.PI*.15,Math.PI*.85,true);c.closePath();c.fill();c.strokeStyle='#e0b48a';c.lineWidth=.8;c.beginPath();for(let k=-2;k<=2;k++){c.moveTo(0,4);c.lineTo(k*2,-4)}c.stroke();break;
  case'starfish':c.translate(x,y);c.rotate(f.rot);c.fillStyle='#ff8a5c';c.beginPath();for(let k=0;k<10;k++){const a=k*Math.PI/5-Math.PI/2,rr2=k%2?2.4:6.5;c.lineTo(Math.cos(a)*rr2,Math.sin(a)*rr2)}c.closePath();c.fill();break;
  case'towel':c.translate(x,y);c.rotate(-.1);c.fillStyle=f.c;c.fillRect(-14,-22,28,44);c.fillStyle='rgba(255,255,255,.6)';for(let k=0;k<4;k++)c.fillRect(-14,-18+k*11,28,3);break;
  case'canoe':c.translate(x,y);c.rotate(f.rot||0);c.fillStyle='rgba(0,0,0,.25)';ell(c,4,6,46,10);c.fill();c.fillStyle='#c0392b';c.beginPath();c.moveTo(-48,0);c.quadraticCurveTo(0,-16,48,0);c.quadraticCurveTo(0,16,-48,0);c.fill();c.fillStyle='#8e2a1f';c.beginPath();c.moveTo(-40,0);c.quadraticCurveTo(0,-10,40,0);c.quadraticCurveTo(0,10,-40,0);c.fill();c.fillStyle='#c79a5a';c.fillRect(-12,-8,4,16);c.fillRect(10,-8,4,16);c.strokeStyle='#8a5a2a';c.lineWidth=3;c.beginPath();c.moveTo(-6,14);c.lineTo(30,22);c.stroke();break;
  case'weed':c.strokeStyle='rgba(60,120,50,.75)';c.lineWidth=2.4;c.lineCap='round';c.beginPath();for(let k=0;k<4;k++){c.moveTo(x+k*3-4,y+6);c.quadraticCurveTo(x+k*3-8,y-4,x+k*3-3,y-12*f.s)}c.stroke();break;
  case'grassw':c.strokeStyle='rgba(70,140,90,.45)';c.lineWidth=2;c.beginPath();for(let k=0;k<6;k++){c.moveTo(x+k*4-10,y+4);c.lineTo(x+k*4-12,y-8*f.s)}c.stroke();break;
  case'rockw':c.fillStyle='rgba(0,0,0,.18)';ell(c,x+3,y+4,f.s*16,f.s*9);c.fill();c.fillStyle='#8a8f90';ell(c,x,y,f.s*15,f.s*10);c.fill();c.fillStyle='#a9aeae';ell(c,x-f.s*4,y-f.s*3,f.s*7,f.s*4);c.fill();break;
  case'riffle':c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2;c.beginPath();c.moveTo(x-10,y);c.quadraticCurveTo(x-4,y-4,x,y);c.quadraticCurveTo(x+4,y+4,x+10,y);c.stroke();break;
  case'fenceH':c.fillStyle='rgba(0,0,0,.18)';c.fillRect(x*1,y+TS*.62,TS,4);c.fillStyle='#e9dfc9';c.fillRect(x,y+TS*.28,TS,5);c.fillRect(x,y+TS*.46,TS,5);c.fillStyle='#cbbd9f';[x+4,x+TS-8].forEach(px=>c.fillRect(px,y+TS*.12,5,TS*.54));break;
  case'fenceV':c.fillStyle='#e9dfc9';c.fillRect(x+TS*.4,y,5,TS);c.fillRect(x+TS*.58,y,4,TS);c.fillStyle='#cbbd9f';c.fillRect(x+TS*.36,y+TS*.1,14,7);break;
  case'crater':{const g=c.createRadialGradient(x,y,4,x,y,70);g.addColorStop(0,'rgba(255,150,60,.45)');g.addColorStop(1,'rgba(255,90,30,0)');c.fillStyle=g;ell(c,x,y,78,48);c.fill();
   c.fillStyle='#2a1f1c';ell(c,x,y,58,34);c.fill();c.fillStyle='#4a3630';ell(c,x,y-3,50,28);c.fill();
   c.fillStyle='#b8401c';ell(c,x,y+2,40,21);c.fill();c.fillStyle='#ff7a1a';ell(c,x,y+3,32,16);c.fill();c.fillStyle='#ffc23a';[[-12,2,8,4],[10,6,7,3],[2,-2,5,2.5]].forEach(p=>{ell(c,x+p[0],y+p[1],p[2],p[3]);c.fill()});
   c.strokeStyle='rgba(60,30,20,.6)';c.lineWidth=3;c.beginPath();c.moveTo(x-30,y+4);c.quadraticCurveTo(x-10,y-6,x+6,y+8);c.moveTo(x+14,y-4);c.lineTo(x+26,y+6);c.stroke();break}
  case'wreck':c.fillStyle='rgba(20,30,40,.45)';c.translate(x,y);c.rotate(-.5);c.beginPath();c.moveTo(-70,0);c.quadraticCurveTo(0,-30,80,-6);c.quadraticCurveTo(0,26,-70,0);c.fill();c.fillStyle='#4a3b2c';c.fillRect(-6,-4,8,-60);c.fillRect(-26,-50,48,5);c.fillRect(30,-2,6,-40);break;
 }
 c.restore();
}

/* =====================================================================
   OBJECT / CHARACTER DRAWING (vector, every frame — stays crisp)
   ===================================================================== */
function windAmt(){return S.weather==='wind'?2.6:S.weather==='rain'?1.6:1}
function drawShadow(c,x,y,rx,ry,a=.25){c.fillStyle='rgba(0,0,0,'+a+')';ell(c,x,y,rx,ry);c.fill()}
function drawOak(c,o,t){const s=o.s||1,sw=Math.sin(t*1.3*windAmt()+o.ph)*1.6*windAmt();
 drawShadow(c,o.x+6,o.y-2,26*s,10*s);c.fillStyle='#6b4528';rr(c,o.x-5*s,o.y-24*s,10*s,24*s,3);c.fill();
 const cy=o.y-40*s;c.save();c.translate(sw,0);
 c.fillStyle='#2f7a34';ell(c,o.x,cy+4,26*s,20*s);c.fill();ell(c,o.x-14*s,cy+8,14*s,12*s);c.fill();ell(c,o.x+15*s,cy+7,14*s,12*s);c.fill();
 c.fillStyle='#3f9a40';ell(c,o.x-4*s,cy-2,21*s,16*s);c.fill();ell(c,o.x+10*s,cy-6,12*s,10*s);c.fill();
 c.fillStyle='#62bb52';ell(c,o.x-8*s,cy-8,9*s,7*s);c.fill();ell(c,o.x+6*s,cy-12,6*s,5*s);c.fill();
 if(o.fruit){c.fillStyle='#e74c3c';[[-10,2],[8,-2],[2,8],[-2,-8]].forEach(p=>{ell(c,o.x+p[0]*s,cy+p[1]*s,2.6,2.6);c.fill()})}
 c.restore()}
function drawPine(c,o,t){const s=o.s||1,sw=Math.sin(t*1.1*windAmt()+o.ph)*1.2*windAmt();
 drawShadow(c,o.x+6,o.y-2,20*s,8*s);c.fillStyle='#5b3a22';c.fillRect(o.x-4*s,o.y-16*s,8*s,16*s);
 const tiers=[[0,24,22],[16,19,20],[30,14,18]];c.save();c.translate(sw,0);
 tiers.forEach(([dy,w,h],i)=>{const by=o.y-12*s-dy*s;c.fillStyle=i===0?'#1e5a36':i===1?'#246a3e':'#2c7a46';c.beginPath();c.moveTo(o.x-w*s,by);c.lineTo(o.x+w*s,by);c.lineTo(o.x+sw*.3*i,by-h*s-12*s);c.closePath();c.fill();
  c.fillStyle='rgba(255,255,255,.08)';c.beginPath();c.moveTo(o.x-w*s*.7,by-2);c.lineTo(o.x,by-h*s-10*s);c.lineTo(o.x-2,by-2);c.closePath();c.fill();
  if(o.snow){c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.moveTo(o.x-w*s*.45,by-h*s*.55);c.lineTo(o.x,by-h*s-12*s);c.lineTo(o.x+w*s*.45,by-h*s*.55);c.quadraticCurveTo(o.x,by-h*s*.8,o.x-w*s*.45,by-h*s*.55);c.fill()}});
 c.restore()}
function drawPalm(c,o,t){const s=o.s||1,sw=Math.sin(t*1.2*windAmt()+o.ph)*2.2*windAmt(),lean=o.lean||((o.ph%1)-.5)*14;
 drawShadow(c,o.x+18,o.y-1,24*s,8*s,.2);
 c.strokeStyle='#8a6a42';c.lineWidth=7*s;c.lineCap='round';c.beginPath();c.moveTo(o.x,o.y-2);c.quadraticCurveTo(o.x+lean*.3,o.y-34*s,o.x+lean+sw,o.y-62*s);c.stroke();
 c.strokeStyle='#6e5232';c.lineWidth=1.5;for(let k=1;k<6;k++){const yy=o.y-k*11*s;c.beginPath();c.moveTo(o.x-4+lean*k/14,yy);c.lineTo(o.x+4+lean*k/14,yy);c.stroke()}
 const tx=o.x+lean+sw,ty=o.y-62*s;
 for(let k=0;k<7;k++){const a=k/7*Math.PI*2+Math.sin(t+o.ph+k)*.06,L=30*s;c.strokeStyle=k%2?'#2f8f3a':'#3faa48';c.lineWidth=7*s;c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(tx+Math.cos(a)*L*.6,ty+Math.sin(a)*L*.35-12,tx+Math.cos(a)*L,ty+Math.sin(a)*L*.55+4);c.stroke()}
 c.fillStyle='#6b4a22';[[-4,4],[4,5],[0,7]].forEach(p=>{ell(c,tx+p[0],ty+p[1],4,4);c.fill()})}
function drawMangrove(c,o,t){const s=o.s||1,sw=Math.sin(t*1.1+o.ph)*1;
 c.strokeStyle='#5a4128';c.lineWidth=2.4;for(let k=-3;k<=3;k++){c.beginPath();c.moveTo(o.x+k*7*s,o.y+6);c.quadraticCurveTo(o.x+k*4*s,o.y-18*s,o.x+k*2,o.y-26*s);c.stroke()}
 c.fillStyle='rgba(0,0,0,.15)';ell(c,o.x+4,o.y+4,30*s,10*s);c.fill();
 c.save();c.translate(sw,0);c.fillStyle='#24622f';ell(c,o.x,o.y-34*s,32*s,20*s);c.fill();c.fillStyle='#2f7a3a';ell(c,o.x-10*s,o.y-40*s,18*s,12*s);c.fill();ell(c,o.x+14*s,o.y-36*s,15*s,11*s);c.fill();c.fillStyle='#45964a';ell(c,o.x-6*s,o.y-46*s,9*s,6*s);c.fill();c.restore()}
function drawBush(c,o,t){drawShadow(c,o.x+3,o.y-1,15,5);c.fillStyle='#2f7d36';ell(c,o.x,o.y-9,16,11);c.fill();c.fillStyle='#3f9a44';ell(c,o.x-4,o.y-12,10,7);c.fill();c.fillStyle='#58b455';ell(c,o.x-6,o.y-14,4,3);c.fill();
 if((o.ph*10|0)%3===0){c.fillStyle='#e8435a';[[-6,-7],[5,-10],[2,-4]].forEach(p=>{ell(c,o.x+p[0],o.y+p[1],2,2);c.fill()})}}
function drawRock(c,o){const s=o.s||1;drawShadow(c,o.x+4,o.y-1,18*s,6*s);c.fillStyle='#7d7a76';c.beginPath();c.moveTo(o.x-17*s,o.y-2);c.lineTo(o.x-13*s,o.y-17*s);c.lineTo(o.x+2*s,o.y-23*s);c.lineTo(o.x+15*s,o.y-14*s);c.lineTo(o.x+17*s,o.y-2);c.closePath();c.fill();
 c.fillStyle='#9d9a94';c.beginPath();c.moveTo(o.x-12*s,o.y-14*s);c.lineTo(o.x+1*s,o.y-21*s);c.lineTo(o.x+8*s,o.y-14*s);c.lineTo(o.x-4*s,o.y-9*s);c.closePath();c.fill()}
function drawHay(c,o){drawShadow(c,o.x+4,o.y-1,20,7);c.fillStyle='#d9b453';rr(c,o.x-19,o.y-26,38,26,9);c.fill();c.fillStyle='#e9cc72';ell(c,o.x-10,o.y-13,9,12);c.fill();c.strokeStyle='#b8913a';c.lineWidth=1.5;c.beginPath();c.arc(o.x-10,o.y-13,5,0,6.28);c.stroke();c.strokeStyle='#a07a2a';c.beginPath();c.moveTo(o.x+6,o.y-26);c.lineTo(o.x+6,o.y);c.stroke()}
function drawLamp(c,o,t,dk){drawShadow(c,o.x+3,o.y-1,6,2.5);c.fillStyle='#2d3640';c.fillRect(o.x-2,o.y-44,4,44);c.fillRect(o.x-5,o.y-4,10,4);c.fillStyle=dk>.05?'#ffe7a0':'#cfd8dc';rr(c,o.x-6,o.y-56,12,13,3);c.fill();c.fillStyle='#2d3640';c.fillRect(o.x-7,o.y-58,14,3)}
function drawCrate(c,o){drawShadow(c,o.x+3,o.y-1,13,4);c.fillStyle='#b5834e';c.fillRect(o.x-12,o.y-20,24,20);c.strokeStyle='#7a5530';c.lineWidth=2;c.strokeRect(o.x-12,o.y-20,24,20);c.beginPath();c.moveTo(o.x-12,o.y-20);c.lineTo(o.x+12,o.y);c.stroke()}
function drawMailbox(c,o){c.fillStyle='#5b3a22';c.fillRect(o.x-2,o.y-20,4,20);c.fillStyle='#2b6cb0';rr(c,o.x-9,o.y-30,18,12,5);c.fill();c.fillStyle='#e74c3c';c.fillRect(o.x+7,o.y-36,3,9)}
function drawUmbrella(c,o,t){const sw=Math.sin(t*2+o.ph)*.03*windAmt();drawShadow(c,o.x+10,o.y-1,30,11,.18);c.fillStyle='#ddd';c.fillRect(o.x-1.5,o.y-48,3,48);
 c.save();c.translate(o.x,o.y-50);c.rotate(sw);for(let k=0;k<8;k++){c.fillStyle=k%2?'#ffffff':o.c;c.beginPath();c.moveTo(0,0);c.arc(0,4,34,Math.PI+k*Math.PI/8,Math.PI+(k+1)*Math.PI/8);c.closePath();c.fill()}c.restore()}
function drawCow(c,o,t){const d=o.dir||1,nod=Math.sin(t*1.3+o.ph)*2;c.save();c.translate(o.x,o.y);c.scale(d,1);drawShadow(c,0,0,22,6);
 c.fillStyle='#3a2a22';[-14,-6,8,14].forEach(px=>c.fillRect(px,-12,4,12));
 c.fillStyle='#fafafa';rr(c,-20,-32,38,22,10);c.fill();c.fillStyle='#2b2b2b';ell(c,-8,-24,6,5);c.fill();ell(c,8,-27,5,4);c.fill();
 c.fillStyle='#fafafa';ell(c,22,-30+nod,9,8);c.fill();c.fillStyle='#f5b5b5';ell(c,27,-27+nod,5,4);c.fill();c.fillStyle='#222';ell(c,21,-33+nod,1.5,1.5);c.fill();
 c.strokeStyle='#3a2a22';c.lineWidth=2;c.beginPath();c.moveTo(-20,-28);c.quadraticCurveTo(-26,-20+Math.sin(t*3+o.ph)*3,-24,-12);c.stroke();c.restore()}
function drawTent(c,o){drawShadow(c,o.x+4,o.y,34,8);c.fillStyle='#e07a2e';c.beginPath();c.moveTo(o.x-34,o.y);c.lineTo(o.x,o.y-40);c.lineTo(o.x+34,o.y);c.closePath();c.fill();c.fillStyle='#b85a1a';c.beginPath();c.moveTo(o.x-8,o.y);c.lineTo(o.x,o.y-28);c.lineTo(o.x+8,o.y);c.closePath();c.fill()}
function drawFire(c,o,t){c.fillStyle='#5b3a22';c.save();c.translate(o.x,o.y);c.rotate(.5);c.fillRect(-12,-3,24,6);c.rotate(-1);c.fillRect(-12,-3,24,6);c.restore();
 c.fillStyle='#7a7a7a';for(let k=0;k<7;k++){const a=k/7*6.28;ell(c,o.x+Math.cos(a)*14,o.y+Math.sin(a)*7,3.5,3);c.fill()}
 const f=Math.sin(t*14+o.ph)*2;c.fillStyle='#ff7a1a';c.beginPath();c.moveTo(o.x-8,o.y);c.quadraticCurveTo(o.x-6,o.y-16-f,o.x,o.y-24-f);c.quadraticCurveTo(o.x+6,o.y-14,o.x+8,o.y);c.fill();c.fillStyle='#ffd23f';c.beginPath();c.moveTo(o.x-4,o.y);c.quadraticCurveTo(o.x,o.y-14+f,o.x+4,o.y);c.fill()}
function drawWindmill(c,o,t){drawShadow(c,o.x+6,o.y,16,5);c.fillStyle='#cfd5da';c.beginPath();c.moveTo(o.x-10,o.y);c.lineTo(o.x-3,o.y-84);c.lineTo(o.x+3,o.y-84);c.lineTo(o.x+10,o.y);c.closePath();c.fill();
 c.strokeStyle='#9aa3aa';c.lineWidth=1.5;c.beginPath();for(let k=1;k<6;k++){c.moveTo(o.x-10+k*1.4,o.y-k*16);c.lineTo(o.x+10-k*1.4,o.y-k*16)}c.stroke();
 c.save();c.translate(o.x,o.y-86);c.rotate(t*(S.weather==='wind'?3:1.2));c.fillStyle='#e9eef2';for(let k=0;k<12;k++){c.rotate(Math.PI/6);c.fillRect(-2,0,4,24);c.fillStyle=k%2?'#e9eef2':'#c74b3a'}c.restore();
 c.fillStyle='#c74b3a';ell(c,o.x,o.y-86,4,4);c.fill();c.fillStyle='#c74b3a';c.beginPath();c.moveTo(o.x+2,o.y-86);c.lineTo(o.x+26,o.y-80);c.lineTo(o.x+26,o.y-92);c.closePath();c.fill()}
function drawSilo(c,o){const x=o.x,y=o.y;drawShadow(c,x+8,y-2,26,8);c.fillStyle='#c9cfd4';rr(c,x-22,y-110,44,108,6);c.fill();c.fillStyle='#aab2b8';c.fillRect(x+8,y-110,14,108);
 c.strokeStyle='#9aa3aa';c.lineWidth=1.5;c.beginPath();for(let k=1;k<9;k++){c.moveTo(x-22,y-110+k*12);c.lineTo(x+22,y-110+k*12)}c.stroke();c.fillStyle='#8f2f24';c.beginPath();c.ellipse(x,y-110,22,16,0,Math.PI,0);c.fill()}
function drawBarn(c,o,t,dk){const x=o.x,y=o.y,w=o.w,h=o.h,wy=y+h-1.6*TS;
 c.fillStyle='rgba(0,0,0,.22)';c.fillRect(x+10,y+h-8,w,14);
 c.fillStyle='#b83a2e';c.fillRect(x,wy,w,1.6*TS);c.strokeStyle='#962c22';c.lineWidth=1.5;c.beginPath();for(let k=1;k<w/8;k++){c.moveTo(x+k*8,wy);c.lineTo(x+k*8,wy+1.6*TS)}c.stroke();
 // big doors
 const dx=x+w/2-26;c.fillStyle='#a3322a';c.fillRect(dx,wy+18,52,1.6*TS-18);c.strokeStyle='#fff';c.lineWidth=4;c.strokeRect(dx,wy+18,52,1.6*TS-18);c.beginPath();c.moveTo(dx,wy+18);c.lineTo(dx+52,y+h);c.moveTo(dx+52,wy+18);c.lineTo(dx,y+h);c.moveTo(dx+26,wy+18);c.lineTo(dx+26,y+h);c.stroke();
 // gambrel roof
 const top=y-.9*TS;c.fillStyle='#5b5f66';c.beginPath();c.moveTo(x-8,wy+6);c.lineTo(x+w+8,wy+6);c.lineTo(x+w-6,(top+wy)/2+8);c.lineTo(x+w*.5,top);c.lineTo(x+6,(top+wy)/2+8);c.closePath();c.fill();
 c.fillStyle='#6f747c';c.beginPath();c.moveTo(x+6,(top+wy)/2+8);c.lineTo(x+w*.5,top);c.lineTo(x+w-6,(top+wy)/2+8);c.closePath();c.fill();
 c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=1.5;c.beginPath();for(let k=1;k<7;k++){const yy=top+k*((wy-top)/7);c.moveTo(x,yy);c.lineTo(x+w,yy)}c.stroke();
 c.fillStyle='#fff';c.beginPath();c.arc(x+w/2,wy-12,10,0,6.28);c.fill();c.fillStyle=dk>.1?'#ffe08a':'#3a3a3a';c.beginPath();c.arc(x+w/2,wy-12,7,0,6.28);c.fill()}
function drawCabin(c,o,t,dk){const x=o.x,w=o.w,h=o.h,fy=o.y,wy=fy-1.3*TS;   // o.y = front (ground) line
 c.fillStyle='rgba(0,0,0,.22)';c.fillRect(x+10,fy-6,w,12);
 c.fillStyle='#7a5032';c.fillRect(x,wy,w,1.3*TS);c.fillStyle='#8f6040';for(let k=0;k<6;k++){rr(c,x-3,wy+k*10.4+1,w+6,8.4,4);c.fill()}
 c.fillStyle='#4b3019';c.fillRect(x+w/2-12,wy+18,24,1.3*TS-18);
 c.fillStyle=dk>.05?'#ffd27a':'#a8d8f0';c.fillRect(x+12,wy+18,20,16);c.fillRect(x+w-32,wy+18,20,16);c.strokeStyle='#4b3019';c.lineWidth=2;c.strokeRect(x+12,wy+18,20,16);c.strokeRect(x+w-32,wy+18,20,16);
 const top=fy-h-.5*TS;c.fillStyle='#3d5a3a';c.beginPath();c.moveTo(x-10,wy+6);c.lineTo(x+w+10,wy+6);c.lineTo(x+w-10,top);c.lineTo(x+10,top);c.closePath();c.fill();
 c.strokeStyle='rgba(0,0,0,.2)';c.lineWidth=1.5;c.beginPath();for(let k=1;k<6;k++){const yy=top+k*(wy+6-top)/6;c.moveTo(x-8,yy);c.lineTo(x+w+8,yy)}c.stroke();
 c.fillStyle='#6d6a66';c.fillRect(x+w-26,top-18,12,24);
 if(Math.random()<.04)fx.push({k:'smoke',x:x+w-20,y:top-20,t:0,life:3})}
function drawLighthouse(c,o,t,dk){const x=o.x,y=o.y;drawShadow(c,x+20,y-4,40,12,.25);
 c.fillStyle='#e8e4da';rr(c,x-30,y-34,60,30,6);c.fill();c.fillStyle='#b23a2e';c.fillRect(x-30,y-34,60,6);
 const H=150;for(let k=0;k<5;k++){const y0=y-30-k*H/5,y1=y0-H/5,w0=20-k*1.6,w1=20-(k+1)*1.6;c.fillStyle=k%2?'#ffffff':'#d63a2e';c.beginPath();c.moveTo(x-w0,y0);c.lineTo(x+w0,y0);c.lineTo(x+w1,y1);c.lineTo(x-w1,y1);c.closePath();c.fill()}
 c.fillStyle='rgba(0,0,0,.12)';c.beginPath();c.moveTo(x+4,y-30);c.lineTo(x+20,y-30);c.lineTo(x+12,y-30-H);c.lineTo(x+2,y-30-H);c.fill();
 const ty=y-30-H;c.fillStyle='#2b2f35';c.fillRect(x-17,ty-4,34,5);c.fillStyle=dk>.05?'#fff3b0':'#bfe8ff';c.fillRect(x-10,ty-22,20,18);c.strokeStyle='#2b2f35';c.lineWidth=2;c.strokeRect(x-10,ty-22,20,18);
 c.fillStyle='#d63a2e';c.beginPath();c.moveTo(x-13,ty-22);c.lineTo(x,ty-36);c.lineTo(x+13,ty-22);c.closePath();c.fill();o.lampY=ty-13}
function drawTower(c,o,t,dk){const x=o.x,y=o.y;drawShadow(c,x+12,y-2,40,10);c.fillStyle='#e9edf0';c.fillRect(x-30,y-100,60,100);c.fillStyle='#1d4f7a';c.fillRect(x-36,y-112,72,14);
 c.fillStyle=dk>.05?'#ffe08a':'#8ad0f0';for(let r2=0;r2<3;r2++)for(let k=0;k<3;k++)c.fillRect(x-24+k*18,y-90+r2*26,12,14);
 c.fillStyle='#2b2f35';c.fillRect(x-1,y-140,2,30);c.fillStyle='#e74c3c';c.beginPath();c.moveTo(x+1,y-140);c.lineTo(x+20,y-134+Math.sin(t*4)*2);c.lineTo(x+1,y-128);c.fill()}
function drawStilt(c,o,t,dk){const x=o.x,y=o.y,w=o.w;c.fillStyle='rgba(0,30,40,.3)';c.fillRect(x-w/2+8,y-4,w,14);
 c.fillStyle='#5a4128';[-w/2+6,-w/2+40,w/2-12,w/2-46].forEach(px=>c.fillRect(x+px,y-30,6,32));
 c.fillStyle='#a87a48';c.fillRect(x-w/2-6,y-38,w+12,10);
 c.fillStyle='#ffd9a0';c.fillRect(x-w/2+6,y-38-1.1*TS,w-12,1.1*TS);c.fillStyle='#4aa8c8';c.fillRect(x-14,y-38-36,28,36);
 c.fillStyle=dk>.05?'#ffd27a':'#bfe8ff';c.fillRect(x-w/2+14,y-38-40,20,16);c.fillRect(x+w/2-34,y-38-40,20,16);
 const top=y-38-1.1*TS-1.2*TS;c.fillStyle='#d8b25a';c.beginPath();c.moveTo(x-w/2-10,y-38-1.1*TS+6);c.lineTo(x+w/2+10,y-38-1.1*TS+6);c.lineTo(x+w/2-16,top);c.lineTo(x-w/2+16,top);c.closePath();c.fill();
 c.strokeStyle='rgba(120,80,20,.35)';c.lineWidth=1.5;c.beginPath();for(let k=-6;k<=6;k++){c.moveTo(x+k*10,top);c.lineTo(x+k*13,y-38-1.1*TS+6)}c.stroke()}
function drawShip(c,o,t,dk){const x=o.x,y=o.y,L=o.len*TS,bob=Math.sin(t*.9)*1.2;c.save();c.translate(x,y+bob);
 c.fillStyle='rgba(0,20,40,.3)';ell(c,8,14,L/2+6,30);c.fill();
 c.fillStyle='#24303e';c.beginPath();c.moveTo(-L/2,-26);c.lineTo(L/2-30,-26);c.quadraticCurveTo(L/2+20,0,L/2-30,26);c.lineTo(-L/2,26);c.closePath();c.fill();
 c.fillStyle='#b23a2e';c.beginPath();c.moveTo(-L/2,18);c.lineTo(L/2-30,18);c.quadraticCurveTo(L/2+8,10,L/2-8,16);c.lineTo(L/2-30,26);c.lineTo(-L/2,26);c.closePath();c.fill();
 c.fillStyle='#8a8f96';c.beginPath();c.moveTo(-L/2+6,-20);c.lineTo(L/2-34,-20);c.quadraticCurveTo(L/2+4,0,L/2-34,20);c.lineTo(-L/2+6,20);c.closePath();c.fill();
 c.fillStyle='#f2f2f2';rr(c,-L/2+20,-30,110,44,6);c.fill();c.fillStyle=dk>.05?'#ffe08a':'#4a6a8a';for(let k=0;k<7;k++)c.fillRect(-L/2+28+k*14,-22,9,8);
 c.fillStyle='#f2f2f2';rr(c,-L/2+40,-56,60,30,5);c.fill();c.fillStyle='#2a4a6a';c.fillRect(-L/2+46,-50,48,8);
 c.fillStyle='#e0b020';c.fillRect(-L/2+70,-84,16,30);c.fillStyle='#222';c.fillRect(-L/2+70,-88,16,6);
 c.fillStyle='#c9b34a';for(let k=0;k<4;k++){c.fillStyle=['#e67e22','#3498db','#27ae60','#c0392b'][k];c.fillRect(-L/2+150+k*34,-18,30,16)}
 c.restore();if(Math.random()<.05)fx.push({k:'smoke',x:x-L/2+78,y:y-90,t:0,life:3.5})}
function drawBoat(c,o,t,dk){const L=o.len*TS,bob=o.bob?Math.sin(t*1.6+o.ph)*1.6:0,rock=o.bob?Math.sin(t*1.1+o.ph)*.03:0;
 c.save();c.translate(o.x,o.y+bob);c.rotate((o.rot||0)+rock);
 c.fillStyle='rgba(0,20,40,.28)';ell(c,5,8,L/2+4,o.kind==='canoe'?10:L*.2+4);c.fill();
 const W=o.kind==='canoe'?10:o.kind==='charter'?L*.21:L*.19;
 c.fillStyle=o.kind==='canoe'?o.col:'#ffffff';c.beginPath();c.moveTo(-L/2,-W*.8);c.lineTo(L*.2,-W);c.quadraticCurveTo(L*.48,-W*.7,L/2,0);c.quadraticCurveTo(L*.48,W*.7,L*.2,W);c.lineTo(-L/2,W*.8);c.closePath();c.fill();
 c.strokeStyle=o.kind==='canoe'?shd(o.col,-.3):o.trim;c.lineWidth=o.kind==='canoe'?2:4;c.stroke();
 if(o.kind==='canoe'){c.fillStyle=shd(o.col,-.25);c.beginPath();c.moveTo(-L/2+6,0);c.quadraticCurveTo(0,-W*.75,L/2-6,0);c.quadraticCurveTo(0,W*.75,-L/2+6,0);c.fill();c.fillStyle='#c79a5a';c.fillRect(-10,-W*.6,4,W*1.2);c.fillRect(10,-W*.6,4,W*1.2)}
 else{c.fillStyle='#e9e1cf';c.beginPath();c.moveTo(-L/2+5,-W*.6);c.lineTo(L*.18,-W*.78);c.quadraticCurveTo(L*.42,-W*.5,L*.44,0);c.quadraticCurveTo(L*.42,W*.5,L*.18,W*.78);c.lineTo(-L/2+5,W*.6);c.closePath();c.fill();
  if(o.kind==='skiff'){c.fillStyle='#b5834e';c.fillRect(-L*.1,-W*.6,8,W*1.2);c.fillRect(L*.12,-W*.6,8,W*1.2);c.fillStyle='#2b2f35';rr(c,-L/2-10,-7,14,14,3);c.fill();c.fillStyle=o.trim;c.fillRect(-L/2-4,-3,6,6)}
  else{const cw=o.kind==='charter'?L*.34:L*.3;c.fillStyle='#f8f8f8';rr(c,-cw*.6,-W*.55,cw,W*1.1,6);c.fill();c.fillStyle=dk>.05?'#ffe08a':'#2a4a6a';c.fillRect(cw*.2,-W*.45,6,W*.9);
   c.fillStyle=o.trim;c.fillRect(-cw*.6,-W*.55,cw,4);c.strokeStyle='#9aa3aa';c.lineWidth=1.5;c.strokeRect(-cw*.45,-W*.4,cw*.55,W*.8);
   if(o.kind==='charter'){c.strokeStyle='#cfd5da';c.lineWidth=2;c.beginPath();c.moveTo(-cw*.2,-W*.3);c.lineTo(-cw*.3,-W*2.4);c.moveTo(-cw*.2,W*.3);c.lineTo(-cw*.3,W*2.4);c.stroke();
    c.fillStyle='#3a3f45';c.fillRect(-L/2+4,-W*.5,10,W);c.strokeStyle='#3a3f45';c.lineWidth=2;for(let k=-1;k<=1;k++){c.beginPath();c.moveTo(-L/2+10,k*W*.35);c.lineTo(-L/2-14,k*W*.35-k*6);c.stroke()}}
  }}
 c.restore()}
function drawBoard(c,o,t){const x=o.x,y=o.y,w=o.w;drawShadow(c,x+w/2+5,y+TS*.85,w*.5,7);
 c.fillStyle='#5b3a22';c.fillRect(x+10,y-10,6,TS*.85+10);c.fillRect(x+w-16,y-10,6,TS*.85+10);
 c.fillStyle='#7a5230';rr(c,x+2,y-TS*.75,w-4,TS*1.05,5);c.fill();c.fillStyle='#c89a5e';rr(c,x+7,y-TS*.68,w-14,TS*.9,3);c.fill();
 const ps=[['#fff',-.08,14,-28],['#ffe9a8',.06,44,-24],['#d8f0ff',-.04,30,-6]];ps.forEach(p=>{c.save();c.translate(x+p[2],y+p[3]);c.rotate(p[1]);c.fillStyle=p[0];c.fillRect(-10,-9,22,18);c.fillStyle='#e74c3c';ell(c,1,-7,2,2);c.fill();c.fillStyle='rgba(0,0,0,.35)';for(let k=0;k<3;k++)c.fillRect(-7,-3+k*4,16,1.5);c.restore()});
 c.fillStyle='#ffcc33';c.beginPath();c.moveTo(x+w-34,y-26);c.lineTo(x+w-14,y-26);c.quadraticCurveTo(x+w-15,y-10,x+w-24,y-8);c.quadraticCurveTo(x+w-33,y-10,x+w-34,y-26);c.fill();c.fillRect(x+w-26,y-8,4,6);c.fillRect(x+w-31,y-3,14,4)}

/* ---- buildings: slanted 3/4 view with roof, front wall, door, windows ---- */
function drawBuilding(c,b,t,dk){
 const st=M.pal.wall,info=BLD[b.type],x=b.x,y=b.y,w=b.w,h=b.h,fy=y+h;
 const wallH=(b.type==='office'?2.1:1.3)*TS,wy=fy-wallH;
 c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.moveTo(x+w,fy-wallH*.4);c.lineTo(x+w+16,fy-wallH*.2);c.lineTo(x+w+16,fy+10);c.lineTo(x+8,fy+10);c.lineTo(x,fy);c.closePath();c.fill();
 if(b.type==='trivia')return drawHut(c,b,t,dk);
 // wall
 const wall=b.type==='office'?'#b5553c':b.type==='aquarium'?'#dff4fb':st.c;
 c.fillStyle=wall;c.fillRect(x,wy,w,wallH);
 const tex=b.type==='office'?'brick':b.type==='aquarium'?'plaster':st.tex;
 c.strokeStyle=shd(wall,-.22);c.lineWidth=1.2;c.beginPath();
 if(tex==='boards'){for(let k=1;k<w/10;k++){c.moveTo(x+k*10,wy);c.lineTo(x+k*10,fy)}}
 else if(tex==='logs'){c.stroke();for(let k=0;k<Math.floor(wallH/11);k++){c.fillStyle=k%2?shd(wall,.08):wall;rr(c,x-3,wy+k*11+1,w+6,9.5,4.5);c.fill()}c.beginPath()}
 else if(tex==='brick'||tex==='stone'){const bh=tex==='brick'?8:14,bw=tex==='brick'?18:24;for(let r2=0;r2*bh<wallH;r2++){const yy=wy+r2*bh;c.moveTo(x,yy);c.lineTo(x+w,yy);for(let k=(r2%2?bw/2:0);k<w;k+=bw){c.moveTo(x+k,yy);c.lineTo(x+k,yy+bh)}}}
 c.stroke();
 c.fillStyle='rgba(0,0,0,.12)';c.fillRect(x,fy-6,w,6);
 // windows
 const win=(wx2,wy2,ww,wh)=>{c.fillStyle=st.trim;c.fillRect(wx2-3,wy2-3,ww+6,wh+6);c.fillStyle=dk>.05?'#ffd77a':'#9fd8f2';c.fillRect(wx2,wy2,ww,wh);c.fillStyle=dk>.05?'rgba(255,255,255,.25)':'rgba(255,255,255,.5)';c.fillRect(wx2+2,wy2+2,ww*.35,wh*.4);c.fillStyle=st.trim;c.fillRect(wx2+ww/2-1,wy2,2,wh);c.fillRect(wx2,wy2+wh/2-1,ww,2)};
 const dw=30,dh=Math.min(46,wallH-8),dx=x+w/2-dw/2;
 if(b.type==='office'){for(let k=0;k<4;k++){const wx2=x+10+k*(w-20)/4+4;if(Math.abs(wx2+10-(x+w/2))>24)win(wx2,wy+12,20,18);win(wx2,wy+12,20,18)}
  win(x+12,fy-40,22,20);win(x+w-34,fy-40,22,20)}
 else if(b.type==='aquarium'){c.fillStyle='#1f6f9a';c.fillRect(x+8,wy+10,dx-x-18,wallH-24);c.fillRect(dx+dw+10,wy+10,x+w-(dx+dw)-18,wallH-24);
  for(let k=0;k<3;k++){const fx2=x+14+((t*20+k*37)%(dx-x-30)),fy2=wy+18+k*10;c.fillStyle=['#ffb347','#ff6fae','#7fe08a'][k];ell(c,fx2,fy2,5,3);c.fill();c.beginPath();c.moveTo(fx2-5,fy2);c.lineTo(fx2-9,fy2-3);c.lineTo(fx2-9,fy2+3);c.fill()}}
 else{win(x+10,wy+16,22,18);win(x+w-32,wy+16,22,18)}
 // door
 c.fillStyle='#5a3a20';rr(c,dx-3,fy-dh-3,dw+6,dh+3,4);c.fill();c.fillStyle=b.type==='aquarium'?'#2a86b8':'#8a5a30';c.fillRect(dx,fy-dh,dw,dh);
 c.fillStyle='rgba(255,255,255,.12)';c.fillRect(dx+3,fy-dh+3,dw-6,dh*.4);c.fillStyle='#ffd24a';ell(c,dx+dw-6,fy-dh/2,2.2,2.2);c.fill();
 c.fillStyle='rgba(120,80,40,.5)';c.fillRect(dx-6,fy,dw+12,6);
 // roof
 const top=y-.55*TS,eave=wy+7;
 if(b.type==='aquarium'){
  c.fillStyle='#9fb3bd';c.fillRect(x-4,eave-10,w+8,10);
  c.fillStyle='rgba(120,210,240,.75)';c.beginPath();c.ellipse(x+w/2,eave-10,w/2-4,eave-10-top,0,Math.PI,0);c.fill();
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=2;c.beginPath();for(let k=1;k<4;k++){c.ellipse(x+w/2,eave-10,(w/2-4)*k/4,eave-10-top,0,Math.PI,0)}c.stroke();
  c.beginPath();c.moveTo(x+4,eave-10);c.lineTo(x+w-4,eave-10);c.stroke();
  for(let k=0;k<4;k++){const a=t*.6+k*1.6,fx2=x+w/2+Math.cos(a)*(w/2-24),fy2=eave-22-Math.abs(Math.sin(a*1.3))*(eave-top-40)-k*4,d=-Math.sin(a)>0?1:-1;c.fillStyle=['#ff8c42','#ffd23f','#4aa8ff','#ff5fa2'][k];ell(c,fx2,fy2,7,4);c.fill();c.beginPath();c.moveTo(fx2-7*d,fy2);c.lineTo(fx2-12*d,fy2-4);c.lineTo(fx2-12*d,fy2+4);c.fill()}
  c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.ellipse(x+w*.35,top+18,10,6,-.5,0,6.28);c.fill();
 }else if(b.type==='office'){
  c.fillStyle='#5a3a2a';c.fillRect(x-6,top+10,w+12,eave-top-10);c.fillStyle='#7a5a44';c.fillRect(x-2,top+14,w+4,eave-top-20);
  c.fillStyle='#8f7a66';c.fillRect(x+10,top+20,24,16);c.fillStyle='#d8d8d8';c.fillRect(x+w-40,top+18,26,14);
  c.fillStyle='#2b2f35';c.fillRect(x+w/2,top-40,2,52);c.fillStyle='#4cd187';c.beginPath();c.moveTo(x+w/2+2,top-40);c.lineTo(x+w/2+28,top-33+Math.sin(t*4)*2);c.lineTo(x+w/2+2,top-26);c.fill();
  c.font='bold 18px system-ui,sans-serif';c.textAlign='center';c.fillStyle='#ffd24a';c.fillText('$',x+w/2-20,top+32);
 }else{
  const ov=8;c.fillStyle=shd(info.roof,-.25);c.beginPath();c.moveTo(x-ov,eave+4);c.lineTo(x+w+ov,eave+4);c.lineTo(x+w-.3*TS,top);c.lineTo(x+.3*TS,top);c.closePath();c.fill();
  c.fillStyle=info.roof;c.beginPath();c.moveTo(x-ov,eave);c.lineTo(x+w+ov,eave);c.lineTo(x+w-.3*TS,top);c.lineTo(x+.3*TS,top);c.closePath();c.fill();
  c.strokeStyle=shd(info.roof,-.2);c.lineWidth=1.5;c.beginPath();const rows=Math.floor((eave-top)/9);for(let k=1;k<rows;k++){const yy=top+k*(eave-top)/rows,f=(yy-top)/(eave-top),xl=lerp(x+.3*TS,x-ov,f),xr=lerp(x+w-.3*TS,x+w+ov,f);c.moveTo(xl,yy);c.lineTo(xr,yy)}c.stroke();
  c.fillStyle=shd(info.roof,.25);c.fillRect(x+.3*TS,top-3,w-.6*TS,6);
  c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.moveTo(x+.3*TS,top);c.lineTo(x+w*.45,top);c.lineTo(x+w*.3,eave);c.lineTo(x-ov,eave);c.closePath();c.fill();
  // chimney
  if(b.type==='shop'){c.fillStyle='#8a6a5a';c.fillRect(x+w-.3*TS-26,top-14,14,24)}
 }
 // awnings + props
 if(info.awn){const ay=wy-2,ah=20;for(let k=0;k*16<w+12;k++){c.fillStyle=info.awn[k%2];c.beginPath();const ax=x-6+k*16,aw=Math.min(16,x+w+6-ax);c.moveTo(ax,ay);c.lineTo(ax+aw,ay);c.lineTo(ax+aw,ay+ah);c.quadraticCurveTo(ax+aw/2,ay+ah+7,ax,ay+ah);c.closePath();c.fill()}
  c.fillStyle='rgba(0,0,0,.15)';c.fillRect(x-6,ay+ah+2,w+12,4);}
 if(b.type==='market'){[[x+6,fy-4],[x+w-28,fy-4]].forEach(([cx2,cy2],k)=>{c.fillStyle='#d6e9f5';c.fillRect(cx2,cy2-16,24,16);c.fillStyle='#8ac6e8';c.fillRect(cx2,cy2-16,24,4);for(let q=0;q<3;q++){c.fillStyle=['#c0c8cc','#e0a070','#9ab0bb'][(q+k)%3];ell(c,cx2+5+q*7,cy2-12,5,2.5);c.fill()}})}
 if(b.type==='shop'){c.strokeStyle='#5b3a22';c.lineWidth=2;for(let k=0;k<4;k++){c.beginPath();c.moveTo(x+w-30+k*6,fy-2);c.lineTo(x+w-34+k*7,fy-58);c.stroke()}c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=.8;c.beginPath();c.moveTo(x+w-34,fy-58);c.lineTo(x+w-34,fy-40);c.stroke();
  c.fillStyle='#3a6fd0';rr(c,x+6,fy-20,22,18,3);c.fill();c.fillStyle='#ffd24a';c.fillRect(x+14,fy-24,6,4)}
}
function drawHut(c,b,t,dk){const x=b.x,y=b.y,w=b.w,h=b.h,fy=y+h,cx=x+w/2;
 c.fillStyle='#c49a6c';rr(c,x+6,fy-1.25*TS,w-12,1.25*TS,8);c.fill();c.strokeStyle='#a37a4c';c.lineWidth=1.5;c.beginPath();for(let k=1;k<(w-12)/9;k++){c.moveTo(x+6+k*9,fy-1.25*TS);c.lineTo(x+6+k*9,fy)}c.stroke();
 c.fillStyle='#5a3a20';rr(c,cx-15,fy-44,30,44,14);c.fill();c.fillStyle='#7a4a28';rr(c,cx-12,fy-41,24,41,12);c.fill();
 c.fillStyle=dk>.05?'#ffd77a':'#9fd8f2';ell(c,x+22,fy-34,8,8);c.fill();ell(c,x+w-22,fy-34,8,8);c.fill();
 const top=y-.3*TS,eave=fy-1.25*TS+10;c.fillStyle='#b88a3a';c.beginPath();c.moveTo(x-12,eave+4);c.quadraticCurveTo(cx,eave+18,x+w+12,eave+4);c.lineTo(cx,top);c.closePath();c.fill();
 c.fillStyle='#d8b25a';c.beginPath();c.moveTo(x-10,eave);c.quadraticCurveTo(cx,eave+12,x+w+10,eave);c.lineTo(cx,top);c.closePath();c.fill();
 c.strokeStyle='rgba(140,95,30,.55)';c.lineWidth=1.3;c.beginPath();for(let k=-8;k<=8;k++){c.moveTo(cx,top+4);c.lineTo(cx+k*(w/14),eave+6-Math.abs(k)*.6)}c.stroke();
 c.fillStyle='#7a4fd0';ell(c,cx,(top+eave)/2+6,15,15);c.fill();c.font='bold 22px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText('?',cx,(top+eave)/2+7);c.textBaseline='alphabetic';
 // little flag
 c.fillStyle='#5b3a22';c.fillRect(cx-1,top-22,2,24);c.fillStyle='#ffcc33';c.beginPath();c.moveTo(cx+1,top-22);c.lineTo(cx+16,top-17+Math.sin(t*5)*1.5);c.lineTo(cx+1,top-12);c.fill()}

/* ---- people: original kid angler + NPC anglers ---- */
const SKINS=['#f1c9a5','#e0ac7e','#c68a5a','#8d5a3a','#f6d7b8'];
function npcLook(name,n){const h=hash(name),r=rng(h);
 const shirts=['#e67e22','#3498db','#16a085','#9b59b6','#e84393','#f1c40f','#2ecc71','#c0392b','#34495e'];
 return{shirt:shirts[h%shirts.length],pants:['#2c3e50','#5d4037','#3b5998','#4a4a32'][h%4],hat:['#2e7d32','#c0392b','#1d2f5a','#f39c12','#6d4c41'][(h>>>3)%5],hatType:n.hat||['cap','bucket','straw','beanie'][(h>>>5)%4],skin:SKINS[(h>>>7)%SKINS.length],hair:['#3b2a1a','#6b4423','#1a1a1a','#c8a060','#a0522d'][(h>>>9)%5],beard:!!n.beard,vest:r()<.6?'#8a7a4a':null}}
function drawPerson(c,x,y,o,t){
 const dir=o.dir,mv=o.moving,ph=o.ph||0,sw=mv?Math.sin(ph):0,bob=mv?Math.abs(Math.cos(ph))*2:Math.sin(t*2.2+(o.seed||0))*.6;
 const side=dir==='l'||dir==='r',fl=dir==='l'?-1:1,back=dir==='u';
 c.save();c.translate(x,y);
 c.fillStyle='rgba(0,0,0,.28)';ell(c,0,0,13,4.5);c.fill();
 c.translate(0,-bob);
 const skin=o.skin,shirt=o.shirt,pants=o.pants,vest=o.vest;
 const rodHand=()=>{ // returns hand position for the rod
  if(side)return[fl*7+(mv?-sw*3*fl:0),-17];if(back)return[8,-18];return[-9,-17]};
 const drawRod=()=>{if(!o.rod)return;const[hx,hy]=rodHand();const tipx=hx+(side?fl*20:back?10:-14),tipy=hy-34+Math.sin(t*3+(o.seed||0))*1.2;
  c.strokeStyle='#3a2a1a';c.lineWidth=2.4;c.lineCap='round';c.beginPath();c.moveTo(hx-(side?fl*4:back?2:-3),hy+6);c.lineTo(tipx,tipy);c.stroke();
  c.strokeStyle='#ffcc33';c.lineWidth=1.2;c.beginPath();c.moveTo(hx+(tipx-hx)*.55,hy+(tipy-hy)*.55);c.lineTo(hx+(tipx-hx)*.58,hy+(tipy-hy)*.58);c.stroke();
  c.fillStyle='#9aa3aa';ell(c,hx+(side?fl*1:0),hy+1,2.6,2.6);c.fill();
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=.8;const sx=Math.sin(t*2.5+(o.seed||0))*2;c.beginPath();c.moveTo(tipx,tipy);c.quadraticCurveTo(tipx+sx,tipy+8,tipx+sx*1.5,tipy+14);c.stroke();
  c.fillStyle='#e74c3c';ell(c,tipx+sx*1.5,tipy+15,2,2.4);c.fill()};
 if(back)drawRod();
 // legs
 const leg=(lx,lift,col)=>{c.fillStyle=col;c.fillRect(lx,-13-lift,6,13);c.fillStyle='#3a2a22';rr(c,lx-.5,-3-lift,7,4,1.5);c.fill()};
 if(side){leg(-4+sw*4*fl,0,shd(pants,-.2));leg(-2-sw*4*fl,0,pants)}else{leg(-7,Math.max(0,sw)*2.5,pants);leg(1,Math.max(0,-sw)*2.5,pants)}
 // far arm (side view)
 if(side){c.fillStyle=shd(shirt,-.25);rr(c,-fl*2-3+(mv?sw*3*fl:0),-28,6,13,3);c.fill()}
 // body
 c.fillStyle=shirt;rr(c,-9,-30,18,18,6);c.fill();
 if(vest){c.fillStyle=vest;if(back){rr(c,-9,-29,18,15,5);c.fill()}else if(side){rr(c,-6*fl-(fl>0?0:6),-29,12,15,4);c.fill()}else{rr(c,-9,-29,6.5,16,3);c.fill();rr(c,2.5,-29,6.5,16,3);c.fill();c.fillStyle=shd(vest,-.25);c.fillRect(-8,-21,4,3);c.fillRect(4,-21,4,3)}}
 // cooler (held low on the off-hand side)
 if(o.cooler){const cx2=side?-fl*10:back?-12:11;c.fillStyle=o.coolerFull?'#e74c3c':'#3a8fd8';rr(c,cx2-6,-17,12,10,2);c.fill();c.fillStyle='#fff';c.fillRect(cx2-6,-18,12,3)}
 // arms
 c.fillStyle=shirt;
 if(side){rr(c,fl*2-3-(mv?sw*3*fl:0),-28,6,13,3);c.fill();c.fillStyle=skin;ell(c,fl*2-(mv?sw*3*fl:0)+fl*4,-15,3,3);c.fill()}
 else{rr(c,-13,-28,5,12,2.5);c.fill();rr(c,8,-28,5,12,2.5);c.fill();c.fillStyle=skin;ell(c,-10.5,-15,3,3);c.fill();ell(c,10.5,-15,3,3);c.fill()}
 // head
 c.fillStyle=skin;ell(c,0,-39,10,9.5);c.fill();
 if(back){c.fillStyle=o.hair;ell(c,0,-38,10,8);c.fill()}
 else if(side){c.fillStyle=o.hair;ell(c,-fl*4.5,-43.5,6.5,4.2);c.fill();ell(c,-fl*7.5,-39,3,4);c.fill();c.fillStyle='#222';ell(c,fl*5,-39,1.4,1.8);c.fill();c.fillStyle=skin;ell(c,fl*10,-37,2,1.6);c.fill();
  if(o.beard){c.fillStyle='#e8e8e8';ell(c,fl*3,-32,6,4);c.fill()}}
 else{c.fillStyle='#222';ell(c,-3.6,-39,1.4,1.9);c.fill();ell(c,3.6,-39,1.4,1.9);c.fill();c.fillStyle='rgba(255,120,120,.35)';ell(c,-6,-35.5,2.2,1.4);c.fill();ell(c,6,-35.5,2.2,1.4);c.fill();
  c.strokeStyle='#7a3a2a';c.lineWidth=1.1;c.beginPath();c.arc(0,-35.5,2.6,.3,Math.PI-.3);c.stroke();
  if(o.beard){c.fillStyle='#e8e8e8';ell(c,0,-31.5,7,4.5);c.fill()}}
 // hats
 const hat=o.hat,ht=o.hatType||'bucket';
 if(ht==='bucket'){c.fillStyle=shd(hat,-.2);ell(c,0,-44,14,5);c.fill();c.fillStyle=hat;c.beginPath();c.moveTo(-9,-44);c.lineTo(-7.5,-53);c.quadraticCurveTo(0,-57,7.5,-53);c.lineTo(9,-44);c.closePath();c.fill();c.fillStyle=shd(hat,-.35);c.fillRect(-9,-47,18,2.5);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(-6,-53,4,5)}
 else if(ht==='cap'){c.fillStyle=hat;c.beginPath();c.ellipse(0,-45,10,7,0,Math.PI,0);c.fill();c.fillRect(-10,-46,20,3);c.fillStyle=shd(hat,-.2);if(side){ell(c,fl*11,-45,7,2.5)}else if(!back){ell(c,0,-43.5,10,3.5)}else{ell(c,0,-45,4,1.5)}c.fill()}
 else if(ht==='straw'){c.fillStyle='#d9bf72';ell(c,0,-44,17,6);c.fill();c.fillStyle='#e6cf88';ell(c,0,-48,9,6);c.fill();c.fillStyle='#a0522d';c.fillRect(-9,-47,18,2.5)}
 else if(ht==='captain'){c.fillStyle='#1d2f5a';ell(c,0,-44,11,3.5);c.fill();c.fillStyle='#ffffff';c.beginPath();c.ellipse(0,-48,12,6,0,Math.PI,0);c.fill();c.fillRect(-11,-48,22,4);c.fillStyle='#ffd24a';ell(c,0,-47,2.2,2);c.fill()}
 else if(ht==='beanie'){c.fillStyle=hat;c.beginPath();c.ellipse(0,-44,10.5,9,0,Math.PI,0);c.fill();c.fillStyle=shd(hat,-.2);c.fillRect(-10.5,-46,21,4);c.fillStyle='#fff';ell(c,0,-54,3,3);c.fill()}
 if(!back)drawRod();
 c.restore();
}

/* =====================================================================
   LOADING, RESIZE
   ===================================================================== */
function cacheScale(){return cl(Math.round(z*dpr*4)/4,1,1.5)}
function load(locId){
 if(!LOC[locId]){locId='pond';S.loc='pond'}
 if(!maps[locId])maps[locId]=build(locId);
 // release the previous island's big canvases
 if(M&&M!==maps[locId]){M.ground=M.foam=null}
 M=maps[locId];
 const cs=Math.min(cacheScale(),Math.sqrt(7e6/(M.w*TS*M.h*TS)));
 if(!M.ground||M.cs!==cs){M.cs=cs;renderCaches(M)}
 P.x=M.spawn.x;P.y=M.spawn.y;P.dir=M.spawn.dir||'u';P.path=null;P.goal=null;P.auto=null;P.moving=false;
 M.npcs.forEach(n=>{n.x=n.hx;n.y=n.hy;n.talk=false});
 fx=[];life=[];cam.init=false;curInter=null;setPrompt(null);
 clouds=[];for(let i=0;i<5;i++)clouds.push({x:Math.random()*M.w*TS,y:Math.random()*M.h*TS,r:(4+Math.random()*5)*TS,v:10+Math.random()*12});
}
function resize(){
 if(!cv)return;
 vw=Math.max(200,window.innerWidth);vh=Math.max(200,window.innerHeight);dpr=dprCap(2);
 cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);
 const ppt=cl(Math.min(vw/16,vh/9),40,96);z=ppt/TS;
 lmCanvas=null;
 if(M){const cs=Math.min(cacheScale(),Math.sqrt(7e6/(M.w*TS*M.h*TS)));if(Math.abs(cs-M.cs)>.2){M.cs=cs;renderCaches(M)}}
}

/* =====================================================================
   INPUT
   ===================================================================== */
function inputOK(){return gameMode()==='world'&&!modalOpen()&&!travel&&!!M}
function onKey(e,down){
 const tag=(e.target&&e.target.tagName)||'';if(/INPUT|SELECT|TEXTAREA/.test(tag))return;
 const k=e.key.length===1?e.key.toLowerCase():e.key;
 if(!down){keys.delete(k);return}
 if(!inputOK()){keys.clear();return}
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(k)){keys.add(k);P.path=null;P.auto=null;e.preventDefault();return}
 if(k==='e'||k==='Enter'||k===' '){if(e.repeat){e.preventDefault();return}if(curInter){e.preventDefault();useInter(curInter)}else if(k===' ')e.preventDefault()}
}
function joyStart(e){if(!inputOK())return;joy.on=true;joy.id=e.pointerId;try{joyEl.setPointerCapture(e.pointerId)}catch(_){}joyMove(e);e.preventDefault()}
function joyMove(e){if(!joy.on||e.pointerId!==joy.id)return;const r=joyEl.getBoundingClientRect(),R=r.width/2;let dx=(e.clientX-r.left-R)/R,dy=(e.clientY-r.top-R)/R;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
 joy.dx=dx;joy.dy=dy;knobEl.style.transform='translate('+dx*R*.62+'px,'+dy*R*.62+'px)';P.path=null;P.auto=null;e.preventDefault()}
function joyEnd(e){if(e.pointerId!==joy.id)return;joy.on=false;joy.dx=joy.dy=0;knobEl.style.transform='';}
function screenToWorld(sx,sy){return{x:sx/z+cam.x,y:sy/z+cam.y}}
function onTap(e){
 if(!inputOK())return;if(e.pointerType==='mouse'&&e.button!==0)return;
 const w=screenToWorld(e.clientX,e.clientY);
 // tapped an interaction target (building, board, spot marker, dock)?
 let target=null;
 // tapped an edge arrow? walk to what it points at
 for(const h of ptrHits)if(Math.hypot(e.clientX-h.x,e.clientY-h.y)<34){target=h.it;break}
 // an angler with a job mark: the hit box reaches up to the ! / ? over their head, and beats buildings & spots
 if(!target&&questsOn())for(const n of M.npcs){if(npcMark(n)&&Math.abs(w.x-n.x)<TS*.6&&w.y>n.y-TS*2.7&&w.y<n.y+TS*.25){target=npcInter(n);break}}
 if(!target)for(const it of M.inter){
  let hit=Math.hypot(w.x-it.x,w.y-it.y)<it.r+TS*.4;
  if(it.b){const b=it.b,bw=b.w,bh=b.h||TS;if(w.x>=b.x-6&&w.x<=b.x+bw+6&&w.y>=b.y-TS&&w.y<=b.y+bh+TS*.3)hit=true}
  if(it.spot&&Math.hypot(w.x-it.spot.wx,w.y-it.spot.wy)<TS*1.3)hit=true;
  if(hit){target=it;break}
 }
 // tapped an NPC angler? walk over and talk
 if(!target&&questsOn())for(const n of M.npcs){if(Math.abs(w.x-n.x)<TS*.5&&w.y>n.y-TS*1.25&&w.y<n.y+TS*.25){target=npcInter(n);break}}
 if(target){if(curInter===target&&Math.hypot(P.x-target.x,P.y-target.y)<target.r){useInter(target);return}
  const st=withMap(M,()=>standTile(target));if(st){walkTo((st[0]+.5)*TS,(st[1]+.5)*TS,target)}return}
 walkTo(w.x,w.y,null);
}
function walkTo(wx,wy,auto){
 let gx=Math.floor(wx/TS),gy=Math.floor(wy/TS);
 const sx=Math.floor(P.x/TS),sy=Math.floor(P.y/TS);
 const prev=withMap(M,()=>bfs(sx,sy,true));
 // nearest reachable tile to the goal
 let best=-1,bd=1e9;for(let i=0;i<prev.length;i++){if(prev[i]===-2)continue;const x=i%M.w,y=(i/M.w)|0,d=(x-gx)**2+(y-gy)**2;if(d<bd){bd=d;best=i}}
 if(best<0)return;
 const pts=[];let c=best;while(c>=0){pts.push([(c%M.w+.5)*TS,(((c/M.w)|0)+.5)*TS]);c=prev[c]}pts.reverse();
 if(pts.length)pts.shift();
 if(bd===0&&walkableAt(wx,wy))pts.push([wx,wy]);
 P.path=pts;P.auto=auto;
 fx.push({k:'tapmark',x:pts.length?pts[pts.length-1][0]:wx,y:pts.length?pts[pts.length-1][1]:wy,t:0,life:.6});
}

/* =====================================================================
   INTERACTIONS
   ===================================================================== */
function interLabel(it){
 if(it.kind==='market'){const n=(S.cooler||[]).length;return'Fish Market'+(n?' — sell '+n+' fish':'')}
 if(it.kind==='board'&&S.tour)return'Tournament Board (tournament on!)';
 if(it.kind==='trivia')return'Trivia Hut — win 🍀 Lucky';
 if(it.kind==='office')return'Office — run your business';
 return it.label;
}
/* NPC anglers are quest givers (quests.js): walking next to one offers "💬 Talk to <name>" */
const NPC_R=1.7*TS;
function questsOn(){return typeof Quests!=='undefined'&&typeof Quests.talk==='function'}
function npcInter(n){const it=n._it||(n._it={kind:'npc',n,ic:'💬',label:'Talk to '+n.name,r:NPC_R});it.x=n.x;it.y=n.y;return it}
function nearNpcInter(){
 if(!questsOn())return null;let best=null,bd=NPC_R;
 for(const n of M.npcs){const d=Math.hypot(P.x-n.x,P.y-n.y);if(d<bd){bd=d;best=n}}
 return best?npcInter(best):null;
}
function npcMark(n){if(!questsOn()||typeof Quests.mark!=='function')return'';try{return Quests.mark(M.id,n.name)||''}catch(e){return''}}
function setPrompt(it){
 if(!promptEl)return;
 if(!it||travel||modalOpen()){if(promptKey){promptEl.classList.add('hidden');promptKey=''}return}
 const key=touchDev()?'Tap':'E',label=interLabel(it),k=it.kind+'|'+label+'|'+key;
 if(k===promptKey)return;promptKey=k;
 promptEl.innerHTML='<span class="pIc">'+it.ic+'</span><span class="pKey">'+key+'</span><span class="pTxt">'+esc(label)+'</span>';
 promptEl.classList.remove('hidden');
 promptEl.classList.remove('pop');void promptEl.offsetWidth;promptEl.classList.add('pop');
}
function useInter(it){
 if(!it||!inputOK())return;
 keys.clear();P.path=null;P.auto=null;joyEnd({pointerId:joy.id});
 try{SFX.click()}catch(e){}
 if(promptEl)promptEl.blur();
 const go={
  spot:()=>{P.dir=faceTo(it.spot.wx-P.x,it.spot.wy-P.y);enterFishing(it.spot.id)},
  market:()=>openPanel('market'),shop:()=>openPanel('shop'),dock:()=>openPanel('dock'),board:()=>openPanel('board'),
  office:()=>openPanel('office'),aquarium:()=>openPanel('aquarium'),
  trivia:()=>{if(typeof Trivia!=='undefined')Trivia.open()},
  npc:()=>{const n=it.n;P.dir=faceTo(n.x-P.x,n.y-P.y);if(n.mode!=='fish')n.dir=faceTo(P.x-n.x,P.y-n.y);if(questsOn())Quests.talk(M.id,n.name)}
 }[it.kind];
 if(go)go();
 setPrompt(null);promptKey=''; // hide the button now (setPrompt only hides while promptKey is set), then let it pop up again later
}
const faceTo=(dx,dy)=>Math.abs(dx)>Math.abs(dy)?(dx<0?'l':'r'):(dy<0?'u':'d');

/* =====================================================================
   UPDATE
   ===================================================================== */
function blockedAt(px,py){const tx=Math.floor(px/TS),ty=Math.floor(py/TS);if(tx<0||ty<0||tx>=M.w||ty>=M.h)return true;const i=ty*M.w+tx;return!WALK[M.t[i]]||M.obst[i]===1}
function walkableAt(px,py){return!blockedAt(px,py)}
const HW=13,HH=10;
function boxFree(x,y){return!blockedAt(x-HW,y-HH)&&!blockedAt(x+HW,y-HH)&&!blockedAt(x-HW,y)&&!blockedAt(x+HW,y)&&!blockedAt(x,y-HH)&&!blockedAt(x,y)}
function moveBy(dx,dy){
 let moved=false;
 if(dx){if(boxFree(P.x+dx,P.y)){P.x+=dx;moved=true}else{ // nudge around corners
   for(const n of[6,12,18]){if(boxFree(P.x+dx,P.y-n)&&boxFree(P.x,P.y-Math.min(n,Math.abs(dx)))){P.y-=Math.min(n,Math.abs(dx));moved=true;break}if(boxFree(P.x+dx,P.y+n)&&boxFree(P.x,P.y+Math.min(n,Math.abs(dx)))){P.y+=Math.min(n,Math.abs(dx));moved=true;break}}}}
 if(dy){if(boxFree(P.x,P.y+dy)){P.y+=dy;moved=true}else{
   for(const n of[6,12,18]){if(boxFree(P.x-n,P.y+dy)&&boxFree(P.x-Math.min(n,Math.abs(dy)),P.y)){P.x-=Math.min(n,Math.abs(dy));moved=true;break}if(boxFree(P.x+n,P.y+dy)&&boxFree(P.x+Math.min(n,Math.abs(dy)),P.y)){P.x+=Math.min(n,Math.abs(dy));moved=true;break}}}}
 return moved;
}
function update(dt){
 if(!M)return;tNow+=dt;
 if(travel){updTravel(dt);return}
 if(!inputOK()){keys.clear()}
 // gather movement intent
 let ix=0,iy=0;
 if(keys.has('ArrowLeft')||keys.has('a'))ix-=1;if(keys.has('ArrowRight')||keys.has('d'))ix+=1;
 if(keys.has('ArrowUp')||keys.has('w'))iy-=1;if(keys.has('ArrowDown')||keys.has('s'))iy+=1;
 if(joy.on&&Math.hypot(joy.dx,joy.dy)>.18){ix=joy.dx;iy=joy.dy}
 let l=Math.hypot(ix,iy);
 if(!l&&P.path&&P.path.length){const g=P.path[0],dx=g[0]-P.x,dy=g[1]-P.y,d=Math.hypot(dx,dy);if(d<6){P.path.shift();if(!P.path.length){P.path=null;arrive()}}else{ix=dx/d;iy=dy/d;l=1}}
 if(l>1){ix/=l;iy/=l;l=1}
 P.moving=false;
 if(l>0&&inputOK()){
  const sp=SPEED*Math.min(1,l*1.2);const moved=moveBy(ix*sp*dt,iy*sp*dt);
  P.dir=faceTo(ix,iy);if(moved){P.moving=true;P.ph+=dt*11}else if(P.path){P.path=null;arrive()}
 }
 // interactions
 let best=null,bd=1e9;for(const it of M.inter){const d=Math.hypot(P.x-it.x,P.y-it.y);if(d<it.r&&d<bd){bd=d;best=it}}
 // buildings & spots win over plain NPCs, but an angler with a job mark (! or ?) wins when you're closer to them
 {const ni=nearNpcInter();if(ni){const nd=Math.hypot(P.x-ni.x,P.y-ni.y);if(!best||(npcMark(ni.n)&&nd<bd))best=ni}}
 curInter=best;setPrompt(inputOK()?best:null);
 updNpcs(dt);updLife(dt);updCam(dt,false);
}
function arrive(){if(P.auto){const it=P.auto;P.auto=null;if(Math.hypot(P.x-it.x,P.y-it.y)<it.r+4){P.dir=it.spot?faceTo(it.spot.wx-P.x,it.spot.wy-P.y):'u';useInter(it)}}}
function updCam(dt,snap){
 // on touch screens the joystick and the big prompt cover the bottom: let the camera scroll a bit past the map edge there
 const botW=document.body.classList.contains('wTouch')?Math.min(170,vh*.25)/z:0;
 const viewW=vw/z,viewH=vh/z,hudW=HUD_H/z;
 let tx=P.x-viewW/2,ty=P.y-TS*.5-(viewH+hudW-botW)/2;
 const maxX=M.w*TS-viewW,maxY=M.h*TS-viewH+botW;
 tx=maxX<0?maxX/2:cl(tx,0,maxX);ty=maxY+hudW<0?(maxY-hudW)/2:cl(ty,-hudW,maxY);
 if(snap||!cam.init){cam.x=tx;cam.y=ty;cam.init=true}else{const k=1-Math.exp(-dt*7);cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k}
}
function updNpcs(dt){
 talkNpc=null;let bd=2.4*TS;
 for(const n of M.npcs){
  const d=Math.hypot(P.x-n.x,P.y-n.y);
  if(d<bd){bd=d;talkNpc=n}
  if(n.talk&&d>3.2*TS){n.talk=false;n.tip=(n.tip+1)%n.lines.length}
  n.moving=false;
  if(n.mode==='wander'){
   if(d<2.4*TS||(P.auto&&P.auto.n===n)){n.dir=faceTo(P.x-n.x,P.y-n.y);continue} // near you, or you are walking over to talk: wait for you
   n.wt-=dt;
   if(n.tx===undefined||n.wt<0&&Math.hypot(n.tx-n.x,n.ty-n.y)<4){if(n.wt<0){n.wt=2+Math.random()*4;const a=Math.random()*6.28,r=(n.r||3)*TS*Math.random();n.tx=n.hx+Math.cos(a)*r;n.ty=n.hy+Math.sin(a)*r;if(blockedAt(n.tx,n.ty)){n.tx=n.x;n.ty=n.y}}}
   const dx=n.tx-n.x,dy=n.ty-n.y,l=Math.hypot(dx,dy);
   if(l>4){const s=TS*1.6*dt,nx=n.x+dx/l*s,ny=n.y+dy/l*s;if(!blockedAt(nx,ny)){n.x=nx;n.y=ny;n.moving=true;n.ph+=dt*9;n.dir=faceTo(dx,dy)}else{n.tx=n.x;n.ty=n.y}}
  }else if(n.mode==='fish'){
   n.stT+=dt;
   if(n.st==='wait'&&n.stT>n.catchT){n.st='bite';n.stT=0}
   else if(n.st==='bite'&&n.stT>1.2){n.st='fight';n.stT=0}
   else if(n.st==='fight'&&n.stT>2.2){n.st='show';n.stT=0;if(n.bob)fx.push({k:'splash',x:n.bob[0]*TS,y:n.bob[1]*TS,t:0,life:1})}
   else if(n.st==='show'&&n.stT>2.4){n.st='wait';n.stT=0;n.catchT=14+Math.random()*26}
  }
 }
 if(talkNpc)talkNpc.talk=true;
}
function rndWaterNear(minDist=1){
 for(let k=0;k<20;k++){const x=cam.x+Math.random()*vw/z,y=cam.y+Math.random()*vh/z,tx=Math.floor(x/TS),ty=Math.floor(y/TS);if(tx<0||ty<0||tx>=M.w||ty>=M.h)continue;const i=ty*M.w+tx;if(M.t[i]<=1&&M.dist[i]>=minDist)return{x,y,i}}
 return null;
}
function rndLandNear(){for(let k=0;k<20;k++){const x=cam.x+Math.random()*vw/z,y=cam.y+Math.random()*vh/z;if(!blockedAt(x,y))return{x,y}}return null}
function updLife(dt){
 const kinds=M.pal.life,dk=nightAmt();
 // fish jumping
 fishJumpT-=dt;if(fishJumpT<0){fishJumpT=1.6+Math.random()*3.5;const w=rndWaterNear(1.5);if(w)fx.push({k:'jump',x:w.x,y:w.y,t:0,life:1.1,dir:Math.random()<.5?-1:1,col:M.id==='pond'?'#6f7f4a':M.id==='river'?'#c8a0a8':'#6f8fa8'})}
 if(M.id==='deep'&&Math.random()<dt*2.2)fx.push({k:'smoke',x:20*TS+(Math.random()-.5)*40,y:6.4*TS,t:0,life:4});
 if(S.weather==='rain'&&Math.random()<dt*30){const w=rndWaterNear(0);if(w)fx.push({k:'drop',x:w.x,y:w.y,t:0,life:.6})}
 // ambient creatures
 lifeT-=dt;
 const want=(k,n)=>life.filter(a=>a.k===k).length<n;
 if(lifeT<0){lifeT=.5;
  for(const k of kinds){
   if(k==='butterfly'&&dk<.2&&want(k,5)){const p=rndLandNear();if(p)life.push({k,x:p.x,y:p.y,vx:0,vy:0,t:0,c:['#ffd23f','#ff8ad8','#ffffff','#8ad0ff'][Math.floor(Math.random()*4)],life:12})}
   if(k==='firefly'&&dk>.25&&want(k,14)){const p=rndLandNear();if(p)life.push({k,x:p.x,y:p.y,t:Math.random()*6,life:10})}
   if((k==='gull'||k==='bird')&&dk<.3&&want(k,k==='gull'?3:2)&&Math.random()<.3){const fromL=Math.random()<.5,y=cam.y+Math.random()*vh/z;life.push({k,x:fromL?cam.x-60:cam.x+vw/z+60,y,vx:(fromL?1:-1)*(70+Math.random()*50),vy:(Math.random()-.5)*20,t:Math.random()*6,life:30})}
   if((k==='duck'||k==='loon')&&want(k,k==='duck'?4:2)){const w=rndWaterNear(1.2);if(w&&(k!=='duck'||M.base[w.i]===INW))life.push({k,x:w.x,y:w.y,vx:(Math.random()-.5)*14,vy:(Math.random()-.5)*8,t:0,life:40,dive:0})}
   if(k==='crab'&&want(k,3)){for(let q=0;q<10;q++){const x=cam.x+Math.random()*vw/z,y=cam.y+Math.random()*vh/z,tx=Math.floor(x/TS),ty=Math.floor(y/TS);if(tx>=0&&ty>=0&&tx<M.w&&ty<M.h&&M.t[ty*M.w+tx]===SAND){life.push({k,x,y,vx:0,t:0,life:20});break}}}
   if(k==='dolphin'&&want(k,1)&&Math.random()<.15){const w=rndWaterNear(4);if(w)life.push({k,x:w.x,y:w.y,t:0,life:2.4,dir:Math.random()<.5?-1:1})}
   if(k==='heron'&&want(k,1)){const w=rndWaterNear(0);if(w&&M.dist[w.i]<1.5)life.push({k,x:w.x,y:w.y,t:0,life:40})}
  }
 }
 for(const a of life){
  a.t+=dt;
  if(a.k==='butterfly'){a.vx+=(Math.random()-.5)*160*dt;a.vy+=(Math.random()-.5)*160*dt;a.vx*=.97;a.vy*=.97;a.x+=a.vx*dt;a.y+=a.vy*dt}
  else if(a.k==='firefly'){a.x+=Math.sin(a.t*.9+a.y)*12*dt;a.y+=Math.cos(a.t*.7+a.x)*10*dt}
  else if(a.k==='gull'||a.k==='bird'){a.x+=a.vx*dt;a.y+=a.vy*dt+Math.sin(a.t*1.5)*8*dt}
  else if(a.k==='duck'||a.k==='loon'){const nx=a.x+a.vx*dt,ny=a.y+a.vy*dt,tx=Math.floor(nx/TS),ty=Math.floor(ny/TS);if(tx>=0&&ty>=0&&tx<M.w&&ty<M.h&&M.t[ty*M.w+tx]<=1){a.x=nx;a.y=ny}else{a.vx*=-1;a.vy*=-1}if(Math.random()<dt*.15){a.vx=(Math.random()-.5)*16;a.vy=(Math.random()-.5)*8}
   if(a.k==='loon'){a.dive-=dt;if(a.dive<-8&&Math.random()<dt*.3)a.dive=2.5}}
  else if(a.k==='crab'){if(Math.random()<dt*.8)a.vx=(Math.random()-.5)*60;const nx=a.x+a.vx*dt,tx=Math.floor(nx/TS),ty=Math.floor(a.y/TS);if(tx>=0&&tx<M.w&&M.t[ty*M.w+tx]===SAND)a.x=nx;else a.vx*=-1;a.vx*=.98}
 }
 const vx0=cam.x-200,vx1=cam.x+vw/z+200,vy0=cam.y-200,vy1=cam.y+vh/z+200;
 life=life.filter(a=>a.t<a.life&&a.x>vx0&&a.x<vx1&&a.y>vy0&&a.y<vy1&&!(a.k==='firefly'&&dk<.2)&&!(a.k==='butterfly'&&dk>.25));
 for(const f of fx)f.t+=dt;fx=fx.filter(f=>f.t<f.life);
 for(const cl2 of clouds){cl2.x+=cl2.v*dt*windAmt();if(cl2.x-cl2.r>M.w*TS){cl2.x=-cl2.r;cl2.y=Math.random()*M.h*TS}}
}

/* =====================================================================
   DRAW
   ===================================================================== */
function draw(t){
 ptrHits=[];
 if(!ctx||!M)return;
 const c=ctx,dk=nightAmt();
 c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;
 c.fillStyle=M.pal.out[1];c.fillRect(0,0,cv.width,cv.height);
 if(!cam.init)updCam(0,true);
 const s=z*dpr,ox=Math.round(cam.x*s)/s,oy=Math.round(cam.y*s)/s;
 c.setTransform(s,0,0,s,-ox*s,-oy*s);
 const vx0=ox,vy0=oy,vx1=ox+vw/z,vy1=oy+vh/z;
 // 1-3. static layers: water colours, foam ring, ground. They are blitted 1:1 from screen-resolution chunks
 // (rescaling the big caches every frame was ~75% of the frame time on software-rendered canvases)
 if(chkOn){
  chkBegin(s);const OX=Math.round(cam.x*s),OY=Math.round(cam.y*s);
  c.setTransform(1,0,0,1,0,0);chkLayer(c,0,OX,OY);
  c.setTransform(s,0,0,s,-ox*s,-oy*s);drawWaterAnim(c,t,vx0,vy0,vx1,vy1);
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=.4+.25*Math.sin(t*1.7);chkLayer(c,1,OX,OY);c.globalAlpha=1;
  chkLayer(c,2,OX,OY);chkPrefetch(OX,OY);
  c.setTransform(s,0,0,s,-ox*s,-oy*s);
 }else{
 // 1. water colours (tiny canvas smoothed up)
 {const a0=Math.max(0,Math.floor(vx0/TS)-1),b0=Math.max(0,Math.floor(vy0/TS)-1),a1=Math.min(M.w,Math.ceil(vx1/TS)+1),b1=Math.min(M.h,Math.ceil(vy1/TS)+1);
  if(a1>a0&&b1>b0)c.drawImage(M.water,a0,b0,a1-a0,b1-b0,a0*TS,b0*TS,(a1-a0)*TS,(b1-b0)*TS)}
 drawWaterAnim(c,t,vx0,vy0,vx1,vy1);
 // 2. foam ring
 {const fs=M.foam.width/(M.w*TS),x0=Math.max(0,vx0-8),y0=Math.max(0,vy0-8),x1=Math.min(M.w*TS,vx1+8),y1=Math.min(M.h*TS,vy1+8);
  c.globalAlpha=.4+.25*Math.sin(t*1.7);if(x1>x0&&y1>y0)c.drawImage(M.foam,x0*fs,y0*fs,(x1-x0)*fs,(y1-y0)*fs,x0,y0,x1-x0,y1-y0);c.globalAlpha=1}
 // 3. ground cache
 const cs=M.cs,sx0=Math.max(0,Math.floor(vx0)),sy0=Math.max(0,Math.floor(vy0)),sx1=Math.min(M.w*TS,Math.ceil(vx1)+1),sy1=Math.min(M.h*TS,Math.ceil(vy1)+1);
 if(sx1>sx0&&sy1>sy0)c.drawImage(M.ground,sx0*cs,sy0*cs,(sx1-sx0)*cs,(sy1-sy0)*cs,sx0,sy0,sx1-sx0,sy1-sy0);
 }
 // 4. on-water effects + spot markers
 drawFxLow(c,t);
 for(const sp of M.spots)drawSpotMarker(c,sp,t);
 // 5. y-sorted objects + people
 const list=[];
 for(const o of M.objs){const pad=o.k==='ship'?TS*6:o.k==='lighthouse'||o.k==='silo'||o.k==='windmill'?TS*4:TS*3;const ow=o.w||0;if(o.x+ow+pad<vx0||o.x-pad>vx1||o.y-pad*1.3>vy1||o.y+pad<vy0)continue;list.push({y:o.k==='bld'||o.k==='barn'?o.y+o.h:o.k==='board'?o.y+TS*.85:o.k==='boat'||o.k==='ship'?o.y-TS:o.y,o})}
 for(const n of M.npcs)list.push({y:n.y,n});
 list.push({y:P.y,p:1});
 if(typeof Pets!=='undefined')try{Pets.addDraw(list)}catch(e){} // PETS hook: the pet joins the y-sorted draw list
 if(typeof Net!=='undefined')try{Net.addDraw(list,drawPerson)}catch(e){} // 🌐 online hook (net.js): friends on this island
 for(const a of life)if(a.k==='crab'||a.k==='duck'||a.k==='loon'||a.k==='heron')list.push({y:a.y,a});
 list.sort((a,b)=>a.y-b.y);
 for(const e of list){if(e.fn)e.fn(c,t);else if(e.p)drawPlayer(c,t);else if(e.n)drawNpc(c,e.n,t);else if(e.a)drawCreature(c,e.a,t);else drawObj(c,e.o,t,dk)}
 // 6. high effects (smoke, splashes) & flyers
 drawFxHigh(c,t);
 for(const a of life)if(a.k==='gull'||a.k==='bird'||a.k==='butterfly')drawCreature(c,a,t);
 if(typeof Events!=='undefined')try{Events.drawWorld(c,t,M)}catch(e){} // feeding frenzy hook (events.js): birds + bait over the spot
 // 7. cloud shadows
 const cloudA=S.weather==='cloud'?.13:S.weather==='rain'?.1:S.weather==='wind'?.06:0;
 if(cloudA)for(const cl2 of clouds){if(cl2.x+cl2.r<vx0||cl2.x-cl2.r>vx1||cl2.y+cl2.r<vy0||cl2.y-cl2.r>vy1)continue;const g=c.createRadialGradient(cl2.x,cl2.y,0,cl2.x,cl2.y,cl2.r);g.addColorStop(0,'rgba(10,20,40,'+cloudA+')');g.addColorStop(1,'rgba(10,20,40,0)');c.fillStyle=g;c.fillRect(cl2.x-cl2.r,cl2.y-cl2.r,cl2.r*2,cl2.r*2)}
 // 8. screen-space: tint, night lights, rain
 c.setTransform(dpr,0,0,dpr,0,0);
 drawAtmosphere(c,t,dk);
 // 9. labels, bubbles, minimap
 drawLabels(c,t);
 drawMinimap(c,t);
 if(typeof Events!=='undefined')try{Events.drawScreen(c,t,M,toScr,vw,vh)}catch(e){} // feeding frenzy hook (events.js): FRENZY tag / edge arrow (over the minimap)
 if(travel)drawTravel(c,t);
 if(typeof Pets!=='undefined')try{Pets.drawTop(c,t)}catch(e){} // PETS hook: name tag, trick sparkles, riding in the boat
 if(typeof Net!=='undefined')try{Net.drawTop(c,t,toScr,pill)}catch(e){} // 🌐 online hook (net.js): friends' name tags + chat bubbles
}
/* ---- screen-resolution chunk cache of the static layers ----
 Each layer (0 water colour, 1 foam ring, 2 ground) is cut into CH×CH device-pixel chunks, resampled once from the
 island caches at the current zoom, then copied 1:1 at whole-pixel offsets every frame (same pixels as resampling the
 big caches each frame, a fraction of the cost). Chunks outside the view are recycled; chunks within CHP device px of the
 view are pre-rendered a few per frame so walking rarely waits on a new chunk. */
const CH=256,CHP=96;let chkOn=true,chk=new Map(),chkPool=[],chkS=0,chkSrc=null,chkF=0,chkNX=0,chkNY=0,chkMade=0;
function chkBegin(s){
 if(chkS!==s||chkSrc!==M.ground){for(const e of chk.values())if(e.c)chkPool.push(e.c);chk.clear();chkS=s;chkSrc=M.ground}
 chkF++;chkNX=Math.ceil((cv.width+2*CHP)/CH)+1;chkNY=Math.ceil((cv.height+2*CHP)/CH)+1;
}
function chkRender(L,i,j){
 chkMade++;const s=chkS,k=chkPool.pop()||mkCanvas(CH,CH),x=k.getContext('2d');
 x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,CH,CH);x.setTransform(s,0,0,s,-i*CH,-j*CH);x.imageSmoothingEnabled=true;
 const wx0=i*CH/s,wy0=j*CH/s,wx1=(i+1)*CH/s,wy1=(j+1)*CH/s,MW=M.w*TS,MH=M.h*TS;
 if(L===0){const a0=Math.max(0,Math.floor(wx0/TS)-1),b0=Math.max(0,Math.floor(wy0/TS)-1),a1=Math.min(M.w,Math.ceil(wx1/TS)+1),b1=Math.min(M.h,Math.ceil(wy1/TS)+1);
  if(a1>a0&&b1>b0)x.drawImage(M.water,a0,b0,a1-a0,b1-b0,a0*TS,b0*TS,(a1-a0)*TS,(b1-b0)*TS)}
 else if(L===1){const fs=M.foam.width/MW,x0=Math.max(0,wx0-8),y0=Math.max(0,wy0-8),x1=Math.min(MW,wx1+8),y1=Math.min(MH,wy1+8);
  if(x1>x0&&y1>y0)x.drawImage(M.foam,x0*fs,y0*fs,(x1-x0)*fs,(y1-y0)*fs,x0,y0,x1-x0,y1-y0)}
 else{const cs=M.cs,x0=Math.max(0,Math.floor(wx0)-2),y0=Math.max(0,Math.floor(wy0)-2),x1=Math.min(MW,Math.ceil(wx1)+2),y1=Math.min(MH,Math.ceil(wy1)+2);
  if(x1>x0&&y1>y0)x.drawImage(M.ground,x0*cs,y0*cs,(x1-x0)*cs,(y1-y0)*cs,x0,y0,x1-x0,y1-y0)}
 return k;
}
// what a chunk area holds, from the tile map: land tiles / all tiles within one tile of it, docks, flat decorations
function chkInfo(i,j){const key='i'+i+','+j;let r=chk.get(key);if(r)return r;
 const s=chkS,wx0=i*CH/s-TS,wy0=j*CH/s-TS,wx1=(i+1)*CH/s+TS,wy1=(j+1)*CH/s+TS;let land=0,n=0,dock=false;
 for(let y=Math.floor(wy0/TS);y<=Math.floor(wy1/TS);y++)for(let x=Math.floor(wx0/TS);x<=Math.floor(wx1/TS);x++){n++;if(!isWater(bAt(M,x,y)))land++;const t=tAt(M,x,y);if(t===PLANK||t===BRIDGE)dock=true}
 const pad=120,flat=M.flat.some(f=>f.x>wx0-pad&&f.x<wx1+pad&&f.y>wy0-pad&&f.y<wy1+pad);
 r={info:1,skip:[land===n,land===0||land===n,land===0&&!dock&&!flat]};chk.set(key,r);return r}
function chkGet(L,i,j){const key=(L*4096+j)*4096+i;let e=chk.get(key);if(!e){e={c:chkInfo(i,j).skip[L]?null:chkRender(L,i,j),f:0};chk.set(key,e)}e.f=chkF;return e.c}
function chkRange(OX,OY,pad){const NI=Math.ceil(M.w*TS*chkS/CH),NJ=Math.ceil(M.h*TS*chkS/CH);
 return[Math.max(0,Math.floor((OX-pad)/CH)),Math.max(0,Math.floor((OY-pad)/CH)),Math.min(NI-1,Math.floor((OX+cv.width-1+pad)/CH)),Math.min(NJ-1,Math.floor((OY+cv.height-1+pad)/CH))]}
function chkLayer(c,L,OX,OY){const[i0,j0,i1,j1]=chkRange(OX,OY,0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=chkGet(L,i,j);if(k)c.drawImage(k,i*CH-OX,j*CH-OY)}}
function chkPrefetch(OX,OY){
 let budget=3;const[i0,j0,i1,j1]=chkRange(OX,OY,CHP);
 for(let j=j0;j<=j1&&budget>0;j++)for(let i=i0;i<=i1&&budget>0;i++)for(let L=0;L<3&&budget>0;L++){const key=(L*4096+j)*4096+i,e=chk.get(key);if(e)e.f=chkF;else if(chkGet(L,i,j))budget--}
 // recycle chunks that are far from the view (memory stays at ~3 layers × the view plus a margin)
 const lim=3*chkNX*chkNY+6;
 let live=0;for(const e of chk.values())if(e.c)live++;
 if(live>lim){const old=[...chk.entries()].filter(([,e])=>e.c&&e.f<chkF).sort((a,b)=>a[1].f-b[1].f);for(const[k,e]of old){if(live<=lim)break;chk.delete(k);chkPool.push(e.c);live--}}
 if(chkPool.length>8)chkPool.length=8;
}
function drawObj(c,o,t,dk){
 switch(o.k){
  case'bld':drawBuilding(c,o,t,dk);break;case'board':drawBoard(c,o,t);break;
  case'oak':drawOak(c,o,t);break;case'pine':drawPine(c,o,t);break;case'palm':drawPalm(c,o,t);break;case'mangrove':drawMangrove(c,o,t);break;
  case'bigtree':drawOak(c,Object.assign(o,{s:1.5}),t);break;
  case'bush':drawBush(c,o,t);break;case'rock':drawRock(c,o);break;case'hay':drawHay(c,o);break;case'lamp':drawLamp(c,o,t,dk);break;
  case'crate':drawCrate(c,o);break;case'mailbox':drawMailbox(c,o);break;case'umbrella':drawUmbrella(c,o,t);break;case'cow':drawCow(c,o,t);break;
  case'tent':drawTent(c,o);break;case'fire':drawFire(c,o,t);break;case'windmill':drawWindmill(c,o,t);break;case'silo':drawSilo(c,o);break;
  case'barn':drawBarn(c,o,t,dk);break;case'cabin':drawCabin(c,{x:o.x,y:o.y,w:o.w,h:o.h},t,dk);break;case'lighthouse':drawLighthouse(c,o,t,dk);break;
  case'tower':drawTower(c,o,t,dk);break;case'stilt':drawStilt(c,o,t,dk);break;case'ship':drawShip(c,o,t,dk);break;case'boat':drawBoat(c,o,t,dk);break;
 }
}
function drawWaterAnim(c,t,x0,y0,x1,y1){
 const tx0=Math.max(0,Math.floor(x0/TS)),ty0=Math.max(0,Math.floor(y0/TS)),tx1=Math.min(M.w-1,Math.floor(x1/TS)),ty1=Math.min(M.h-1,Math.floor(y1/TS));
 const spd=S.weather==='wind'?1.8:1,paths=[new Path2D(),new Path2D(),new Path2D(),new Path2D()],dots=[[],[],[],[]];
 for(let y=ty0;y<=ty1;y++)for(let x=tx0;x<=tx1;x++){
  const i=y*M.w+x;if(M.base[i]>1)continue;
  const h=(x*73856093^y*19349663)>>>0,ph=(h%628)/100,a=Math.sin(t*1.4*spd+ph);
  if(a<.2)continue;const k=Math.min(3,Math.floor((a-.2)/.2));
  const px=x*TS+(h%37)+Math.sin(t*.5+ph)*5,py=y*TS+((h>>>8)%40)+4,p=paths[k];
  p.moveTo(px-8,py);p.quadraticCurveTo(px-4,py-3,px,py);p.quadraticCurveTo(px+4,py+3,px+8,py);
  if(h%5===0)dots[k].push(px+10,py-6);
 }
 c.lineCap='round';c.lineWidth=2;
 for(let k=0;k<4;k++){const al=(k+.5)*.2;c.strokeStyle='rgba(255,255,255,'+al*.4+')';c.stroke(paths[k]);c.fillStyle='rgba(255,255,255,'+al*.6+')';const d=dots[k];for(let q=0;q<d.length;q+=2)c.fillRect(d[q],d[q+1],2,2)}
}
function drawSpotMarker(c,sp,t){
 const x=sp.wx,y=sp.wy,near=curInter&&curInter.spot===sp;
 for(let k=0;k<3;k++){const ph=((t*.6+k/3)%1);c.strokeStyle='rgba(255,255,255,'+(1-ph)*.75+')';c.lineWidth=2.5;ell(c,x,y,10+ph*32,5+ph*16);c.stroke()}
 // bobber
 const b=Math.sin(t*3+sp.wx)*2;c.fillStyle='#fff';ell(c,x,y-3+b,6,6);c.fill();c.fillStyle='#e74c3c';c.beginPath();c.ellipse(x,y-3+b,6,6,0,Math.PI,0);c.fill();c.fillStyle='#222';c.fillRect(x-1,y-14+b,2,6);
 // stand marker on ground
 const g=.55+.45*Math.sin(t*4);c.strokeStyle=near?'rgba(255,215,90,'+g+')':'rgba(255,230,150,.55)';c.lineWidth=3;c.setLineDash([7,6]);ell(c,sp.x,sp.y+6,20,8);c.stroke();c.setLineDash([]);
}
function drawFxLow(c,t){
 for(const f of fx){const p=f.t/f.life;
  if(f.k==='splash'||f.k==='drop'){c.strokeStyle='rgba(255,255,255,'+(1-p)*.8+')';c.lineWidth=f.k==='drop'?1.2:2;ell(c,f.x,f.y,(f.k==='drop'?3:6)+p*(f.k==='drop'?8:24),(f.k==='drop'?1.5:3)+p*(f.k==='drop'?4:11));c.stroke()}
  else if(f.k==='tapmark'){c.strokeStyle='rgba(255,230,120,'+(1-p)+')';c.lineWidth=3;ell(c,f.x,f.y,8+p*14,4+p*7);c.stroke()}
  else if(f.k==='jump'){
   if(p<.15||p>.7){const q=p<.15?p/.15:(p-.7)/.3;c.strokeStyle='rgba(255,255,255,'+(1-q)*.7+')';c.lineWidth=2;ell(c,f.x+(p>.7?f.dir*26:0),f.y,6+q*16,3+q*7);c.stroke()}
   if(p>.05&&p<.8){const q=(p-.05)/.75,fx2=f.x+f.dir*q*26,fy2=f.y-Math.sin(q*Math.PI)*28;c.save();c.translate(fx2,fy2);c.rotate(f.dir*(q-.5)*2.2);c.scale(f.dir,1);
    c.fillStyle=f.col;ell(c,0,0,10,4);c.fill();c.beginPath();c.moveTo(-8,0);c.lineTo(-15,-5);c.lineTo(-15,5);c.closePath();c.fill();c.fillStyle='rgba(255,255,255,.45)';ell(c,2,-1.5,6,1.4);c.fill();c.fillStyle='#111';ell(c,6,-1,1,1);c.fill();c.restore();
    if(Math.random()<.4)fx.push({k:'drip',x:fx2,y:fy2,vy:0,t:0,life:.3})}}
  else if(f.k==='drip'){c.fillStyle='rgba(255,255,255,'+(1-p)+')';c.fillRect(f.x,f.y+p*14,2,3)}
 }
}
function drawFxHigh(c,t){
 for(const f of fx){if(f.k!=='smoke')continue;const p=f.t/f.life;c.fillStyle='rgba(200,200,205,'+(1-p)*.45+')';ell(c,f.x+p*30*windAmt(),f.y-p*60,6+p*16,5+p*12);c.fill()}
}
function drawCreature(c,a,t){
 const f=Math.min(1,a.t*2,(a.life-a.t)*2);c.save();c.globalAlpha=Math.max(0,f);
 if(a.k==='butterfly'){const fl=Math.abs(Math.sin(t*18+a.x));c.fillStyle=a.c;ell(c,a.x-4*fl,a.y-30,4*fl+.5,3.5);c.fill();ell(c,a.x+4*fl,a.y-30,4*fl+.5,3.5);c.fill();c.fillStyle='#333';c.fillRect(a.x-.5,a.y-33,1,6);c.fillStyle='rgba(0,0,0,.12)';ell(c,a.x,a.y,3,1.2);c.fill()}
 else if(a.k==='gull'||a.k==='bird'){const w=Math.sin(t*(a.k==='gull'?6:9)+a.y)*7,d=a.vx>0?1:-1;
  c.fillStyle='rgba(0,0,0,.12)';ell(c,a.x+20,a.y+60,9,3);c.fill();
  c.strokeStyle=a.k==='gull'?'#ffffff':'#3a3a3a';c.lineWidth=a.k==='gull'?3:2.4;c.lineCap='round';c.beginPath();c.moveTo(a.x-14,a.y+w);c.quadraticCurveTo(a.x-6,a.y-6,a.x,a.y);c.quadraticCurveTo(a.x+6,a.y-6,a.x+14,a.y+w);c.stroke();
  if(a.k==='gull'){c.fillStyle='#ffb000';ell(c,a.x+d*4,a.y+1,2,1.4);c.fill()}}
 else if(a.k==='duck'){c.fillStyle='rgba(255,255,255,.3)';ell(c,a.x,a.y+3,12,4);c.fill();const d=a.vx>=0?1:-1;c.fillStyle='#8b6b4a';ell(c,a.x,a.y-3,10,6);c.fill();c.fillStyle='#2e7d4f';ell(c,a.x+d*8,a.y-10,4.5,4.5);c.fill();c.fillStyle='#f2a100';ell(c,a.x+d*12,a.y-9,3,1.5);c.fill();c.fillStyle='#fff';c.fillRect(a.x+d*6-1,a.y-7,3,1.5)}
 else if(a.k==='loon'){if(a.dive>0){c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1.5;ell(c,a.x,a.y,6+(2.5-a.dive)*4,3+(2.5-a.dive)*2);c.stroke()}else{const d=a.vx>=0?1:-1;c.fillStyle='rgba(255,255,255,.3)';ell(c,a.x,a.y+3,13,4);c.fill();c.fillStyle='#1d1d1d';ell(c,a.x,a.y-3,11,5.5);c.fill();c.fillStyle='#fff';for(let k=-2;k<=2;k++)c.fillRect(a.x+k*3.5,a.y-5,1.6,1.6);c.fillStyle='#1d1d1d';ell(c,a.x+d*9,a.y-10,4.5,4.5);c.fill();c.fillStyle='#c0392b';ell(c,a.x+d*10.5,a.y-11,1,1);c.fill()}}
 else if(a.k==='firefly'){const g=.5+.5*Math.sin(t*4+a.x);c.fillStyle='rgba(220,255,120,'+g+')';ell(c,a.x,a.y-20,2,2);c.fill()}
 else if(a.k==='crab'){c.fillStyle='#e0553a';ell(c,a.x,a.y-4,6,4);c.fill();c.strokeStyle='#e0553a';c.lineWidth=1.4;c.beginPath();for(let k=-1;k<=1;k+=2){c.moveTo(a.x+k*5,a.y-3);c.lineTo(a.x+k*9,a.y);c.moveTo(a.x+k*5,a.y-5);c.lineTo(a.x+k*9,a.y-9)}c.stroke();c.fillStyle='#111';c.fillRect(a.x-2.5,a.y-9,1.4,2);c.fillRect(a.x+1.2,a.y-9,1.4,2)}
 else if(a.k==='dolphin'){const p=a.t/a.life,dx=a.dir*(p-.5)*80,h=Math.sin(p*Math.PI);c.save();c.translate(a.x+dx,a.y-h*18);c.rotate(a.dir*(p-.5)*2);c.scale(a.dir,1);c.fillStyle='#5c7a96';ell(c,0,0,22,6);c.fill();c.beginPath();c.moveTo(-2,-5);c.lineTo(6,-14);c.lineTo(8,-4);c.fill();c.beginPath();c.moveTo(-20,0);c.lineTo(-28,-6);c.lineTo(-28,6);c.closePath();c.fill();c.fillStyle='#c9d6e2';ell(c,4,3,12,2.4);c.fill();c.restore();
  if(p<.2||p>.8){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=2;ell(c,a.x+(p<.2?-40:40)*a.dir,a.y,10,4);c.stroke()}}
 else if(a.k==='heron'){c.fillStyle='rgba(255,255,255,.25)';ell(c,a.x,a.y,8,3);c.fill();c.strokeStyle='#6b6b6b';c.lineWidth=2;c.beginPath();c.moveTo(a.x-2,a.y);c.lineTo(a.x-2,a.y-16);c.moveTo(a.x+2,a.y);c.lineTo(a.x+2,a.y-16);c.stroke();c.fillStyle='#e8eef2';ell(c,a.x,a.y-22,9,7);c.fill();c.strokeStyle='#e8eef2';c.lineWidth=4;c.beginPath();c.moveTo(a.x+5,a.y-26);c.quadraticCurveTo(a.x+12,a.y-34,a.x+6,a.y-42);c.stroke();c.fillStyle='#e8eef2';ell(c,a.x+7,a.y-43,4,3.5);c.fill();c.fillStyle='#f2c200';c.beginPath();c.moveTo(a.x+10,a.y-44);c.lineTo(a.x+20,a.y-42+Math.sin(t)*1);c.lineTo(a.x+10,a.y-41);c.fill()}
 c.restore();
}
function drawPlayer(c,t){
 const o=outfit(),n=(S.cooler||[]).length;
 drawPerson(c,P.x,P.y,{dir:P.dir,moving:P.moving,ph:P.ph,shirt:o.shirt,pants:o.pants,hat:o.hat,hatType:'bucket',skin:'#f1c9a5',hair:'#6b4423',vest:'#c8b27a',rod:true,cooler:n>0,coolerFull:n>=coolerCap(),seed:0},t);
}
function drawNpc(c,n,t){
 const L=n.look;
 if(n.mode==='fish'&&n.bob){
  drawPerson(c,n.x,n.y,Object.assign({dir:n.dir,moving:false,ph:0,rod:false,seed:n.seed},L),t);
  // rod reaching toward the water + line to the bobber
  const bx=n.bob[0]*TS,by=n.bob[1]*TS,hx=n.x+(n.dir==='l'?-8:n.dir==='r'?8:0),hy=n.y-17-(n.dir==='u'?2:0);
  const ang=Math.atan2(by-hy,bx-hx),bend=n.st==='fight'?Math.sin(t*14)*.08+.25:n.st==='bite'?.1:0;
  const tipx=hx+Math.cos(ang-bend)*30,tipy=hy-30+Math.sin(ang)*8+(n.st==='fight'?8:0);
  c.strokeStyle='#3a2a1a';c.lineWidth=2.4;c.lineCap='round';c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(hx+(tipx-hx)*.5,hy+(tipy-hy)*.3-6,tipx,tipy);c.stroke();
  const dip=n.st==='bite'?Math.abs(Math.sin(t*10))*5:n.st==='fight'?5:0,bbx=bx+(n.st==='fight'?Math.sin(t*6)*8:0),bby=by+dip+Math.sin(t*2.4+n.seed)*1.2;
  if(n.st!=='show'){c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1;c.beginPath();c.moveTo(tipx,tipy);c.quadraticCurveTo((tipx+bbx)/2,Math.max(tipy,bby)+10,bbx,bby);c.stroke();
   if(n.st!=='fight'){c.fillStyle='#fff';ell(c,bbx,bby,3.6,3.6);c.fill();c.fillStyle='#e74c3c';c.beginPath();c.ellipse(bbx,bby,3.6,3.6,0,Math.PI,0);c.fill()}
   else{c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.5;ell(c,bbx,bby,8+Math.sin(t*12)*2,3.5);c.stroke()}}
  else{const k=Math.min(1,n.stT*2);c.save();c.translate(tipx,tipy+16);c.rotate(Math.sin(t*12)*.4);c.fillStyle=['#7a9a4a','#c9a050','#6f8fa8','#b06a50'][Math.floor(n.seed*7)%4];ell(c,0,0,4,11*k);c.fill();c.beginPath();c.moveTo(0,10*k);c.lineTo(-5,15*k);c.lineTo(5,15*k);c.closePath();c.fill();c.restore();
   c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1;c.beginPath();c.moveTo(tipx,tipy);c.lineTo(tipx,tipy+8);c.stroke()}
 }else drawPerson(c,n.x,n.y,Object.assign({dir:n.dir,moving:n.moving,ph:n.ph,rod:n.mode!=='stand',seed:n.seed},L),t);
}

/* ---- atmosphere: day/night, dawn/dusk, rain, lights ---- */
function drawAtmosphere(c,t,dk){
 const W=vw,H=vh,per=period();
 if(per==='dawn'||per==='dusk'){c.fillStyle=per==='dawn'?'rgba(255,170,120,.10)':'rgba(255,120,60,.13)';c.fillRect(0,0,W,H)}
 if(S.weather==='rain'){c.fillStyle='rgba(40,60,90,.20)';c.fillRect(0,0,W,H)}else if(S.weather==='cloud'){c.fillStyle='rgba(90,100,115,.10)';c.fillRect(0,0,W,H)}
 if(dk>.01){
  const a=Math.min(.72,dk*1.45);
  if(!lmCanvas||lmCanvas.width!==cv.width||lmCanvas.height!==cv.height)lmCanvas=mkCanvas(cv.width,cv.height);
  const l=lmCanvas.getContext('2d');l.setTransform(1,0,0,1,0,0);l.globalCompositeOperation='source-over';l.clearRect(0,0,lmCanvas.width,lmCanvas.height);
  l.fillStyle='rgba(8,14,44,'+a+')';l.fillRect(0,0,lmCanvas.width,lmCanvas.height);
  l.setTransform(dpr,0,0,dpr,0,0);l.globalCompositeOperation='destination-out';
  const lights=M.lights.slice();lights.push({x:P.x,y:P.y-TS*.6,r:2.6*TS,col:'#ffe2a0'});
  for(const o of M.objs)if(o.k==='lighthouse'&&o.lampY)lights.push({x:o.x,y:o.lampY,r:3*TS,col:'#fff3b0'});
  for(const L of lights){const sx=(L.x-cam.x)*z,sy=(L.y-cam.y)*z,r=L.r*z*(1+.03*Math.sin(t*3+L.x));if(sx<-r||sy<-r||sx>W+r||sy>H+r)continue;const g=l.createRadialGradient(sx,sy,0,sx,sy,r);g.addColorStop(0,'rgba(0,0,0,.95)');g.addColorStop(.5,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');l.fillStyle=g;l.fillRect(sx-r,sy-r,r*2,r*2)}
  c.drawImage(lmCanvas,0,0,W,H);
  // warm glow
  c.globalCompositeOperation='lighter';
  for(const L of lights){const sx=(L.x-cam.x)*z,sy=(L.y-cam.y)*z,r=L.r*z*.7;if(sx<-r||sy<-r||sx>W+r||sy>H+r)continue;const g=c.createRadialGradient(sx,sy,0,sx,sy,r);g.addColorStop(0,rgba(L.col,.28*dk*2));g.addColorStop(1,rgba(L.col,0));c.fillStyle=g;c.fillRect(sx-r,sy-r,r*2,r*2)}
  // lighthouse beam
  for(const o of M.objs)if(o.k==='lighthouse'&&o.lampY){const sx=(o.x-cam.x)*z,sy=(o.lampY-cam.y)*z,a2=t*.8,L2=10*TS*z;c.fillStyle='rgba(255,245,190,'+.18*dk*2+')';c.beginPath();c.moveTo(sx,sy);c.arc(sx,sy,L2,a2-.12,a2+.12);c.closePath();c.fill()}
  // fireflies glow
  for(const f of life)if(f.k==='firefly'){const sx=(f.x-cam.x)*z,sy=(f.y-20-cam.y)*z,g=.5+.5*Math.sin(t*4+f.x);c.fillStyle='rgba(200,255,120,'+g*.5+')';ell(c,sx,sy,5*z,5*z);c.fill()}
  c.globalCompositeOperation='source-over';
 }
 if(S.weather==='rain'){
  if(rain.length<160)for(let i=rain.length;i<160;i++)rain.push({x:Math.random()*W,y:Math.random()*H,v:600+Math.random()*300,l:10+Math.random()*12});
  c.strokeStyle='rgba(200,220,255,.45)';c.lineWidth=1.2;c.beginPath();
  const rdt=Math.min(.1,Math.max(0,t-(rainT||t)));rainT=t;
  for(const r of rain){r.y+=r.v*rdt;r.x-=r.v*rdt*.25;if(r.y>H){r.y=-20;r.x=Math.random()*(W+100)}if(r.x<-20)r.x=W+10;c.moveTo(r.x,r.y);c.lineTo(r.x+r.l*.25,r.y-r.l)}
  c.stroke();
 }else if(rain.length)rain=[];
}

/* ---- screen-space labels: building signs, spot names, NPC tips, cooler badge ---- */
function toScr(x,y){return[(x-cam.x)*z,(y-cam.y)*z]}
function pill(c,text,x,y,o={}){
 const fs=o.fs||14;c.font=(o.bold===false?'':'bold ')+fs+'px system-ui,-apple-system,"Segoe UI",sans-serif';
 const w=c.measureText(text).width+(o.padX||10)*2,h=fs+(o.padY||7)*2;let bx=x-w/2,by=y-h;
 if(o.clamp){bx=cl(bx,6,vw-w-6);by=Math.max(HUD_H+4,by)}
 if(o.shadow!==false){c.fillStyle='rgba(0,0,0,.28)';rr(c,bx+2,by+3,w,h,o.r||8);c.fill()}
 c.fillStyle=o.bg||'#6b4423';rr(c,bx,by,w,h,o.r||8);c.fill();
 if(o.border){c.strokeStyle=o.border;c.lineWidth=2;c.stroke()}
 c.fillStyle=o.col||'#fff7e0';c.textAlign='center';c.textBaseline='middle';c.fillText(text,bx+w/2,by+h/2+1);c.textBaseline='alphabetic';
 return{bx,by,w,h};
}
function drawLabels(c,t){
 const small=vw<560;
 // buildings
 for(const o of M.objs){
  if(o.k==='bld'){const info=BLD[o.type],wallH=(o.type==='office'?2.1:1.3)*TS;const[sx,sy]=toScr(o.x+o.w/2,o.y+o.h-wallH-(o.type==='trivia'?0:2));if(sx<-120||sx>vw+120||sy<-60||sy>vh+80)continue;
   const near=curInter&&curInter.b===o;pill(c,info.ic+' '+info.name,sx,sy+(o.type==='trivia'?-.3*TS*z:0),{fs:small?13:15,bg:near?'#b8741a':'#6b4423',border:near?'#ffd75e':'#3d2412'})}
  else if(o.k==='board'){const[sx,sy]=toScr(o.x+o.w/2,o.y-TS*.8);const near=curInter&&curInter.b===o;pill(c,S.tour?'🏆 Tournament ON':'🏆 Tournaments',sx,sy,{fs:small?13:14,bg:near?'#b8741a':'#6b4423',border:near?'#ffd75e':'#3d2412'})}
 }
 for(const L of M.labels){const[sx,sy]=toScr(L.x,L.y);if(sx<-120||sx>vw+120||sy<-60||sy>vh+80)continue;const near=curInter&&curInter.kind==='dock';pill(c,L.text,sx,sy,{fs:small?13:14,bg:near?'#b8741a':'#1d4f7a',border:near?'#ffd75e':'#0d2a44'})}
 // spot labels
 for(const sp of M.spots){const[sx,sy]=toScr(sp.wx,sp.wy-TS*.55);if(sx<-150||sx>vw+150||sy<-60||sy>vh+80)continue;const b=Math.sin(t*2+sp.wx)*3,near=curInter&&curInter.spot===sp;
  pill(c,sp.s.ic+' '+sp.s.name,sx,sy+b,{fs:small?13:14,bg:near?'rgba(255,190,40,.95)':'rgba(10,50,85,.82)',col:near?'#3a2300':'#e8fbff',border:near?'#fff':'rgba(140,220,255,.7)',r:999})}
 // cooler badge over the player
 const n=(S.cooler||[]).length;
 if(n){const cap=coolerCap(),full=n>=cap;const[sx,sy]=toScr(P.x,P.y-TS*1.28);const sc=full?1+.06*Math.sin(t*8):1;c.save();c.translate(sx,sy);c.scale(sc,sc);pill(c,'🧊 '+n+'/'+cap,0,0,{fs:12,padY:4,padX:7,bg:full?'#d63031':'rgba(20,60,100,.85)',r:999});c.restore();
  if(full)drawMarketPointer(c,t)}
 // brand-new angler: point at the nearest fishing spot until the first catch
 if(!S.catches&&!n&&!(curInter&&curInter.kind==='spot')){let best=null,bd=1e9;for(const it of M.inter)if(it.kind==='spot'){const d=Math.hypot(P.x-it.x,P.y-it.y);if(d<bd){bd=d;best=it}}if(best)drawPointer(c,t,best,'🎣','rgba(30,140,90,.95)')}
 // NPC names + tip bubble
 for(const npcO of M.npcs){if(npcO===talkNpc)continue;const[sx,sy]=toScr(npcO.x,npcO.y-TS*1.3);if(sx<-80||sx>vw+80||sy<0||sy>vh+40)continue;c.globalAlpha=.85;pill(c,npcO.name,sx,sy,{fs:11,padY:3,padX:6,bg:'rgba(0,0,0,.45)',shadow:false,r:999});c.globalAlpha=1;
  const mk=npcMark(npcO);if(mk)drawQMark(c,sx,sy-36,mk,t+npcO.seed)}
 if(talkNpc)drawBubble(c,talkNpc,t);
}
/* quest marker over an NPC: "!" = has a job for you, "?" = job done, come turn it in */
function drawQMark(c,x,y,mk,t){
 const b=Math.sin(t*4)*3,r=15;y=Math.max(HUD_H+r+4,y)+b;
 c.fillStyle='rgba(0,0,0,.3)';ell(c,x+2,y+3,r,r);c.fill();
 c.fillStyle=mk==='?'?'#4cd187':'#ffd23f';ell(c,x,y,r,r);c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke();
 c.fillStyle=mk==='?'?'#0b3a20':'#3a2300';c.font='900 21px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(mk,x,y+1);c.textBaseline='alphabetic';
}
function wrap(c,text,maxW){const words=text.split(' '),lines=[];let cur='';for(const w of words){const tst=cur?cur+' '+w:w;if(c.measureText(tst).width>maxW&&cur){lines.push(cur);cur=w}else cur=tst}if(cur)lines.push(cur);return lines}
function drawBubble(c,n,t){
 const[sx,sy]=toScr(n.x,n.y-TS*1.35),maxW=Math.min(300,vw-40);
 const mk=npcMark(n);let hook=null;if(mk&&curInter&&curInter.n===n&&typeof Quests.hook==='function')try{hook=Quests.hook(M.id,n.name,touchDev())}catch(e){}
 c.font='15px system-ui,-apple-system,"Segoe UI",sans-serif';const lines=wrap(c,hook||n.lines[n.tip%n.lines.length],maxW-24);
 c.font='bold 15px system-ui,sans-serif';const nameW=c.measureText(n.name).width;
 c.font='15px system-ui,sans-serif';const w=Math.min(maxW,Math.max(nameW+24,...lines.map(l=>c.measureText(l).width+24))),lh=20,h=30+lines.length*lh;
 let bx=cl(sx-w/2,8,vw-w-8),by=sy-h-12;const tail=by+h;if(by<HUD_H+6)by=HUD_H+6;
 c.fillStyle='rgba(0,0,0,.25)';rr(c,bx+2,by+4,w,h,12);c.fill();
 c.fillStyle='#fffdf3';rr(c,bx,by,w,h,12);c.fill();c.strokeStyle='#3d2412';c.lineWidth=2;c.stroke();
 if(by+h<sy){c.fillStyle='#fffdf3';c.beginPath();c.moveTo(cl(sx,bx+14,bx+w-14)-8,by+h-1);c.lineTo(sx,Math.min(sy-2,by+h+12));c.lineTo(cl(sx,bx+14,bx+w-14)+8,by+h-1);c.closePath();c.fill();c.stroke();c.fillRect(cl(sx,bx+14,bx+w-14)-7,by+h-3,14,3)}
 c.textAlign='left';c.textBaseline='top';c.fillStyle='#b8741a';c.font='bold 15px system-ui,sans-serif';c.fillText('💬 '+n.name,bx+12,by+8);
 c.fillStyle='#2a2018';c.font='15px system-ui,sans-serif';lines.forEach((l,i)=>c.fillText(l,bx+12,by+28+i*lh));c.textBaseline='alphabetic';
 if(mk)drawQMark(c,bx+w-4,by+2,mk,t||0);
}
let ptrHits=[];   // edge arrows drawn this frame (tap one to walk there)
function drawMarketPointer(c,t){const it=M.inter.find(i=>i.kind==='market');if(it)drawPointer(c,t,it,'🐟','rgba(214,48,49,.92)')}
function drawPointer(c,t,it,ic,col){
 const[sx,sy]=toScr(it.x,it.y-TS*1.6);
 if(sx>20&&sx<vw-20&&sy>HUD_H+20&&sy<vh-20){const b=Math.abs(Math.sin(t*4))*8;c.fillStyle='#ffd23f';c.strokeStyle='#6b3a00';c.lineWidth=2;c.beginPath();c.moveTo(sx,sy+b);c.lineTo(sx-12,sy-14+b);c.lineTo(sx-5,sy-14+b);c.lineTo(sx-5,sy-30+b);c.lineTo(sx+5,sy-30+b);c.lineTo(sx+5,sy-14+b);c.lineTo(sx+12,sy-14+b);c.closePath();c.fill();c.stroke();return}
 // off-screen: arrow at the screen edge
 const cx=vw/2,cy=(vh+HUD_H)/2,dx=sx-cx,dy=sy-cy,a=Math.atan2(dy,dx),k=Math.min((vw/2-36)/Math.max(1,Math.abs(dx)),((vh-HUD_H)/2-36)/Math.max(1,Math.abs(dy))),ex=cx+dx*k;let ey=cy+dy*k;
 {const R=M.mmRect;if(R&&ex>R.x-30&&ex<R.x+R.w+30&&ey<R.y+R.h+30)ey=R.y+R.h+30} // keep the arrow clear of the minimap
 ptrHits.push({x:ex,y:ey,it});c.save();c.translate(ex,ey);c.fillStyle=col;ell(c,0,0,24,24);c.fill();c.strokeStyle='#fff';c.lineWidth=2.5;c.stroke();
 c.font='18px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(ic,0,1);c.rotate(a);c.fillStyle='#fff';c.beginPath();c.moveTo(34,0);c.lineTo(24,-8);c.lineTo(24,8);c.closePath();c.fill();c.restore();c.textBaseline='alphabetic';
}
function drawMinimap(c,t){
 if(!M.mini)return;const small=vw<560||vh<500,sc=small?2:3,w=M.w*sc,h=M.h*sc,y=HUD_H+8;let x=vw-w-10;
 const L=LOC[M.id],lab=L.icon+' '+L.name+((vw<600||vh<500)?'  '+clockTxt().split(' · ')[1]+' '+(WX[S.weather]||WX.sun).ic:'');/* phones: the HUD clock chip is scrolled off screen, so show the time here */c.font='bold 12px system-ui,sans-serif';const tw=c.measureText(lab).width+12,bw=Math.max(w+8,tw),bx=vw-bw-6-safeIns().r;
 M.mmRect={x:bx,y:y-4,w:bw,h:h+26};x=bx+(bw-w)/2;c.save();c.globalAlpha=.92;c.fillStyle='rgba(8,24,38,.75)';rr(c,bx,y-4,bw,h+26,10);c.fill();
 c.save();rr(c,x,y,w,h,6);c.clip();c.imageSmoothingEnabled=false;c.drawImage(M.mini,x,y,w,h);c.imageSmoothingEnabled=true;
 const f=sc/TS;
 for(const it of M.inter){c.fillStyle=it.kind==='spot'?'#3df2ff':it.kind==='dock'?'#ffffff':'#ffd23f';ell(c,x+it.x*f,y+it.y*f,sc*.9+1,sc*.9+1);c.fill()}
 for(const n of M.npcs){const mk=npcMark(n);if(!mk)continue;c.fillStyle=mk==='?'?'#4cd187':'#ffd23f';ell(c,x+n.x*f,y+n.y*f,sc+1.6,sc+1.6);c.fill();c.strokeStyle='#3a2300';c.lineWidth=1.2;c.stroke()}
 if(typeof Events!=='undefined')try{Events.drawMini(c,t,M,x,y,f,sc)}catch(e){} // feeding frenzy hook (events.js): minimap marker
 if(typeof Net!=='undefined')try{Net.drawMini(c,t,x,y,f,sc)}catch(e){} // 🌐 online hook (net.js): friends on this island
 c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=1;c.strokeRect(x+cam.x*f,y+cam.y*f,vw/z*f,vh/z*f);
 const pulse=1+.3*Math.sin(t*6);c.fillStyle='#ff3b3b';ell(c,x+P.x*f,y+P.y*f,2.6*pulse+1,2.6*pulse+1);c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;c.stroke();
 c.restore();
 c.font='bold 12px system-ui,sans-serif';c.textAlign='center';c.fillStyle='#eaf4fb';c.fillText(lab,bx+bw/2,y+h+15);
 c.restore();
}

/* =====================================================================
   BOAT TRAVEL
   ===================================================================== */
function travelTo(locId){
 if(travel||!LOC[locId])return Promise.resolve(false);
 if(S.tour&&S.tour.loc!==locId){if(!confirm('Leaving now will forfeit your tournament. Leave anyway?'))return Promise.resolve(false);S.tour=null;if(hasFn('updTop'))updTop()}
 if(gameMode()==='fish'&&hasFn('exitFishing')&&!exitFishing())return Promise.resolve(false);
 if(locId===S.loc&&M&&M.id===locId)return Promise.resolve(true);
 keys.clear();P.path=null;P.auto=null;setPrompt(null);
 try{SFX.splash()}catch(e){}
 return new Promise(res=>{travel={t:0,to:locId,from:S.loc,res,swapped:false}});
}
function updTravel(dt){
 travel.t+=dt;
 if(!travel.swapped&&travel.t>=TRAVEL_DUR*.5){travel.swapped=true;S.loc=travel.to;load(travel.to);if(hasFn('resetDecor'))try{resetDecor()}catch(e){}if(hasFn('save'))save()}
 if(travel.t>=TRAVEL_DUR){const L=LOC[travel.to],r=travel.res;travel=null;say('Welcome to '+L.icon+' '+L.name+'!');try{SFX.win()}catch(e){}r(true)}
 if(M)updCam(dt,true);
}
function drawTravel(c,t){
 const p=travel.t/TRAVEL_DUR,W=vw,H=vh,a=p<.25?p/.25:p>.75?(1-p)/.25:1,to=LOC[travel.to];
 c.save();c.globalAlpha=cl(a,0,1);
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,to.water[0]);g.addColorStop(1,to.water[1]);c.fillStyle=g;c.fillRect(0,0,W,H);
 c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=2.5;c.lineCap='round';
 for(let k=0;k<40;k++){const y=((k*97)%H),x=((k*173-t*260)%(W+80)+W+80)%(W+80)-40;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+10,y-5,x+20,y);c.quadraticCurveTo(x+30,y+5,x+40,y);c.stroke()}
 const bx=W*.5+Math.sin(t*1.5)*10,by=H*.52+Math.sin(t*2.3)*4;
 c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=4;c.beginPath();c.moveTo(bx-40,by);c.lineTo(bx-200,by-50);c.moveTo(bx-40,by);c.lineTo(bx-200,by+50);c.stroke();
 c.fillStyle='rgba(255,255,255,.5)';for(let k=0;k<12;k++){const q=((t*3+k/12)%1);ell(c,bx-50-q*150,by+(k%2?1:-1)*q*40,4+q*6,2+q*3);c.fill()}
 c.save();c.translate(bx,by);c.scale(1.6,1.6);drawBoat(c,{x:0,y:0,len:2.6,kind:'skiff',col:'#fff',trim:'#2c6fb0',rot:0,bob:0,ph:0},t,0);
 drawPerson(c,-6,10,{dir:'r',moving:false,ph:0,shirt:outfit().shirt,pants:outfit().pants,hat:outfit().hat,hatType:'bucket',skin:'#f1c9a5',hair:'#6b4423',vest:'#c8b27a',rod:false},t);c.restore();
 const fs=Math.min(34,W/16);c.font='bold '+fs+'px system-ui,sans-serif';c.textAlign='center';c.lineWidth=6;c.lineJoin='round';c.strokeStyle='rgba(0,30,60,.6)';
 const txt='⛵ Sailing to '+to.icon+' '+to.name+'…';c.strokeText(txt,W/2,H*.3);c.fillStyle='#fff';c.fillText(txt,W/2,H*.3);
 c.restore();
}

/* =====================================================================
   INIT + API
   ===================================================================== */
function init(){
 cv=document.getElementById('world');ctx=cv.getContext('2d');
 promptEl=document.getElementById('prompt');joyEl=document.getElementById('joy');knobEl=document.getElementById('joyKnob');
 const touch=touchDev();document.body.classList.toggle('wTouch',touch);
 if(joyEl)joyEl.classList.toggle('hidden',!touch);
 window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>setTimeout(resize,150));
 window.addEventListener('keydown',e=>onKey(e,true));window.addEventListener('keyup',e=>onKey(e,false));
 window.addEventListener('blur',()=>{keys.clear();joy.on=false;joy.dx=joy.dy=0;if(knobEl)knobEl.style.transform=''});
 cv.addEventListener('pointerdown',onTap);cv.addEventListener('contextmenu',e=>e.preventDefault());
 if(promptEl){promptEl.addEventListener('click',e=>{e.preventDefault();if(curInter)useInter(curInter)});promptEl.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.preventDefault()})}
 if(joyEl){joyEl.addEventListener('pointerdown',joyStart);joyEl.addEventListener('pointermove',joyMove);joyEl.addEventListener('pointerup',joyEnd);joyEl.addEventListener('pointercancel',joyEnd)}
 resize();
}
function isBusy(){return!!travel}

return{init,load,update,draw,travelTo,isBusy,me:()=>P,travelP:()=>travel?travel.t/TRAVEL_DUR:0,
 // debugging helpers (not part of the game contract)
 _dbg:{build,maps,get chunks(){let n=0;for(const e of chk.values())if(e.c)n++;return{on:chkOn,n,pool:chkPool.length,made:chkMade,px:n*CH*CH}},set chunksOn(v){chkOn=!!v},player:P,boxFree,get ptrHits(){return ptrHits},get map(){return M},teleport(x,y){P.x=x*TS;P.y=y*TS;cam.init=false},toScreen:(x,y)=>toScr(x,y),TILE:{OUT,INW,GRASS,SAND,PATH,PLANK,BRIDGE,STONE,CONC,CLIFF,SNOW,FIELD,MUD},WALK}};
})();
