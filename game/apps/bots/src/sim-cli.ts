import { formatReport, reportPasses, runSimulation } from './sim.ts';

/** `npm run sim -w apps/bots -- --matches 2000 [--concurrency 50] [--seed sim] [--minigame classic|country|orbit]` */
const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const matches = Number(args.get('matches') ?? 2000);
if (!Number.isInteger(matches) || matches < 1) throw new Error('usage: --matches <positive integer>');
const report = await runSimulation({
  matches,
  concurrency: Number(args.get('concurrency') ?? 50),
  seed: args.get('seed') ?? 'sim',
  minigame: (args.get('minigame') ?? 'classic') as 'classic' | 'country' | 'orbit',
});
console.log(formatReport(report));
process.exit(reportPasses(report) ? 0 : 1);
