import { getEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
import { MAX_IMPORT_BYTES } from './importDeck';

/** No service is selected implicitly: the user chooses where the URL is sent. */
export async function fetchRemoteDeck(input: string, service: string, signal: AbortSignal): Promise<string> {
  const trimmed = input.trim().replace(/[)\].,!?:;]+$/u, '').replace(/^<(.+)>$/, '$1').replace(/[)\].,!?:;]+$/u, '');
  const deck = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  const parts = deck.pathname.split('/').filter(Boolean);
  if (deck.protocol !== 'https:' || deck.username || deck.password || deck.port || parts[0] !== 'decks' || !parts[1] ||
    !(/^(www\.)?moxfield\.com$/.test(deck.hostname) || (/^(www\.)?archidekt\.com$/.test(deck.hostname) && /^\d+$/.test(parts[1])))) {
    throw new Error('Enter a supported HTTPS Moxfield or Archidekt deck URL.');
  }
  if (getEffectiveOffline()) throw new Error('URL import is unavailable while offline.');
  let endpoint: URL;
  try { endpoint = new URL(service.trim(), window.location.origin); }
  catch { throw new Error('Enter a valid import service URL.'); }
  if (!service.trim() || endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
    (endpoint.protocol !== 'https:' && endpoint.origin !== window.location.origin)) {
    throw new Error('Use an HTTPS import service or a same-origin path, without credentials, query or fragment.');
  }
  endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, '')}/import-deck`;
  endpoint.searchParams.set('url', deck.href);
  const response = await fetch(endpoint, { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Import service failed (${response.status}).`);
  const size = Number(response.headers.get('content-length'));
  if (size > MAX_IMPORT_BYTES) { await response.body?.cancel(); throw new Error('Deck list exceeds the 1 MiB import limit.'); }
  if (!response.body) throw new Error('Import service returned an empty response.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0, result = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_IMPORT_BYTES) { await reader.cancel(); throw new Error('Deck list exceeds the 1 MiB import limit.'); }
      result += decoder.decode(value, { stream: true });
    }
    return result + decoder.decode();
  } finally { reader.releaseLock(); }
}
