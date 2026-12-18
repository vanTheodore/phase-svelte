import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Vite builds the main thread and each Worker as separate graphs. wasm-bindgen's
 * import.meta.url fallback therefore causes each graph to emit the same binary.
 * Rewrite only that generated fallback, and emit one content-addressed asset in
 * the browser build. Both the Worker and the main-thread fallback use that URL.
 * Dev retains Vite's ordinary source-relative URL. An explicit external URL uses
 * the upstream __ENGINE_WASM_URL__ mechanism and emits no local copy.
 */
export function engineWasmAsset(externalUrl?: string): { main: Plugin; worker: () => Plugin } {
  const gluePath = resolve('../client/src/wasm/engine_wasm.js');
  const wasmPath = resolve('../client/src/wasm/engine_wasm_bg.wasm');
  let bytes: Buffer | undefined;
  let filename: string | undefined;
  function asset() {
    if (!bytes) {
      bytes = readFileSync(wasmPath);
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
      filename = `_app/immutable/assets/engine-${hash}.wasm`;
    }
    return { bytes, filename: filename! };
  }
  function transformOnly(name: string): Plugin {
    return {
      name,
      apply: 'build',
      enforce: 'pre',
      transform(code, id) {
        if (externalUrl || id.split('?')[0] !== gluePath) return;
        const original = "new URL('engine_wasm_bg.wasm', import.meta.url)";
        if (!code.includes(original)) this.error('Unexpected engine wasm-bindgen glue: fallback URL not found');
        // Both emitted JS graphs live one directory below immutable/assets:
        // chunks/ for main-thread fallback and workers/ for the Worker. Using
        // their own module URL also works for a non-root base or asset origin.
        // globalThis.URL avoids Vite treating this already-emitted path as a
        // second asset import in the independently built Worker graph.
        const url = `../assets/${asset().filename.split('/').pop()}`;
        return { code: code.replace(original, `new globalThis.URL(${JSON.stringify(url)}, import.meta.url)`), map: null };
      },
    };
  }
  let isServer = false;
  const main: Plugin = {
    ...transformOnly('phase-engine-wasm-asset'),
    configResolved(config) { isServer = Boolean(config.build.ssr); },
    buildStart() {
      if (!isServer && !externalUrl) {
        const { bytes: source, filename: fileName } = asset();
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
  return { main, worker: () => transformOnly('phase-engine-wasm-worker-url') };
}
