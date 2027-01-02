"use strict";
/* ================= data: spots ================= */
const LOCS=[
 {id:'pond',name:'Farm Pond',icon:'🌾',cost:0,rep:0,cast:35,stand:'bank',water:['#6a8f55','#1f3a26'],desc:'A muddy farm pond behind the red barn. Bluegill on the beds, bass in the weeds and big catfish after dark.'},
 {id:'river',name:'Mountain River',icon:'🏔️',cost:400,rep:5,cast:30,stand:'wade',water:['#6aa6b2','#1d4a56'],desc:'Cold, clear water tumbling over rocks. Put on your waders — trout country!'},
 {id:'lake',name:'Big North Lake',icon:'🌲',cost:2500,rep:25,cast:50,stand:'boat',water:['#5a8db3','#143250'],desc:'A huge northern lake. Walleye, toothy pike and the legendary muskie.'},
 {id:'pier',name:'Coastal Pier',icon:'⚓',cost:9000,rep:60,cast:50,stand:'pier',water:['#5aa6b3','#11485a'],desc:'Your first saltwater spot! Redfish, flounder and sneaky sheepshead around the pilings.'},
 {id:'flats',name:'Mangrove Flats',icon:'🌴',cost:30000,rep:120,cast:45,stand:'skiff',water:['#8fdcd6','#2d8c8f'],desc:'Shallow, gin-clear tropical flats. Home of the Grand Slam: bonefish, permit and tarpon.'},
 {id:'off',name:'Blue Water Offshore',icon:'🌊',cost:120000,rep:250,cast:80,stand:'bigboat',water:['#2a6db8','#06264f'],desc:'Deep blue Gulf Stream water. Mahi, tuna, wahoo and billfish!'},
 {id:'deep',name:'Deep Sea Canyon',icon:'🦑',cost:500000,rep:500,cast:100,stand:'bigboat',water:['#1a4a85','#030f2a'],desc:'Where the sea floor drops thousands of feet. Giant bluefin, swordfish… and something ancient.'}
];
const LOC={};LOCS.forEach(l=>LOC[l.id]=l);

/* ================= data: baits & lures ================= */
const LURES=[
 {id:'worm',name:'Nightcrawlers',ic:'🪱',bait:1,price:10,qty:12,d:'Live worms. Almost every freshwater fish eats them.'},
 {id:'corn',name:'Sweet Corn',ic:'🌽',bait:1,price:6,qty:20,d:'Old-school carp bait.'},
 {id:'stink',name:'Stink Bait',ic:'🧀',bait:1,price:15,qty:10,d:'Smelly dough bait. Catfish and carp love it.'},
 {id:'minnow',name:'Live Minnows',ic:'🐟',bait:1,price:25,qty:10,d:'Lively baitfish for crappie, walleye, pike and more.'},
 {id:'shrimp',name:'Live Shrimp',ic:'🦐',bait:1,price:35,qty:10,d:'The #1 saltwater bait. Almost everything inshore eats shrimp.'},
 {id:'crab',name:'Small Crabs',ic:'🦀',bait:1,price:60,qty:6,d:'Permit, sheepshead and tarpon can’t resist them.'},
 {id:'cut',name:'Cut Shad',ic:'🔪',bait:1,price:20,qty:8,d:'Fresh chunks of oily baitfish. Big blue cats follow the scent trail.'},
 {id:'squid',name:'Whole Squid',ic:'🦑',bait:1,price:120,qty:6,d:'Deep-drop and night bait for swordfish and other giants.'},
 {id:'bally',name:'Rigged Ballyhoo',ic:'🐠',bait:1,price:250,qty:5,d:'Trolled bait used by offshore captains for billfish. Sailfish love it (2× bites).',boost:{sailfish:2}},
 {id:'spinner',name:'Inline Spinner',ic:'🌀',bait:0,price:20,qty:3,d:'The flashing blade drives trout and bass crazy.'},
 {id:'fly',name:'Flies',ic:'🪰',bait:0,price:30,qty:6,d:'Hand-tied flies. Best with a fly rod (bigger hook-set window).'},
 {id:'plastic',name:'Texas-Rig Plastic Worm',ic:'🪱',bait:0,price:18,qty:5,d:'Weedless soft plastic. A bass classic.'},
 {id:'crank',name:'Crankbait',ic:'🐡',bait:0,price:35,qty:2,d:'Dives and wobbles like a hurt baitfish.'},
 {id:'topwater',name:'Topwater Popper',ic:'💥',bait:0,price:35,qty:2,d:'Pops on the surface. Explosive strikes at dawn and dusk!'},
 {id:'jig',name:'Lead-Head Jig',ic:'🪝',bait:0,price:15,qty:5,d:'Hop it along the bottom. Walleye, crappie, redfish…'},
 {id:'tube',name:'Tube Jig',ic:'🦑',bait:0,price:18,qty:4,d:'Looks like a crayfish. Smallmouth candy.'},
 {id:'jerk',name:'Jerkbait',ic:'🐟',bait:0,price:45,qty:2,d:'Twitch, twitch, pause… BAM.'},
 {id:'spoon',name:'Casting Spoon',ic:'🥄',bait:0,price:30,qty:3,d:'Wobbling metal spoon for pike, lake trout and mackerel.'},
 {id:'bucktail',name:'Giant Bucktail',ic:'🦊',bait:0,price:90,qty:1,d:'Huge musky lure with double blades.'},
 {id:'skirt',name:'Trolling Skirt Lure',ic:'🎏',bait:0,price:400,qty:1,d:'Big-game trolling lure for tuna, wahoo and marlin. Big lures pick out big fish: marlin hit it 3× as often as other baits; mahi bite it a bit less than bait.',boost:{marlin:3,mahi:.5}}
];
const LURE={};LURES.forEach(l=>LURE[l.id]=l);

/* ================= data: gear ================= */
const RODS=[
 {id:'r1',name:'Cane Pole',price:0,win:650,abs:0,pow:1.0,d:'Grandpa’s old cane pole. It works… mostly.'},
 {id:'r2',name:'Ultralight Spinning Rod',price:150,win:850,abs:.12,pow:1.2,d:'Light and sensitive — you feel every bite.'},
 {id:'r3',name:'Medium-Heavy Bass Rod',price:700,win:800,abs:.18,pow:1.6,d:'Fast action, strong backbone for hook sets.'},
 {id:'r4',name:'9 ft 5-Weight Fly Rod',price:1500,win:900,abs:.3,pow:1.4,fly:1,d:'Flies get a much bigger hook-set window. Soft tip protects light line.'},
 {id:'r5',name:'Heavy Inshore Rod',price:5000,win:800,abs:.22,pow:2.6,d:'Built for redfish, snook and tarpon.'},
 {id:'r6',name:'Stand-Up Tuna Rod',price:25000,win:750,abs:.28,pow:5,d:'Short and brutally strong. Uses your whole body.'},
 {id:'r7',name:'Big-Game Trolling Rod',price:110000,win:750,abs:.35,pow:8,d:'Roller guides and a gimbal butt for the biggest fish in the sea.'}
];
const REELS=[
 {id:'e1',name:'Push-Button Spincast',price:0,drag:6,spd:3,cap:100,d:'Simple and tangle-free, but weak drag.'},
 {id:'e2',name:'2500 Spinning Reel',price:200,drag:11,spd:4,cap:170,d:'Smooth drag for light line.'},
 {id:'e3',name:'Low-Profile Baitcaster',price:900,drag:20,spd:5.5,cap:190,d:'Fast retrieve, strong drag. Bass pros love them.'},
 {id:'e4',name:'6000 Saltwater Spinning',price:6000,drag:30,spd:5.5,cap:300,d:'Sealed against salt water.'},
 {id:'e5',name:'Two-Speed Lever Drag 30',price:30000,drag:50,spd:6.5,cap:550,d:'Lever drag and a low gear for cranking up heavy fish.'},
 {id:'e6',name:'Big-Game 80W Reel',price:120000,drag:70,spd:7,cap:1000,d:'A monster reel that holds 1,000 yards of line — over half a mile!'}
];
const LINES=[
 {id:'l1',name:'6 lb Monofilament',price:0,test:6,type:'mono',d:'Stretchy mono absorbs shocks.'},
 {id:'l2',name:'8 lb Fluorocarbon',price:120,test:8,type:'fluoro',d:'Nearly invisible underwater. Line-shy fish bite more.'},
 {id:'l3',name:'20 lb Monofilament',price:350,test:20,type:'mono',d:'All-round workhorse line.'},
 {id:'l4',name:'30 lb Braid',price:1500,test:30,type:'braid',d:'Thin and super strong — fits way more on the reel. No stretch.'},
 {id:'l5',name:'50 lb Braid',price:5000,test:50,type:'braid',d:'For heavy cover and big saltwater fish.'},
 {id:'l6',name:'80 lb Big-Game Mono',price:18000,test:80,type:'mono',d:'IGFA-class line for tuna and billfish.'},
 {id:'l7',name:'130 lb Big-Game Mono',price:60000,test:130,type:'mono',d:'The heaviest line class in big-game fishing.'}
];
const EXTRAS=[
 {id:'net',name:'Landing Net',ic:'🥅',price:150,d:'Stops fish under 40 lb from flopping off at the boat.'},
 {id:'leader',name:'Wire Leader',ic:'🔗',price:250,d:'Stops toothy fish biting through your line. Wary fish may notice it though — switch it on and off below the drag slider.'},
 {id:'glasses',name:'Polarized Sunglasses',ic:'🕶️',price:600,d:'Cut the glare and spot fish. +25% chance at rare fish.'},
 {id:'finder',name:'Fish Finder',ic:'📡',price:3000,d:'Sonar shows which fish are biting right now on your bait. +15% faster bites.'},
 {id:'ice',name:'Slush Ice Bags',ic:'🧊',price:2000,d:'Ice-cold fish sell better: +15% at the Fish Market.'}
];
const GEAR={};[...RODS,...REELS,...LINES].forEach(g=>GEAR[g.id]=g);
const EXTRA={};EXTRAS.forEach(e=>EXTRA[e.id]=e);

/* ================= data: fish (38 real species) =================
 min/max: usual game weight range in lb. rec: all-tackle world record in lb.
 r: rarity 1..6. t: best time (dawn/day/dusk/night/any). k: length factor. */
const SPECIES=[
 // ---- Farm Pond
 {id:'bluegill',n:'Bluegill',sci:'Lepomis macrochirus',loc:'pond',min:.1,max:2.2,rec:4.75,recT:'4 lb 12 oz — Ketona Lake, Alabama (1950)',ppl:6,base:2,r:1,f:1.3,lures:['worm','fly','jig','spinner'],t:'day',k:10,look:{body:'#5f8a5a',belly:'#eaa23d',pat:'bars',pc:'rgba(25,55,40,.35)',shape:'deep',ear:1},fact:'Male bluegill fan out round nests in shallow water. In late spring you can see their “beds” from shore like little craters!'},
 {id:'crappie',n:'White Crappie',sci:'Pomoxis annularis',loc:'pond',min:.2,max:3,rec:5.19,recT:'5 lb 3 oz — Enid Dam, Mississippi (1957)',ppl:8,base:3,r:1,f:.8,lures:['minnow','jig','worm'],t:'dawn',k:10.5,look:{body:'#c6cfc0',belly:'#f2f4ec',pat:'bars',pc:'rgba(60,80,60,.45)',shape:'deep'},fact:'Crappie have paper-thin mouths. Anglers call them “papermouths” — set the hook gently!'},
 {id:'lmb',n:'Largemouth Bass',sci:'Micropterus salmoides',loc:'pond',min:.5,max:13,rec:22.25,recT:'22 lb 4 oz — George Perry, Georgia (1932); tied by Manabu Kurita, Japan (2009)',ppl:9,base:5,r:2,f:1.1,jump:1,lures:['plastic','crank','topwater','jerk','minnow','worm','spinner'],t:'dawn',k:12.3,look:{body:'#6c8a3a',belly:'#ecebd0',pat:'blotch',pc:'rgba(40,55,20,.65)',shape:'normal'},fact:'On a largemouth the jaw reaches past the back of the eye. On a smallmouth it doesn’t — that’s how pros tell them apart.'},
 {id:'channel',n:'Channel Catfish',sci:'Ictalurus punctatus',loc:'pond',min:1,max:28,rec:58,recT:'58 lb — Santee-Cooper Reservoir, South Carolina (1964)',ppl:4,base:4,r:1,f:1.0,lures:['stink','worm','minnow','cut'],t:'night',k:13,look:{body:'#7b8796',belly:'#eef0f3',pat:'spots',pc:'rgba(30,30,40,.7)',shape:'cat',fork:1},fact:'Catfish have taste buds all over their skin — they basically taste with their whole body!'},
 {id:'carp',n:'Common Carp',sci:'Cyprinus carpio',loc:'pond',min:3,max:40,rec:75.7,recT:'About 75 lb — France',ppl:2,base:3,r:2,f:.95,lures:['corn','stink'],t:'day',k:12,look:{body:'#a9853a',belly:'#ecd48d',pat:'scales',pc:'rgba(80,50,10,.35)',shape:'carp',fork:1},fact:'Carp can live for decades. In Europe, catching a 40 lb carp makes you a legend.'},
 // ---- Mountain River
 {id:'rainbow',n:'Rainbow Trout',sci:'Oncorhynchus mykiss',loc:'river',min:.5,max:12,rec:48,recT:'48 lb — Lake Diefenbaker, Saskatchewan (2009)',ppl:12,base:8,r:1,f:1.2,jump:1,wary:1,lures:['spinner','fly','worm'],t:'dawn',k:13,look:{body:'#8ea36a',belly:'#f2efe6',pat:['redstripe','spots'],pc:'rgba(30,30,20,.7)',shape:'normal'},fact:'A rainbow trout that swims out to the ocean and comes back is called a steelhead — same species!'},
 {id:'brown',n:'Brown Trout',sci:'Salmo trutta',loc:'river',min:.5,max:20,rec:44.3,recT:'Over 44 lb — Ohau Canal, New Zealand',ppl:12,base:10,r:2,f:1.15,wary:1,lures:['fly','spinner','minnow','jerk'],t:'night',k:13,look:{body:'#a37c3c',belly:'#f2d98f',pat:'spots',pc:'rgba(50,25,10,.75)',shape:'normal'},fact:'Brown trout came to America from Europe. Big old browns get sneaky and hunt mostly at night.'},
 {id:'brook',n:'Brook Trout',sci:'Salvelinus fontinalis',loc:'river',min:.2,max:6,rec:14.5,recT:'14 lb 8 oz — Nipigon River, Ontario (1915)',ppl:20,base:10,r:2,f:1.0,wary:1,lures:['fly','spinner','worm'],t:'dawn',k:12.5,look:{body:'#3e5638',belly:'#ec7a3a',pat:'spots',pc:'rgba(225,230,170,.85)',shape:'normal'},fact:'Brook trout aren’t really trout — they’re a char, like the lake trout. They need super cold, clean water.'},
 {id:'smallie',n:'Smallmouth Bass',sci:'Micropterus dolomieu',loc:'river',min:.5,max:7,rec:11.94,recT:'11 lb 15 oz — Dale Hollow Lake, Kentucky–Tennessee border (1955)',ppl:12,base:8,r:1,f:1.45,jump:1,lures:['tube','crank','jig','minnow','jerk','spinner'],t:'day',k:12.3,look:{body:'#7b6a38',belly:'#e2d8b2',pat:'bars',pc:'rgba(60,40,10,.45)',shape:'normal'},fact:'Pound for pound, lots of anglers say smallmouth fight harder than any other freshwater fish.'},
 {id:'cutthroat',n:'Cutthroat Trout',sci:'Oncorhynchus clarkii',loc:'river',min:.5,max:10,rec:41,recT:'41 lb — Pyramid Lake, Nevada (1925)',ppl:18,base:15,r:3,f:1.1,wary:1,lures:['fly','spinner'],t:'day',k:13,look:{body:'#8c8a52',belly:'#f2d8b8',pat:'spots',pc:'rgba(30,25,10,.75)',shape:'normal',throat:1},fact:'Named for the bright red-orange slash under its jaw.'},
 {id:'golden',n:'Golden Trout',sci:'Oncorhynchus aguabonita',loc:'river',min:.2,max:4,rec:11,recT:'11 lb — Cooks Lake, Wyoming (1948)',ppl:80,base:40,r:4,f:1.1,wary:1,lures:['fly'],t:'day',k:12.5,look:{body:'#d9a62a',belly:'#e2452c',pat:['bars','redstripe'],pc:'rgba(110,70,20,.35)',shape:'normal'},fact:'California’s state freshwater fish. It lives in tiny streams high in the Sierra Nevada mountains.'},
 // ---- Big North Lake
 {id:'perch',n:'Yellow Perch',sci:'Perca flavescens',loc:'lake',min:.2,max:2.2,rec:4.19,recT:'4 lb 3 oz — Bordentown, New Jersey (1865)',ppl:15,base:5,r:1,f:.9,lures:['minnow','worm','jig'],t:'day',k:11.5,look:{body:'#cbb33a',belly:'#f4e8b4',pat:'bars',pc:'rgba(40,55,20,.6)',shape:'normal'},fact:'The perch world record was caught in 1865 — the oldest freshwater record on the books!'},
 {id:'walleye',n:'Walleye',sci:'Sander vitreus',loc:'lake',min:1,max:15,rec:22.7,recT:'22 lb 11 oz — Greers Ferry Lake, Arkansas (1982)',ppl:18,base:15,r:2,f:.95,lures:['jig','minnow','crank','worm'],t:'dusk',k:13.5,look:{body:'#a8973f',belly:'#efeee2',pat:'blotch',pc:'rgba(60,50,20,.4)',shape:'long2',glow:1},fact:'Walleye eyes have a shiny layer (the tapetum lucidum) that lets them see in the dark. That’s why the bite turns on at dusk.'},
 {id:'pike',n:'Northern Pike',sci:'Esox lucius',loc:'lake',min:2,max:32,rec:55.0625,recT:'55 lb 1 oz — Lake of Grefeern, Germany (1986)',ppl:6,base:20,r:2,f:1.15,teeth:1,lures:['spoon','jerk','minnow','bucktail','spinner'],t:'day',k:16,look:{body:'#4f6a3a',belly:'#e8e4c2',pat:'spots',pc:'rgba(220,225,160,.8)',shape:'long'},fact:'Pike have hundreds of needle-sharp teeth. Use a wire leader or they’ll bite right through your line!'},
 {id:'musky',n:'Muskellunge',sci:'Esox masquinongy',loc:'lake',min:8,max:50,rec:67.5,recT:'67 lb 8 oz — Hayward, Wisconsin (1949)',ppl:15,base:200,r:4,f:1.3,teeth:1,jump:1,lures:['bucktail','jerk'],t:'dusk',k:16.5,look:{body:'#8c8b5c',belly:'#ebe7d2',pat:'bars',pc:'rgba(40,50,30,.5)',shape:'long'},fact:'Called “the fish of 10,000 casts” because they’re so hard to catch. Muskie anglers do a figure-8 with the lure next to the boat.'},
 {id:'laker',n:'Lake Trout',sci:'Salvelinus namaycush',loc:'lake',min:3,max:45,rec:72,recT:'72 lb — Great Bear Lake, Northwest Territories (1995)',ppl:10,base:30,r:3,f:1.05,deep:1,lures:['spoon','jig','minnow'],t:'day',k:13,look:{body:'#5b6b6c',belly:'#ebeeec',pat:'spots',pc:'rgba(230,235,220,.8)',shape:'normal',fork:1},fact:'Lake trout can live more than 50 years in cold, deep northern lakes. Cast far to reach the deep water!'},
 {id:'bluecat',n:'Blue Catfish',sci:'Ictalurus furcatus',loc:'lake',min:5,max:90,rec:143,recT:'143 lb — Kerr Lake, Virginia (2011)',ppl:4,base:20,r:3,f:1.0,deep:1,lures:['cut','minnow'],t:'night',k:13,look:{body:'#6a7b98',belly:'#eef0fb',pat:'none',shape:'cat',fork:1},fact:'The biggest catfish in North America. Monster blues hang out in deep river channels.'},
 // ---- Coastal Pier
 {id:'redfish',n:'Red Drum (Redfish)',sci:'Sciaenops ocellatus',loc:'pier',min:2,max:45,rec:94.1,recT:'94 lb 2 oz — Avon, North Carolina (1984)',ppl:12,base:30,r:1,f:1.15,lures:['shrimp','crab','jig','spoon'],t:'any',k:12.5,look:{body:'#c27c3c',belly:'#f4eadb',pat:'tailspot',shape:'normal'},fact:'The black spot near the tail tricks predators into attacking the wrong end! Some redfish have lots of spots.'},
 {id:'seatrout',n:'Spotted Seatrout',sci:'Cynoscion nebulosus',loc:'pier',min:.5,max:10,rec:17.4375,recT:'17 lb 7 oz — Fort Pierce, Florida (1995)',ppl:20,base:20,r:2,f:.95,lures:['shrimp','jig','topwater'],t:'dawn',k:14,look:{body:'#8b9ba2',belly:'#f2f2f2',pat:'spots',pc:'rgba(20,20,30,.8)',shape:'normal'},fact:'Not a real trout at all — it’s a drum! Big ones are called “gator trout.”'},
 {id:'flounder',n:'Southern Flounder',sci:'Paralichthys lethostigma',loc:'pier',min:1,max:12,rec:20.5625,recT:'20 lb 9 oz — Nassau Sound, Florida (1983)',ppl:25,base:20,r:2,f:.9,lures:['minnow','shrimp','jig'],t:'any',k:11,look:{body:'#7b6a4a',belly:'#a8957a',pat:'spots',pc:'rgba(60,45,30,.7)',shape:'flat'},fact:'Baby flounder swim upright like normal fish — then one eye slowly moves to the other side of the head!'},
 {id:'sheeps',n:'Sheepshead',sci:'Archosargus probatocephalus',loc:'pier',min:1,max:12,rec:21.25,recT:'21 lb 4 oz — New Orleans, Louisiana (1982)',ppl:18,base:15,r:2,f:1.0,lures:['crab','shrimp'],t:'day',k:10,look:{body:'#d6d8cc',belly:'#eeeee6',pat:'bars',pc:'rgba(20,20,20,.8)',shape:'deep'},fact:'Sheepshead have teeth that look like human teeth for crunching barnacles. They’re famous bait stealers!'},
 {id:'spanish',n:'Spanish Mackerel',sci:'Scomberomorus maculatus',loc:'pier',min:1,max:8,rec:13,recT:'13 lb — Ocracoke Inlet, North Carolina (1987)',ppl:20,base:15,r:2,f:1.4,teeth:1,lures:['spoon','jig'],t:'day',k:15,look:{body:'#3c6c8c',belly:'#e8eef3',pat:'spots',pc:'rgba(240,200,60,.95)',shape:'long2',fork:1},fact:'Super fast with razor teeth. Pier anglers zip shiny spoons through the schools.'},
 // ---- Mangrove Flats
 {id:'bonefish',n:'Bonefish',cr:1,sci:'Albula vulpes',loc:'flats',min:2,max:12,rec:19,recT:'19 lb — Zululand, South Africa (1962)',ppl:60,base:80,r:2,f:1.7,wary:1,lures:['shrimp','fly','crab'],t:'day',k:13,look:{body:'#c9d3d9',belly:'#f5f7f9',pat:'stripes',pc:'rgba(90,110,120,.35)',shape:'normal',fork:1},fact:'The “gray ghost.” Nearly invisible on the flats, and its first run can rip off 100 yards of line!'},
 {id:'permit',n:'Permit',sci:'Trachinotus falcatus',loc:'flats',min:5,max:38,rec:60,recT:'60 lb — Ilha do Mel, Brazil (2002)',ppl:50,base:200,r:4,f:1.5,wary:1,lures:['crab','fly'],t:'day',k:9.5,look:{body:'#a9b3bb',belly:'#ebe2c8',pat:'none',shape:'permit',fork:1},fact:'Fly anglers say permit are the hardest fish in the world to catch on a fly. Some try for years!'},
 {id:'tarpon',n:'Tarpon',cr:1,sci:'Megalops atlanticus',loc:'flats',min:20,max:180,rec:286.5625,recT:'286 lb 9 oz — Rubane, Guinea-Bissau (2003)',ppl:8,base:250,r:3,f:1.35,jump:1,lures:['crab','minnow','jerk','fly'],t:'dusk',k:13,look:{body:'#c8d6e2',belly:'#f4f7fa',back:'#4f7396',pat:'scales',pc:'rgba(120,140,160,.4)',shape:'normal',fork:1},fact:'The “Silver King.” Tarpon can gulp air at the surface. When one jumps, anglers “bow to the king” — they push the rod forward so the line doesn’t snap.'},
 {id:'snook',n:'Common Snook',cr:1,sci:'Centropomus undecimalis',loc:'flats',min:2,max:32,rec:53.6,recT:'53 lb 10 oz — Parismina Ranch, Costa Rica (1978)',ppl:25,base:60,r:2,f:1.25,jump:1,lures:['jerk','shrimp','minnow','topwater'],t:'night',k:14,look:{body:'#c6c6a6',belly:'#f4f4ec',pat:'stripe',pc:'rgba(20,20,20,.85)',shape:'normal'},fact:'Snook have a razor-sharp gill plate called the “snook cutter” that can slice your line.'},
 {id:'cuda',n:'Great Barracuda',sci:'Sphyraena barracuda',loc:'flats',min:3,max:45,rec:85,recT:'85 lb — Christmas Island, Kiribati (1992)',ppl:10,base:40,r:2,f:1.2,teeth:1,jump:1,lures:['spoon','jerk','minnow'],t:'day',k:17,look:{body:'#8c9ca6',belly:'#ecf1f4',pat:'spots',pc:'rgba(20,30,40,.6)',shape:'long',fork:1},fact:'Barracuda can hit over 30 mph and have fang-like teeth. They love anything shiny!'},
 // ---- Blue Water Offshore
 {id:'mahi',n:'Mahi-Mahi',sci:'Coryphaena hippurus',loc:'off',min:5,max:55,rec:87,recT:'87 lb — Costa Rica (1976)',ppl:15,base:80,r:1,f:1.25,jump:1,lures:['bally','skirt','squid'],t:'day',k:14,look:{body:'#2fae6c',belly:'#f2d63c',pat:'spots',pc:'rgba(40,120,230,.8)',shape:'mahi',fork:1},fact:'Also called dolphinfish (no relation to dolphins!). They flash neon green, blue and gold.'},
 {id:'wahoo',n:'Wahoo',sci:'Acanthocybium solandri',loc:'off',min:15,max:110,rec:184,recT:'184 lb — Baja California, Mexico (2005)',ppl:12,base:150,r:2,f:1.35,teeth:1,lures:['skirt','bally'],t:'dawn',k:17,look:{body:'#2a5b8c',belly:'#d9e5ef',pat:'bars',pc:'rgba(30,50,120,.65)',shape:'long',fork:1},fact:'One of the fastest fish in the ocean — wahoo can sprint around 50 mph. Their first run makes reels scream!'},
 {id:'yft',n:'Yellowfin Tuna',sci:'Thunnus albacares',loc:'off',min:20,max:280,rec:427,recT:'427 lb — Baja California, Mexico (2012)',ppl:10,base:200,r:2,f:1.6,deep:1,lures:['skirt','squid','bally'],t:'dawn',k:12,look:{body:'#1f3b6b',belly:'#dadeea',pat:'stripe',pc:'rgba(245,200,60,.9)',shape:'tuna',fork:1,fins:'#f2c63a'},fact:'Tuna are warm-blooded fish — they keep their swimming muscles warmer than the water around them!'},
 {id:'sailfish',n:'Sailfish',cr:1,sci:'Istiophorus platypterus',loc:'off',min:30,max:140,rec:221,recT:'221 lb — Santa Elena, Ecuador (1947)',ppl:15,base:500,r:3,f:1.3,jump:1,bill:1,lures:['bally','squid'],t:'day',k:16,look:{body:'#1b3b6b',belly:'#e2eaf2',pat:'bars',pc:'rgba(120,180,255,.45)',shape:'sail',fork:1},fact:'A sailfish raises its giant sail to herd sardines, and can flash its colors on and off while hunting.'},
 {id:'marlin',n:'Blue Marlin',cr:1,sci:'Makaira nigricans',loc:'off',min:100,max:1100,rec:1402.125,recT:'1,402 lb 2 oz — Vitória, Brazil (1992)',ppl:8,base:2000,r:5,f:1.5,jump:1,bill:1,lures:['skirt','bally'],t:'day',k:16.5,look:{body:'#1a2f5c',belly:'#e4ecf4',pat:'bars',pc:'rgba(120,180,255,.5)',shape:'bill',fork:1},fact:'Almost every “grander” (a marlin over 1,000 lb) is a female — females grow much bigger than males.'},
 // ---- Deep Sea Canyon
 {id:'sword',n:'Swordfish',sci:'Xiphias gladius',loc:'deep',min:50,max:850,rec:1182,recT:'1,182 lb — Iquique, Chile (1953)',ppl:12,base:800,r:3,f:1.45,deep:1,bill:1,lures:['squid'],t:'night',k:15,look:{body:'#4b4b5c',belly:'#b9b9c4',pat:'none',shape:'sword',fork:1},fact:'Swordfish have a special “heater” organ that warms their eyes and brain so they can hunt in cold, deep water.'},
 {id:'bluefin',n:'Atlantic Bluefin Tuna',sci:'Thunnus thynnus',loc:'deep',min:100,max:1100,rec:1496,recT:'1,496 lb — Nova Scotia, Canada (1979)',ppl:15,base:1500,r:4,f:1.7,deep:1,lures:['squid','skirt'],t:'dawn',k:12,look:{body:'#132b5b',belly:'#d9dde9',pat:'none',shape:'tuna',fork:1,fins:'#f2c63a'},fact:'Atlantic bluefin can swim all the way across the Atlantic Ocean, and they can grow bigger than a horse!'},
 {id:'goliath',n:'Goliath Grouper',sci:'Epinephelus itajara',loc:'deep',min:50,max:550,rec:680,recT:'680 lb — Fernandina Beach, Florida (1961)',ppl:0,base:0,r:3,f:1.15,prot:1,deep:1,lures:['crab','squid'],t:'any',k:11,look:{body:'#6b6a3c',belly:'#a9a170',pat:'blotch',pc:'rgba(40,40,20,.5)',shape:'grouper'},fact:'Goliath grouper were fully protected in U.S. waters starting in 1990. Today Florida allows only a tiny lottery harvest of small ones, so giants like this must be released. They can “boom” loud enough for divers to hear!'},
 {id:'halibut',n:'Pacific Halibut',sci:'Hippoglossus stenolepis',loc:'deep',min:10,max:300,rec:459,recT:'459 lb — Dutch Harbor, Alaska (1996)',ppl:10,base:300,r:2,f:1.1,deep:1,lures:['squid','jig'],t:'any',k:12.5,look:{body:'#5b5142',belly:'#7a6e5a',pat:'spots',pc:'rgba(200,190,160,.5)',shape:'flat'},fact:'Huge halibut are called “barn doors.” Both eyes are on the same side of the head, like a flounder.'},
 {id:'mako',n:'Shortfin Mako Shark',sci:'Isurus oxyrinchus',loc:'deep',min:80,max:800,rec:1221,recT:'1,221 lb — Chatham, Massachusetts (2001)',ppl:6,base:1000,r:4,f:1.6,teeth:1,jump:1,lures:['squid','bally'],t:'day',k:13.5,look:{body:'#2d4b8c',belly:'#f2f4f8',pat:'none',shape:'shark'},fact:'The fastest shark in the world. Makos can launch themselves high out of the water when hooked!'},
 {id:'coela',n:'Coelacanth',sci:'Latimeria chalumnae',loc:'deep',min:40,max:190,rec:9999,recT:'Not a game fish — scientists found it alive in 1938!',ppl:0,base:0,r:6,f:1.0,prot:1,deep:1,lures:['squid'],t:'night',k:11,look:{body:'#2c3c6c',belly:'#33467a',pat:'spots',pc:'rgba(235,240,255,.85)',shape:'lobe'},fact:'Scientists thought coelacanths went extinct with the dinosaurs 66 million years ago — until one turned up in a fishing net off South Africa in 1938. A real “living fossil”!'}
];
const SP={};SPECIES.forEach(s=>SP[s.id]=s);
const RARITY=['','Common','Uncommon','Rare','Epic','Legendary','Mythic'];
const RW=[0,100,45,18,6,1.5,.2];

const TIPS=[
 'Pros set their <b>drag</b> to about <b>¼ to ⅓</b> of their line’s strength. Too tight = snap. Too loose = the fish takes all your line.',
 '<b>Cloudy and rainy</b> days make fish less spooky. Great time to fish!',
 'The 🌙 moon in the game matches the <b>real moon</b> tonight. Many anglers believe fish feed more around the <b>full and new moon</b> (it’s called solunar theory) — scientists still argue about whether it works!',
 'On the ⚓ Pier and 🌴 Flats, fish bite best when the <b>tide is moving</b> (rising or falling). Slack water at high or low tide is slower.',
 'Walleye, catfish, snook, swordfish and big brown trout feed at <b>night</b>.',
 '<b>Fluorocarbon</b> line is nearly invisible underwater — line-shy trout and bonefish bite more.',
 'Toothy fish (pike, muskie, barracuda, mackerel, wahoo, mako) bite through line. Use a <b>wire leader</b>!',
 'When a fish <b>jumps</b>, STOP reeling — “bow to the king” so the line doesn’t snap.',
 'Don’t let the line go <b>slack</b> when a fish swims toward you, or it can throw the hook!',
 '<b>Braid</b> fits way more line on your reel. <b>Mono</b> stretches and absorbs shocks.',
 '<b>Releasing</b> fish earns ⭐ reputation. Reputation boosts all your business income!',
 '<b>Cast far</b> to reach deep water — lake trout, tuna and other deep fish live out there.',
 '<b>Dawn and dusk</b> are prime time for bass, walleye, trout and tarpon.',
 'Wrong bait? Fish will mostly ignore it. Check the 📘 Fishdex to see each fish’s favorite baits.',
 'Wait for the bobber to go <b>all the way under</b> before you set the hook — nibbles are just fish testing your bait.'
];


/* ================= data: fishing spots (3 per island) =================
 mods: bite-weight multipliers per species at this spot. cast: added to cast power for deep fish (0..0.3). */
const SPOTS=[
 {id:'pond_lily',loc:'pond',name:'Lily Pad Cove',ic:'🪷',d:'Bass ambush frogs and bluegill from under the pads.',mods:{lmb:2.2,bluegill:1.4},cast:0},
 {id:'pond_dock',loc:'pond',name:'Old Wooden Dock',ic:'🪵',d:'Crappie love the shade and brush piles under old docks.',mods:{crappie:2.6,bluegill:1.3},cast:0},
 {id:'pond_deep',loc:'pond',name:'The Deep End',ic:'🕳️',d:'The deepest hole in the pond. Big catfish and carp cruise here.',mods:{channel:2.2,carp:1.8},cast:.15},
 {id:'river_riffle',loc:'river',name:'Riffle Run',ic:'💦',d:'Fast, shallow water full of bugs. Rainbows line up to feed.',mods:{rainbow:2,smallie:1.3},cast:0},
 {id:'river_bank',loc:'river',name:'Undercut Bank',ic:'🌳',d:'Shady holes under the bank — big brown trout hide here.',mods:{brown:2.4,brook:1.3},cast:0},
 {id:'river_alpine',loc:'river',name:'Alpine Creek',ic:'🏔️',d:'A tiny ice-cold creek high up the mountain.',mods:{golden:3,cutthroat:1.8,brook:1.6},cast:0},
 {id:'lake_weeds',loc:'lake',name:'Weed Line',ic:'🌿',d:'The edge of the weeds — a highway for pike, muskie and perch.',mods:{pike:2,musky:1.7,perch:1.5},cast:0},
 {id:'lake_point',loc:'lake',name:'Rocky Point',ic:'🪨',d:'A rocky reef that drops off. Walleye country at dusk.',mods:{walleye:2.3,perch:1.3},cast:.05},
 {id:'lake_basin',loc:'lake',name:'Deep Basin',ic:'🌊',d:'An old flooded river channel over 100 feet deep. Lake trout cruise the cold depths and monster blue cats lurk in the channel.',mods:{laker:2.6,bluecat:2},cast:.25},
 {id:'pier_pilings',loc:'pier',name:'Under the Pier',ic:'🏗️',d:'Barnacle-covered pilings. Sheepshead heaven.',mods:{sheeps:3,redfish:1.2},cast:0},
 {id:'pier_end',loc:'pier',name:'End of the Pier',ic:'⚓',d:'Deeper water where mackerel schools blitz bait.',mods:{spanish:2.6,seatrout:1.3},cast:.15},
 {id:'pier_surf',loc:'pier',name:'Surf Trough',ic:'🏖️',d:'The gutter between sandbars, where redfish and flounder feed.',mods:{redfish:2,flounder:2},cast:0},
 {id:'flats_flat',loc:'flats',name:'Bonefish Flat',ic:'🐾',d:'Ankle-deep sand flat. Look for tails sticking out of the water!',mods:{bonefish:2.5,permit:1.6},cast:0},
 {id:'flats_mangrove',loc:'flats',name:'Mangrove Edge',ic:'🌴',d:'Snook hide in the shady mangrove roots.',mods:{snook:2.5,cuda:1.2},cast:0},
 {id:'flats_channel',loc:'flats',name:'Channel Mouth',ic:'🌀',d:'Tide pours through here. Tarpon roll at dusk.',mods:{tarpon:2.5,cuda:1.5},cast:.1},
 {id:'off_weeds',loc:'off',name:'Sargassum Weed Line',ic:'🟫',d:'Floating golden seaweed full of baitfish. Mahi magnet!',mods:{mahi:3},cast:0},
 {id:'off_ledge',loc:'off',name:'The Ledge',ic:'📉',d:'Where the bottom drops from 200 to 600 feet. Wahoo and tuna patrol it.',mods:{wahoo:2,yft:1.7},cast:.2},
 {id:'off_blue',loc:'off',name:'Blue Water Troll',ic:'🎏',d:'Trolling spreads in the deep blue — billfish territory.',mods:{sailfish:2,marlin:2.2},cast:.1},
 {id:'deep_wreck',loc:'deep',name:'Sunken Wreck',ic:'⚓',d:'An old shipwreck covered in life. Giant groupers live inside.',mods:{goliath:3,halibut:1.5},cast:.1},
 {id:'deep_wall',loc:'deep',name:'Canyon Wall',ic:'🧗',d:'Upwelling water along the canyon wall brings bluefin and mako.',mods:{bluefin:2,mako:1.6},cast:.2},
 {id:'deep_drift',loc:'deep',name:'Night Drift',ic:'🌙',d:'Drift baits deep after dark. Swordfish… and maybe something ancient.',mods:{sword:2.5,coela:2},cast:.3}
];
const SPOT={};SPOTS.forEach(s=>SPOT[s.id]=s);

/* ================= data: coolers (how many fish you can carry to the market) ================= */
const COOLERS=[
 {cap:5,price:0,name:'Bait Bucket'},{cap:10,price:300,name:'Small Cooler'},{cap:20,price:1500,name:'Big Cooler'},
 {cap:40,price:8000,name:'Livewell'},{cap:75,price:40000,name:'Fish Hold'},{cap:150,price:200000,name:'Freezer Boat'}
];

/* ================= data: outfits (colors used to draw your angler in both views) ================= */
const OUTFITS=[
 {id:'flannel',name:'Red Flannel',shirt:'#c0392b',pants:'#2b4a7a',hat:'#2e7d32',price:0},
 {id:'camo',name:'Camo Hunter',shirt:'#5d6b3a',pants:'#4a4a32',hat:'#3e4a26',price:500},
 {id:'captain',name:'Sea Captain',shirt:'#f2f2f2',pants:'#1d2f5a',hat:'#1d2f5a',price:2500},
 {id:'neon',name:'Neon Pro Jersey',shirt:'#14c8c8',pants:'#222b36',hat:'#ff4fa3',price:8000},
 {id:'sunset',name:'Sunset Hoodie',shirt:'#ff8a3d',pants:'#5a3a7a',hat:'#ffd23f',price:20000},
 {id:'gold',name:'Golden Legend',shirt:'#e8b923',pants:'#7a5a12',hat:'#fff2a8',price:250000}
];
const OUTFIT={};OUTFITS.forEach(o=>OUTFIT[o.id]=o);
