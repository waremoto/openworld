import { startServer } from '../../server/src/index.ts';
import { BotClient } from './client.ts';
import { BANDS, TOLERANCE, withinTolerance } from './config.ts';
import { makePersona } from './persona.ts';

export interface SimOptions {
  matches: number;
  concurrency?: number;
  seed?: string;
  minigame?: 'classic' | 'country';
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
  matches: number;
  seconds: number;
  bands: BandResult[];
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
  const server = await startServer({ allowSeed: true, botKey: SIM_BOT_KEY });
  const totals = BANDS.map(() => ({ matches: 0, roundScore: 0, matchTotal: 0 }));
  let next = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const m = next++;
      if (m >= options.matches) return;
      const bandIndex = m % BANDS.length;
      const j = Math.floor(m / BANDS.length);
      const band = BANDS[bandIndex]!;
      const botSeed = `${seed}|${band.elo}|${j}`;
      const bot = await BotClient.connect({
        wsUrl: server.wsUrl,
        botKey: SIM_BOT_KEY,
        persona: makePersona(band.elo, botSeed),
        seed: botSeed,
        timeScale: 0,
      });
      const summary = await bot.playOwnMatch(options.minigame ?? 'classic', ROUNDS, `${seed}|match|${j}`);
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
    matches: options.matches,
    seconds: (Date.now() - started) / 1000,
    bands: BANDS.map((band, i) => {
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
  const lines = [`${report.matches} matches in ${report.seconds.toFixed(1)} s (5 rounds each, one bot per match)`, ''];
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
