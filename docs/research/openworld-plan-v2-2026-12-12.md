# OPENWORLD plan v2: the planet is the game

Status: **accepted by the operator, 2026-12-12**, including the decisions in §10 (recorded in
[CONTEXT](../CONTEXT.md)). This is revision 3: revision 2 followed an audit that ran the plan's claims on a clean clone,
and revision 3 makes every God's Eye View feature part of the game (§7). It revises
[plan v1](openworld-plan-2026-12-10.md), whose core architecture, anti-cheat design and visual identity stay.

**What revision 2 changes:** Goal 2 is split in three; the quick-fire Gauntlet and the bot population get their own
sections and earlier dates; GEV linking uses a method that was tested; five minigames are redesigned or held; the camera
rules cover what the first version missed.

## 1. Why a new plan

God's Eye View (GEV) is a live model of the planet: aircraft, ships, satellites, trains, buses and bikes; fires, quakes,
storms and wind; radio stations, street photos, aerial and satellite imagery, shipwrecks, infrastructure, public
cameras; and a globe with cockpit views, sensor filters and a scene director to show it all. **Cameras are one layer out
of about 35.** The game's job is to turn all of it into minigames (§7).

What exists today is a flat-map guessing game: nothing in `game/` imports GEV, the guess map is flat country outlines,
and the clues are 52 frozen Panoramax photos from 19 countries.

**One-line pitch:** *a party game played on a live planet.* You start in orbit. Every clue is something from the real
Earth, and every answer flies you there.

Two things make it a party game rather than a map quiz, and both are core, not extras:

- **The Gauntlet** (§5): a WarioWare-style run of microgames that last seconds each.
- **A populated world** (§6): there is always someone to play, because tagged bots with stable identities fill the gaps.

## 2. How a round feels

1. **Orbit (lobby).** The home screen is the planet: day and night, city lights, satellites passing over.
2. **Signal (clue).** A card names the microgame, then the clue arrives as an intercepted feed.
3. **Lock (answer).** Drop a pin on the globe, or pick a country, a choice or a side.
4. **Descent (reveal).** The camera flies from the player's pin to the true place, draws the arc and the distance, and
   shows the source, its credit and one line on **why here** (sun angle, road markings, landscape).

The Gauntlet uses a short version: a verdict in about a second, with the descents saved for the recap.

The identity holds: dark satellite HUD for the world, loud orange, yellow and magenta for the party layer. The mockups
are in [reference/design](../reference/design/README.md). They are reference, not specification. Light text on the
orange and magenta measures 2.9:1 and 3.25:1, below AA, so text on those colours is dark (6.4:1 on orange).

## 3. How GEV is used: as a dependency, not as a quarry

- `game/packages/gev-kit` is the **only** place that imports `gods-eye-view`, a local link to the repository root. A test
  fails the build on any other import and on reaching past GEV's published exports.
- GEV's source stays untouched, so upstream merges stay possible. The fork was 270 commits behind on 2026-12-12; one
  planned merge happens before Goal 2a, then one per goal.

**Linking, as tested on a clean clone (2026-12-12):**

| Method | Result |
|---|---|
| `npm ci` in `game/` only | fails: npm links the root but does not install its packages, so `cesium`, `satellite.js` and `kdbush` are missing |
| The same, with `gev-kit` declaring the packages itself | fails in plain Node; the satellites layer loaded only with `--preserve-symlinks` |
| `npm ci --omit=dev` at the root, then `npm ci` in `game/` | **works**: the root step took 41 s and 321 MB; all 8 sampled exports import, and the web app builds with GEV in its own lazy chunk (1.5 MB gzipped) |

So the third method is the rule, run by one `npm run setup` script in `game/`. The build was tested; drawing the globe in
a browser was not, and is Goal 2a's first task.

| GEV part | Used for |
|---|---|
| Cesium viewer and renderer contract | the globe, pins, arcs, the descent; its stub renderer for fast tests |
| `layers/satellites`, `server/providers/space` | orbit home, Orbit Drop |
| `layers/recent-imagery/source` | Zoom Out |
| `server/providers/cctv` | camera clue ingest, with the caution below |
| `sources/adsb-lol` | Landing Spotter |
| `server/providers/firms`, `layers/earthquakes` | Fire Watch, Shake, Higher or Lower |
| `server/providers/radio` | Radio Roulette, if cleared (§7) |
| `ui/effects` | filters on the globe |
| `scenes`, `director` | trailers |

**Cautions found in the audit:**

- `server/providers/cctv` publishes a Vite proxy, not the camera loaders. When a camera fails it can answer with a Google
  Street View image or a drawn placeholder. Ingest accepts a frame only when `X-CCTV-Source` is `upstream-image`.
- `layers/cyclones` and `layers/wind` are not published. Anything that needs them waits or reads the source itself.
- GEV's filters run on the globe, not on pictures. Night vision and CRT on a still are our own small CSS or WebGL effect.

**Not used:** voice, cockpit, news, military installations, ALPR, the TeleGeography cables and Bhote Koshi data
(non-commercial), Google 3D tiles and Street View, OpenSky.

**Two renderers.** GEV's own baseline is about 105 MB of JavaScript heap on a fast desktop, which is heavy for cheap
phones. Guessing goes through one `GuessSurface` interface with two implementations: the Cesium globe, and the existing
MapLibre map in its globe projection as the light one. The server never knows which one a player uses.

**Basemap without keys or bills:** NASA Blue Marble for day and Black Marble for night (US public domain), self-hosted at
low zoom. Esri World Imagery stays "later" until its terms are reviewed.

## 4. The minigame contract grows first

Today a clue is one image at one point, a match is one minigame, and the wire schema knows only pin and country answers.
Most of §7 does not fit that. Before any new game is built, Goal 2a widens it:

- **Clues are a tagged union:** `image`, `images` (four stills), `track` (a path), `pair` (two sides), later `audio`.
- **Answers are a tagged union:** a place, a country, a choice, a side. Not every answer has coordinates.
- **A match is a playlist:** every round names its own minigame. Classic is a playlist of five equal rounds.
- **Each minigame may declare a `quick` version** for the Gauntlet: its instruction in three words or fewer, its answer
  kind (a four-way choice by default), its longest and shortest time, and its pass rule.
- **Clues have a lifetime:** a clue cannot expire while a match or a daily challenge holds it.

**Answers stay on the server:**

- The browser never calls a live feed during a match. Ingest freezes each clue; the server sends only its public view.
- The true place, the descent path and the credits are sent only after every player has locked or time is up.
- The leak test covers every minigame, including file names, image metadata and text inside the picture.
- The repository is public, so a committed clue pool is an answer sheet. Committed pools are for tests only; the pool
  served to players is private and never committed.

## 5. The Gauntlet: the quick-fire party run

The WarioWare-style mode, and the fastest way to learn whether the game is fun. A solo version moves up to **Goal 2b**;
the party version stays in Goal 5.

**One run:**

| Part | Rule |
|---|---|
| Length | 8 microgames and a boss round, under 3 minutes |
| Card | about 1 s: the name and an instruction of three words or fewer ("TAP ITS PATH", "PICK THE COUNTRY") |
| Play | starts at 10 s and speeds up after every second microgame, down to 5 s |
| Answer | one tap: four choices or a side; a tap on the globe only where it already faces the right way |
| Verdict | about 1 s: right or wrong, the answer, a sound; no descent |
| Lives | 3; a wrong or missing answer costs one, and at zero the run ends |
| Order | drawn from the seed; never the same microgame twice in a row; difficulty rises |
| Boss | one longer round, 20 s, a pin on the globe under a filter, with the full descent |
| Recap | score, best streak, and the descents of the rounds you missed |

**Party version (Goal 5):** 2 to 8 players on the same seed at the same time. The last one with lives wins, or the highest
score after the boss. Players who are out can watch and send emotes.

**Why it needs its own rules:** a 5-second round cannot hold a globe spin, a heavy image download or a long reveal. So the
next clue is preloaded while the card shows, under its opaque name and without its answer. A run mixes at least three
different microgames, or it is not a Gauntlet.

## 6. Bots: a population, not just opponents

**What exists (Goal 1):** headless clients on the human protocol; a persona with rating, home region, style and tilt; a
confusion matrix of look-alike countries; heavy-tailed misses; log-normal thinking time; occasional time-outs; and a
simulation that checks rating bands. That is a good error model.

**What is missing:** a bot is made for one match and then gone, its rating ignores the player's, and nothing is visible
until it locks. That is an opponent, not a population. The plan adds three layers.

**Roster (Goal 3):**

- About 300 persistent bots, generated from a seed: name, avatar, flag, home region, style, rating, favourite minigames.
- They keep their rating and history, so meeting one again means something.
- They follow a daily rhythm by home time zone, so who is around changes with the hour, as with people.
- Matchmaking prefers people. After 10 s it takes a free bot within about 150 rating points that the player has not just
  met. As more people play, fewer bots appear.

**Behaviour (Goal 3):**

- A player's activity is shown as a state: looking, moving the pin, locked. **Never the pin's position**: a bot is told
  the truth, so its hovering would point at the answer.
- Bots react with a few emotes, sometimes hesitate, and sometimes run out of time.
- In party rooms they give up a seat when a person wants it.

**Skill per minigame (with each game):** each new game ships its own bot: error along the track in Orbit Drop, guess time
against accuracy in Zoom Out, and a pass rate that falls as the Gauntlet speeds up.

**Checks:** stronger bots score higher in every minigame; each rating band lands within 10% of its target; 500 bots
load-test Goal 3 and 1,000 load-test Goal 6. Once there are human games to compare, the bots' score spread and answer
times are fitted to them, and the intuition-based confusion matrix is replaced.

**Honesty:** the AI tag stays (OW-D4), and on top (OW-D14): `visible` is the only setting used in public, bots are never
counted as people online, and they are left out of the daily and ranked leaderboards.

## 7. Every GEV feature, and its game

Every GEV feature has one of three fates: a **minigame**, a **job** in how the game looks or runs, or **left out** with
the reason. Nothing is left out silently. Licences below are GEV's own notes in
[DATA_SOURCES.md](../../DATA_SOURCES.md); each source is still checked for storing and re-publishing before its game is
built. **Direct** means GEV does not publish that part for import, so the game's ingest reads the original source.

### Moving things (pack A)

| GEV feature | Minigame: what the player does | Source and catch |
|---|---|---|
| Satellites, satellite passes | **Orbit Drop** (2a): where is it in N minutes? **Who's Overhead**: which city does this pass cross? | CelesTrak |
| Live flights, route history | **Landing Spotter**: where did this recorded flight land? | adsb.lol (ODbL) |
| Cockpit view, terrain | **Window Seat**: ride a recorded flight over real terrain; where are you? | adsb.lol plus open terrain and imagery |
| Transit | **Rush Hour**: only buses and trams moving on black; which city? | open agency feeds, cleared one by one |
| Rail | **Next Stop**: trains crawl and draw their lines; which country? | CC BY and NLOD feeds (Finland, Spain, Australia, Norway, Malaysia) |
| Bikeshare | **Dock Map**: the constellation of bike stations; which city? | only feeds with a licence (Norway, JCDecaux, Barcelona AMBici) |
| Traffic (roads) | **Street Maze**: simulated cars trace an unlabelled road grid; which city? | OpenStreetMap; never TomTom |
| Live vessels | **Sea Lanes**: ship tracks draw a strait or port; which one? | **held**: AISStream states no terms |
| Directions | **Fly the Route**: the camera follows a road route; which city or country? | a routing service whose terms still need reading |

### Earth, sky and weather (pack B)

| GEV feature | Minigame: what the player does | Source and catch |
|---|---|---|
| Active fires, fire perimeters | **Fire Watch**: which country is burning? Perimeters add burn shapes (US only) | NASA FIRMS, NIFC |
| Earthquakes | **Shake**: pin a strong quake from its wave rings | USGS |
| Wind | **Wind Reader**: wind flows over a blank globe with no coastlines; where are you? | NOAA GFS, direct |
| Rain radar, satellite clouds, lightning | **Cloud Cover**: which part of the world is this weather over? | NOAA, direct |
| Cyclones | **Storm Chaser**: which city does it reach next? | NHC, JTWC, direct |
| Air quality | **Higher or Lower**: which city has dirtier air? | OpenAQ, licence per station |
| Space Missions | **Launch Pad**: pick the pad of the next launch | Launch Library 2 |
| ISS model and live data | **ISS Window**: a recorded view from the station; what is below? | NASA video, frozen clips |
| Sun and day-night line | **Terminator**: which of two places sees the sun first? | computed |

### Places, imagery and things on the ground (pack C)

| GEV feature | Minigame: what the player does | Source and catch |
|---|---|---|
| Street level | **Classic**, **Country Rush**, both built | Panoramax, Mapillary, KartaView |
| Recent imagery | **Zoom Out** (2b): name it before the view gets wide. **What Changed**: before and after | Sentinel-2, NASA GIBS |
| Data Library aerial photos | **Rooftop**: Zoom Out at street detail, where a government publishes 10 cm to 1 m imagery | about 40 sources, licence per row |
| Data Library datasets | **Power Grid**: power plants as coloured dots, which country? **Waterlines**: a river and lake shape, where? | WRI, EU JRC |
| Datacenters, dams | **Dot Map**: what are these dots, or which country? | OpenStreetMap (ODbL) |
| Shipwrecks | **Wreck Hunt**: a ship's name and year; pin where it sank | EMODnet (CC BY), Wikidata (CC0), direct |
| Wildlife sightings | **Critter Map**: a wildlife photo; where was it taken? | only CC0 and CC BY records |
| Neighbourhoods, places data | **City Shape**: a city from its outline and districts alone | Who's On First, Natural Earth, Wikidata |

### Cameras and sound (pack D)

| GEV feature | Minigame: what the player does | Source and catch |
|---|---|---|
| Public cameras | **Live Cam** (2c), **Odd Cam Out**, **Weather Desk** | the rules of §8 |
| Radio | **Radio Roulette**: hear a station, pick the country | **held**: needs a rights decision |

### Features with a job instead of a minigame

| GEV feature | Job in the game |
|---|---|
| Cesium globe, renderer contract | the board every pin, arc and descent is drawn on |
| CRT, night vision, FLIR, noir looks | hard modes, boss rounds, unlockable cosmetics |
| Military HUD, detection overlay | the console look and the reveal boxes |
| 3D fleet of aircraft, ships, trains | what flies and drives in reveals |
| Context cards, place facts | the "why here" line at the reveal |
| Click-to-track, trails, Nearby | the camera work in reveals and replays |
| Draw and annotations | party scribbles over the reveal |
| Share links | challenge a friend with the same seed |
| Director, scenes, stories | intros, match replays, trailers |
| Weather timeline, time replay | replaying frozen clues at the right moment |

### Left out, and why

| GEV feature | Why |
|---|---|
| ALPR cameras | surveillance of people; banned outright |
| S2 GhostMaps, Nepal flood scene, submarine cables | non-commercial licences |
| Google 3D tiles, Street View | Google's terms and billing |
| OpenSky | non-commercial licence; adsb.lol replaces it |
| Military flights, installations, GNSS jamming, US restricted airspace | wrong tone for a party game, or too narrow; the operator can reopen any |
| News, conflicts | violence as a party clue, and paid or personal-use sources |
| Voice assistant | costs money per use and needs a microphone; a game-show host could come later |
| Local radio receivers (SDR) | needs hardware the player does not have |
| Search, MCP server, analyst | tools for us, not a player feature |

Every minigame gets a **quick version** for the Gauntlet and its own bot (§6). The more games, the better the Gauntlet:
it never has to repeat itself.

**What the audit changed:** Flight Spotter became Landing Spotter, because drawing a live flight's path gives the answer
away. Higher or Lower no longer counts planes by country, since adsb.lol only reads a circle of about 250 nautical miles.
Weather Desk uses NOAA GFS, because Open-Meteo's free service is
[for non-commercial use only](https://open-meteo.com/en/terms). Zoom Out on Sentinel-2 starts 5 to 10 km wide, since it
shows 10 m per pixel; Rooftop covers close detail.

Modes are playlists: **Classic** (5 rounds), **Duel** (HP), **Party** (2 to 8), **Daily** (same seed for all) and
**Gauntlet** (§5). The daily has a spoiler-free share card: the score and the shape of the descent arcs, with no place
names and no map.

## 8. Public cameras: yes, with rules

GEV's loaders listed about 7,400 cameras on 2026-12-12 in 8 countries or territories: Finland 2,269, British Columbia
1,051, Hong Kong 1,015, Norway 893, London 832, Iceland 499, Toronto 336, New South Wales 252, Calgary 218, Catalonia 36.

They are one ingredient, not the whole game. Of 15 frames viewed, most had the road name, city or agency logo burned in.
Finland and Norway would dominate an unbalanced pool, so always pinning Scandinavia would score well.

**Sources: at least 8 countries cleared before Goal 2c starts.** With fewer, the four choices repeat and the game wears
out. Clearing means a person reads the terms for storing and re-publishing a changed copy, which is more than GEV does:
it fetches most frames on request and does not store them.

| Group | Sources |
|---|---|
| Start here; GEV lists an open licence | Finland, Iceland, Norway, Canada (British Columbia, Calgary) |
| Read the terms next | Japan (MLIT river cameras), Taiwan freeways, Hong Kong, London, Catalonia, Oregon, Toronto |
| Out | New South Wales: its image host refuses non-browser clients, and GEV gets round that by posing as a browser |

**Camera rules** (these replace "no CCTV"):

1. Only sources on a written allowlist, each cleared as above and re-checked at ingest. Cameras a partner owns are
   filtered out by their own credit (DriveBC mixes them in).
2. Stills only, taken before the match. Never a live stream, and no way to choose or follow a camera.
3. Roads, rivers, coasts and landscapes. No cameras aimed at pavements, squares, schools, homes or shops.
4. At most 800 px wide. A detector drops any frame with a person taller than about 5% of it, and blurs plates and faces.
   The detector is named, with its licence, before it is used.
5. Burned-in names, logos and times are cropped or masked by a template per camera that a person has approved. A camera
   without an approved template is not used. Text recognition is a second check, not proof.
6. Frames are deleted after 24 hours, or when the last match holding them ends if that is later. **No real frame is ever
   committed**: the repository is public and its history is permanent. Tests use drawn pictures.
7. The credit, licence and a "cropped and masked" note appear at the reveal and on the credits page.
8. No country is more than a quarter of the camera rounds dealt, and no camera repeats for a player within a week.
9. Frames are taken in local daylight. In the northern winter that window is short, so ingest schedules by sun position.
10. No ALPR data, ever. A "report this image" link removes a camera from the pool at once.

## 9. Goals

Each goal ends playable and ends with a short playtest: the operator and, when possible, a few others play it and answer
"would you play again now?". A goal that passes its tests but fails that question is not finished.

| Goal | What you can do at the end | Main exit checks |
|---|---|---|
| **1. Core** ✅ | play Classic alone on a flat map | merged |
| **2a. The planet** | start in orbit, play Classic and Orbit Drop on a globe, fly to the answer | globe shows land and sea in a browser test; light mode works; contract widened |
| **2b. Quick-fire** | play a solo Gauntlet: Country Rush, Orbit Drop and Zoom Out with cards, lives and speed-up | a run takes under 3 minutes; playtesters ask for another |
| **2c. Live Cam** | play Live Cam, alone and inside the Gauntlet | 8 countries cleared; the rules of §8 tested; a person approves the templates |
| **3. People** | Duel, matchmaking, party rooms and daily, with the bot roster, all on the globe | the [multiplayer draft](goal-2-draft-2026-12-11.md) plus §6; 500 bots, round sync p95 under 150 ms |
| **4. Game packs** | the minigames of §7, one pack at a time (A moving things, B earth and sky, C places, D cameras and sound); the pools refresh themselves | each game has a quick version, a bot and a leak test; 7-day ingest run; a dead feed never stalls a match |
| **5. Party Gauntlet** | 2 to 8 players on one Gauntlet; drawing from every pack built | eight players finish a run together; nobody waits more than 3 s between microgames |
| **6. Real backend** | accounts, friends, ranks and seasons on NetcodeGG (Nakama) | the same protocol tests pass on Nakama; 1,000 bots on staging |
| **7. Look and feel** | final style, sound, filters to unlock, onboarding, mobile pass | 60 FPS on a mid desktop, 30 on a mid phone in light mode; AA contrast |
| **8. Launch** | public beta: credits, privacy page, report link, monitoring | licence review per source; restore test; load test on the real host |

2b comes before 2c because the Gauntlet tests the main bet without any camera risk. If clearing cameras takes long, 2c
moves after 3 and nothing else waits. 4 and 5 can run beside 6 once 3 is merged.

**Before Goal 2a starts, on `main`:**

1. Make the tests green. One of 114 fails on a clean clone: `game/tests/repo-hygiene.test.ts` rejects the 19 files the
   harness upgrade changed. It should compare GEV's own files with the recorded upstream commit, not everything.
2. Merge upstream GEV, record the new commit for that test, and re-run the linking check of §3.
3. ~~Accept §10 and record it in `docs/CONTEXT.md` and `CLAUDE.md`.~~ Done 2026-12-12.

**Track 4.** All three lanes (Orkest, Paperclip with the harness, Paperclip alone) build **Goal 2a** from the same text:
[goal-2-planet-2026-12-12.md](goal-2-planet-2026-12-12.md). The best result is merged, and the winner builds 2b onwards,
once each, from [the next tickets](goal-2-next-tickets-2026-12-12.md).

## 10. Decisions changed (accepted 2026-12-12)

| Decision | Before | Now |
|---|---|---|
| OW-D2 | GEV is a parts library, with nothing imported | GEV is a **dependency**, imported only through `gev-kit`, its source untouched |
| OW-D4 | AI tag behind a flag with three settings | the same, plus: only `visible` in public; bots never counted as people online nor ranked on leaderboards |
| `CLAUDE.md`, v1 §3 | No CCTV | Open-licensed road and landscape cameras under §8; ALPR and identifiable people still banned |
| Map | Flat MapLibre map | Cesium globe, with MapLibre's globe as the light mode |
| Order | Multiplayer is Goal 2 | Planet (2a), solo Gauntlet (2b), Live Cam (2c), then multiplayer (3) |

Open, and not blocking 2a: whether radio may be relayed (before Goal 4), and the public name (a trademark check before
launch; `OPENWORLD` stays the working name).

## 11. Risks

| Risk | What we do about it |
|---|---|
| Cesium is slow in test containers without a graphics card | unit tests use GEV's stub renderer; one browser test checks real pixels with software rendering and a long timeout |
| GEV's packages make installs heavier | measured: 41 s and 321 MB without development packages |
| Players learn the pool | large private pools, balanced by country, no repeats within a week; live clues refresh daily |
| Cheats look up the satellite or flight | names and exact times are withheld and times are shifted; the Gauntlet's few seconds leave little time to search |
| Bots feel fake, or mislead people | a persistent roster fitted to human games, and the honesty rules of §6 |
| Too few cameras can be cleared | 2c waits without blocking other goals; Classic imagery carries coverage |
| A source changes its terms or goes offline | per-source switch, frozen pool, terms re-checked each goal |
| Upstream GEV moves quickly | one import point, published exports only, one planned merge per goal |
| The game looks like a console, not a party | the Gauntlet arrives in 2b, and a person plays every result |
