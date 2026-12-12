# Draft tickets: OPENWORLD Goals 2b and 2c

> Drafts, 2026-12-12, for the operator. They follow [Goal 2a](goal-2-planet-2026-12-12.md) and
> [plan v2](openworld-plan-v2-2026-12-12.md). Each is built once, by the lane that wins Track 4. Re-read them against the
> merged 2a before use; nothing here is accepted yet.

---

## Goal 2b: quick-fire, the solo Gauntlet

Goal 2b adds the WarioWare-style run of microgames described in plan §5, played alone. It is the first real test of
whether the game is fun.

### What to build

1. **Quick versions:** a minigame can declare a `quick` version with an instruction of three words or fewer, an answer
   kind, a longest and shortest time, and a pass rule. Country Rush and Orbit Drop get one, each with four choices.
2. **Zoom Out:** a satellite image starts 5 to 10 km wide and zooms out over 20 seconds; guessing early scores more.
   Images come from Sentinel-2 or NASA GIBS, cut at ingest with little cloud. The quick version has four countries.
3. **The run:** 8 microgames and a boss, 3 lives, 10 s falling to 5 s, seeded order, never the same microgame twice in a
   row. The server owns lives, speed and order.
4. **The boss:** Classic on the globe for 20 s under a night-vision or CRT filter, with the full descent.
5. **Feel:** intro card, countdown, right and wrong verdicts with sound and a mute button, and a recap with score, best
   streak and the descents of missed rounds. It plays one-handed on a phone.
6. **Preloading:** the next clue loads while the card shows, under an opaque name and without its answer.
7. **Bots** for Zoom Out and for the quick versions: the chance of passing falls as the run speeds up.

### Done when all of these hold

1. Setup and all earlier tests pass on a clean clone.
2. Server tests show the lives, speed-up and order rules, and that the same seed gives the same run.
3. Playwright plays a full run at desktop and phone size, and a run that ends early at zero lives.
4. A complete run takes under 3 minutes, and no microgame's clock starts before its clue is on screen.
5. The leak test covers Zoom Out, the quick versions and preloading. Over 10,000 rounds the right choice is spread evenly
   over the four positions.
6. 2,000 simulated runs finish, and stronger bots get further.
7. The operator, and at least two other people if available, play it. Their answers to "would you play again now?" are
   written in the logbook.

**Out of scope:** cameras, the party Gauntlet, unlockable filters.

---

## Goal 2c: Live Cam

Goal 2c adds public road and landscape cameras under the ten rules of plan §8. **It starts only when a person has cleared
sources in at least 8 countries** and written the verdicts in `game/docs/recon.md`.

### What to build

1. **Ingest** through `gev-kit`, from a written allowlist of the cleared sources with each licence. It accepts a frame
   only when GEV's proxy marks it `upstream-image`, and refuses cameras credited to a partner.
2. **Cleaning:** at most 800 px wide, opaque names, metadata removed, a crop or mask template per camera, frames with a
   large person dropped, plates and faces blurred. The README names the detector and its licence.
3. **Approval:** a local page shows each camera with its template, and a person approves or refuses it. Only approved
   cameras enter the pool. The first pool has at least 80 approved cameras, with at least 5 in each country.
4. **Scheduling:** frames are taken in local daylight and deleted after 24 hours, or when the last match holding them ends
   if that is later.
5. **Live Cam:** a still and its UTC capture time; the player pins the place. The quick version has four countries and
   joins the Gauntlet.
6. **Balance:** no country is more than a quarter of the camera rounds dealt.
7. **Report link** at the reveal, which removes the camera from the pool at once.

### Done when all of these hold

1. Setup and all earlier tests pass on a clean clone, offline, using drawn test pictures. **No real camera frame is
   committed**, and a test checks that committed camera pictures are only the listed drawn ones.
2. Ingest tests show that each of these is refused or removed: a source off the allowlist, a partner's camera, a Street
   View or placeholder frame, a camera without an approved template, a frame with a large person, an expired frame, a
   reported camera. One source being down does not stop the others.
3. A frame still held by a running match is not deleted under it.
4. Text recognition runs over the private pool and sends what it finds to the approval page. A person judges it, since a
   real road sign is a fair clue and an overlay is not.
5. The leak test covers Live Cam, including the camera's id and its source address.
6. Over 10,000 dealt rounds the balance rule holds, and always pinning the best single place scores below the Elo-1500
   bots. Both numbers are in the README.
7. Credits, licence and the "cropped and masked" note show at every reveal.

**Out of scope:** live video, any source not cleared, Odd Cam Out and the other camera games.
