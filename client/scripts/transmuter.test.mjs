import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { report } from './transmuter.mjs';

test('maps reviewed components and exposes unmapped candidates and shared dependencies', () => {
  const result = report('b18faccb29ba9b68b06b830ef9fe377182a1cd34');
  assert.ok(result.unmapped.includes('client/src/pages/GamePage.tsx'));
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
