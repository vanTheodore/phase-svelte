import type { Plugin } from 'vite';

type EmittedBundle = Record<string, { type: 'asset' } | { type: 'chunk'; modules: Record<string, { renderedLength: number }> }>;

/** Only modules contributing rendered code are evidence of a shipped dependency. */
export function forbiddenRenderedModules(bundle: EmittedBundle): string[] {
  const found = new Set<string>();
  for (const output of Object.values(bundle)) {
    if (output.type !== 'chunk') continue;
    for (const [id, module] of Object.entries(output.modules)) {
      if (!module.renderedLength) continue;
      const normalized = id.replaceAll('\\', '/').split('?')[0];
      if (/\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:react|react-dom|react-i18next|react-router|react-router-dom)(?:\/|$)/.test(normalized)
        || /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?zustand\/(?:esm\/)?react(?:\.m?js|\/|$)/.test(normalized)) {
        found.add(id);
      }
    }
  }
  return [...found].sort();
}

/** Install independently in browser and Worker graphs: Vite builds them apart. */
export function reactZeroGate(): Plugin {
  let ssr = false;
  return {
    name: 'phase-react-zero-gate',
    apply: 'build',
    configResolved(config) { ssr = Boolean(config.build.ssr); },
    generateBundle(_options, bundle) {
      if (ssr) return;
      const forbidden = forbiddenRenderedModules(bundle);
      if (forbidden.length) this.error(`React Zero: emitted React runtime modules:\n${forbidden.join('\n')}`);
    },
  };
}
