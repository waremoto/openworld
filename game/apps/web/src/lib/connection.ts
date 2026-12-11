import { parseServerMessage } from '@openworld/proto';
import type { ClientMessage, ServerMessage } from '@openworld/proto';

export interface Connection {
  send(message: ClientMessage): void;
  close(): void;
}

export type Connector = (onMessage: (message: ServerMessage) => void, onClose: () => void) => Promise<Connection>;

/** The stand-in server's WebSocket on the page's own origin (Vite proxies `/ws` in dev). */
export function defaultWsUrl(loc: Pick<Location, 'protocol' | 'host'> = window.location): string {
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/ws`;
}

export const connectWebSocket: Connector = (onMessage, onClose) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(defaultWsUrl());
    ws.onopen = () =>
      resolve({
        send: (m) => ws.send(JSON.stringify(m)),
        close: () => ws.close(),
      });
    ws.onerror = () => reject(new Error('could not reach the server'));
    ws.onclose = onClose;
    ws.onmessage = (event) => {
      const parsed = parseServerMessage(String(event.data));
      if (parsed.ok) onMessage(parsed.message);
      else console.warn('ignored an invalid server message:', parsed.error);
    };
  });
