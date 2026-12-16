import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';
import { dataFileDefines, dataFilesManifest, localeArtShards, wasmEnvShim } from '../client/vite-shared';
import { protocolGenerationPlugin } from '../client/protocol-generation';

export default defineConfig(({ mode }) => {
  const manifest = dataFilesManifest();
  const families = localeArtShards(manifest);
  const define = dataFileDefines(mode, 'svelte-local', manifest, families);
  // This fork must not inherit Phase's production endpoints or credentials,
  // even when the checkout has a local .env or the shell has deployment vars.
  for (const filename of manifest) {
    const token = `__${filename.replace(/\.json$/, '').replace(/[.-]/g, '_').toUpperCase()}_URL__`;
    define[token] = JSON.stringify(`/${filename}`);
  }
  Object.assign(define, {
    __BUILD_HASH__: JSON.stringify('svelte-local'),
    __ENGINE_FINGERPRINT__: 'undefined',
    __ENGINE_WASM_URL__: 'undefined',
    __AUDIO_BASE_URL__: JSON.stringify(''),
    __GIT_REPO_URL__: JSON.stringify(''),
    __PREVIEW_SITE_URL__: JSON.stringify(''),
    __RELEASE_SITE_URL__: JSON.stringify(''),
    __OFFICIAL_MULTIPLAYER_SERVER_URL__: JSON.stringify(''),
    __DEFAULT_MULTIPLAYER_SERVER_URL__: JSON.stringify(''),
    __TURN_CREDENTIALS_URL__: JSON.stringify(''),
    __SUPABASE_URL__: JSON.stringify(''),
    __SUPABASE_ANON_KEY__: JSON.stringify(''),
    __TELEMETRY_URL__: JSON.stringify(''),
    __IS_RELEASE_BUILD__: 'false',
    __IS_PREVIEW_BUILD__: 'false',
    __CARD_DATA_URL__: JSON.stringify('/card-data.json'),
    __STATUS_URL__: JSON.stringify('/status.json'),
    __CARD_DATA_LOCALE_URL_TEMPLATE__: JSON.stringify('/card-data.{lng}.json'),
    __SCRYFALL_IMAGES_LOCALE_SHARD_URL_TEMPLATE__: JSON.stringify('/scryfall-images.v2.{lng}.shard-{prefix}.json'),
    __SCRYFALL_PRINTINGS_SHARD_URL_TEMPLATE__: JSON.stringify('/scryfall-printings-shard-{prefix}.json')
  });
  return {
    define,
    resolve: { alias: {
      '@wasm/engine': resolve('../client/src/wasm/engine_wasm'),
      '@wasm/draft': resolve('../client/src/wasm/draft_wasm')
    } },
    plugins: [protocolGenerationPlugin(), wasmEnvShim(), wasm(), tailwindcss(), sveltekit({ adapter: adapter({ fallback: '200.html' }), preprocess: vitePreprocess(), files: { assets: '../client/public' } })],
    worker: { plugins: () => [wasmEnvShim()] },
    server: { allowedHosts: ['.e2b.app'] },
    preview: { allowedHosts: ['.e2b.app'] }
  };
});
