"use strict";
/* ================= ambience + music (owner: sound.js) =================
 Procedural WebAudio only — no audio files. Exposes ONE global: Ambience {init, update, stats}.
 - Reuses core.js's AudioContext (AC / ac()). Nothing happens until it exists (first user gesture).
 - Ambience follows APP.mode, S.loc, hour()/period(), S.weather and World.isBusy() (boat crossing):
   water lapping / surf, river babble, wind, rain, boat-engine idle, plus sparse animal calls
   (songbirds, mallards, loons, gulls, tropical birds, crickets, frogs, owls, a harbor bell buoy).
 - Music: a calm original pentatonic loop per time of day; ducked (with a soft heartbeat pulse)
   while fighting a fish. S.music toggles it (🎵 button added to the HUD menu); S.sound mutes all.
 - Everything is paused when the tab is hidden; nodes are torn down when sound is off. */
const Ambience=(()=>{
 let A=null,G=null,WHITE=null,BROWN=null,btn=null,btnState=null;
 const beds={};                 // continuous layers: name → {src[],f,mod,lvl,tgt,zero}
 const timers={};               // sparse events: name → seconds until next call
 let voices=0,peakVoices=0,notes=0,events=0,clock=0,tick=0,offT=0,mOn=false,mySusp=false,hidSusp=false;
 const R=(a,b)=>a+Math.random()*(b-a);
 const RI=(a,b)=>Math.floor(R(a,b+1));
 const getAC=()=>(typeof AC!=='undefined'&&AC)||null;
 const mf=m=>440*Math.pow(2,(m-69)/12);
 const on=()=>!!(S.sound&&!document.hidden);

 /* ---------- graph ---------- */
 function build(){
  A=getAC();if(!A)return false;
  const m=A.createGain();m.gain.value=0;m.connect(A.destination);          // master (sound on/off, hidden)
  const amb=A.createGain();amb.gain.value=.72;amb.connect(m);                 // ambience bus
  const mus=A.createGain();mus.gain.value=0;mus.connect(m);                 // music bus (toggle + fight duck)
  const pulse=A.createGain();pulse.gain.value=0;pulse.connect(m);           // fight heartbeat
  // one shared echo: gives the lake / harbor some space and the music a soft tail
  const eIn=A.createGain(),d=A.createDelay(1),ef=A.createBiquadFilter(),fb=A.createGain();
  d.delayTime.value=.34;ef.type='lowpass';ef.frequency.value=1700;fb.gain.value=.3;
  eIn.connect(d);d.connect(ef);ef.connect(fb);fb.connect(d);ef.connect(m);
  const me=A.createGain();me.gain.value=.2;mus.connect(me);me.connect(eIn);
  G={m,amb,mus,pulse,eIn};
  // reusable looping noise buffers (3 s): white, and brown (deep rumble) made seamless at the loop point
  const sr=A.sampleRate,n=Math.floor(sr*3);
  WHITE=A.createBuffer(1,n,sr);const w=WHITE.getChannelData(0);for(let i=0;i<n;i++)w[i]=Math.random()*2-1;
  BROWN=A.createBuffer(1,n,sr);const b=BROWN.getChannelData(0);let l=0;
  for(let i=0;i<n;i++){l=(l+.02*(Math.random()*2-1))/1.02;b[i]=l}
  const dr=(b[n-1]-b[0])/(n-1);let pk=0;for(let i=0;i<n;i++){b[i]-=dr*i;pk=Math.max(pk,Math.abs(b[i]))}
  for(let i=0;i<n;i++)b[i]*=.9/pk;
  return true;
 }
 const ramp=(p,v,tc)=>p.setTargetAtTime(v,A.currentTime,tc);

 /* ---------- continuous beds ---------- */
 function noiseBed(buf,type,freq,q){
  const s=A.createBufferSource();s.buffer=buf;s.loop=true;
  const f=A.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  s.connect(f);s.start(A.currentTime,Math.random()*2.5);return{src:[s],f};
 }
 function engineBed(){ // diesel idle: low triangle + its octave, lowpassed, with a slow "putt" amplitude wobble
  const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=210;f.Q.value=1.2;
  const o1=A.createOscillator(),o2=A.createOscillator(),g2=A.createGain();
  o1.type='triangle';o1.frequency.value=R(44,50);o2.type='sine';o2.frequency.value=o1.frequency.value*2.01;g2.gain.value=.5;
  o1.connect(f);o2.connect(g2);g2.connect(f);
  const t=A.currentTime;o1.start(t);o2.start(t);return{src:[o1,o2],f,extra:[g2]};
 }
 const BEDS={
  water:()=>noiseBed(BROWN,'lowpass',350,.6),     // lapping at the shore / body of the swell
  surf:()=>noiseBed(WHITE,'lowpass',600,.5),      // breaking surf hiss
  babble:()=>noiseBed(WHITE,'bandpass',1200,3),   // mountain-river babble
  wind:()=>noiseBed(WHITE,'bandpass',500,.8),
  rain:()=>noiseBed(WHITE,'bandpass',4200,.45),
  engine:engineBed
 };
 function setBed(name,v){
  let b=beds[name];
  if(v>.0005&&!b){const x=BEDS[name]();const mod=A.createGain(),lvl=A.createGain();mod.gain.value=1;lvl.gain.value=0;
   x.f.connect(mod);mod.connect(lvl);lvl.connect(G.amb);b=beds[name]=Object.assign(x,{mod,lvl,tgt:-1,zero:0})}
  if(!b)return;
  if(Math.abs(b.tgt-v)>.001){b.tgt=v;ramp(b.lvl.gain,v,v>0?1.3:1.1)}
  if(v<=.0005){b.zero+=.1;if(b.zero>7)killBed(name)}else b.zero=0;
 }
 function killBed(name){const b=beds[name];if(!b)return;
  b.src.forEach(s=>{try{s.stop()}catch(e){}try{s.disconnect()}catch(e){}});
  [b.f,b.mod,b.lvl].concat(b.extra||[]).forEach(n=>{try{n.disconnect()}catch(e){}});delete beds[name]}
 function killAll(){Object.keys(beds).forEach(killBed)}

 // surf cycle: slow build, crash, long wash back
 const surf={p:Math.random(),T:8,amp:.8};
 function surfEnv(){const p=surf.p;return surf.amp*(p<.55?Math.pow(p/.55,2):Math.exp(-(p-.55)*7))}

 function levels(){
  const loc=S.loc,wx=S.weather,per=period(),fish=APP.mode==='fish';
  const busy=typeof World!=='undefined'&&World.isBusy&&World.isBusy();
  const near=fish?1:.7;
  const sea={pier:1,flats:.5,off:.85,deep:1.05}[loc]||0;
  const L={water:.17*near,surf:sea*.1*near,babble:loc==='river'?.055*near:0,wind:0,rain:0,engine:0,sea};
  if(wx==='wind'){L.wind=.075;L.surf*=1.35;L.water*=1.2}
  else if(loc==='deep'||loc==='off')L.wind=.02;
  if(wx==='rain')L.rain=.05;
  if(loc==='off'||loc==='deep')L.engine=fish?.05:.022;
  if(per==='night')L.surf*=.9;
  if(busy){L.water=.15;L.surf=.09;L.sea=1;L.engine=.05;L.babble=0}
  L.busy=busy;return L;
 }

 /* ---------- sparse events ---------- */
 // a voice: gain (envelope) → stereo pan → ambience bus (+ optional echo send). Cleaned up when its source ends.
 function chain(pan,echo,dest){
  const g=A.createGain();g.gain.value=0;const nodes=[g];let tail=g;
  if(A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);tail=p;nodes.push(p)}
  tail.connect(dest||G.amb);
  if(echo){const s=A.createGain();s.gain.value=echo;tail.connect(s);s.connect(G.eIn);nodes.push(s)}
  return{g,nodes};
 }
 function osc(type,into,nodes){const o=A.createOscillator();o.type=type;if(into)o.connect(into);nodes.push(o);return o}
 function run(list,t0,t1,nodes){ // start/stop sources; the first one's end cleans the whole voice
  list.forEach(o=>{o.start(t0);o.stop(t1)});voices++;peakVoices=Math.max(peakVoices,voices);
  list[0].onended=()=>{voices--;nodes.forEach(n=>{try{n.disconnect()}catch(e){}})};
 }
 function blip(g,s,d,v,att){g.setValueAtTime(0,s);g.linearRampToValueAtTime(v,s+Math.min(att||.02,d*.3));g.linearRampToValueAtTime(v*.75,s+d*.65);g.linearRampToValueAtTime(0,s+d)}

 const EV={
  song(t){ // songbirds: two-note whistle, a trill, or a robin-like warble
   const c=chain(R(-.85,.85),.08),o=osc('sine',c.g,c.nodes),f=o.frequency,g=c.g.gain,v=R(.009,.016);let tt=t;const k=Math.random();
   const note=(d,a,b)=>{f.setValueAtTime(a,tt);f.linearRampToValueAtTime(b,tt+d);blip(g,tt,d,v,.015)};
   if(k<.33){const f1=R(3500,4100),f2=f1*R(.84,.9);for(let r=0;r<(Math.random()<.4?2:1);r++){note(.3,f1,f1*.99);tt+=.42;note(.36,f2,f2*.98);tt+=.62}}
   else if(k<.66){const n=RI(8,14),b=R(3800,5000),st=R(.055,.075);for(let i=0;i<n;i++){const x=b*(1-i*.006);note(.035,x,x*1.06);tt+=st}}
   else{const n=RI(3,5);for(let i=0;i<n;i++){note(.16,R(2300,2900),R(2700,3400));tt+=R(.24,.32)}}
   run([o],t,tt+.1,c.nodes);
  },
  duck(t){ // mallard hen "decrescendo" call: QUACK quack quack quack, softer and quicker
   const c=chain(R(-.7,.7),.06),bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1150;bp.Q.value=2.4;bp.connect(c.g);c.nodes.push(bp);
   const o=osc('sawtooth',bp,c.nodes),g=c.g.gain;const n=RI(4,6);let tt=t,v=.08;
   for(let i=0;i<n;i++){o.frequency.setValueAtTime(400,tt);o.frequency.linearRampToValueAtTime(300,tt+.14);blip(g,tt,.15,v,.015);tt+=.21-i*.01;v*=.8}
   run([o],t,tt+.1,c.nodes);
  },
  gull(t){ // herring-gull style series: one long "kyaaa", then shorter "kyow" calls
   const c=chain(R(-.9,.9),.18),bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1750;bp.Q.value=1.4;bp.connect(c.g);c.nodes.push(bp);
   const o=osc('sawtooth',bp,c.nodes),f=o.frequency,g=c.g.gain;const n=RI(3,6),k=R(.9,1.12);let tt=t,v=.045;
   for(let i=0;i<n;i++){const d=i===0?.5:R(.22,.3);f.setValueAtTime(950*k,tt);f.linearRampToValueAtTime(1750*k,tt+.07);f.linearRampToValueAtTime(1250*k,tt+d);blip(g,tt,d,v,.04);tt+=d+R(.08,.15);v*=.92}
   run([o],t,tt+.1,c.nodes);
  },
  loon(t){ // common loon: the haunting wail (low note, rising to a higher held note), or the tremolo "laugh"
   const c=chain(R(-.6,.6),.5),o=osc('sine',c.g,c.nodes),lfo=osc('sine',null,c.nodes),lg=A.createGain();
   lfo.connect(lg);lg.connect(o.frequency);c.nodes.push(lg);
   const f=o.frequency,g=c.g.gain,v=R(.022,.03);let end;
   if(Math.random()<.72){
    lfo.frequency.value=5;lg.gain.value=5;const k=R(.95,1.05);
    f.setValueAtTime(600*k,t);f.linearRampToValueAtTime(860*k,t+.55);f.setValueAtTime(860*k,t+1.9);
    f.linearRampToValueAtTime(1150*k,t+2.05);f.setValueAtTime(1150*k,t+3.3);f.linearRampToValueAtTime(880*k,t+3.5);f.linearRampToValueAtTime(840*k,t+4.5);
    g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+.45);g.linearRampToValueAtTime(v*.85,t+1.85);g.linearRampToValueAtTime(v*.6,t+2);
    g.linearRampToValueAtTime(v,t+2.25);g.linearRampToValueAtTime(v*.8,t+3.3);g.linearRampToValueAtTime(v*.6,t+3.6);g.linearRampToValueAtTime(0,t+4.7);end=t+4.8;
   }else{
    lfo.frequency.value=8.5;lg.gain.value=110;f.setValueAtTime(980,t);f.linearRampToValueAtTime(1040,t+1.6);
    g.setValueAtTime(0,t);g.linearRampToValueAtTime(v*.9,t+.25);g.linearRampToValueAtTime(v*.7,t+1.4);g.linearRampToValueAtTime(0,t+1.8);end=t+1.9;
   }
   run([o,lfo],t,end,c.nodes);
  },
  tropic(t){ // flats birds: up-slurred whistles, a fast trill, or a falling "kek-kek-kek"
   const c=chain(R(-.9,.9),.1),o=osc('sine',c.g,c.nodes),f=o.frequency,g=c.g.gain,v=R(.011,.017);let tt=t;const k=Math.random();const list=[o];
   if(k<.4){const n=RI(2,3);for(let i=0;i<n;i++){f.setValueAtTime(1500,tt);f.exponentialRampToValueAtTime(2600,tt+.22);blip(g,tt,.24,v);tt+=.42}}
   else if(k<.7){const lfo=osc('sine',null,c.nodes),lg=A.createGain();lfo.connect(lg);lg.connect(f);c.nodes.push(lg);
    lfo.frequency.value=24;lg.gain.value=320;f.setValueAtTime(2600,tt);f.linearRampToValueAtTime(2300,tt+.7);blip(g,tt,.7,v*.9,.06);tt+=.75;list.push(lfo)}
   else{const n=RI(4,6);let x=2300;for(let i=0;i<n;i++){f.setValueAtTime(x,tt);f.linearRampToValueAtTime(x*.93,tt+.06);blip(g,tt,.07,v,.008);tt+=.13;x*=.95}}
   run(list,t,tt+.1,c.nodes);
  },
  cricket(t){ // field cricket: a run of 3-pulse chirps around 4.5 kHz
   const c=chain(R(-1,1),0),o=osc('sine',c.g,c.nodes),g=c.g.gain,v=R(.005,.009);o.frequency.value=R(4300,4900);
   const n=RI(4,9),per=R(.42,.6);let tt=t;
   for(let i=0;i<n;i++){for(let p=0;p<3;p++){const s=tt+p*.042;g.setValueAtTime(0,s);g.linearRampToValueAtTime(v,s+.008);g.linearRampToValueAtTime(v,s+.02);g.linearRampToValueAtTime(0,s+.028)}tt+=per}
   run([o],t,tt+.05,c.nodes);
  },
  frog(t){
   const loc=S.loc,c=chain(R(-.8,.8),.08),g=c.g.gain;let tt=t;const r=Math.random();
   if(loc==='pond'&&r<.5||loc==='lake'&&r<.35){ // bullfrog: deep buzzy "jug-o-rum"
    const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;lp.Q.value=4;lp.connect(c.g);c.nodes.push(lp);
    const o=osc('triangle',lp,c.nodes),f=o.frequency,n=RI(2,3),v=.1;
    for(let i=0;i<n;i++){f.setValueAtTime(88,tt);f.linearRampToValueAtTime(116,tt+.25);f.linearRampToValueAtTime(96,tt+.7);
     for(let k=0;k<20;k++){const s=tt+k*.036;g.setValueAtTime(k%2?v*.35:v*(k<3?.5:1)*(k>16?.5:1),s)}g.setValueAtTime(0,tt+.72);tt+=R(1,1.3)}
    run([o],t,tt,c.nodes);
   }else if(loc==='pond'){ // spring peepers: rising "peep"
    const o=osc('sine',c.g,c.nodes),f=o.frequency,n=RI(4,7),v=.009;
    for(let i=0;i<n;i++){f.setValueAtTime(2650,tt);f.exponentialRampToValueAtTime(3150,tt+.12);blip(g,tt,.14,v,.02);tt+=R(.65,1)}
    run([o],t,tt,c.nodes);
   }else{ // green frog: a plucked-banjo "gunk"
    const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=850;lp.connect(c.g);c.nodes.push(lp);
    const o=osc('triangle',lp,c.nodes),f=o.frequency,n=RI(1,3);
    for(let i=0;i<n;i++){f.setValueAtTime(265,tt);f.exponentialRampToValueAtTime(175,tt+.12);g.setValueAtTime(0,tt);g.linearRampToValueAtTime(.075,tt+.006);g.linearRampToValueAtTime(0,tt+.17);tt+=R(.45,.7)}
    run([o],t,tt,c.nodes);
   }
  },
  owl(t){ // great horned owl: "hoo, h'HOO — hoo, hoo"
   const c=chain(R(-.8,.8),.3),o=osc('sine',c.g,c.nodes),f=o.frequency,g=c.g.gain,b=R(290,330),v=.045;
   [[0,.38],[.58,.12],[.74,.34],[1.32,.38],[1.92,.44]].forEach(([s,d])=>{f.setValueAtTime(b*1.03,t+s);f.linearRampToValueAtTime(b*.96,t+s+d);blip(g,t+s,d,v,.05)});
   run([o],t,t+2.5,c.nodes);
  },
  bell(t){ // harbor bell buoy rocking on the swell (each strike is its own voice, so a double strike rings twice)
   const c=chain(R(-.7,.7),.35),b=R(330,370),list=[],hits=[t];if(Math.random()<.5)hits.push(t+R(.8,1.2));
   hits.forEach((s,h)=>[[1,.022],[2.76,.011],[5.4,.005]].forEach(([r,v],i)=>{const gg=A.createGain();gg.gain.value=0;gg.connect(c.g);c.nodes.push(gg);const o=osc('sine',gg,c.nodes);o.frequency.value=b*r;list.push(o);
    gg.gain.setValueAtTime(v*(h?.8:1),s);gg.gain.exponentialRampToValueAtTime(.0003,s+2.6/(1+i*.6))}));
   c.g.gain.setValueAtTime(1,t);run(list,t,t+4.2,c.nodes);
  }
 };
 function eventRates(L){
  const loc=S.loc,wx=S.weather,per=period(),h=hour();
  const bird={dawn:1.7,day:1,dusk:.7,night:0}[per]*(wx==='rain'?.3:wx==='wind'?.6:1);
  const bugs=(h>=19.8||h<5.3)&&['pond','river','lake','flats'].includes(loc)?(wx==='rain'?.45:wx==='wind'?.6:1):0;
  const land=!L.busy;
  return{
   song:land&&['pond','river','lake'].includes(loc)&&bird?7/bird:0,
   duck:land&&loc==='pond'&&per!=='night'?28:0,
   tropic:land&&loc==='flats'&&bird?6/bird:0,
   gull:(['pier','off','deep'].includes(loc)||L.busy)&&per!=='night'?(wx==='rain'?20:9):0,
   loon:land&&loc==='lake'&&per!=='day'?22:0,
   cricket:land&&bugs?1.4/bugs:0,
   frog:land&&(loc==='pond'||loc==='lake')&&(h>=19.8||h<5.3)?7:0,
   owl:land&&(loc==='river'||loc==='lake')&&per==='night'?45:0,
   bell:(loc==='pier'||loc==='off')&&!L.busy?24:0
  };
 }

 /* ---------- ambience tick (10×/s) ---------- */
 function ambTick(d){
  const L=levels();
  for(const k in BEDS)setBed(k,L[k]);
  const now=A.currentTime,c=clock;let b;
  surf.p+=d/surf.T;if(surf.p>=1){surf.p-=1;surf.T=L.sea>=.8?R(7,11):R(5,8);surf.amp=R(.55,1)}
  const s=surfEnv();
  if((b=beds.water)){const lap=.5+.5*Math.sin(c*2.4+Math.sin(c*.37)*1.6),e=L.sea?.4+.6*s:.45+.55*lap*lap;
   b.mod.gain.setTargetAtTime(e,now,.12);b.f.frequency.setTargetAtTime(L.sea?190+380*s:230+330*lap*(.7+.3*Math.sin(c*.13)),now,.12)}
  if((b=beds.surf)){b.mod.gain.setTargetAtTime(.08+Math.pow(s,1.4),now,.15);b.f.frequency.setTargetAtTime(380+1700*s,now,.15)}
  if((b=beds.babble)){b.mod.gain.setTargetAtTime(R(.55,1),now,.05);b.f.frequency.setTargetAtTime(R(550,2100),now,.04)}
  if((b=beds.wind)){const gu=Math.max(0,Math.min(1,.5+.35*Math.sin(c*.33)+.25*Math.sin(c*.81+1.3)+.1*Math.sin(c*2.1)));
   b.mod.gain.setTargetAtTime(.25+.75*gu,now,.25);b.f.frequency.setTargetAtTime(260+620*gu,now,.25)}
  if((b=beds.rain)){b.mod.gain.setTargetAtTime(R(.85,1),now,.1)}
  // sparse calls
  const rates=eventRates(L);
  for(const k in rates){const r=rates[k];
   if(!r){timers[k]=undefined;continue}
   if(timers[k]===undefined){timers[k]=R(.2,1)*r;continue}
   timers[k]-=d;if(timers[k]>0)continue;
   timers[k]=r*R(.5,1.5);
   if(voices<24){try{EV[k](A.currentTime+.05);events++}catch(e){}}
  }
 }

 /* ---------- music ---------- */
 const MAJ=[0,2,4,7,9,12,14,16,19,21],MIN=[0,3,5,7,10,12,15,17,19,22];
 const TUNES={
  dawn:{bpm:76,key:62,mel:62,sc:MAJ,lead:'bell',pad:'triangle',ch:[[0,'M'],[9,'m'],[5,'M'],[7,'M'],[0,'M'],[9,'m'],[5,'M'],[7,'M']],
   m:['2-3-5---','4-3-2---','1-2-3-4-','3-------','2-3-5-6-','7-6-4---','3-4-3-1-','1-------']},
  day:{bpm:86,key:67,mel:67,sc:MAJ,lead:'pluck',pad:'triangle',arp:1,bass2:1,ch:[[0,'M'],[5,'M'],[9,'m'],[7,'M'],[0,'M'],[5,'M'],[7,'M'],[0,'M']],
   m:['2.3.5.3.','4.5.4.3.','2.3.2.1.','1.2.3---','5.3.2.3.','4.5.6.5.','3.4.3.1.','0---..1.']},
  dusk:{bpm:72,key:65,mel:65,sc:MAJ,lead:'flute',pad:'sine',ch:[[9,'m'],[5,'M'],[0,'M'],[7,'M'],[9,'m'],[5,'M'],[0,'M'],[7,'M']],
   m:['4---3-2-','5---4---','2-3-5---','4-3-1---','4-5-6---','5-4-2---','2-1-2-3-','3-------']},
  night:{bpm:64,key:57,mel:69,sc:MIN,lead:'bell',soft:.75,pad:'sine',ch:[[0,'m'],[8,'M'],[3,'M'],[10,'M'],[0,'m'],[8,'M'],[3,'M'],[10,'M']],
   m:['3---4-3-','1-------','3-2-1---','2-------','5---4-3-','6---5---','4-3-1---','2---....']}
 };
 const MU={tune:null,name:'',bar:0,step:0,next:0,lvl:-1,pl:-1,wait:2};
 function fighting(){return APP.mode==='fish'&&typeof F!=='undefined'&&F.st==='fight'}
 function chordNotes(T,b){const[r,q]=T.ch[b];let x=T.key-12+r;while(x>57)x-=12;while(x<45)x+=12;return[x,x+(q==='M'?4:3),x+7]}
 function mNote(type,midi,t,dur,v){
  const g=A.createGain();g.gain.value=0;g.connect(G.mus);const nodes=[g],list=[];const fq=mf(midi);
  if(type==='pluck'){const lp=A.createBiquadFilter();lp.type='lowpass';lp.Q.value=.8;lp.frequency.setValueAtTime(2600,t);lp.frequency.exponentialRampToValueAtTime(650,t+.45);lp.connect(g);nodes.push(lp);
   list.push(osc('triangle',lp,nodes));g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.006);dur=Math.max(.9,dur);g.gain.exponentialRampToValueAtTime(.0001,t+dur)}
  else if(type==='bell'){list.push(osc('sine',g,nodes));const g2=A.createGain();g2.gain.value=.12;g2.connect(g);nodes.push(g2);const o2=osc('sine',g2,nodes);o2.frequency.value=fq*3;list.push(o2);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);dur=Math.max(1.6,dur*1.3);g.gain.exponentialRampToValueAtTime(.0001,t+dur)}
  else if(type==='flute'){list.push(osc('sine',g,nodes));const o2=osc('triangle',null,nodes),g2=A.createGain();o2.connect(g2);g2.gain.value=.25;g2.connect(g);nodes.push(g2);o2.frequency.value=fq;list.push(o2);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.08);g.gain.setValueAtTime(v,t+Math.max(.1,dur-.05));g.gain.linearRampToValueAtTime(0,t+dur+.3);dur+=.3}
  else if(type==='bass'){list.push(osc('sine',g,nodes));g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.03);g.gain.setTargetAtTime(0,t+.05,dur/3);dur*=1.2}
  list[0].frequency.value=fq;list.forEach(o=>{o.start(t);o.stop(t+dur+.05)});notes++;voices++;peakVoices=Math.max(peakVoices,voices);
  list[0].onended=()=>{voices--;nodes.forEach(n=>{try{n.disconnect()}catch(e){}})};
 }
 function pad(T,b,t,len){
  const g=A.createGain(),lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=950;lp.connect(g);g.connect(G.mus);const nodes=[g,lp],list=[];
  const v=.016*(T.soft||1);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(1,len*.35));g.gain.setValueAtTime(v,t+len*.8);g.gain.linearRampToValueAtTime(0,t+len+1.1);
  chordNotes(T,b).forEach((m,i)=>{const o=osc(T.pad,lp,nodes);o.frequency.value=mf(m);o.detune.value=(i-1)*4;list.push(o)});
  list.forEach(o=>{o.start(t);o.stop(t+len+1.2)});notes++;voices++;peakVoices=Math.max(peakVoices,voices);
  list[0].onended=()=>{voices--;nodes.forEach(n=>{try{n.disconnect()}catch(e){}})};
 }
 function thump(t,f,v){ // soft heartbeat for fights (lub-dub)
  [[0,v],[.17,v*.6]].forEach(([d,vv])=>{const g=A.createGain();g.gain.value=0;g.connect(G.pulse);const o=A.createOscillator();o.type='triangle';o.connect(g);
   const s=t+d;o.frequency.setValueAtTime(f*1.25,s);o.frequency.exponentialRampToValueAtTime(f,s+.08);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(vv,s+.012);g.gain.setTargetAtTime(0,s+.03,.07);
   o.start(s);o.stop(s+.45);voices++;o.onended=()=>{voices--;try{o.disconnect();g.disconnect()}catch(e){}}});
 }
 function playStep(T,t,e){
  const bar=MU.bar,s=MU.step,str=T.m[bar],ch=str[s],beat=60/T.bpm;
  if(s===0){pad(T,bar,t,beat*4);const r=chordNotes(T,bar)[0];mNote('bass',r-12,t,beat*1.8,.06*(T.soft||1))}
  if(s===4&&T.bass2){mNote('bass',chordNotes(T,bar)[0]-12,t,beat*1.5,.045)}
  if(ch>='0'&&ch<='9'){let n=1;while(str[s+n]==='-')n++;const lv={pluck:.05,bell:.036,flute:.034}[T.lead]*(T.soft||1);mNote(T.lead,T.mel+T.sc[+ch],t,n*e,lv)}
  if(T.arp&&(s===2||s===6)){const cn=chordNotes(T,bar);mNote('pluck',cn[s===2?1:2]+12,t,e,.018)}
  if(fighting()&&s%2===0)thump(t,mf(T.key-12),.09);
 }
 function music(){
  const want=!!S.music;
  const fight=fighting();
  const lvl=want?(fight?.32:1):0,pl=want&&fight?1:0;
  if(lvl!==MU.lvl){MU.lvl=lvl;ramp(G.mus.gain,lvl*.75,lvl?1.2:.6)}
  if(pl!==MU.pl){MU.pl=pl;ramp(G.pulse.gain,pl,.4)}
  if(!want){MU.tune=null;return}
  if(MU.wait>0)return;
  const now=A.currentTime;
  if(!MU.tune||MU.next<now-.2){MU.name=period();MU.tune=TUNES[MU.name];MU.bar=0;MU.step=0;MU.next=now+.15}
  while(MU.next<now+.3){
   const per=period();
   if(MU.step===0&&per!==MU.name&&TUNES[per]){MU.name=per;MU.tune=TUNES[per];MU.bar=0}  // change tune at a bar line
   const T=MU.tune,e=30/T.bpm;
   try{playStep(T,MU.next,e)}catch(err){}
   MU.next+=e;MU.step++;if(MU.step>=8){MU.step=0;MU.bar=(MU.bar+1)%T.m.length}
  }
 }

 /* ---------- HUD 🎵 button ---------- */
 function makeBtn(){
  const menu=document.querySelector('#hud .menu');if(!menu||document.getElementById('btnMusic'))return;
  btn=document.createElement('button');btn.id='btnMusic';btn.type='button';btn.textContent='🎵';
  const snd=document.getElementById('btnSound');if(snd&&snd.parentNode===menu)menu.insertBefore(btn,snd.nextSibling);else menu.appendChild(btn);
  btn.addEventListener('click',()=>{S.music=!S.music;refreshBtn();
   if(typeof notify==='function')notify(S.music?(S.sound?'🎵 Music on':'🎵 Music on — turn on 🔊 sound to hear it'):'🎵 Music off','#cfe6f5');
   if(S.music&&S.sound)kick()});
  refreshBtn();
 }
 function refreshBtn(){if(!btn)return;const m=!!S.music;btnState=m;
  btn.title=m?'Music on — tap to turn off':'Music off — tap to turn on';btn.dataset.label=m?'Music: on':'Music: off';btn.setAttribute('aria-pressed',m?'true':'false');
  btn.style.opacity=m?'':'.5';btn.style.filter=m?'':'grayscale(1)'}

 /* ---------- lifecycle ---------- */
 function kick(){ // first user gesture creates/resumes core's AudioContext (only if sound is on)
  if(!S.sound||document.hidden)return;const a=getAC();if(!a||a.state==='suspended'){ac();mySusp=false}
 }
 function onVis(){const a=getAC();if(!a||!G)return;
  if(document.hidden){if(a.state==='running'){G.m.gain.cancelScheduledValues(a.currentTime);G.m.gain.setValueAtTime(0,a.currentTime);mOn=false;a.suspend().catch(()=>{});hidSusp=true}}
  else if(hidSusp){hidSusp=false;if(S.sound)a.resume().catch(()=>{});else mySusp=true}
 }
 function init(){
  if(S.music===undefined)S.music=true;
  makeBtn();
  ['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,kick,{capture:true,passive:true}));
  document.addEventListener('visibilitychange',onVis);
 }
 function update(dt){
  if(S.music===undefined)S.music=true;           // S may be replaced (reset)
  if(btnState!==!!S.music)refreshBtn();
  const a=getAC();if(!a)return;
  if(!G&&!build())return;
  if(a.state!=='running'){ // not started yet / hidden / we paused it while sound is off
   if(a.state==='suspended'&&mySusp&&on()){mySusp=false;a.resume().catch(()=>{})}
   return}
  if(!on()){
   if(mySusp){mySusp=false;offT=0} // something (an SFX) woke the context up again: let the idle timer suspend it again
   if(mOn){mOn=false;ramp(G.m.gain,0,.08)}
   offT+=dt;if(offT>1.5&&Object.keys(beds).length)killAll();
   if(offT>2.5&&!mySusp&&!S.sound){mySusp=true;MU.tune=null;a.suspend().catch(()=>{})} // idle: stop the audio thread (core's ac() resumes it on the next SFX)
   return}
  offT=0;mySusp=false;
  if(!mOn){mOn=true;ramp(G.m.gain,1,.6);MU.tune=null}
  clock+=dt;tick+=dt;
  if(MU.wait>0)MU.wait-=dt;
  music();
  if(tick>=.1){const d=Math.min(tick,.5);tick=0;ambTick(d)}
 }
 function stats(){return{state:A?A.state:'none',voices,peakVoices,notes,events,beds:Object.keys(beds),tune:MU.tune?MU.name:'',musicLvl:MU.lvl,master:G?G.m.gain.value:0}}
 return{init,update,stats};
})();
