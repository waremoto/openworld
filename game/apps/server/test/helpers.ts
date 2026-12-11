import WebSocket from 'ws';
import { parseServerMessage } from '@openworld/proto';
import type { ClientMessage, ServerMessage } from '@openworld/proto';

/** A tiny protocol client for tests: records every raw frame and resolves waits by message type, in order. */
export class TestClient {
  readonly raw: string[] = [];
  readonly messages: ServerMessage[] = [];
  private readonly consumed = new Map<string, number>();
  private waiters: { t: string; resolve: () => void }[] = [];

  private constructor(private readonly ws: WebSocket) {
    ws.on('message', (data) => {
      const text = data.toString();
      this.raw.push(text);
      const parsed = parseServerMessage(text);
      if (!parsed.ok) throw new Error(`server sent an invalid message: ${parsed.error}: ${text}`);
      this.messages.push(parsed.message);
      for (const w of [...this.waiters]) {
        if (w.t === parsed.message.t) {
          this.waiters.splice(this.waiters.indexOf(w), 1);
          w.resolve();
        }
      }
    });
  }

  static async connect(wsUrl: string): Promise<TestClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });
    return new TestClient(ws);
  }

  send(message: ClientMessage | Record<string, unknown>): void {
    this.ws.send(JSON.stringify(message));
  }

  private take<T extends ServerMessage['t']>(t: T): Extract<ServerMessage, { t: T }> | undefined {
    const from = this.consumed.get(t) ?? 0;
    const index = this.messages.findIndex((m, i) => m.t === t && i >= from);
    if (index < 0) return undefined;
    this.consumed.set(t, index + 1);
    return this.messages[index] as Extract<ServerMessage, { t: T }>;
  }

  /** The next message of this type that has not been consumed yet. */
  async next<T extends ServerMessage['t']>(t: T, timeoutMs = 5000): Promise<Extract<ServerMessage, { t: T }>> {
    const now = this.take(t);
    if (now) return now;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timed out waiting for ${t}`)), timeoutMs);
      this.waiters.push({
        t,
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
      });
    });
    return this.take(t)!;
  }

  close(): void {
    this.ws.close();
  }
}
