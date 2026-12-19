import { z } from 'zod';

/** `bots.aiTag` feature flag: who sees the "AI" tag next to bot players. Default `visible`. */
export const AiTagMode = z.enum(['visible', 'hidden', 'admin']);
export type AiTagMode = z.infer<typeof AiTagMode>;
export const DEFAULT_AI_TAG_MODE: AiTagMode = 'visible';

/** Whether a viewer sees the AI tag for a player. Humans never carry one. */
export function resolveAiTag(mode: AiTagMode, isBot: boolean, viewerIsAdmin: boolean): boolean {
  if (!isBot) return false;
  if (mode === 'visible') return true;
  if (mode === 'admin') return viewerIsAdmin;
  return false;
}

const Lat = z.number().min(-90).max(90);
const Lon = z.number().min(-180).max(180);

export const GuessSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('pin'), lat: Lat, lon: Lon }),
  z.object({ kind: z.literal('country'), country: z.string().regex(/^[A-Z]{2}$/) }),
  z.object({ kind: z.literal('choice'), index: z.number().int().min(0).max(15) }),
  z.object({ kind: z.literal('side'), side: z.enum(['a', 'b']) }),
]);
export type GuessMessage = z.infer<typeof GuessSchema>;

export const MinigameId = z.enum(['classic', 'country', 'orbit']);
export type MinigameId = z.infer<typeof MinigameId>;

const LatLonPair = z.tuple([Lat, Lon]);

const InputKindSchema = z.enum(['pin', 'choice', 'country', 'side']);
const PublicBase = { minigameId: MinigameId, inputKind: InputKindSchema, durationMs: z.number().int().positive(), prompt: z.string().max(200) };

/** What a player sees before the reveal, tagged on `kind`. No answer, ids, names, element sets, times or source URLs. */
export const PublicClueSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('image'), ...PublicBase, mediaKey: z.string().regex(/^[0-9a-f]{32}$/) }).strict(),
  z
    .object({
      kind: z.literal('track'),
      ...PublicBase,
      /** The recent ground track, oldest first; the satellite stopped at the last point. */
      points: z.array(LatLonPair).min(2).max(200),
      /** How many minutes after the last point to place it. */
      aheadMin: z.number().int().min(1).max(60),
    })
    .strict(),
]);
export type PublicClueMessage = z.infer<typeof PublicClueSchema>;

export const PlayerPublicSchema = z
  .object({
    id: z.string(),
    name: z.string().min(1).max(32),
    /** True when this viewer should see the "AI" tag (already resolved against `bots.aiTag`). */
    aiTag: z.boolean(),
  })
  .strict();
export type PlayerPublic = z.infer<typeof PlayerPublicSchema>;

// ---- client -> server -------------------------------------------------------------------------------------------

export const ClientMessageSchema = z.discriminatedUnion('t', [
  z
    .object({
      t: z.literal('hello'),
      name: z.string().min(1).max(32),
      /** Bots say so here, with the shared bot key; everything else is a human. */
      role: z.enum(['human', 'bot']).default('human'),
      botKey: z.string().optional(),
      adminKey: z.string().optional(),
    })
    .strict(),
  z
    .object({
      t: z.literal('start_match'),
      minigame: MinigameId.default('classic'),
      rounds: z.number().int().min(1).max(10).default(5),
      /** A match as a playlist: every round names its own minigame. Replaces `minigame` and `rounds` when given. */
      playlist: z.array(MinigameId).min(1).max(10).optional(),
      /** Replays a match exactly; the server may refuse it outside dev. */
      seed: z.string().max(64).optional(),
      /** Bot opponents the server fills the match with. */
      bots: z.number().int().min(0).max(7).default(0),
    })
    .strict(),
  z
    .object({
      t: z.literal('join_match'),
      matchId: z.string(),
    })
    .strict(),
  z.object({ t: z.literal('guess'), round: z.number().int().min(1), guess: GuessSchema }).strict(),
  z.object({ t: z.literal('ready') }).strict(),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

// ---- server -> client -------------------------------------------------------------------------------------------

const Credit = { licence: z.string(), attribution: z.string() };

/** The truth, sent only at the reveal. Tagged on `kind`; not every answer has coordinates. */
export const AnswerSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('place'),
      lat: Lat,
      lon: Lon,
      country: z.string().regex(/^[A-Z]{2}$/).optional(),
      countryName: z.string().optional(),
      /** What the thing is called, such as a satellite's name. */
      label: z.string().max(80).optional(),
      /** Where a moving answer went, from the last clue point on. */
      path: z.array(LatLonPair).max(400).optional(),
      ...Credit,
    })
    .strict(),
  z.object({ kind: z.literal('country'), country: z.string().regex(/^[A-Z]{2}$/), countryName: z.string(), ...Credit }).strict(),
  z.object({ kind: z.literal('choice'), index: z.number().int().min(0), ...Credit }).strict(),
  z.object({ kind: z.literal('side'), side: z.enum(['a', 'b']), ...Credit }).strict(),
]);

/** Element sets for the home screen: satellites that are not in any Orbit Drop pool. */
export const OrbitsResponseSchema = z
  .object({
    satellites: z.array(
      z
        .object({
          id: z.string(),
          name: z.string().max(60),
          line1: z.string().regex(/^1 /).length(69),
          line2: z.string().regex(/^2 /).length(69),
        })
        .strict(),
    ),
  })
  .strict();
export type OrbitsResponse = z.infer<typeof OrbitsResponseSchema>;

export const RoundResultRowSchema = z
  .object({
    playerId: z.string(),
    guess: GuessSchema.nullable(),
    score: z.number().int().min(0).max(5000),
    total: z.number().int().min(0),
    distanceKm: z.number().min(0).nullable(),
  })
  .strict();

export const ServerMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('welcome'), playerId: z.string(), aiTag: AiTagMode }).strict(),
  z
    .object({
      t: z.literal('match_started'),
      matchId: z.string(),
      playlist: z.array(MinigameId).min(1),
      rounds: z.number().int(),
      players: z.array(PlayerPublicSchema),
    })
    .strict(),
  z
    .object({
      t: z.literal('round_start'),
      matchId: z.string(),
      round: z.number().int().min(1),
      total: z.number().int().min(1),
      clue: PublicClueSchema,
    })
    .strict(),
  /** Only ever sent to authenticated bot sessions. */
  z
    .object({
      t: z.literal('bot_hint'),
      round: z.number().int().min(1),
      truth: z.object({ lat: Lat, lon: Lon, country: z.string(), difficulty: z.number(), headingDeg: z.number().optional() }).strict(),
    })
    .strict(),
  z.object({ t: z.literal('guess_locked'), round: z.number().int().min(1), playerId: z.string() }).strict(),
  z
    .object({
      t: z.literal('round_result'),
      matchId: z.string(),
      round: z.number().int().min(1),
      answer: AnswerSchema,
      players: z.array(PlayerPublicSchema),
      results: z.array(RoundResultRowSchema),
    })
    .strict(),
  z
    .object({
      t: z.literal('match_end'),
      matchId: z.string(),
      standings: z.array(PlayerPublicSchema.extend({ total: z.number().int().min(0) }).strict()),
    })
    .strict(),
  z.object({ t: z.literal('error'), code: z.string(), message: z.string() }).strict(),
]);
export type ServerMessage = z.infer<typeof ServerMessageSchema>;

export function parseClientMessage(raw: string | unknown): { ok: true; message: ClientMessage } | { ok: false; error: string } {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'not JSON' };
    }
  }
  const r = ClientMessageSchema.safeParse(value);
  return r.success ? { ok: true, message: r.data } : { ok: false, error: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}

export function parseServerMessage(raw: string | unknown): { ok: true; message: ServerMessage } | { ok: false; error: string } {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'not JSON' };
    }
  }
  const r = ServerMessageSchema.safeParse(value);
  return r.success ? { ok: true, message: r.data } : { ok: false, error: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
