import { describe, expect, it } from 'vitest';

import { buildWebSocketUrl } from './PromisedWebSockets';

describe('buildWebSocketUrl', () => {
  const httpsLocation = {
    protocol: 'https:',
    host: 'chat.amarantosy.com',
  };

  it('rewrites official Telegram Web DCs to same-origin proxy path when configured', () => {
    expect(
      buildWebSocketUrl('zws1.web.telegram.org', 443, false, false, '/tg-ws', httpsLocation),
    ).toBe('wss://chat.amarantosy.com/tg-ws/zws1/apiws');

    expect(
      buildWebSocketUrl('zws5-1.web.telegram.org', 443, false, true, '/tg-ws/', httpsLocation),
    ).toBe('wss://chat.amarantosy.com/tg-ws/zws5-1/apiws_premium');

    expect(
      buildWebSocketUrl('venus.web.telegram.org', 443, true, false, 'tg-ws', httpsLocation),
    ).toBe('wss://chat.amarantosy.com/tg-ws/venus/apiws_test');
  });

  it('uses ws:// when page protocol is http:', () => {
    expect(
      buildWebSocketUrl('zws2.web.telegram.org', 443, false, false, '/tg-ws', {
        protocol: 'http:',
        host: '127.0.0.1:8096',
      }),
    ).toBe('ws://127.0.0.1:8096/tg-ws/zws2/apiws');
  });

  it('falls back to direct wss/ws URL when proxyPath is empty or host is non-Telegram', () => {
    expect(
      buildWebSocketUrl('zws4.web.telegram.org', 443, false, false, '', httpsLocation),
    ).toBe('wss://zws4.web.telegram.org:443/apiws');

    expect(
      buildWebSocketUrl('evil.example.com', 443, false, false, '/tg-ws', httpsLocation),
    ).toBe('wss://evil.example.com:443/apiws');

    expect(
      buildWebSocketUrl('zws1.web.telegram.org', 80, false, false, '', httpsLocation),
    ).toBe('ws://zws1.web.telegram.org:80/apiws');
  });
});
