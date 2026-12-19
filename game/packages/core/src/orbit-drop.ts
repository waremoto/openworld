import { pickClue, placeScore } from './classic.ts';
import { destinationPoint } from './geo.ts';
import { groundTrack, headingAt, parseElements, propagate } from './orbit.ts';
import { createRng, opaqueKey } from './rng.ts';
import type { Minigame, Round } from './types.ts';

/** Pin scoring scale for Orbit Drop, km: a satellite covers about 450 km a minute, so a minute off is still worth ~60%. */
export const ORBIT_SCALE_KM = 1000;
const TRACK_MIN = 12;
const STEP_SEC = 30;
/** The shift of the shown time around the element set's epoch, hours either way. */
const SHIFT_HOURS = 18;
/** How many minutes after the last drawn point the player must place the satellite. */
const AHEADS = [5, 8, 10, 12, 15] as const;

/**
 * Orbit Drop: a satellite's recent ground track is drawn and stops; pin where it is a stated number of minutes later.
 * The element set is frozen and the time is shifted at random, so the round cannot be looked up on a live feed. The
 * round keeps the name, the catalogue number and the element set (in `clue`) and never the shifted time; what a
 * player may see before the reveal is `track` and the prompt, nothing else.
 */
export const orbitDrop: Minigame = {
  id: 'orbit',
  durationMs: 45_000,
  inputKind: 'pin',
  clueKind: 'track',
  generate(seed, difficulty, cluePool) {
    const clue = pickClue('orbit', seed, difficulty, cluePool, 'track');
    const rng = createRng(`orbit-time|${seed}|${clue.id}`);
    const el = parseElements(clue.line1, clue.line2);
    const now = el.epochMs + Math.round((rng.next() * 2 - 1) * SHIFT_HOURS * 3_600_000);
    const aheadMin = AHEADS[rng.int(AHEADS.length)]!;
    const later = now + aheadMin * 60_000;
    const at = propagate(el, later);
    const round: Round = {
      minigameId: 'orbit',
      seed: String(seed),
      clue,
      mediaKey: opaqueKey('orbit', String(seed), clue.id),
      answer: {
        kind: 'place',
        lat: at.lat,
        lon: at.lon,
        headingDeg: headingAt(el, later),
        path: groundTrack(el, now, later, STEP_SEC),
      },
      credit: { licence: clue.licence, attribution: clue.attribution },
      label: clue.name,
      track: { points: groundTrack(el, now - TRACK_MIN * 60_000, now, STEP_SEC), aheadMin },
    };
    return round;
  },
  clientView(round) {
    const track = round.track;
    if (!track) throw new Error('an Orbit Drop round has a track');
    return {
      kind: 'track',
      minigameId: 'orbit',
      inputKind: 'pin',
      durationMs: 45_000,
      points: track.points,
      aheadMin: track.aheadMin,
      prompt: `Where will it be in ${track.aheadMin} minutes?`,
    };
  },
  score(round, guess) {
    return placeScore(round, guess, ORBIT_SCALE_KM);
  },
  bot: {
    /**
     * The miss is mostly along the track (timing) and a little across it, and it shrinks with the bot's rating through
     * `medianKm`: along-track about 1.6 times the median, across-track about a fifth of that.
     */
    guess(round, skill, rng) {
      const truth = round.answer;
      if (truth.kind !== 'place') throw new Error('Orbit Drop needs a place answer');
      const heading = truth.headingDeg ?? 0;
      const along = (rng.next() < 0.5 ? -1 : 1) * skill.medianKm * 1.6 * Math.exp(0.6 * rng.normal());
      const across = skill.medianKm * 0.3 * rng.normal();
      const moved = destinationPoint(truth.lat, truth.lon, heading, Math.min(along, 20_000));
      const side = destinationPoint(moved.lat, moved.lon, heading + (across < 0 ? -90 : 90), Math.min(Math.abs(across), 20_000));
      return { kind: 'pin', lat: side.lat, lon: side.lon };
    },
  },
};
