import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectivityStore } from '../../../../client/src/stores/connectivityStoreCore';
import { fetchRemoteDeck } from './remoteImport';

vi.mock('./importDeck', () => ({ MAX_IMPORT_BYTES: 1024 * 1024 }));
const signal = () => new AbortController().signal;
beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://app.example' } });
  connectivityStore.setState({ forcedOffline: false, browserOnline: true });
});
afterEach(() => vi.unstubAllGlobals());
describe('explicit URL import service', () => {
  it('sends only supported normalized URLs to the explicit service', async () => {
    const fetch = vi.fn(async () => new Response('4 Forest'));
    vi.stubGlobal('fetch', fetch);
    expect(await fetchRemoteDeck('<moxfield.com/decks/abc>.', 'https://trusted.example/base', signal())).toBe('4 Forest');
    const [url, options] = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.href).toBe('https://trusted.example/base/import-deck?url=https%3A%2F%2Fmoxfield.com%2Fdecks%2Fabc');
    expect(options).toMatchObject({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
  });
  it('rejects unsupported URLs, unsafe services and offline without fetching', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    for (const [url, service] of [['https://evil.example/decks/1', '/proxy'], ['http://moxfield.com/decks/1', '/proxy'], ['moxfield.com/decks/1', ''], ['moxfield.com/decks/1', 'http://other.example'], ['moxfield.com/decks/1', 'https://u:p@other.example']]) {
      await expect(fetchRemoteDeck(url, service, signal())).rejects.toThrow();
    }
    connectivityStore.setState({ forcedOffline: true });
    await expect(fetchRemoteDeck('moxfield.com/decks/1', '/proxy', signal())).rejects.toThrow('offline');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('limits streamed responses even without a length header', async () => {
    const body = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(1024 * 1024)); c.enqueue(new Uint8Array(1)); c.close(); } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body)));
    await expect(fetchRemoteDeck('archidekt.com/decks/123', '/proxy', signal())).rejects.toThrow('1 MiB');
  });
  it('surfaces HTTP errors without trusting an unbounded error body', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('private', { status: 503 })));
    await expect(fetchRemoteDeck('moxfield.com/decks/1', '/proxy', signal())).rejects.toThrow('503');
  });
});
