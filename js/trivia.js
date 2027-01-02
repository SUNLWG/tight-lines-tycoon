"use strict";
/* ================= Trivia Hut =================
 Exposes only `Trivia` = {open, QUESTIONS}.
 QUESTIONS: [{id, topic, diff (1 rookie .. 3 expert), q, choices[4], answer (index of the correct choice), ex, sp?}]
 The correct answer is always written first in the data and the choices are shuffled when shown.
 `sp` (records questions) names the SPECIES entry the question must stay consistent with (data.js recT).
 Save fields used: S.lucky, S.quizStreak, S.quizRight, S.quizSeen[] (+ new: S.quizBest, S.quizAnswered, S.quizDiff). */
const Trivia=(()=>{

 const TOPICS={
  bio:{ic:'🐟',n:'Fish ID & Biology'},
  where:{ic:'🗺️',n:'Where Fish Live'},
  bait:{ic:'🪱',n:'Baits, Lures & Flies'},
  gear:{ic:'🎣',n:'Gear'},
  knots:{ic:'🪢',n:'Knots'},
  tech:{ic:'🎯',n:'Techniques'},
  safety:{ic:'🦺',n:'Safety & Ethics'},
  rules:{ic:'📜',n:'Conservation & Rules'},
  records:{ic:'🏆',n:'World Records'}
 };
 const LEVELS=[{d:0,n:'Mixed',ic:'🎲'},{d:1,n:'Rookie',ic:'🟢'},{d:2,n:'Pro',ic:'🟡'},{d:3,n:'Expert',ic:'🔴'}];

 /* q(id, topic, difficulty, question, [correct, wrong, wrong, wrong], explanation, speciesId?) */
 const RAW=[
 /* ---------------- Fish ID & biology ---------------- */
 ['lmb-jaw','bio',1,'How can you tell a largemouth bass from a smallmouth bass?',
  ['On a largemouth, the upper jaw reaches past the back of the eye','Largemouth bass have whiskers','Smallmouth bass have a forked tail like a tuna','Only largemouth bass have scales'],
  'A largemouth’s jaw goes past the back of its eye; a smallmouth’s jaw stops below the eye. Largemouth also have a dark stripe along the side, while smallmouth are bronze with dark vertical bars.'],
 ['steelhead','bio',1,'What do you call a rainbow trout that swims out to the ocean and comes back up a river to spawn?',
  ['A steelhead','A brook trout','A golden trout','A lake trout'],
  'Steelhead and rainbow trout are the same species (Oncorhynchus mykiss). Steelhead just spend part of their life in the ocean, so they come back big and silver.'],
 ['brookie-char','bio',2,'The brook trout is not really a trout. What is it?',
  ['A char','A bass','A perch','A pike'],
  'Brook trout belong to the char group (Salvelinus), like lake trout and Arctic char. Char usually have light spots on a dark body, while true trout usually have dark spots.'],
 ['lateral-line','bio',1,'What does a fish’s lateral line do?',
  ['Senses vibrations and movement in the water','Helps it breathe','Tells it what time it is','Holds its scales on'],
  'The lateral line is a row of sensors along each side. It lets fish “feel” prey, predators — and your lure — moving nearby, even in muddy water or the dark.'],
 ['gills','bio',1,'How do most fish get the oxygen they need?',
  ['Their gills pull oxygen out of the water','Through their scales','They hold their breath all day','They don’t need oxygen'],
  'Water flows in the mouth and out over the gills, where tiny blood vessels grab the dissolved oxygen.'],
 ['swim-bladder','bio',2,'What is a fish’s swim bladder mostly used for?',
  ['Floating at the right depth without sinking or rising','Storing food for winter','Making slime','Pumping blood'],
  'The swim bladder is a gas-filled sac. By adding or removing gas, a fish can hover at a depth. Some fish, like drums, also use it to make sounds.'],
 ['operculum','bio',3,'What is the hard, bony gill cover on the side of a fish’s head called?',
  ['Operculum','Dorsal fin','Barbel','Adipose fin'],
  'The operculum protects the delicate gills and helps pump water over them.'],
 ['adipose','bio',2,'Trout, salmon and catfish have a small, fleshy fin with no rays on their back, near the tail. What is it called?',
  ['Adipose fin','Pectoral fin','Pelvic fin','Anal fin'],
  'Hatcheries sometimes clip off the adipose fin to mark stocked fish, so biologists can tell hatchery fish from wild fish.'],
 ['tapetum','bio',3,'Walleye have a shiny layer in their eyes that helps them see in low light. What is it called?',
  ['Tapetum lucidum','Lateral line','Swim bladder','Operculum'],
  'The tapetum lucidum reflects light back through the eye — that’s why walleye eyes glow and why they bite best at dusk, dawn and at night.'],
 ['barbels','bio',1,'What are a catfish’s “whiskers” really called?',
  ['Barbels','Antennae','Gill rakers','Spines'],
  'Barbels are covered in taste buds, so catfish can find food in dark, muddy water.'],
 ['cat-taste','bio',1,'Where does a catfish have taste buds?',
  ['All over its body','Only on its tongue','Only in its stomach','It has no taste buds'],
  'Catfish have taste buds on their barbels and all over their skin — they basically taste with their whole body!'],
 ['blue-vs-channel','bio',3,'How can you tell a blue catfish from a channel catfish?',
  ['A blue cat’s anal fin has a long, straight edge like a comb','Blue cats have no barbels','Channel cats have no tail fin','Blue cats have bright orange spots'],
  'Channel cats have a rounded anal fin and often have dark spots (especially young ones). Blue cats have a straight-edged anal fin and no spots.'],
 ['pike-musky','bio',2,'Northern pike have light spots on a dark body. What markings do muskies usually have?',
  ['Dark spots or bars on a lighter body','Bright orange stripes','A red tail and no fins','White polka dots and whiskers'],
  'Muskies are dark-on-light (some have almost no marks). Expert check: muskies have 6 or more sensory pores under each side of the lower jaw, pike have 5 or fewer.'],
 ['tiger-musky','bio',2,'A tiger muskie is a hybrid (cross) of which two fish?',
  ['Muskie and northern pike','Muskie and tiger shark','Pike and walleye','Muskie and largemouth bass'],
  'Tiger muskies have bold, wavy “tiger” bars. They are rare in the wild, but some fish agencies stock them.'],
 ['mahi-dolphin','bio',1,'Mahi-mahi have another common name. What is it?',
  ['Dolphinfish','Dogfish','Sailfish','Wahoo'],
  'Mahi are called dolphinfish (or “dorado”), but they are fish — not related to dolphins at all!'],
 ['mahi-bull','bio',2,'A male mahi-mahi is called a “bull.” What makes it look different from a female (a “cow”)?',
  ['A tall, steep, blocky forehead','A sword on its nose','Long whiskers','A black spot on its tail'],
  'Big bull mahi have a squared-off forehead. Females have a more rounded, sloping head.'],
 ['tarpon-air','bio',2,'Tarpon can live in water with very little oxygen. How?',
  ['They gulp air at the surface','They breathe through their tail','They sleep until the water clears','They store oxygen in their scales'],
  'A tarpon’s swim bladder works a bit like a lung. That’s why you see them “rolling” at the surface to grab a breath.'],
 ['tuna-warm','bio',2,'Bluefin tuna can do something most fish can’t. What is it?',
  ['Keep their muscles warmer than the water around them','Breathe air on land','Change color to match the sand','Swim backward at top speed'],
  'Tuna have special blood vessels that trap heat from their swimming muscles. Warm muscles make them powerful, long-distance swimmers.'],
 ['sword-heater','bio',3,'Swordfish have a special “heater” organ. What does it keep warm?',
  ['Their eyes and brain','Their tail','Their eggs','Their stomach'],
  'Heater tissue near the eyes keeps the eyes and brain warm in cold, deep water, so swordfish can spot fast prey in the dark.'],
 ['sail-bill','bio',2,'How do sailfish use their bills when hunting a school of sardines?',
  ['They swipe them through the school to stun or injure fish','They spear fish like a kebab','They dig sardines out of the sand','They don’t — the bill is only for show'],
  'Scientists filmed sailfish slashing their bills sideways through bait balls, then picking off the injured sardines.'],
 ['mako-fast','bio',1,'Which shark is known as the fastest shark in the sea?',
  ['Shortfin mako','Great hammerhead','Whale shark','Nurse shark'],
  'Shortfin makos are built like torpedoes and are famous for spectacular jumps when hooked.'],
 ['shark-skeleton','bio',1,'What is a shark’s skeleton made of?',
  ['Cartilage, like your nose and ears','Solid bone','Shell','Wood-like fiber'],
  'Cartilage is lighter and more bendy than bone. Sharks and rays are called “cartilaginous fish.”'],
 ['shark-liver','bio',3,'Sharks don’t have a swim bladder. What keeps them from sinking?',
  ['A big, oily liver','Air pockets in their fins','Thick heavy scales','Swallowed sand'],
  'Oil is lighter than water, so a shark’s huge oily liver gives it lift. Many sharks also use their fins like airplane wings as they swim.'],
 ['shark-teeth','bio',1,'What happens when a shark loses a tooth?',
  ['A new tooth moves forward to replace it','It is gone forever','It grows back after ten years','The shark stops eating'],
  'Sharks have rows of teeth lined up like a conveyor belt. Many sharks go through thousands of teeth in their lifetime.'],
 ['flounder-eyes','bio',1,'Baby flounder swim upright like other fish. What happens to them as they grow?',
  ['One eye moves over to the other side of the head','They grow a third eye','They lose both eyes','They grow legs'],
  'As a flounder grows, one eye migrates across the head. Then it lies on the bottom on its blind side with both eyes looking up.'],
 ['coela-1938','bio',1,'Which fish was thought to have died out with the dinosaurs — until one was found alive in 1938?',
  ['Coelacanth','Bonefish','Goliath grouper','Lake trout'],
  'The coelacanth turned up in a fishing net off South Africa in 1938. It’s called a “living fossil.”'],
 ['redfish-spot','bio',1,'Redfish have a black spot near the tail. What do scientists think it’s for?',
  ['Tricking predators into attacking the tail instead of the head','Seeing behind them','Storing food','Showing how old the fish is'],
  'The fake “eye spot” may fool a predator into biting the wrong end, giving the redfish a chance to escape. Some redfish have lots of spots!'],
 ['drum-sound','bio',2,'Why is the red drum called a “drum”?',
  ['It makes drumming sounds using muscles on its swim bladder','Its body is shaped like a drum','It slaps its tail on the water','Fishermen used to keep them in barrels'],
  'Red drum and their relatives (croakers and seatrout) vibrate special muscles against the swim bladder to make croaking, drumming sounds.'],
 ['seatrout-drum','bio',2,'The spotted seatrout isn’t a real trout. Which fish family is it in?',
  ['The drum family, with redfish','The salmon family','The shark family','The catfish family'],
  'Spotted seatrout are drums (family Sciaenidae), just like red drum and croakers.'],
 ['sunfish-family','bio',2,'Largemouth bass are the biggest member of which fish family?',
  ['The sunfish family, with bluegill and crappie','The perch family','The salmon family','The catfish family'],
  'Black bass are not true bass — they belong to the sunfish family (Centrarchidae), along with bluegill and crappie.'],
 ['walleye-perch','bio',2,'Walleye are close cousins of which fish?',
  ['Yellow perch','Largemouth bass','Northern pike','Channel catfish'],
  'Walleye and yellow perch are both in the perch family (Percidae). Look at their spiny front dorsal fins — very similar!'],
 ['male-guards','bio',2,'For bluegill and largemouth bass, which parent guards the nest and the eggs?',
  ['The male','The female','Both take turns','Neither — they leave right away'],
  'The male fans out a round nest (a “bed”), then guards the eggs and baby fish. That’s why spawning bass and bluegill attack anything near the bed.'],
 ['trout-fall-spawn','bio',3,'Rainbow trout usually spawn in spring. When do brown trout and brook trout spawn?',
  ['Fall','Summer','Only in midwinter','Every month of the year'],
  'Browns and brook trout spawn in the fall as the water cools. Careful wading — don’t step on their gravel nests!'],
 ['redd','bio',2,'What is a trout’s gravel nest called?',
  ['A redd','A hive','A burrow','A den'],
  'The female digs a redd by fanning gravel with her tail. The eggs hide between the stones where clean, cold water flows over them.'],
 ['steelhead-respawn','bio',3,'Most Pacific salmon die after they spawn once. What about steelhead?',
  ['Some survive, go back to sea and can spawn again','They all die too','They never spawn','They turn into salmon'],
  'Steelhead can return to the ocean after spawning and come back to spawn another year.'],
 ['otoliths','bio',2,'Scientists can tell a fish’s age by counting growth rings on its…',
  ['Otoliths (ear stones)','Teeth','Eyes','Barbels'],
  'Otoliths are tiny ear stones that add a ring each year, a bit like tree rings. Scales can show rings too.'],
 ['slime','bio',1,'What does a fish’s slime coat do?',
  ['Protects it from germs and parasites','Makes it taste better','Helps it breathe air','Keeps it warm'],
  'The slime layer is like a fish’s shield. That’s why you wet your hands before touching a fish you’ll release.'],
 ['cold-oxygen','bio',2,'Why do trout need cold water?',
  ['Cold water holds more oxygen','Warm water makes their spots fall off','Cold water is saltier','Bugs only live in cold water'],
  'Cold water can hold much more dissolved oxygen than warm water. Trout need a lot of it, so they get stressed when the water gets warm.'],
 ['sheeps-teeth','bio',1,'Sheepshead have teeth that look a lot like human teeth. What do they use them for?',
  ['Crunching barnacles, crabs and shellfish','Chewing seaweed only','Biting through fishing line on purpose','Scaring away sharks'],
  'Those big front teeth and crushing back teeth let sheepshead scrape barnacles off pilings — and steal your bait!'],
 ['snook-cold','bio',2,'Snook are very sensitive to what?',
  ['Cold water','Bright sunlight','Loud music','Salt water'],
  'Snook are tropical fish. In 2010, a severe cold snap in Florida killed huge numbers of snook.'],
 ['marlin-female','bio',2,'Almost every blue marlin over 1,000 lb is…',
  ['A female','A male','A baby','A different species'],
  'Female blue marlin grow much bigger than males. Males rarely get anywhere near a “grander.”'],
 ['goliath-boom','bio',2,'Goliath grouper can make a loud sound underwater. What does it sound like?',
  ['A deep boom','A bird whistle','A dog bark','A high squeak'],
  'Goliaths “boom” by vibrating their swim bladder — divers can feel it in their chest! They may do it to warn intruders.'],
 ['brown-europe','bio',1,'Brown trout first came to North America from…',
  ['Europe','Australia','South America','Antarctica'],
  'Brown trout are native to Europe (and nearby parts of Asia and Africa). They were brought to North America in the 1800s.'],
 ['golden-ca','bio',2,'The golden trout is the state freshwater fish of which state?',
  ['California','Florida','Texas','Maine'],
  'California golden trout live in small, cold streams high in the Sierra Nevada mountains.'],
 ['cutthroat-name','bio',1,'How did the cutthroat trout get its name?',
  ['From the red-orange slash under its jaw','It has sharp teeth on its throat','It cuts fishing line with its fins','It was named after a pirate'],
  'Look under the lower jaw — that bright red-orange mark is the cutthroat’s signature.'],
 ['nick-gray-ghost','bio',1,'Which flats fish is nicknamed the “gray ghost”?',
  ['Bonefish','Tarpon','Northern pike','Bluegill'],
  'Bonefish are silver and almost see-through over the sand, so they seem to appear and disappear like ghosts.'],
 ['nick-silver-king','bio',1,'Which fish is called the “Silver King”?',
  ['Tarpon','Bluegill','Channel catfish','Brook trout'],
  'Tarpon have huge mirror-like silver scales and make giant leaps when hooked.'],
 ['nick-papermouth','bio',1,'Which fish is nicknamed “papermouth” because its mouth is so thin?',
  ['Crappie','Sheepshead','Blue catfish','Wahoo'],
  'Crappie have paper-thin mouths, so a hook can tear out easily. Set the hook gently and don’t horse them in.'],
 ['nick-10000','bio',1,'Which fish is called “the fish of 10,000 casts”?',
  ['Muskellunge (muskie)','Bluegill','Yellow perch','Common carp'],
  'Muskies are rare, smart and picky, so anglers might cast all day — or for days — before hooking one.'],
 ['nick-bronzeback','bio',2,'Which fish is nicknamed “bronzeback”?',
  ['Smallmouth bass','Bonefish','Lake trout','Sailfish'],
  'Smallmouth bass are bronze-brown with dark bars — and famous for fighting hard.'],
 ['nick-mackinaw','bio',3,'“Mackinaw” and “laker” are nicknames for which fish?',
  ['Lake trout','Largemouth bass','Northern pike','Brown trout'],
  'Lake trout are big char of deep, cold northern lakes. In some western states they’re often called mackinaw.'],
 ['nick-gator-trout','bio',2,'A really big spotted seatrout is nicknamed a…',
  ['Gator trout','Bull trout','Tiger trout','Shark trout'],
  'Big seatrout have two large fangs at the front of the upper jaw, and anglers call the giants “gator trout.”'],
 ['nick-bull-red','bio',2,'Huge, adult breeding redfish are called…',
  ['Bull reds','Red kings','Rusty giants','Puppy drum'],
  'Big adult redfish are “bull reds.” Small young ones are sometimes called “puppy drum.”'],
 ['nick-barn-door','bio',2,'Anglers call a giant Pacific halibut a…',
  ['Barn door','Garage gate','Front porch','Flat tire'],
  'Big halibut are wide, flat and heavy — about the size of a barn door!'],
 ['nick-lunker','bio',1,'If your friend says they caught a “lunker,” what did they catch?',
  ['A really big fish','A fish with no fins','A tiny baby fish','An old boot'],
  'Lunker, hawg, toad — all slang for a big fish (especially a big bass).'],

 /* ---------------- Where fish live ---------------- */
 ['salt-fish','where',1,'Which of these fish lives in salt water?',
  ['Red drum','Bluegill','Walleye','White crappie'],
  'Red drum (redfish) live along the Atlantic and Gulf coasts, in bays, marshes and the surf.'],
 ['smallie-water','where',1,'Smallmouth bass like which kind of water best?',
  ['Clear water with rocks and some current','Only warm, muddy farm ponds','The deep open ocean','Underground caves'],
  'Smallmouth love rocky rivers and clear lakes, where they hunt crayfish among the stones.'],
 ['mahi-weeds','where',1,'Offshore, mahi-mahi often hang out under…',
  ['Floating sargassum weed and floating junk','The sand on the bottom','Ice floes','Lily pads'],
  'Floating weed lines and debris give shade and shelter to baitfish — and mahi come to eat them.'],
 ['sheeps-pilings','where',1,'Where are you most likely to find sheepshead?',
  ['Around pier pilings, jetties and rocks covered in barnacles','Far out in the open ocean','In mountain streams','Under lily pads in a pond'],
  'Sheepshead stick close to hard structure, where they crunch barnacles and crabs.'],
 ['flounder-bottom','where',1,'Where does a flounder usually wait for its food?',
  ['Lying flat on the bottom, camouflaged','Floating at the surface','Hiding in tree roots above the water','Swimming fast in open water'],
  'Flounder can change color to match the bottom and ambush baitfish that swim by.'],
 ['brackish','where',1,'What is brackish water?',
  ['A mix of fresh water and salt water','Water full of algae','Very cold water','Water from melted glaciers'],
  'River mouths, estuaries and bays are often brackish. Redfish, snook and tarpon all use these areas.'],
 ['anadromous','where',3,'Fish like salmon that live in the ocean but swim up rivers to spawn are called…',
  ['Anadromous','Catadromous','Amphibious','Nocturnal'],
  'American eels do the opposite (catadromous): they grow up in rivers and swim out to the ocean — to the Sargasso Sea — to spawn.'],
 ['thermocline','where',3,'In summer, many deep lakes form layers. What is the layer where the water temperature drops quickly with depth?',
  ['The thermocline','The shoreline','The weed line','The waterline'],
  'Warm water sits on top and cold water below. Fish often hold near the thermocline, and many fish finders can even show it.'],
 ['trout-holding','where',2,'In a fast river, where does a trout like to hold?',
  ['In slower water behind or beside rocks, next to current that brings food','In the very fastest water all day','On top of the rocks, out of the water','Only in the middle of the river at the surface'],
  'Trout save energy in slower “seams” and pockets, then dart out to grab food drifting by in the faster current.'],
 ['riffle','where',2,'In a river, what is a “riffle”?',
  ['Shallow, fast water with a bumpy surface','A deep, still pool','A waterfall','A dam'],
  'Riffles are full of oxygen and bugs, so trout often feed in them or at the tail end where they drop into deeper water.'],
 ['gulf-stream','where',2,'The Gulf Stream, where offshore anglers chase billfish, is a…',
  ['Warm ocean current','Freshwater river in Florida','Cold current from the Arctic','Mountain range under the sea'],
  'The Gulf Stream carries warm, blue water up the U.S. East Coast. Mahi, sailfish and marlin follow it.'],
 ['grand-slam','where',2,'On tropical flats, catching which three fish in one day is called a Grand Slam?',
  ['Bonefish, permit and tarpon','Bass, bluegill and crappie','Tuna, wahoo and mahi','Pike, walleye and perch'],
  'Add a snook to the same day and it’s a “Super Grand Slam”!'],
 ['coela-comoros','where',3,'The coelacanth (Latimeria chalumnae) lives mostly in deep water near which islands?',
  ['The Comoros, off East Africa','Hawaii','Iceland','The Bahamas'],
  'The first one was found off South Africa in 1938, and the main population was later found around the Comoros. A second species lives in Indonesia.'],
 ['laker-deep','where',1,'In the summer, where do lake trout usually live in a lake?',
  ['Deep down in the cold water','In warm, shallow weeds','Up tiny creeks','Right at the surface'],
  'Lake trout need cold water, so in summer anglers fish deep for them — sometimes 50 to 100 feet down or more.'],
 ['walleye-time','where',1,'When do walleye usually bite best?',
  ['In low light — dawn, dusk and at night','At noon on a bright, sunny day','Only in the middle of winter','Only during thunderstorms'],
  'Walleye see great in dim light, so they hunt when baitfish can’t see them coming.'],
 ['tide-moving','where',2,'Many saltwater guides like to fish when the tide is moving. Why?',
  ['Moving water carries bait to waiting fish','Fish can only swim in moving water','The moon scares fish at slack tide','Moving water is always warmer'],
  'Current sweeps shrimp and baitfish past points, pilings and channels, and predators wait there to ambush them.'],
 ['tailing','where',2,'On a calm, shallow flat you see a fish’s tail sticking out of the water. What is the fish doing?',
  ['Rooting on the bottom for crabs and shrimp (“tailing”)','Sleeping','Sunbathing its tail','Waving at other fish'],
  'Bonefish, redfish and permit tip head-down to dig for food, so their tails poke out. A tailing fish is a feeding fish — cast to it!'],
 ['pike-spawn','where',3,'Northern pike spawn right after the ice melts. Where do they go?',
  ['Shallow, flooded marshes and weedy bays','The deepest hole in the lake','Out to the ocean','Fast, rocky waterfalls'],
  'Pike scatter their eggs over flooded grass and weeds in shallow water in early spring.'],
 ['brookie-east','where',2,'Brook trout are native to which part of North America?',
  ['The East — like Appalachia, Maine and eastern Canada','Only Alaska','The deserts of the Southwest','Hawaii'],
  'Brook trout are the native trout of the eastern U.S. and Canada. Out West, many were stocked.'],
 ['halibut-where','where',1,'Where would you go to catch a Pacific halibut?',
  ['Alaska','The Florida Keys','The Great Lakes','The Mississippi River'],
  'Pacific halibut live in the cold North Pacific — Alaska is famous for them.'],
 ['cover','where',2,'To an angler, what does “cover” mean?',
  ['Things fish hide in or under, like weeds, logs and docks','The lid of your tackle box','Clouds in the sky','The tarp on your boat'],
  'Fish use cover to ambush prey and hide from predators. Casting right up to cover is how you find them.'],

 /* ---------------- Baits, lures & flies ---------------- */
 ['dry-fly','bait',1,'A dry fly is made to…',
  ['Float on the surface like an adult insect','Sink fast to the bottom','Spin and flash like a spinner','Dive like a crankbait'],
  'Dry flies imitate bugs sitting on the water. Watching a trout rise to sip one is a big thrill!'],
 ['nymph','bait',2,'A nymph fly imitates…',
  ['A young water insect living underwater','A frog','A mouse','A flying bird'],
  'Trout eat most of their food underwater, so nymphs catch lots of fish.'],
 ['streamer','bait',2,'A streamer fly usually imitates…',
  ['A small baitfish','A mosquito','A leaf','A fish egg'],
  'Streamers are stripped through the water like a fleeing minnow. Big trout love them!'],
 ['woolly-bugger','bait',2,'The Woolly Bugger is a famous…',
  ['Fly','Bass boat','Fishing knot','Spinning reel'],
  'The Woolly Bugger is a fuzzy streamer that can look like a leech, minnow or big bug. It catches almost everything.'],
 ['match-hatch','bait',1,'What does “match the hatch” mean?',
  ['Use a fly that looks like the bugs fish are eating right now','Open your tackle box at the right time','Fish only when eggs hatch','Copy what your friend is wearing'],
  'When insects are hatching, trout can get picky. Matching the size, shape and color of those bugs gets more bites.'],
 ['crank-lip','bait',1,'What makes a crankbait dive when you reel it in?',
  ['The plastic lip (bill) on the front','A weight on its tail','A tiny motor','Air bubbles inside'],
  'Bigger, longer lips usually make a crankbait dive deeper. Square lips bounce off rocks and wood.'],
 ['jerkbait','bait',2,'How do you usually fish a jerkbait?',
  ['Twitch, twitch, pause — the strike often comes on the pause','Reel as fast as you can without stopping','Let it sit still on the bottom','Drag it slowly across the mud'],
  'The jerks make it dart like a hurt baitfish; the pause makes it hang there. Predators can’t stand it!'],
 ['topwater-time','bait',1,'When do topwater lures usually work best?',
  ['In low light, like dawn and dusk, on calm water','At noon on a bright, windy day','Under the ice','Only in water 100 feet deep'],
  'Fish feel safer feeding near the surface in low light, and calm water lets them hear and see your lure.'],
 ['chumming','bait',1,'In saltwater fishing, what is chumming?',
  ['Throwing chopped-up bait into the water to attract fish','Tying two lines together','Cleaning your boat','Fishing with a friend'],
  'A chum slick drifts away from the boat and pulls fish toward your hooks.'],
 ['ballyhoo','bait',2,'Offshore captains troll with “ballyhoo.” What is a ballyhoo?',
  ['A small baitfish with a long lower jaw','A type of trolling motor','A rubber squid','A loud boat horn'],
  'Ballyhoo are halfbeaks. Rigged on a hook, they skip and swim behind the boat — a top bait for sailfish and marlin.'],
 ['bucktail','bait',2,'Bucktail jigs are traditionally tied with hair from…',
  ['A deer’s tail','A horse’s mane','A goat’s beard','A rabbit’s ears'],
  'Deer hair is hollow and lively in the water. Bucktail jigs catch everything from flounder to striped bass.'],
 ['popping-cork','bait',2,'Why does a “popping cork” make a splashy pop when you jerk it?',
  ['It sounds like fish feeding at the surface, pulling fish toward your bait','It scares sharks away','It sets the hook by itself','It measures the water depth'],
  'Popping corks are a favorite for redfish and seatrout, with a live shrimp or soft plastic hanging underneath.'],
 ['sabiki','bait',2,'A Sabiki rig, with lots of tiny shiny hooks, is used to catch…',
  ['Baitfish','Marlin','Alligators','Crabs'],
  'Anglers jig Sabikis to load up on live bait like herring, sardines or pinfish before heading out.'],
 ['hair-rig','bait',3,'In a carp “hair rig,” where is the bait?',
  ['On a short line (the “hair”) hanging off the hook, leaving the point bare','Inside a hollow hook','Glued to the sinker','Tied to the bobber'],
  'Carp suck in the bait and the bare hook comes with it, so it hooks them more easily.'],
 ['crayfish','bait',1,'Tube jigs and many bass jigs imitate which favorite smallmouth food?',
  ['Crayfish','Mice','Grasshoppers','Squid'],
  'Crayfish (crawdads) live among rocks — exactly where smallmouth hunt.'],
 ['chartreuse','bait',1,'Chartreuse is a super popular lure color. What color is it?',
  ['Bright yellow-green','Deep purple','Pure black','Dark red'],
  'Many anglers like chartreuse in stained or muddy water because fish can see it easily.'],
 ['fiddler','bait',2,'Which bait is a classic for sheepshead around pilings?',
  ['Fiddler crabs','Rigged ballyhoo','Sweet corn','A topwater popper'],
  'Small crabs, barnacles and shrimp are the go-to sheepshead baits. Their bites are light — be ready!'],
 ['wacky-rig','bait',2,'In a “wacky rig,” where does the hook go in the soft-plastic worm?',
  ['Through the middle','Through the head only','Through the tail only','The hook goes inside a bobber'],
  'Hooked in the middle, both ends of the worm wiggle as it slowly sinks. Bass can’t resist it!'],
 ['spinner-blade','bait',1,'What does the blade on a spinner do?',
  ['Spins to make flash and vibration','Cuts through weeds','Keeps the bait from sinking','Makes the lure float'],
  'Fish feel the vibration with their lateral line and see the flash — even in stained water.'],
 ['skirt-lure','bait',1,'Big trolling lures with a rubbery “skirt” are mostly used for…',
  ['Tuna, wahoo and marlin','Bluegill in ponds','Small brook trout','Carp'],
  'Offshore boats pull skirted lures fast behind the boat, where they leave a bubble trail that big pelagic fish attack.'],
 ['egg-fly','bait',2,'Why do egg flies work so well for trout in some rivers?',
  ['Trout eat eggs drifting downstream when salmon or other fish spawn','Trout think they are bobbers','Eggs scare away other fish','Trout only eat round things'],
  'When salmon or trout spawn, loose eggs tumble downstream — an easy, high-energy meal.'],

 /* ---------------- Gear ---------------- */
 ['drag','gear',1,'What does the drag on a fishing reel do?',
  ['Lets line slip out when a fish pulls hard, so the line doesn’t break','Makes the reel spin faster','Pulls the bobber under','Locks the line so it can’t move'],
  'The drag is like a brake: it lets a big fish take line under steady pressure instead of snapping it.'],
 ['drag-set','gear',2,'A popular rule of thumb is to set your drag to about what part of your line’s strength?',
  ['About ¼ to ⅓','Exactly double','All of it — as tight as possible','Zero — totally loose'],
  'For 20 lb line, that’s about 5–7 lb of drag. Too tight and the line snaps; too loose and the fish takes all your line.'],
 ['braid','gear',1,'Compared with mono of the same strength, braided line is…',
  ['Thinner, with almost no stretch','Thicker and stretchier','Invisible underwater','Made of wire'],
  'Thin braid fits lots of line on a reel and feels every bite. Many anglers add a mono or fluorocarbon leader to the end.'],
 ['fluoro','gear',3,'Why is fluorocarbon line hard for fish to see?',
  ['It bends light almost the same way water does','It is painted blue','It glows in the dark','It is thinner than a hair'],
  'Fluorocarbon’s refractive index is closer to water’s than nylon mono’s, so it nearly disappears. It also sinks.'],
 ['backlash','gear',1,'When a baitcasting reel’s spool spins faster than the line can come off, you get a…',
  ['Backlash (a “bird’s nest”)','Bail flip','Fish on','Hook set'],
  'Use your thumb on the spool to slow it near the end of the cast, and set the brakes and spool tension right.'],
 ['bail','gear',1,'What do you flip open on a spinning reel before you cast?',
  ['The bail','The drag knob','The handle','The reel seat'],
  'Open the bail, hold the line with a finger, cast, then close the bail to start reeling.'],
 ['rod-action','gear',2,'What does a “fast action” rod do?',
  ['Bends mostly near the tip','Bends all the way down into the handle','Can only be used for fast fish','Reels in line by itself'],
  'Fast action rods are sensitive and give quick, hard hook sets. Slow action rods bend deeper and are softer.'],
 ['rod-power','gear',2,'Rod “power” (like ultralight, medium or heavy) tells you…',
  ['How much force it takes to bend the rod','How long the rod is','What color the rod is','How fast the reel spins'],
  'Light power for small fish and light lures, heavy power for big fish, heavy cover and big lures.'],
 ['fly-weight','gear',2,'A “5-weight” fly rod should be matched with…',
  ['A 5-weight fly line','5 lb test mono','Five sinkers','A 5 lb fish'],
  'Fly lines are rated by weight. Matching the line to the rod makes the rod load and cast properly.'],
 ['backing','gear',2,'On a fly reel, what is “backing”?',
  ['Extra line under the fly line, for when a big fish runs far','The reel handle','A spare rod','The back cover of the reel'],
  'A bonefish or steelhead can run past the end of the fly line — backing keeps you connected.'],
 ['tippet-x','gear',3,'Fly tippet is sized with an “X.” Which one is thinnest?',
  ['6X','2X','1X','0X'],
  'The bigger the X number, the thinner the tippet. 6X is for tiny flies and spooky trout.'],
 ['hook-size','gear',2,'Which of these hooks is the smallest?',
  ['Size 10','Size 2','Size 1/0','Size 5/0'],
  'For regular sizes, a bigger number means a smaller hook. Then come “aught” sizes (1/0, 2/0, 5/0…), which get bigger as the number goes up.'],
 ['treble','gear',1,'How many points does a treble hook have?',
  ['3','2','4','6'],
  '“Treble” means three. You’ll find them on lots of crankbaits, jerkbaits and topwater plugs.'],
 ['swivel','gear',1,'What is a swivel for?',
  ['Stopping your line from twisting','Making the lure sink','Scaring fish','Measuring fish'],
  'Spinning lures and spinning fish can twist line. A swivel spins so your line doesn’t.'],
 ['lb-test','gear',1,'What does “10 lb test” line mean?',
  ['It’s rated to break at about 10 pounds of pull','It can only catch fish under 10 lb','The spool weighs 10 lb','It is 10 feet long'],
  'With a smooth drag and a patient fight, anglers often land fish much heavier than their line’s test.'],
 ['gear-ratio','gear',2,'A reel has a 7.1:1 gear ratio. What does that mean?',
  ['The line wraps around 7.1 times for each turn of the handle','It holds 7.1 yards of line','It can lift 7.1 lb','It has 7 ball bearings'],
  'High gear ratios pick up line fast; low gear ratios have more cranking power for big fish and deep-diving lures.'],
 ['gimbal','gear',3,'On a big-game rod, what is the slotted butt that locks into a fighting belt or chair called?',
  ['A gimbal','A ferrule','A tip-top','A bail'],
  'The gimbal stops the rod from twisting while you fight a huge fish. (A ferrule joins rod pieces; the tip-top is the last guide.)'],
 ['outriggers','gear',3,'Sportfishing boats have tall poles that swing out to the sides called outriggers. What are they for?',
  ['Spreading trolling lines wide so they don’t tangle','Keeping the boat from tipping','Reaching fish on the bottom','Radio antennas'],
  'Outriggers let a boat pull several baits at once in a wide spread that looks like a school of fish.'],
 ['downrigger','gear',3,'A downrigger uses a heavy ball weight to…',
  ['Hold your lure at an exact depth while trolling','Anchor the boat','Crush ice','Weigh your fish'],
  'When a fish bites, the line pops free from a release clip and you fight it without the heavy weight. Great for lake trout and salmon.'],
 ['polarized','gear',1,'Why do polarized sunglasses help anglers?',
  ['They cut glare so you can see into the water','They make fish look bigger','They let you see in total darkness','They attract fish'],
  'Polarized lenses block glare off the surface, so you can spot fish, weeds and rocks — and they protect your eyes from hooks.'],
 ['sonar','gear',1,'A fish finder “sees” underwater using…',
  ['Sonar (sound waves)','X-rays','Magnets','Laser beams'],
  'It sends sound pulses down and listens for echoes off fish, weeds and the bottom.'],
 ['livewell','gear',1,'What is a livewell on a boat for?',
  ['Keeping caught fish alive in fresh, moving water','Storing drinks','Keeping rods dry','Cooking fish'],
  'A livewell pumps in fresh water (and air) so fish stay healthy until weigh-in or release.'],
 ['wire-leader','gear',1,'Why do anglers use a wire or heavy leader for pike and barracuda?',
  ['Their sharp teeth can bite through regular line','It makes the lure float','It makes the fish smaller','It glows in the dark'],
  'Toothy fish — pike, muskie, barracuda, mackerel, wahoo — can slice through thin line in a flash.'],

 /* ---------------- Knots ---------------- */
 ['clinch','knots',1,'The improved clinch knot is mostly used to…',
  ['Tie your line to a hook or lure','Tie up a boat at the dock','Join fly line to backing','Make a fishing net'],
  'Thread the line through the eye, wrap it around itself 5–7 times, pass it through the small loop by the eye and then through the big loop.'],
 ['palomar','knots',2,'Which knot starts by doubling the line and pushing the loop through the hook eye?',
  ['Palomar knot','Improved clinch knot','Nail knot','Arbor knot'],
  'Double the line, pass it through the eye, tie a loose overhand knot, then pass the hook through the loop and pull tight. Simple and very strong!'],
 ['double-uni','knots',2,'What is the double uni knot used for?',
  ['Joining two lines together, like braid to a leader','Tying on a fly','Attaching line to a reel seat','Tying up a boat'],
  'Tie a uni knot with each line around the other, then slide the two knots together.'],
 ['fg-knot','knots',3,'Saltwater anglers love the FG knot for…',
  ['Joining braid to a fluorocarbon or mono leader','Tying on a big treble hook','Making a loop in wire','Tying a boat to a cleat'],
  'The FG knot is slim and strong, so it slides smoothly through the rod guides when casting.'],
 ['nail-knot','knots',3,'Fly anglers use a nail knot to…',
  ['Attach the leader to the fly line','Tie on a dry fly','Hang a fish on the wall','Fix a broken rod'],
  'It got its name because people used to tie it around a nail. Today many use a small tube or a nail knot tool.'],
 ['wet-knot','knots',1,'Why should you wet a knot before pulling it tight?',
  ['To reduce friction and heat that can weaken the line','So it floats','So fish can’t smell it','To make it glow'],
  'Pulling a dry knot tight creates heat that can damage line. A little water (or spit!) helps it cinch down smoothly.'],
 ['arbor','knots',2,'Which knot is used to tie line onto an empty reel spool?',
  ['Arbor knot','Bimini twist','Palomar knot','Blood knot'],
  'The arbor knot snugs down around the spool (the “arbor”) so the line doesn’t spin when you reel.'],
 ['bimini','knots',3,'Offshore anglers tie a Bimini twist to…',
  ['Make a strong double line (a loop) at the end of the main line','Tie two hooks together','Fix a broken rod tip','Tie on a dry fly'],
  'The Bimini twist makes a long, strong loop that keeps nearly all of the line’s strength — perfect for big-game fishing.'],
 ['blood-knot','knots',2,'Fly anglers often use a blood knot or surgeon’s knot to…',
  ['Join two pieces of leader or tippet','Tie on a dry fly','Attach the reel to the rod','Tie up their waders'],
  'When your tippet gets short, you tie on a new piece with one of these knots.'],
 ['tag-end','knots',1,'After you tie a knot, what is the short leftover piece of line called?',
  ['The tag end','The standing line','The backing','The bail'],
  'Trim the tag end close (but not too close!) so it doesn’t catch weeds. The standing line is the part that goes back to your reel.'],

 /* ---------------- Techniques ---------------- */
 ['texas-rig','tech',1,'Why is a Texas-rigged soft-plastic worm great around weeds and wood?',
  ['The hook point is tucked into the plastic, so it’s weedless','It floats over everything','It has three hooks','It cuts through weeds'],
  'A bullet weight slides on the line in front of the worm, and the hook point is buried back in the plastic until a bass bites.'],
 ['drop-shot','tech',2,'In a drop shot rig, where is the weight?',
  ['At the very bottom, below the hook','Inside the lure','Above the hook, like a Texas rig','There is no weight'],
  'The weight sits on the bottom while the bait hovers above it — perfect for fish holding near the bottom.'],
 ['carolina-rig','tech',3,'In a Carolina rig, where is the sliding weight?',
  ['On the main line, above a swivel, with a long leader to the bait','Molded into the hook','Tied below the hook at the very end','Clipped to a bobber'],
  'The heavy weight drags along the bottom while the bait floats and swims behind it on the leader.'],
 ['trolling','tech',1,'What is trolling?',
  ['Pulling lures or baits behind a moving boat','Fishing under a bridge','Casting from shore only','Catching fish with your hands'],
  'Trolling covers lots of water. It’s how offshore anglers catch tuna, wahoo and marlin — and lake anglers catch walleye and lake trout.'],
 ['fly-cast','tech',2,'When fly casting, what carries the fly out to the fish?',
  ['The weight of the fly line','A heavy sinker','The weight of the fly','Only the wind'],
  'Flies are almost weightless, so the fly line itself is heavy enough to cast. The rod flexes and “loads” to send the line out.'],
 ['roll-cast','tech',2,'A roll cast is handy when…',
  ['There are trees or bushes right behind you','You are trolling for tuna','You are ice fishing','You are using a cast net'],
  'A roll cast doesn’t need a back cast — you sweep the line into a rolling loop in front of you.'],
 ['sight-fishing','tech',1,'What is sight fishing?',
  ['Spotting a fish first, then casting to it','Fishing only at night','Fishing with your eyes closed','Watching fishing videos'],
  'Sight fishing for bonefish, redfish or bedding bass takes sharp eyes, polarized glasses and an accurate cast.'],
 ['culling','tech',2,'In a bass tournament, what does “culling” mean?',
  ['Swapping a smaller fish in your livewell for a bigger one to keep your best limit','Cleaning fish','Weighing fish','Kicking a boat out of the tournament'],
  'Tournaments limit how many fish you can bring to the scales, so anglers release their smallest fish when they catch a bigger one.'],
 ['figure-8','tech',2,'Why do muskie anglers swim their lure in a figure-8 beside the boat?',
  ['To trigger a following muskie into striking at the last second','To untangle the line','To clean the lure','To measure the depth'],
  'Muskies often follow a lure right up to the boat. The figure-8 keeps the lure moving and can turn a follow into a strike!'],
 ['bow-king','tech',1,'When a hooked tarpon jumps, what does “bow to the king” mean?',
  ['Push the rod toward the fish to give a little slack so the line doesn’t snap','Take off your hat','Reel as hard as possible','Jump into the water too'],
  'A jumping tarpon can crash down on a tight line and break it, or throw the hook. Bowing the rod gives it a little slack.'],
 ['lead-fish','tech',2,'When sight fishing to a cruising fish, where should you cast?',
  ['A few feet in front of it, where it’s heading','Right on top of its head','Far behind it','Straight down at your feet'],
  'Landing a lure on a fish’s head usually spooks it. Lead the fish so it finds your bait naturally.'],
 ['pump-reel','tech',2,'What is the “pump and reel” method for big fish?',
  ['Lift the rod to gain line, then reel as you lower it','Reel nonstop with the rod pointed at the fish','Pump water out of the boat','Jerk the rod as hard as you can over and over'],
  'Your rod does the lifting and your reel just picks up the line you gained. It saves your arms and your gear.'],
 ['dead-drift','tech',2,'When nymph fishing, what is a “dead drift”?',
  ['Letting the fly float naturally at the same speed as the current','Fishing with a dead fish','Stripping the fly in fast','Dragging the fly across the current'],
  'Real bugs don’t swim against the current — they tumble with it. A natural drift fools trout.'],
 ['mending','tech',3,'Why do fly anglers “mend” their line?',
  ['To flip line upstream so the current doesn’t drag the fly unnaturally','To fix a broken line','To tie on a new fly','To set the hook'],
  'Faster water between you and the fly can pull a belly in the line and drag the fly. A mend fixes that for a drag-free drift.'],
 ['spinning-run','tech',2,'A big fish is pulling line off your spinning reel’s drag. What should you do?',
  ['Hold on and let it run — don’t crank until it slows down','Crank the handle as hard as you can','Tighten the drag all the way','Open the bail'],
  'Cranking while the drag slips twists your line. Let the drag tire the fish, then gain line when it stops.'],
 ['flipping','tech',3,'Bass anglers use “flipping” and “pitching” to…',
  ['Make short, quiet, accurate casts into thick cover','Make super-long casts across open water','Troll offshore','Fish through the ice'],
  'Flipping and pitching drop a jig or Texas rig into tight spots in weeds, brush and docks without a big splash.'],
 ['noodling','tech',2,'What is it called when people catch catfish with their bare hands?',
  ['Noodling','Jigging','Trolling','Chumming'],
  'Noodlers reach into underwater holes where big catfish guard their nests. It’s only legal in some states — and only for experts!'],
 ['tip-up','tech',2,'In ice fishing, what is a “tip-up”?',
  ['A device over the hole that pops up a flag when a fish takes the bait','A way to tip your boat','A type of ice skate','A heater for your shack'],
  'Tip-ups hold a live bait under the ice. When the flag flies up, run over — “Flag!” — a fish is taking line.'],
 ['skipping','tech',2,'Why do bass anglers “skip” lures across the water like a flat rock?',
  ['To get baits far back under docks and overhanging trees','To scare fish to the surface','To make the lure float','It’s the only way to cast a baitcaster'],
  'The shady spots under docks hold big bass, and skipping is the best way to get a bait in there.'],
 ['no-slack','tech',1,'During a fight, a fish swims toward you. What should you do?',
  ['Reel fast to keep the line tight','Stop reeling and wait','Open the bail','Put the rod down'],
  'Slack line lets a fish shake the hook loose. Keep tension on it!'],
 ['bobber-set','tech',1,'Your bobber is twitching from little nibbles. When should you set the hook?',
  ['When it goes all the way under or moves off steadily','On the very first tiny twitch','Never — wait until the fish jumps','After you count to 100'],
  'Nibbles are fish testing the bait. When the bobber goes under or swims away, the fish has it — set the hook!'],
 ['circle-set','tech',2,'A fish takes your bait on a circle hook. What should you do?',
  ['Reel steadily until the line comes tight — don’t jerk hard','Jerk as hard as you can right away','Wait until the fish swallows it completely','Cut the line'],
  'Circle hooks slide to the corner of the mouth and catch there as the line tightens. A hard jerk can pull them right out.'],
 ['tight-lines','tech',1,'What does an angler mean when they say “Tight lines!”?',
  ['Good luck — hope you catch lots of fish','Your line is too tight','Tie your knots tighter','It’s time to go home'],
  'A tight line means a fish is on! It’s the classic way anglers wish each other luck.'],
 ['skunked','tech',1,'If you got “skunked,” what happened on your fishing trip?',
  ['You didn’t catch any fish','A skunk stole your bait','You caught a record fish','You fell in the water'],
  'Every angler gets skunked sometimes. The fix? Go fishing again!'],

 /* ---------------- Safety & ethics ---------------- */
 ['pfd','safety',1,'What does PFD stand for?',
  ['Personal flotation device (a life jacket)','Professional fishing derby','Portable fish detector','Pier fishing day'],
  'Always wear a life jacket on a boat — and around fast or deep water. It only works if you’re wearing it!'],
 ['wet-hands','safety',1,'Why should you wet your hands before handling a fish you plan to release?',
  ['To protect its slime coat','To make it slippery so it swims off faster','So the fish doesn’t smell you','To clean your hands'],
  'Dry hands rub off the protective slime, which can lead to infections after release.'],
 ['no-gills','safety',1,'When you release a fish, which part should you never squeeze or touch?',
  ['The gills','The tail','The lower lip of a bass','The back'],
  'Gills are delicate and full of tiny blood vessels. Damaging them can kill the fish.'],
 ['hold-big','safety',2,'What’s the best way to hold a big fish for a quick photo before you release it?',
  ['Support its belly with one hand and hold it level','Hang it by the gills','Hold it straight up by the jaw for a long time','Squeeze it tight around the middle'],
  'Big fish hung vertically can get hurt inside. Support the weight, keep it level, snap the photo and get it back in the water fast.'],
 ['revive','safety',1,'How do you help a tired fish swim away after a fight?',
  ['Hold it upright in the water, facing into a gentle current, until it swims off','Throw it as far as you can','Drop it from a high pier','Shake it to wake it up'],
  'Water flowing over the gills helps the fish recover. Let it go when it kicks away on its own.'],
 ['barotrauma','safety',3,'A fish reeled up from deep water can get “barotrauma” (its swim bladder swells). What helps it survive release?',
  ['A descending device that takes it back down deep','Keeping it in a bucket in the sun','Throwing it from high up','Squeezing out the air with your hands'],
  'A descending device carries the fish back down, where the gas shrinks again and the fish can swim off.'],
 ['circle-why','safety',2,'Why do many anglers use circle hooks with live or dead bait?',
  ['They usually hook fish in the corner of the mouth, not deep in the throat','They are invisible','They catch two fish at once','They never come loose'],
  'Hooking fish in the jaw makes release much safer. Some fisheries even require circle hooks with natural bait.'],
 ['barbless','safety',1,'Why do some anglers pinch down the barbs on their hooks?',
  ['Barbless hooks come out easier — better for releasing fish (and for you!)','To make the hook heavier','So fish can see the hook','To make the hook bigger'],
  'Keep the line tight and barbless hooks hold fine — and they slide right out at release time.'],
 ['lightning','safety',1,'You hear thunder while you’re fishing. What should you do?',
  ['Get off the water and into a safe shelter','Hold your rod up high','Keep fishing — fish bite better','Stand under a tall lone tree'],
  'Graphite rods conduct electricity and water is a dangerous place in a storm. When thunder roars, go indoors!'],
 ['look-back','safety',1,'What should you do before every cast?',
  ['Look behind you to make sure no one is there','Close your eyes','Yell “fish!”','Open your tackle box'],
  'A flying hook can hurt someone badly. Check behind you, then cast.'],
 ['old-line','safety',1,'Why should you never leave old fishing line on the ground or in the water?',
  ['Birds, turtles and other animals can get tangled in it','It makes the water too salty','It attracts mosquitoes','It scares the fish away forever'],
  'Fishing line can last for hundreds of years. Pack it out and use line recycling bins when you see them.'],
 ['wading-belt','safety',2,'Why do anglers wear a belt tightly around their waders?',
  ['To slow water from rushing in if they fall','To hang their fish on','To keep their pants up','To look cool'],
  'A wading belt helps keep waders from filling with water if you slip in a river.'],
 ['kill-switch','safety',2,'What does a boat’s engine cut-off switch lanyard do?',
  ['Stops the engine if the driver falls overboard','Turns on the lights','Starts the fish finder','Pulls up the anchor'],
  'The lanyard clips to the driver. If they’re thrown from the helm, it pulls out and kills the engine so the boat doesn’t keep going.'],
 ['ice-thick','safety',2,'Many safety guides say new, clear ice should be at least how thick before you walk on it?',
  ['4 inches','1 inch','2 inches','Any ice is safe'],
  'Ice thickness varies across a lake, so check often with a spud bar or auger — and never go out alone.'],
 ['quick-release','safety',2,'To help a fish survive release (especially in warm water), you should…',
  ['Land it fairly quickly and keep it out of the water as little as possible','Fight it as long as possible to tire it out','Keep it in a bucket for an hour','Toss it far back into the water'],
  'Long fights and long photo sessions wear fish out. Use strong enough gear and keep them wet.'],
 ['pliers','safety',1,'What’s the safest way to get a hook out of a fish’s mouth?',
  ['Use pliers or a hook remover','Use your teeth','Use a hammer','Pull hard on the line'],
  'Pliers keep your fingers away from teeth and hook points. If a hook is swallowed deep, cutting the line close can be kinder than digging.'],
 ['tell-someone','safety',1,'Why should you tell someone where you’re going fishing and when you’ll be back?',
  ['So someone can get help if you don’t come back on time','So they can steal your spot','It’s the law in every state','So they can bring snacks'],
  'Smart anglers always have a plan. If something goes wrong, someone will know where to look.'],

 /* ---------------- Conservation & rules ---------------- */
 ['bag-limit','rules',1,'What is a bag limit?',
  ['The most fish of a kind you can keep in one day','How big your tackle bag can be','How many lures you can own','How much bait you can buy'],
  'Bag limits keep people from taking too many fish, so there are plenty left for next time.'],
 ['size-limit','rules',1,'Why do many fish have a minimum size limit?',
  ['So fish can grow up and spawn before anyone can keep them','So the fish fit in coolers','Because small fish taste bad','So tournaments are easier'],
  'Letting fish spawn at least once keeps the population healthy for the future.'],
 ['slot-limit','rules',2,'What is a “slot limit”?',
  ['A rule based on a size range, like “release all fish between 18 and 22 inches”','You can only fish in one spot','You must use a slot-shaped lure','You can only fish at certain times'],
  'Slot limits protect the fish in a certain size range — often the best spawners — while letting anglers keep some others.'],
 ['closed-season','rules',1,'Why do some fish have a closed season?',
  ['To protect them while they spawn or when their numbers are low','Because the lake is closed for cleaning','So anglers can go on vacation','Because fish hibernate'],
  'Closed seasons give fish a break during important times, like spawning.'],
 ['license-money','rules',2,'In the U.S., money from fishing licenses helps pay for…',
  ['Fish and wildlife conservation, like stocking and habitat work','New shopping malls','Pro tournament prize money','Free boats for anglers'],
  'Buying a license is one of the best things an angler can do for fish!'],
 ['excise-tax','rules',3,'A small federal tax on fishing tackle and boat fuel in the U.S. helps pay for…',
  ['Sport fish restoration: habitat, boat ramps, research and education','Building highways','The space program','Paying pro anglers'],
  'The Sport Fish Restoration program sends that money back to the states for fishing and boating projects.'],
 ['fork-length','rules',3,'“Fork length” is measured from the tip of the fish’s snout to…',
  ['The fork in the middle of the tail','The very tip of the longest tail fin','The back of the head','The first dorsal fin'],
  'Some fish (like tuna and many offshore species) are measured by fork length. Total length goes to the tip of the tail. Always check which one your local rules use!'],
 ['tag-report','rules',1,'You catch a fish with a small tag on it. What should you do?',
  ['Write down the tag number, length and place, and report it','Throw the tag away','Keep it secret','Paint over it'],
  'Tag reports help biologists learn how fish grow and travel. Some programs even give rewards!'],
 ['clean-drain-dry','rules',2,'“Clean, Drain, Dry” your boat and gear helps stop…',
  ['The spread of invasive species','Rust on your car','Sunburn','Fish from biting'],
  'Zebra mussels, invasive plants and diseases can hitch a ride to new lakes on boats, trailers and waders.'],
 ['no-dumping','rules',1,'Why should you never dump leftover bait fish or pet fish into a lake or river?',
  ['They can spread disease or become invasive','They might get lonely','It makes the water too cold','It’s good for the lake'],
  'Many harmful invasive species got started because someone dumped a bucket or an aquarium.'],
 ['silver-carp','rules',2,'Which invasive fish is famous for leaping out of the water when boats go by?',
  ['Silver carp','Bluegill','Lake trout','Yellow perch'],
  'Silver carp are invasive in many U.S. rivers. They can jump high enough to hit boaters!'],
 ['goliath-1990','rules',2,'What did the U.S. do in 1990 to help goliath grouper, after their numbers crashed?',
  ['Made it illegal to harvest (keep) them','Started stocking them in lakes','Made them the national fish','Moved them to Alaska'],
  'Goliaths have been making a comeback since. Today almost every goliath that anglers catch is released.'],
 ['igfa','rules',1,'Which organization keeps the official world records for game fish?',
  ['IGFA (International Game Fish Association)','FIFA','NASA','The Olympics'],
  'The IGFA checks the scale, the line and photos before it approves a world record.'],
 ['line-class','rules',3,'Besides “all-tackle” records, the IGFA keeps line-class records. What are those?',
  ['Records for each line strength, like the biggest fish on 8 lb line','Records for the longest cast','Records for the most fish in a day','Records for the fanciest reel'],
  'Landing a giant fish on light line takes huge skill — that’s why line-class records are special.'],
 ['certified-scale','rules',2,'To count as a world record, a fish has to be weighed on…',
  ['A certified scale','A bathroom scale','A guess by the captain','A kitchen measuring cup'],
  'Record scales must be checked (certified) so everyone knows the weight is accurate.'],
 ['check-rules','rules',1,'What should you check before fishing a new lake or a new state?',
  ['The local fishing rules: license, seasons, size and bag limits','The price of hot dogs','The water’s favorite color','Nothing — rules are the same everywhere'],
  'Every state (and some lakes) has its own rules. Most post them online or in a free regulations booklet.'],
 ['hatchery','rules',1,'What does a fish hatchery do?',
  ['Raises young fish to stock in lakes and rivers','Makes fishing hooks','Sells boats','Cooks fish dinners'],
  'Hatcheries raise trout, walleye, bass and many others to help keep fishing good.'],
 ['protected-catch','rules',1,'If you accidentally catch a protected fish, what should you do?',
  ['Release it quickly and carefully','Keep it for your aquarium','Sell it at the market','Hide it in your cooler'],
  'Protected fish must go back alive. Keep it in the water if you can and get the hook out fast.'],

 /* ---------------- World records (must match data.js recT) ---------------- */
 ['rec-lmb','records',2,'George Perry caught the 22 lb 4 oz largemouth bass world record in 1932. In which state?',
  ['Georgia','Florida','Texas','California'],
  'Perry’s bass came from Montgomery Lake in Georgia, and it stood alone for 77 years.','lmb'],
 ['rec-lmb-tie','records',3,'In 2009, Manabu Kurita tied the largemouth bass world record. In which country?',
  ['Japan','Mexico','South Africa','Spain'],
  'Kurita’s 22 lb 4 oz bass came from Lake Biwa. The two fish share the record.','lmb'],
 ['rec-perch','records',2,'In what year was the yellow perch world record caught?',
  ['1865','1965','1995','2015'],
  'The 4 lb 3 oz perch from Bordentown, New Jersey was caught back in 1865 — before cars were invented!','perch'],
 ['rec-bluecat','records',3,'How much did the world-record blue catfish weigh?',
  ['143 lb','58 lb','95 lb','300 lb'],
  'The 143 lb blue cat came from Kerr Lake, Virginia in 2011. (58 lb is the channel catfish record.)','bluecat'],
 ['rec-musky','records',2,'The 67 lb 8 oz world-record muskie was caught in 1949 near which town?',
  ['Hayward, Wisconsin','Miami, Florida','Phoenix, Arizona','Boston, Massachusetts'],
  'Hayward is famous as a muskie capital of the world.','musky'],
 ['rec-rainbow','records',3,'The 48 lb world-record rainbow trout came from Lake Diefenbaker. Where is that?',
  ['Saskatchewan, Canada','Montana, USA','New Zealand','Chile'],
  'That giant rainbow was caught in 2009.','rainbow'],
 ['rec-brook','records',3,'The brook trout world record has stood since 1915! Where was it caught?',
  ['Nipigon River, Ontario','Yellowstone River, Montana','Lake Tahoe, California','Hudson River, New York'],
  'The 14 lb 8 oz brookie is one of the oldest records in fishing.','brook'],
 ['rec-smallie','records',2,'The smallmouth bass world record (11 lb 15 oz, caught in 1955) came from Dale Hollow Lake. Where is that lake?',
  ['On the Kentucky–Tennessee border','Florida','Maine','Michigan'],
  'David Hayes caught it in 1955. The record was taken away in 1996, then given back in 2005 after the claim against it was shown to be false. Dale Hollow straddles the Kentucky–Tennessee line.','smallie'],
 ['rec-tarpon','records',3,'The 286 lb 9 oz tarpon world record was caught off Guinea-Bissau. Which continent is that on?',
  ['Africa','South America','Asia','Australia'],
  'West Africa grows some of the biggest tarpon on Earth. Tarpon live on both sides of the Atlantic.','tarpon'],
 ['rec-heaviest','records',3,'Which of these four fish has the heaviest all-tackle world record?',
  ['Atlantic bluefin tuna','Blue marlin','Shortfin mako shark','Swordfish'],
  'Bluefin: 1,496 lb. Blue marlin: 1,402 lb 2 oz. Mako: 1,221 lb. Swordfish: 1,182 lb.','bluefin'],
 ['rec-marlin','records',2,'The Atlantic blue marlin world record (1,402 lb 2 oz) was caught off which country?',
  ['Brazil','Canada','Ireland','Norway'],
  'It was caught off Vitória, Brazil in 1992.','marlin'],
 ['rec-grander','records',1,'What do anglers call a marlin that weighs over 1,000 lb?',
  ['A grander','A thousander','A big blue','A monster mack'],
  'Catching a grander is a lifetime dream for many big-game anglers.','marlin'],
 ['rec-sword','records',3,'The 1,182 lb swordfish world record (1953) came from Iquique, in which country?',
  ['Chile','Japan','Italy','Australia'],
  'That record has stood for more than 70 years.','sword'],
 ['rec-bluefin','records',2,'The 1,496 lb Atlantic bluefin tuna world record (1979) was caught off…',
  ['Nova Scotia, Canada','Hawaii','The Florida Keys','Japan'],
  'Giant bluefin feed on herring and mackerel in the cold, rich waters off Nova Scotia.','bluefin'],
 ['rec-goliath','records',2,'The 680 lb goliath grouper world record was caught in 1961 in which state?',
  ['Florida','Maine','Oregon','Alaska'],
  'It came from Fernandina Beach. Goliaths are now almost entirely protected from harvest, so that record may stand forever.','goliath'],
 ['rec-halibut','records',2,'The 459 lb Pacific halibut world record came from Dutch Harbor in…',
  ['Alaska','Florida','Texas','Maine'],
  'That barn door was caught in 1996.','halibut'],
 ['rec-laker','records',3,'The 72 lb lake trout world record came from Great Bear Lake. Where is that?',
  ['Northwest Territories, Canada','Michigan, USA','Scotland','Russia'],
  'Great Bear Lake is so far north and so cold that lake trout grow old — and huge.','laker'],
 ['rec-redfish','records',3,'The 94 lb 2 oz red drum record was caught at Avon, on the Outer Banks of which state?',
  ['North Carolina','Texas','Louisiana','Florida'],
  'It was caught from the surf in 1984. The Outer Banks are famous for giant “bull reds.”','redfish'],
 ['rec-bluegill','records',2,'The 4 lb 12 oz bluegill world record came from Ketona Lake in which state?',
  ['Alabama','Minnesota','Ohio','Oregon'],
  'Caught in 1950, it’s still the biggest bluegill on record.','bluegill'],
 ['rec-channel','records',3,'The 58 lb channel catfish world record came from Santee-Cooper Reservoir in…',
  ['South Carolina','Montana','Arizona','Vermont'],
  'Santee-Cooper is legendary for big catfish.','channel'],
 ['rec-mako','records',3,'The 1,221 lb shortfin mako world record was caught off Chatham in which state?',
  ['Massachusetts','California','Hawaii','Texas'],
  'Chatham is on Cape Cod. The record was set in 2001.','mako'],
 ['rec-ounces','records',1,'Records are often written in pounds and ounces. How many ounces are in one pound?',
  ['16','10','12','100'],
  'So 22 lb 4 oz is 22¼ pounds!']
 ];

 const QUESTIONS=RAW.map(([id,topic,diff,q,choices,ex,sp])=>{const o={id,topic,diff,q,choices,answer:0,ex};if(sp)o.sp=sp;return o});
 /* 🖼️ "Which fish is this?" — one picture question per species, drawn with the game's own fish art.
   Rookie (common fish): the wrong answers live on other islands. Pro/Expert (rarer fish): the wrong answers are neighbours from the same water. */
 SPECIES.forEach(s=>{const diff=s.r<=2?1:s.r===3?2:3,rnd=srand(hash(s.id)),pool=SPECIES.filter(o=>o.id!==s.id&&o.n!==s.n&&(diff===1?o.loc!==s.loc:o.loc===s.loc));
  const others=(pool.length>=3?pool:SPECIES.filter(o=>o.id!==s.id&&o.n!==s.n)).map(o=>[rnd(),o.n]).sort((a,b)=>a[0]-b[0]).slice(0,3).map(x=>x[1]);
  QUESTIONS.push({id:'pic_'+s.id,topic:'bio',diff,q:'Which fish is this?',choices:[s.n,...others],answer:0,ex:s.n+' ('+s.sci+'). '+s.fact,pic:s.id})});
 const QBY={};QUESTIONS.forEach(x=>QBY[x.id]=x);

 /* best bait pack handed out for every 5-in-a-row streak, per island */
 const BEST_BAIT={pond:'worm',river:'fly',lake:'minnow',pier:'shrimp',flats:'crab',off:'bally',deep:'squid'};

 /* ---------------- state ---------------- */
 let cur=null;            // {q, order:[indexes into q.choices], picked:-1|n}
 let tick=null;           // interval that refreshes the Lucky timer while the hut is open

 function ensureState(){
  if(!Array.isArray(S.quizSeen))S.quizSeen=[];
  if(!Array.isArray(S.quizPaid))S.quizPaid=[];
  if(typeof S.quizStreak!=='number')S.quizStreak=0;
  if(typeof S.quizRight!=='number')S.quizRight=0;
  if(typeof S.lucky!=='number')S.lucky=0;
  if(S.quizBest===undefined)S.quizBest=0;
  if(S.quizAnswered===undefined)S.quizAnswered=0;
  if(S.quizDiff===undefined)S.quizDiff=0;
 }
 const reward=()=>Math.round(5*(1+Object.keys(S.unlocked).length)); // a small bonus: fishing should drive progress, trivia gives 🍀 Lucky time
 const mmss=s=>{s=Math.ceil(Math.max(0,s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const levelPool=()=>QUESTIONS.filter(x=>!S.quizDiff||x.diff===S.quizDiff);

 function pickQuestion(){
  const pool=levelPool();const seen=new Set(S.quizSeen);
  let fresh=pool.filter(x=>!seen.has(x.id));
  let wrapped=false;
  if(!fresh.length){ // every question at this level used: start this level over
   const ids=new Set(pool.map(x=>x.id));S.quizSeen=S.quizSeen.filter(id=>!ids.has(id));fresh=pool;wrapped=true;
  }
  if(cur&&fresh.length>1)fresh=fresh.filter(x=>x!==cur.q); // never the same one twice in a row
  const q=fresh[Math.floor(Math.random()*fresh.length)];
  cur={q,order:shuffle([0,1,2,3]),picked:-1,wrapped,shownAt:performance.now()};
 }

 /* ---------------- styles (injected once) ---------------- */
 function injectCss(){
  if(document.getElementById('tv-style'))return;
  const st=document.createElement('style');st.id='tv-style';
  st.textContent=`
.tv{position:relative;color:var(--ink,#eaf4fb);font-size:16px;line-height:1.4}
.tv-head{display:flex;align-items:center;gap:10px;margin:-2px 0 10px;padding-right:48px}
.tv-title{font-size:24px;font-weight:800;letter-spacing:.3px}
.tv-title small{display:block;font-size:14px;font-weight:500;color:var(--muted,#9fc0d6)}
.tv-x{position:absolute;top:-4px;right:-4px;width:44px;height:44px;border-radius:50%;font-size:20px;padding:0;background:var(--panel2,#1b4161)}
.tv-top{display:flex;flex-wrap:wrap;column-gap:14px;margin-bottom:2px}
.tv-top>div{flex:1 1 100%}
.tv-stats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.tv-chip{background:rgba(255,255,255,.08);border-radius:999px;padding:5px 11px;font-size:14px;white-space:nowrap}
.tv-chip.hot{background:rgba(255,140,40,.22)}
.tv-chip.luck{background:rgba(76,209,135,.2)}
.tv-lv{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;align-items:center}
.tv-lv span{font-size:14px;color:var(--muted,#9fc0d6);margin-right:2px}
.tv-lv button{min-height:40px;padding:6px 12px;font-size:14px;border-radius:999px;background:rgba(255,255,255,.07);border:2px solid transparent}
.tv-lv button.on{border-color:var(--acc,#ffc94a);background:rgba(255,201,74,.16)}
.tv-card{background:linear-gradient(160deg,#1f4f75,#173a57);border-radius:16px;padding:14px 16px 16px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.06);margin-bottom:12px}
.tv-meta{display:flex;justify-content:space-between;gap:8px;font-size:14px;color:var(--muted,#9fc0d6);margin-bottom:6px;flex-wrap:wrap}
.tv-diff1{color:#7dffb0}.tv-diff2{color:#ffd86b}.tv-diff3{color:#ff8f8f}
.tv-q{font-size:20px;font-weight:700;line-height:1.35}
.tv-pic{display:block;width:100%;max-width:460px;height:auto;aspect-ratio:920/330;margin:10px auto 0;border-radius:12px}
@media (max-height:500px){.tv-pic{max-width:280px;margin-top:6px}}
.tv-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tv-opt{display:flex;align-items:center;gap:10px;text-align:left;min-height:60px;padding:10px 14px;font-size:16px;line-height:1.3;border-radius:14px;background:var(--panel2,#1b4161);border:2px solid rgba(255,255,255,.1);transition:transform .08s,background .2s,border-color .2s,opacity .2s}
.tv-opt:hover:not(:disabled){border-color:var(--acc,#ffc94a);transform:translateY(-1px)}
.tv-opt:active:not(:disabled){transform:scale(.98)}
.tv-opt .tv-k{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:15px;background:rgba(255,255,255,.12)}
.tv-opt:disabled{cursor:default;opacity:1}
.tv-opt.dim{opacity:.45}
.tv-opt.ok{background:#1f7a47;border-color:#4cd187;animation:tv-pop .35s ease}
.tv-opt.bad{background:#8a2c2c;border-color:#ff6b6b;animation:tv-shake .35s ease}
.tv-opt.ok .tv-k,.tv-opt.bad .tv-k{background:rgba(0,0,0,.25)}
.tv-fb{margin-top:12px;border-radius:14px;padding:12px 14px;animation:tv-in .25s ease}
.tv-fb.ok{background:rgba(76,209,135,.15);border:2px solid rgba(76,209,135,.5)}
.tv-fb.bad{background:rgba(255,107,107,.12);border:2px solid rgba(255,107,107,.45)}
.tv-fb h3{margin:0 0 4px;font-size:19px}
.tv-fb p{margin:4px 0 0}
.tv-gain{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tv-gain span{background:rgba(0,0,0,.25);border-radius:999px;padding:4px 10px;font-size:14px;font-weight:700}
.tv-bonus{margin-top:8px;padding:8px 12px;border-radius:12px;background:rgba(255,201,74,.18);font-weight:700}
.tv-streak{display:flex;align-items:center;gap:6px;margin-top:12px;font-size:14px;color:var(--muted,#9fc0d6);flex-wrap:wrap}
.tv-dot{width:16px;height:16px;border-radius:50%;background:rgba(255,255,255,.14)}
.tv-dot.on{background:#ff9d3b;box-shadow:0 0 8px #ff9d3b}
.tv-foot{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}
.tv-foot button{flex:1;min-width:140px;min-height:52px;font-size:17px;font-weight:700;border-radius:14px}
.tv-next{background:#2b7a4b}
.tv-hint{font-size:13px;color:var(--muted,#9fc0d6);margin-top:8px;text-align:center}
@keyframes tv-pop{0%{transform:scale(1)}40%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes tv-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@keyframes tv-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (max-width:600px){
 .tv-opts{grid-template-columns:1fr;gap:8px}
 .tv-q{font-size:18px}
 .tv-title{font-size:21px}
 .tv-title small{display:none}
 .tv-head{margin-bottom:8px;min-height:36px}
 .tv-chip{font-size:13px;padding:4px 9px}
 .tv-lv span{display:none}
 .tv-lv{gap:4px}
 .tv-lv button{min-height:38px;padding:4px 8px;font-size:13px}
 .tv-foot button{min-width:120px;font-size:16px;padding:8px;white-space:nowrap}
 .tv-opt{min-height:52px}
 .tv-hint{display:none}
}
@media (max-height:560px){
 .tv-title small{display:none}
 .tv-head{margin-bottom:6px}
 .tv-title{font-size:20px}
 .tv-top>div{flex:0 1 auto}
 .tv-stats,.tv-lv{margin-bottom:8px}
 .tv-chip{font-size:13px;padding:4px 9px}
 .tv-lv span{display:none}
 .tv-lv button{min-height:36px;padding:4px 10px;font-size:13px}
 .tv-card{padding:10px 14px 12px;margin-bottom:8px}
 .tv-q{font-size:17px}
 .tv-opt{min-height:46px;padding:8px 12px}
 .tv-streak{margin-top:8px}
 .tv-foot{margin-top:10px}
 .tv-foot button{min-height:46px}
 .tv-hint{display:none}
}
@media (hover:none){.tv-hint{display:none}}`;
  document.head.appendChild(st);
 }

 /* ---------------- rendering ---------------- */
 const LETTERS='ABCD';
 function statsHtml(){
  return `<span class="tv-chip hot" id="tvStreak">🔥 Streak ${S.quizStreak}</span>`+
   `<span class="tv-chip luck" id="tvLucky">🍀 Lucky ${S.lucky>0?mmss(S.lucky):'—'}</span>`+
   `<span class="tv-chip">✅ ${S.quizRight} right</span>`+
   `<span class="tv-chip">💰 ${fmt(reward())} per new question you get right</span>`;
 }
 function streakHtml(){
  const n=S.quizStreak%5,left=5-n,b=LURE[BEST_BAIT[S.loc]]||LURE.worm;
  let dots='';for(let i=0;i<5;i++)dots+=`<span class="tv-dot${i<n?' on':''}"></span>`;
  return `${dots}<span>${left} more in a row → free pack of ${b.ic} ${esc(b.name)}</span>`;
 }
 function render(){
  const q=cur.q,t=TOPICS[q.topic]||{ic:'❓',n:q.topic},answered=cur.picked>=0;
  const pool=levelPool(),seenN=pool.filter(x=>S.quizSeen.includes(x.id)).length;
  const right=answered&&cur.order[cur.picked]===q.answer;
  const opts=cur.order.map((ci,i)=>{
   let cls='tv-opt';
   if(answered){if(ci===q.answer)cls+=' ok';else if(i===cur.picked)cls+=' bad';else cls+=' dim'}
   return `<button class="${cls}" data-i="${i}" ${answered?'disabled':''}><span class="tv-k">${LETTERS[i]}</span><span>${esc(q.choices[ci])}</span></button>`;
  }).join('');
  let fb='';
  if(answered){
   fb=`<div class="tv-fb ${right?'ok':'bad'}" role="status"><h3>${right?'✅ Correct!':'❌ Not quite!'}</h3>`+
    (right?'':`<p>The answer is <b>${esc(q.choices[q.answer])}</b>.</p>`)+
    `<p>${esc(q.ex)}</p>`+
    (right?`<div class="tv-gain"><span>${cur.gain?'+'+fmt(cur.gain):'💰 already paid for this one'}</span><span>🍀 +45s Lucky</span><span>🔥 ${S.quizStreak} in a row</span></div>`:'')+
    (cur.bonus?`<div class="tv-bonus">🎁 ${S.quizStreak} in a row! Free pack: ${cur.bonus}</div>`:'')+
    `</div>`;
  }
  $('mbox').innerHTML=`<div class="tv" id="tvRoot">
 <button class="tv-x" id="tvClose" title="Close" aria-label="Close">✕</button>
 <div class="tv-head"><div class="tv-title">❓ Trivia Hut<small>Answer right for cash and 🍀 Lucky time — rare fish bite twice as often!</small></div></div>
 <div class="tv-top"><div class="tv-stats" id="tvStats">${statsHtml()}</div>
 <div class="tv-lv"><span>Level:</span>${LEVELS.map(l=>`<button data-lv="${l.d}" class="${S.quizDiff===l.d?'on':''}" aria-pressed="${S.quizDiff===l.d}">${l.ic} ${l.n}</button>`).join('')}</div></div>
 ${cur.wrapped&&!answered?`<div class="tv-bonus" style="margin:0 0 10px">🎉 You’ve answered every ${S.quizDiff?LEVELS[S.quizDiff].n+' ':''}question! Starting a new round.</div>`:''}
 <div class="tv-card">
  <div class="tv-meta"><span>${t.ic} ${esc(t.n)}</span><span class="tv-diff${q.diff}">${'★'.repeat(q.diff)}${'☆'.repeat(3-q.diff)} ${LEVELS[q.diff].n} · ${seenN}/${pool.length} done</span></div>
  <div class="tv-q">${esc(q.q)}</div>
  ${q.pic?'<canvas class="tv-pic" id="tvPic" width="920" height="330" role="img" aria-label="A fish to identify"></canvas>':''}
 </div>
 <div class="tv-opts">${opts}</div>
 ${fb}
 <div class="tv-streak">${streakHtml()}</div>
 <div class="tv-foot">${answered?`<button class="tv-next" id="tvNext">Next question ▶</button>`:''}<button id="tvDone">${answered?'Done':'Leave hut'}</button></div>
 <div class="tv-hint">${answered?'Press Enter for the next question':'Keys 1–4 or A–D to answer'}</div>
</div>`;
  if(q.pic)drawPic(SP[q.pic]);
  $('tvClose').onclick=close;$('tvDone').onclick=close;
  if(answered)$('tvNext').onclick=next;
  $('mbox').querySelectorAll('.tv-opt').forEach(b=>b.onclick=()=>answer(+b.dataset.i));
  $('mbox').querySelectorAll('.tv-lv button').forEach(b=>b.onclick=()=>setLevel(+b.dataset.lv));
  if(answered){ // bring the explanation + Next button into view (matters on phones)
   const foot=$('mbox').querySelector('.tv-foot');if(foot&&foot.scrollIntoView)foot.scrollIntoView({block:'nearest'});
   $('tvNext').focus({preventScroll:true});
  }else $('mbox').scrollTop=0;
 }

 function drawPic(s){const cv=$('tvPic');if(!cv||!s)return;const c=cv.getContext('2d'),W=920,H=330;
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2a78a8');g.addColorStop(1,'#0c3354');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='rgba(255,255,255,.3)';for(let i=0;i<9;i++){c.beginPath();c.arc(60+i*100,30+(i*97)%270,3+(i%3)*2,0,7);c.fill()}
  if(typeof drawFish!=='function')return;
  /* draw big on a scratch canvas, find the fish's edges, then fit the whole fish (fins and tail too) into the picture */
  const o=document.createElement('canvas');o.width=1600;o.height=900;const x=o.getContext('2d');
  try{drawFish(x,s,800,450,600,1,1,false)}catch(e){return}
  const d=x.getImageData(0,0,1600,900).data;let x0=1600,y0=900,x1=-1,y1=-1;
  for(let y=0;y<900;y+=3)for(let xx=0;xx<1600;xx+=3)if(d[(y*1600+xx)*4+3]>20){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return;x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(1599,x1+3);y1=Math.min(899,y1+3);
  const bw=x1-x0,bh=y1-y0,k=Math.min((W-60)/bw,(H-36)/bh),dw=bw*k,dh=bh*k;
  c.drawImage(o,x0,y0,bw,bh,(W-dw)/2,(H-dh)/2,dw,dh)}

 /* ---------------- actions ---------------- */
 function answer(i){
  if(!cur||cur.picked>=0)return;
  if(performance.now()-(cur.shownAt||0)<600)return; // no instant guessing
  ensureState();
  const q=cur.q;cur.picked=i;
  const right=cur.order[i]===q.answer;
  if(!S.quizSeen.includes(q.id))S.quizSeen.push(q.id);
  S.quizAnswered++;
  cur.gain=0;cur.bonus='';
  if(right){
   if(!S.quizPaid.includes(q.id)){S.quizPaid.push(q.id);cur.gain=reward();addMoney(cur.gain)}
   S.lucky=Math.min(300,S.lucky+45);
   S.quizRight++;S.quizStreak++;S.quizBest=Math.max(S.quizBest,S.quizStreak);
   if(S.quizStreak%5===0){
    const id=BEST_BAIT[S.loc]||'worm',l=LURE[id];
    S.lures[id]=(S.lures[id]||0)+l.qty;
    cur.bonus=`${l.qty}× ${l.ic} ${l.name}`;
    notify(`🔥 ${S.quizStreak} in a row! Free pack: ${cur.bonus}`,'#ffd86b');
    if(typeof renderLureSel==='function')try{renderLureSel()}catch(e){}
   }
   SFX.win();
  }else{
   S.quizStreak=0;SFX.lose();
  }
  render();
  checkAch();updTop();
 }
 function next(){pickQuestion();render()}
 function setLevel(d){
  if(cur&&cur.picked<0&&S.quizDiff===d)return;
  S.quizDiff=d;SFX.click();
  if(!cur||cur.picked>=0||cur.q.diff!==d&&d!==0)pickQuestion();
  render();
 }
 function close(){closeModal()}
 const isOpen=()=>!$('modal').classList.contains('hidden')&&!!$('tvRoot');

 function onKey(e){
  if(!isOpen()||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key;
  if(cur&&cur.picked<0){
   let i='1234'.indexOf(k);if(i<0)i='abcd'.indexOf(k.toLowerCase());
   if(i>=0&&k.length===1){e.preventDefault();e.stopPropagation();if(e.repeat||performance.now()-(cur.shownAt||0)<600)return;answer(i);return}
  }else if(k==='Enter'||k===' '||k==='n'||k==='N'){
   const ae=document.activeElement;if(ae&&ae.tagName==='BUTTON'&&$('tvRoot').contains(ae))return; // a focused button handles Enter/Space itself
   e.preventDefault();e.stopPropagation();next();return;
  }
  if(k==='Escape'){e.preventDefault();close()}
 }

 function open(){
  ensureState();injectCss();
  if(!cur||cur.picked>=0)pickQuestion(); // an unanswered question waits for you if you left the hut
  openModal('');render();
  clearInterval(tick);
  tick=setInterval(()=>{
   if(!isOpen()){clearInterval(tick);tick=null;return}
   const el=$('tvLucky');if(el)el.textContent='🍀 Lucky '+(S.lucky>0?mmss(S.lucky):'—');
  },500);
 }

 addEventListener('keydown',onKey,true);

 return {open,QUESTIONS};
})();
