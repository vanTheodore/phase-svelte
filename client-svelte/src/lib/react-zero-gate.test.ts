import { describe, expect, it } from 'vitest';
import { forbiddenRenderedModules } from '../../react-zero-gate';

function bundle(modules: Record<string, number>) {
  return { 'dynamic.js': { type: 'chunk' as const, modules: Object.fromEntries(Object.entries(modules).map(([id, renderedLength]) => [id, { renderedLength }])) } };
}

describe('React Zero emitted-module gate', () => {
  it('rejects direct and pnpm React, DOM and Zustand adapters in any chunk', () => {
    const ids = ['/app/node_modules/react/index.js', '/app/node_modules/.pnpm/react-dom@19/node_modules/react-dom/client.js', '/app/node_modules/zustand/esm/react.mjs', 'C:\\app\\node_modules\\zustand\\react.js'];
    expect(forbiddenRenderedModules(bundle(Object.fromEntries(ids.map(id => [id, 1]))))).toEqual([...ids].sort());
  });
  it('does not flag vanilla Zustand, user module names, or tree-shaken modules', () => {
    expect(forbiddenRenderedModules(bundle({ '/app/node_modules/zustand/esm/vanilla.mjs': 400, '/app/client/react.ts': 100, '/app/node_modules/react/index.js': 0 }))).toEqual([]);
  });
});
