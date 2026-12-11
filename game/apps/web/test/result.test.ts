import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '@openworld/proto';
import ResultView from '../src/components/ResultView.vue';

type RoundResult = Extract<ServerMessage, { t: 'round_result' }>;

const result = (botTag: boolean): RoundResult => ({
  t: 'round_result',
  matchId: 'm',
  round: 2,
  answer: { lat: 48.85, lon: 2.35, country: 'FR', countryName: 'France', licence: 'CC-BY-SA-4.0', attribution: 'Photo by tester / Panoramax contributors' },
  players: [
    { id: 'me', name: 'Ana', aiTag: false },
    { id: 'bot', name: 'Kim Vega', aiTag: botTag },
  ],
  results: [
    { playerId: 'me', guess: { kind: 'pin', lat: 40, lon: 0 }, score: 3100, total: 6000, distanceKm: 1000 },
    { playerId: 'bot', guess: { kind: 'pin', lat: 48, lon: 2 }, score: 4900, total: 9000, distanceKm: 90 },
  ],
});

const render = (r: RoundResult) =>
  renderToString(createSSRApp(ResultView, { result: r, playerId: 'me', round: 2, totalRounds: 5, isLast: false, ended: false }));

describe('result view', () => {
  it('shows the points, the country and a row per player', async () => {
    const html = await render(result(true));
    expect(html).toContain('3100');
    expect(html).toContain('France');
    expect(html.match(/data-testid="result-row"/g)).toHaveLength(2);
    expect(html).toContain('data-testid="result-map"');
  });

  it('shows an "AI" tag next to the bot player, and only there, when the server says so', async () => {
    const html = await render(result(true));
    expect(html.match(/data-testid="ai-tag"/g)).toHaveLength(1);
    const [anaRow, botRow] = html.split('data-testid="result-row"').slice(1);
    expect(anaRow).not.toContain('ai-tag');
    expect(botRow).toContain('ai-tag');
    expect(botRow).toMatch(/>AI</);
  });

  it('shows no tag when the flag hides it (hidden, or admin mode for a non-admin viewer)', async () => {
    expect(await render(result(false))).not.toContain('ai-tag');
  });
});
