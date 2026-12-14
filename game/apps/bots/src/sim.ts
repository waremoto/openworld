import { startServer } from '../../server/src/index.ts';
import { BotClient } from './client.ts';
import { BANDS, TOLERANCE, withinTolerance } from './config.ts';
import type { Band } from './config.ts';
import { makePersona } from './persona.ts';

export interface SimOptions {
  matches: number;
  concurrency?: number;
  seed?: string;
  minigame?: 'classic' | 'country' | 'orbit';
}

export interface BandResult {
  elo: number;
  targetMeanScore: number;
  matches: number;
  /** Mean score of one round, 0-5000. */
  meanRoundScore: number;
  /** Mean total of a 5-round match. */
  meanMatchTotal: number;
}

export interface SimReport {
  minigame: string;
  matches: number;
  seconds: number;
  bands: BandResult[];
}

/**
 * Orbit Drop's bands: the mean round score a bot of that Elo should reach. Set by calibration runs of 2000 matches
 * against the 40-satellite fixture pool (two seeds agree within 1%); the miss is mostly along the track, so these rise
 * more steeply with Elo than Classic's. Recalibrate when the pool or the error model changes.
 */
export const ORBIT_BANDS: readonly Band[] = [
  { elo: 1000, targetMeanScore: 740 },
  { elo: 1500, targetMeanScore: 2330 },
  { elo: 2000, targetMeanScore: 3690 },
];

export function bandsFor(minigame: string): readonly Band[] {
  return minigame === 'orbit' ? ORBIT_BANDS : BANDS;
}
const SIM_BOT_KEY = 'sim-bot-key';
const ROUNDS = 5;

/**
 * Plays `matches` single-bot matches over the real WebSocket protocol against an in-process server, cycling through the
 * Elo bands. Match j of every band uses the same seed, so bands face the same clues. Nothing waits on a clock.
 */
export async function runSimulation(options: SimOptions): Promise<SimReport> {
  const started = Date.now();
  const seed = options.seed ?? 'sim';
  const minigame = options.minigame ?? 'classic';
  const bands: readonly Band[] = bandsFor(minigame);
  const server = await startServer({ allowSeed: true, botKey: SIM_BOT_KEY });
  const totals = bands.map(() => ({ matches: 0, roundScore: 0, matchTotal: 0 }));
  let next = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const m = next++;
      if (m >= options.matches) return;
      const bandIndex = m % bands.length;
      const j = Math.floor(m / bands.length);
      const band = bands[bandIndex]!;
      const botSeed = `${seed}|${band.elo}|${j}`;
      const bot = await BotClient.connect({
        wsUrl: server.wsUrl,
        botKey: SIM_BOT_KEY,
        persona: makePersona(band.elo, botSeed),
        seed: botSeed,
        timeScale: 0,
      });
      const summary = await bot.playOwnMatch(minigame, ROUNDS, `${seed}|match|${j}`);
      bot.close();
      const t = totals[bandIndex]!;
      t.matches++;
      t.roundScore += summary.total / ROUNDS;
      t.matchTotal += summary.total;
    }
  };
  try {
    await Promise.all(Array.from({ length: options.concurrency ?? 50 }, worker));
  } finally {
    await server.close();
  }
  return {
    minigame,
    matches: options.matches,
    seconds: (Date.now() - started) / 1000,
    bands: bands.map((band, i) => {
      const t = totals[i]!;
      return {
        elo: band.elo,
        targetMeanScore: band.targetMeanScore,
        matches: t.matches,
        meanRoundScore: t.matches ? t.roundScore / t.matches : NaN,
        meanMatchTotal: t.matches ? t.matchTotal / t.matches : NaN,
      };
    }),
  };
}

export function formatReport(report: SimReport): string {
  const lines = [`${report.matches} ${report.minigame} matches in ${report.seconds.toFixed(1)} s (5 rounds each, one bot per match)`, ''];
  for (const b of report.bands) {
    const delta = ((b.meanRoundScore - b.targetMeanScore) / b.targetMeanScore) * 100;
    lines.push(
      `Elo ${String(b.elo).padEnd(5)} ${String(b.matches).padStart(5)} matches   mean score ${b.meanRoundScore.toFixed(1).padStart(7)} / round   ` +
        `${b.meanMatchTotal.toFixed(0).padStart(6)} / match   target ${b.targetMeanScore} (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%)`,
    );
  }
  const scores = report.bands.map((b) => b.meanRoundScore);
  const rising = scores.every((s, i) => i === 0 || s > scores[i - 1]!);
  const mid = report.bands.find((b) => b.elo === 1500);
  lines.push('');
  lines.push(`higher Elo scores higher: ${rising ? 'yes' : 'NO'}`);
  if (mid) lines.push(`Elo 1500 within +-${TOLERANCE * 100}% of target: ${withinTolerance(mid.meanRoundScore, mid.targetMeanScore) ? 'yes' : 'NO'}`);
  return lines.join('\n');
}

export function reportPasses(report: SimReport): boolean {
  const scores = report.bands.map((b) => b.meanRoundScore);
  const mid = report.bands.find((b) => b.elo === 1500);
  return scores.every((s, i) => i === 0 || s > scores[i - 1]!) && (!mid || withinTolerance(mid.meanRoundScore, mid.targetMeanScore));
}
