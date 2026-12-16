import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { report } from './transmuter.mjs';

test('maps reviewed components and exposes unmapped candidates and shared dependencies', () => {
  const result = report('b18faccb29ba9b68b06b830ef9fe377182a1cd34');
  assert.ok(result.mapped.some(entry => entry.react === 'client/src/pages/GamePage.tsx'));
  assert.ok(result.unmapped.length > 0);
  assert.ok(result.mapped.length >= 4);
  const toast = result.mapped.find(entry => entry.react.endsWith('/AppToast.tsx'));
  assert.equal(toast.status, 'partial');
  assert.ok(toast.shared.includes('client/src/stores/appToastStoreCore.ts'));
  assert.deepEqual(toast.pending, []);
  assert.ok(toast.astImports.length > 0);
  assert.equal(toast.linear, true);
});

test('reports changed mapped source or dependency against a later commit', () => {
  const result = report('HEAD');
  const shell = result.mapped.find(entry => entry.react.endsWith('/AppShell.tsx'));
  // The i18n core was introduced after the recorded upstream base in this branch.
  assert.ok(shell.pending.includes('client/src/i18n/core.ts'));
});

test('invalid revision fails rather than silently reporting no changes', () => {
  assert.throws(() => execFileSync(process.execPath, ['client/scripts/transmuter.mjs', '--target', 'not-a-real-phase-ref'], { stdio: 'pipe' }));
});

test('parses add, deletion, and rename paths without discarding either side', async () => {
  const { parseChanges } = await import('./transmuter.mjs');
  assert.deepEqual(parseChanges('A\0new.tsx\0D\0old.tsx\0R094\0before.tsx\0after.tsx\0'), [
    { status: 'A', from: 'new.tsx' }, { status: 'D', from: 'old.tsx' }, { status: 'R094', from: 'before.tsx', to: 'after.tsx' },
  ]);
});

test('traverses cycles without duplicating or returning the starting module', async () => {
  const { dependencyClosure } = await import('./transmuter.mjs');
  const graph = new Map([['a', { imports: ['b'] }], ['b', { imports: ['a', 'c'] }], ['c', { imports: ['b'] }]]);
  assert.deepEqual(dependencyClosure('a', graph), ['b', 'c']);
});

test('distinguishes stages and totals the target inventory by subsystem', () => {
  const result = report('b18faccb29ba9b68b06b830ef9fe377182a1cd34');
  assert.equal(result.mapped[0].stage, 'translation');
  assert.ok(result.progress.chrome.total > 0);
  assert.equal(result.progress.chrome.certified, 0);
  assert.ok(result.mapped[0].transitiveImports.length >= result.mapped[0].astImports.length);
});
