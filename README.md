# 🎣 Tight Lines Tycoon

An island-hopping fishing tycoon game for real fishing fans. Play it in your browser:
**https://sunlwg.github.io/tight-lines-tycoon/**

**Version 3.8.** The version number is shown next to the title at the top of the game and in the ❓ help, and it goes up with every update. Tap it to see what’s new.

## How it plays
- **Walk around 7 islands** (Farm Pond, Mountain River, Big North Lake, Coastal Pier, Mangrove Flats, Blue Water Offshore, Deep Sea Canyon) with WASD / arrow keys, a touch joystick, or by tapping where you want to go.
- **Fish at 21 real-style spots** (lily pads, undercut banks, weed lines, the pier pilings, bonefish flats, sargassum weed lines, a sunken wreck…). Each spot favors different fish. Fishing is full screen.
- **The fight works like real fishing**: set your drag, watch the tension, stop reeling when a fish jumps, don't give it slack, and don't get spooled. Bring a tired big-game fish to the boat and you'll hear **LEADER!**
- **🧰 Tackle box** on the fishing bar: switch between the rods, reels and lines you own right at the spot. Land a fish over twice your line's rating on light line (30 lb or less) for a **🎖️ light-tackle bonus**, like real line-class records.
- **Fill your cooler, then sell at the Fish Market.** Upgrade from a bait bucket to a freezer boat.
- **Trivia Hut**: 200+ fishing questions, plus a “Which fish is this?” picture question for every species. Right answers pay and make you 🍀 Lucky (rare fish bite more).
- **38 real species** with real world records and facts in the Fishdex; real tackle (rods, reels with drag and line capacity, mono / fluoro / braid, wire leaders, 19 baits and lures).
- **🌊 Tides** on the Coastal Pier and Mangrove Flats (two highs and two lows a day): bites come faster on a moving tide and slower at slack water.
- **👤 Accounts**: log in with a username and password (no email) and the game saves online, so it follows you to any device. A recovery code resets a forgotten password. Server: a small Cloudflare Worker (source kept outside this repo).
- **🌍 World Records board** (in the Fishdex): the top 10 biggest catches of every species by logged-in players, shown by fishing name only (never usernames). The server rejects weights the game can’t produce.
- **🏁 Weekly World Derby**: two featured fish each week (a starter-island fish and a big-game fish), weekly top 10 for logged-in players, in-game prize money for the top 10 after the week ends (weeks start Monday 00:00 UTC).
- **📓 Angler’s Logbook** (in the Fishdex): your last 25 catches with the bait, spot, time and weather, plus your best bait, time and weather lately.
- **Tycoon**: bait shop, charter fleet, market stall and a public aquarium that earns money while you're away. Tournaments with culling, outfits, and goals like the Trout Slam, the Flats Grand Slam and a 1,000 lb Grander.
- Catch-and-release earns reputation. Protected species must be released.
- **Island locals give fishing jobs** (look for the yellow ! over their heads): catch a certain fish, a big one, at a certain time, or bring fish in your cooler.
- **Feeding frenzies**: every few minutes birds start diving over one spot (or a mayfly hatch starts on the river). Bites come twice as fast there for about 2 minutes.
- **Pets** that follow you around and help: a dog that digs worms, a cat, a river otter and a brown pelican.
- **Animated aquarium tank**: watch your aquarium fish swim and tap them for fun facts.
- **🌐 Online play with friends:** host a room and invite friends with a code (up to 8 players), then fish together on the same island. Room tournaments (trophy points, so beginners can beat pros), gifts (fish, bait, gear, cash), a room leaderboard and preset chat buttons. There is no server: like the Ashfall game, the host sends an invite code, the friend sends back an answer code, and the browsers connect directly (WebRTC).
- **Daily challenges** with a day streak, and a **Trophy Room** of your personal bests compared to the real world records.
- **Save codes** (🎯 Goals → ⚙️ Game): copy your whole game to another device, or download a backup.
- Nature sounds and music that change with the island, time of day and weather. The music is played on modelled instruments (guitar, kalimba, flute, marimba, strings) with human-style timing, and it takes breaks so you can hear the birds and the water.

## Controls
World: **WASD / arrows** walk · **E / Enter / Space** use · tap to walk on phones.
Fishing: hold **Space** (or the big button) to cast, tap to set the hook, hold to reel · **↑ / ↓** drag · **Esc** leave the spot.
The game saves automatically in your browser.

Plain HTML/CSS/JS, no build step: `index.html`, `css/`, `js/`.
Built to run smoothly on school Chromebooks, tablets and phones: static scenery is cached, and slow devices automatically switch to a lighter low-power mode.
