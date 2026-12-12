# Ticket text: OPENWORLD Goal 2a, the planet

> Accepted 2026-12-12 with [plan v2](openworld-plan-v2-2026-12-12.md). Everything below the line becomes the ticket's
> description, word for word, in all three Track 4 lanes. Do not start a lane before the steps under "Before Goal 2a
> starts" in plan §9 are done on `main`. Goals 2b and 2c are drafted in
> [goal-2-next-tickets-2026-12-12.md](goal-2-next-tickets-2026-12-12.md).

---

OPENWORLD is a free, fast geography party game played on a live planet. Goal 1 is merged in `game/`: a pure-TypeScript
minigame core, the zod protocol, a Panoramax clue pool, a stand-in server, single-player Classic in Vue 3 and bots.
Goal 2a replaces the flat map with a globe built on this repository's own God's Eye View (GEV) packages, widens the
minigame contract so later games fit, and adds the first game only a planet can offer. Read
`docs/research/openworld-plan-v2-2026-12-12.md` first, above all §3 and §4. The mockups in `docs/reference/design/` show
the mood, not a specification. The game stays single-player in this goal.

## What to build

1. **Setup:** `npm run setup` in `game/` runs `npm ci --omit=dev` at the repository root and then `npm ci` in `game/`.
   Installing only `game/` is not enough: npm links the root without installing its packages.
2. **`game/packages/gev-kit`:** the only place in `game/` that imports `gods-eye-view`, linked from the repository root
   and limited to GEV's published exports. GEV's source outside `game/` is not edited.
3. **A wider contract** in `packages/core` and `packages/proto`: clues are a tagged union with at least `image` and
   `track`; answers are a tagged union of place, country, choice and side; a match is a playlist in which every round
   names its own minigame. Classic and Country Rush move to it with unchanged scoring. `packages/core` stays pure.
4. **Globe:** a Cesium globe through GEV's viewer and renderer, loaded only when needed, with NASA Blue Marble by day and
   Black Marble by night, self-hosted at low zoom. No API key, no Cesium ion, no Google tiles.
5. **One guess surface, two versions:** the Cesium globe, and the existing MapLibre map in its globe projection as a
   light mode, picked for weak devices and in settings. Both send the same guess message. A device that can run neither
   sees a plain message, not a blank screen.
6. **Home in orbit:** the turning planet with the day and night line and satellites moving along real orbits, and Play
   over it. Their element sets come from the game's own server.
7. **Classic on the globe:** the photo, with the globe to pin on, playable from start to finish.
8. **Descent reveal:** the camera flies from the player's pin to the answer, draws the arc, and shows the distance, the
   score and the source's credit. It can be skipped, and with reduced motion it cuts straight to the answer.
9. **Orbit Drop:** a satellite's recent ground track is drawn and stops; the player pins where it is a stated number of
   minutes later. The track comes from frozen element sets at a randomly shifted time. Before the reveal, the match
   messages never carry the satellite's name, catalogue number, element set or true time.
10. **Bots** play Orbit Drop with their own error model: the miss is mostly along the track and shrinks with rating.
11. **Look:** the palette in `docs/reference/design/README.md` as shared tokens, a one-second intro card before each
    game, and dark text on the orange button so it passes AA contrast.

## Done when all of these hold

1. `npm run setup` then `npm test` inside `game/` passes on a clean clone with Node 24. Goal 1's tests still pass; one may
   change only where this ticket changes what it describes (setup, contract, data files), and the commit says why.
2. A test fails if any file outside `gev-kit` imports GEV, if `gev-kit` reaches past GEV's published exports, or if GEV's
   own files outside `game/` differ from the recorded upstream commit.
3. Playwright, headless, installing the browser and what it needs itself, plays a full match of Classic and of Orbit Drop
   on the Cesium globe. It checks from a screenshot that the globe shows land and sea, and that the descent ends within
   50 km of the answer.
4. The same Classic match passes in light mode, and a network check shows that Cesium's code is not downloaded there.
5. One test match mixes Classic, Country Rush and Orbit Drop rounds and finishes with correct scores.
6. The leak test covers Orbit Drop: before the reveal, no match message, file name or network request holds the answer or
   what item 9 withholds, and the browser calls no address except the game's own server.
7. 2,000 simulated matches of Orbit Drop finish without error, and stronger bots score higher on average.
8. Text and buttons pass AA contrast in an automated check of the home, round and reveal screens.
9. `game/README.md` stays under one page and says how to set up, play each game and switch to light mode. Every source is
   credited in the game, and no non-commercial GEV dataset is copied into `game/`.

Frame rate is not a lane check, because lanes may share a machine. The operator measures the chosen result: at least
50 FPS on the home screen. The operator also plays it and answers "would you play again now?".

## Out of scope for Goal 2a

The Gauntlet and Zoom Out (2b); cameras (2c); multiplayer, rooms, Elo, the bot roster and the daily challenge (Goal 3);
radio, flights and the other live games (Goals 4 and 5); NetcodeGG; accounts; deployment. No pushes; commit to your own
branch.
