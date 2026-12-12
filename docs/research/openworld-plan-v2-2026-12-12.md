# OPENWORLD plan v2: the planet is the game

Status: proposal for the operator, 2026-12-12. It revises [plan v1](openworld-plan-2026-12-10.md). v1's minigame
contract, bots, anti-cheat design and visual identity stay. What changes is how God's Eye View (GEV) is used, the role
of public cameras, and the order of the goals. Decisions it would change are in §8; nothing is locked until accepted.

## 1. Why a new plan

The operator expected a game built on GEV: a planet you see, live public cameras, and games made from them. What
exists today is a flat-map guessing game:

| Checked 2026-12-12 | Result |
|---|---|
| Imports from GEV in `game/` | none |
| Globe | none; the guess map is a flat MapLibre map of country outlines |
| Live data | none; 52 frozen Panoramax street photos from 19 countries |
| Cameras | ruled out in v1 §3 and in `CLAUDE.md` |

The agents did what they were told: v1 called GEV a "parts library", Goal 1's scope was the core and Classic, and
Goal 2's draft was multiplayer. Three goals in, the game would still have had nothing a WorldGuessr player has not seen.

**New one-line pitch:** *a party game played on a live planet.* You start in orbit. Every clue is something really
happening on Earth, and every answer flies you there.

## 2. How a round feels

1. **Orbit (lobby).** The home screen is the planet: day and night, city lights, satellites passing over.
2. **Signal (clue).** A card names the microgame for a second or two, then the clue arrives as an intercepted feed: a
   road camera, a radio station, a satellite pass, a street photo.
3. **Lock (answer).** Spin the globe and drop a pin, or pick a country, a choice or a side.
4. **Descent (reveal).** The camera flies from the player's pin to the true place, draws the arc and the distance, and
   shows the source and its credit. This moment is what GEV gives us that flat-map games cannot copy.

The style tile's identity holds: dark satellite HUD for the world, loud orange, yellow and magenta for the party layer.

## 3. How GEV is used: as a dependency, not as a quarry

GEV 0.4.0 already publishes its layers, sources, server providers, renderer and effects as package exports. Tested here
on 2026-12-12: 10 of 11 sampled exports import in plain Node with nothing installed; the eleventh
(`server/providers/space`) only lacked `satellite.js`, which an install supplies.

- `game/packages/gev-kit` is the **only** place that imports `gods-eye-view` (a local package link to the repo root). A
  test fails the build on any other import, and on reaching past GEV's published exports.
- GEV's source stays untouched, so upstream merges stay possible. The fork is 261 commits behind upstream today; one
  planned merge happens before Goal 2, then one per goal.
- Nothing is copied. v1's "subset copied at a pinned commit" is dropped: the repo already pins it.

| GEV part | Used for |
|---|---|
| Cesium viewer and renderer contract | the globe, pins, arcs, the descent; its stub renderer for fast tests |
| `server/providers/cctv` and its loaders | camera clue ingest |
| `layers/satellites`, `sources/space` | orbit home, Orbit Drop |
| `layers/radio`, `server/providers/radio` | Radio Roulette |
| `layers/flights` records with the adsb.lol source | Flight Spotter, Higher/Lower |
| `layers/firms`, `layers/earthquakes`, `layers/cyclones`, `layers/wind` | Fire Watch, Shake, Storm Chaser |
| `layers/recent-imagery` | Zoom Out (Sentinel-2, NASA GIBS) |
| Visual effects (night vision, FLIR, CRT, noir) | camera filters and hard modes |
| `scenes`, `director` | intros, replays, trailers |

**Not used:** voice, cockpit, news, military installations, ALPR, the TeleGeography cables and Bhote Koshi data
(non-commercial), Google 3D tiles and Street View, OpenSky.

**Two renderers.** GEV's own baseline is about 105 MB of JavaScript heap and 1.9 s to settle on a fast desktop, which is
fine there and heavy on cheap phones. So guessing goes through one `GuessSurface` interface with two
implementations: the Cesium globe, and the existing MapLibre map switched to its globe projection as the light one.
The server never knows which one a player uses.

**Basemap without keys or bills:** NASA Blue Marble for day and Black Marble for night (US public domain), self-hosted
at low zoom, with Sentinel-2 for close-ups. Esri World Imagery stays "later" until its terms are reviewed.

## 4. Public cameras: yes, with rules

Counted live through GEV's own loaders on 2026-12-12:

| Place | Cameras published | Licence |
|---|---|---|
| Finland (Fintraffic) | 2,269 | CC BY 4.0 |
| British Columbia (DriveBC) | 1,051 | Open Government Licence |
| Hong Kong | 1,015 | DATA.GOV.HK terms |
| Norway (Statens vegvesen) | 893 | NLOD 2.0 |
| London (TfL) | 832 | TfL Open Data terms |
| Iceland (Vegagerðin) | 499 | CC BY 4.0 |
| Toronto | 336 | Open Government Licence |
| New South Wales | 252 | CC BY 4.0 |
| Calgary | 218 | Open Government Licence |
| Catalonia | 36 | Llicència oberta |

About 7,400 cameras, in **8 countries or territories**. That shapes the design:

- "Which country is this camera in?" wears out fast with 8 possible answers. Cameras are one ingredient, not the whole
  game; Panoramax and Mapillary carry world coverage. Camera rounds ask better questions (§5).
- **Most frames carry their answer.** Of 15 sample frames viewed, most had the road name, city or agency logo burned in
  (London prints "Piccadilly/St James St"). Every camera needs a crop or mask before it can be a clue, and a camera
  whose text cannot be removed cleanly is dropped.
- Night frames are dark and alike. Clues prefer daylight frames, or make the darkness the question.

**Camera rules** (these replace "no CCTV"):

1. Only sources on a written allowlist, each with an open licence that permits reuse, re-checked at ingest.
2. Stills only: a snapshot taken before the match, never a live stream, with no way to choose or follow a camera.
3. Roads, coasts and landscapes. No cameras aimed at pavements, squares, schools, homes or shops.
4. Frames are at most 800 px wide. A detector drops any frame with a person larger than about 5% of its height, and
   blurs plates and faces.
5. Location text, logos and timestamps are cropped or masked; metadata is stripped; the file gets an opaque name.
6. Frames expire after 24 hours and are deleted. Credit and licence appear at the reveal and on the credits page.
7. No ALPR data, ever. A "report this image" link removes a camera from the pool at once.

## 5. The minigames

| Minigame | The player does | Source | Goal |
|---|---|---|---|
| **Classic** | drops a pin for a street photo | Panoramax, Mapillary | exists |
| **Country Rush** | names the country, fast | same | exists |
| **Live Cam** | pins or names the place from a camera still, with its UTC time as a clue (is it dark there at 14:00 UTC?) | cameras | 2 |
| **Orbit Drop** | sees a satellite's recent ground track stop; pins where it is after N more minutes | CelesTrak | 2 |
| **Zoom Out** | starts very close over a satellite image that slowly zooms out; guessing early pays more | Sentinel-2, GIBS | 2 |
| **Radio Roulette** | hears a live station; picks the country | Radio Browser | 4 |
| **Flight Spotter** | sees a plane's heading, height and recent path on an unlabelled globe; pins it | adsb.lol | 4 |
| **Odd Cam Out** | sees four camera stills, three from one country; finds the fourth | cameras | 4 |
| **Terminator** | sees two camera stills; says which place sees the sun first | cameras, sun position | 4 |
| **Weather Desk** | matches a camera still to one of three weather readings | cameras, Open-Meteo | 4 |
| **Higher or Lower** | "More planes over Japan or Brazil right now?" | live counts | 5 |
| **Fire Watch** | names the country of a fire cluster seen from orbit | NASA FIRMS | 5 |
| **Shake** | pins the latest strong earthquake from its wave rings | USGS | 5 |
| **Storm Chaser** | picks the city a storm reaches next | NHC, JTWC | later |
| **Launch Pad** | picks the pad of the next launch | Launch Library 2 | later |

Modes are playlists of these: **Classic** (5 rounds), **Duel** (HP), **Party** (2 to 8), **Daily** (same seed for all),
and **Gauntlet** (8 to 15 microgames, three lives, speeding up, a boss round).

**Answers stay on the server.** A globe makes leaks easier, so:

- The browser never calls a live feed during a match. Ingest freezes each clue; the server sends only its public view.
- Live facts are replayed with a short random delay, so a flight or satellite tracker open in another tab does not help.
- The true place, the descent path and the credits are sent only after every player has locked or time is up.
- The leak test covers every minigame, including file names, image metadata and text inside the picture.

## 6. Goals

Each goal is one ticket with its own "Done when" list and ends playable. Names are for reading; sizes are like Goal 1's.

| Goal | What you can do at the end | Main exit checks |
|---|---|---|
| **1. Core** ✅ | play Classic alone on a flat map | merged |
| **2. The planet** | start in orbit, guess on a globe, play Live Cam, Orbit Drop and Zoom Out, and fly to the answer | globe renders in a browser test; camera clues show no location text; leak test covers the new games; light mode works |
| **3. People** | Duel, matchmaking with bot fill, party rooms, daily challenge, all on the globe | the existing [multiplayer draft](goal-2-draft-2026-12-11.md), 500 bots, round sync p95 under 150 ms |
| **4. Live world** | Radio Roulette, Flight Spotter, Odd Cam Out, Terminator, Weather Desk; the clue pool refreshes itself | 7-day ingest run; snapshots under their age limit; a dead feed never stalls a match |
| **5. Gauntlet** | the party mode: intro cards, lives, speed-up, boss round; Higher or Lower, Fire Watch, Shake | a run takes under 3 minutes; playtesters ask for another |
| **6. Real backend** | accounts, friends, ranks and seasons on NetcodeGG (Nakama) | same protocol tests pass on Nakama; 1,000 bots on staging |
| **7. Look and feel** | final style, sound, filters to unlock, onboarding, mobile pass | 60 FPS on a mid desktop, 30 FPS on a mid phone in light mode; AA contrast |
| **8. Launch** | public beta: credits, privacy page, report link, share cards, monitoring | licence review per source; restore test; load test on the real host |

Goal 2 comes before multiplayer because Duel and party screens are drawn over the planet. Building them on the flat map
first would mean building them twice. Goals 4 and 5 can run in parallel with 6 once 3 is merged.

## 7. Using Track 4 to move the project forward

- All three lanes (Orkest, Paperclip with the harness, Paperclip alone) build **Goal 2, the planet**, from the same
  ticket text: [goal-2-planet-2026-12-12.md](goal-2-planet-2026-12-12.md). The best result is merged, as in Goal 1.
- It tests the new staffing better than multiplayer would: the kit comes first, then the globe, the camera ingest and
  each minigame touch separate files, then one step joins them.
- After Track 4 the winner builds Goal 3 onwards, once each. The comparison is paid for once, not eight times.
- The multiplayer draft stays as Goal 3 with one edit: its views are drawn over the globe.

## 8. Decisions to change

| Decision | Today | Proposed |
|---|---|---|
| OW-D2 | GEV is a parts library, with nothing imported | GEV is a **dependency**, imported only through `gev-kit`, its source untouched |
| `CLAUDE.md`, v1 §3 | No CCTV | Open-licensed road and landscape cameras under §4's rules; ALPR and identifiable people still banned |
| Map | Flat MapLibre map | Cesium globe, with MapLibre's globe as the light mode |
| Order | Multiplayer is Goal 2 | The planet is Goal 2, multiplayer is Goal 3 |

Open, and not blocking: the public name. The style tile shows five options and `OPENWORLD` remains the working name;
any of them needs a trademark check before launch.

## 9. Risks

| Risk | What we do about it |
|---|---|
| Cesium is slow in test containers without a graphics card | unit tests use GEV's stub renderer; one browser test checks real pixels with software rendering and a long timeout |
| Linking to the repo root makes installs heavier | measured in Goal 2's first phase; if a clean install passes 5 minutes, `gev-kit` declares only the packages it needs |
| Cameras are concentrated in 8 places | Classic imagery carries coverage; add sources as licences are confirmed |
| A source changes its terms or goes offline | per-source switch, frozen pool, terms re-checked each goal |
| Upstream GEV moves quickly | one import point, published exports only, one planned merge per goal |
| The game looks like a console, not a party | the style tile is part of Goal 2's checks, and a person plays every result |
