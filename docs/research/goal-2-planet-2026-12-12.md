# Ticket text: OPENWORLD Goal 2, the planet

> Proposal, 2026-12-12. Everything below the line becomes the ticket's description, word for word, in all three Track 4
> lanes once the operator accepts it and [plan v2](openworld-plan-v2-2026-12-12.md).

---

OPENWORLD is a free, fast geography party game played on a live planet. Goal 1 is merged in `game/`: a pure-TypeScript
minigame core, the zod protocol, a Panoramax clue pool, a stand-in server, single-player Classic in Vue 3 and bots.
Goal 2 replaces the flat map with a globe built on this repository's own God's Eye View (GEV) packages, and adds the
first three games that only a live planet can offer. Read `docs/research/openworld-plan-v2-2026-12-12.md` first. The
game stays single-player in this goal.

## What to build

1. **`game/packages/gev-kit`:** the only place in `game/` that imports `gods-eye-view`, linked from the repository root
   and limited to GEV's published exports. GEV's source outside `game/` is not edited.
2. **Globe:** a Cesium globe through GEV's viewer and renderer, loaded only when needed, with NASA Blue Marble by day
   and Black Marble by night, self-hosted at low zoom. No API key, no Cesium ion, no Google tiles.
3. **One guess surface, two versions:** the Cesium globe, and the existing MapLibre map in its globe projection as a
   light mode. The light mode is picked when WebGL 2 is missing or the device is weak, and in settings. Both send the
   same guess message.
4. **Home in orbit:** the home screen is the turning planet with the day and night line and real satellites moving along
   their orbits, and Play over it.
5. **Descent reveal:** after the guess, the camera flies from the player's pin to the answer, draws the arc, and shows
   the distance, the score and the source's credit. It can be skipped and respects reduced motion.
6. **Camera ingest:** uses GEV's camera loaders for Finland, Iceland, Norway, New South Wales, British Columbia and
   Calgary only, through a written allowlist with each licence. It stores stills at most 800 px wide under opaque names
   with metadata removed. Each camera has a crop or mask that removes burned-in names, logos and times; a camera
   without one is not used. Frames with a large person in view are dropped, and plates and faces are blurred. Stills
   expire after 24 hours. A fixture pool of at least 60 reviewed stills is committed so tests run offline.
7. **Live Cam:** a camera still and its UTC capture time; the player pins the place, or picks the country in fast mode.
8. **Orbit Drop:** a satellite's recent ground track is drawn and stops; the player pins where the satellite is a stated
   number of minutes later. The track comes from frozen element sets, at a randomly shifted time.
9. **Zoom Out:** a satellite image starts very close and zooms out over 20 seconds; guessing early scores
   more. Images come from Sentinel-2 or NASA GIBS, cut at ingest, with at least 20 in the fixture pool.
10. **Bots** can play all three new games, with an error model for each.
11. **Look:** the dark satellite HUD of plan v1 §7 with its colours as shared tokens, a one-second intro card before each
    game, and night vision and CRT as two filters on camera stills, taken from GEV's effects.

## Done when all of these hold

1. `npm ci` then `npm test` inside `game/` passes on a clean clone with Node 24, and Goal 1's tests still pass.
2. A test fails if any file outside `gev-kit` imports GEV, if `gev-kit` reaches past GEV's published exports, or if
   GEV's source outside `game/` differs from the starting commit.
3. Playwright, headless, installing the browser and what it needs itself, plays a full match of each new game on the
   Cesium globe. It checks from a screenshot that the globe shows land and sea, and that the descent ends within 50 km
   of the answer.
4. The same match of Live Cam passes in light mode, and Cesium's code is not downloaded in light mode.
5. The leak test covers the three new games: before the reveal, no message, file name, image metadata or network
   request holds the answer, the camera's id or its source address, and the browser calls no outside live feed.
6. A test reads every committed camera still with text recognition and fails on any place name, road name or agency
   name. A contact sheet of all stills is committed for a person to check.
7. Ingest tests show that a source off the allowlist is refused, an expired still is deleted, a frame with a large
   person is dropped, and one source being down does not stop the others.
8. 2,000 simulated matches of each new game finish without error, and stronger bots score higher on average.
9. The home screen holds at least 50 FPS on the operator's machine. The result of that measurement is written in the
   README.
10. `game/README.md` stays under one page and says how to play each game, refresh the pool and switch to light mode.
    Every source is credited in the game, and no non-commercial GEV dataset is copied into `game/`.

## Out of scope for Goal 2

Multiplayer, rooms, Elo and the daily challenge (Goal 3); radio, flights and the other live games (Goals 4 and 5);
NetcodeGG; accounts; live video; London and Hong Kong cameras, whose terms need a closer read; deployment. No pushes;
commit to your own branch.
