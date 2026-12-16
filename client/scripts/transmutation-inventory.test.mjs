import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(new URL('./transmutation-inventory.mjs', import.meta.url));
const { modules } = JSON.parse(execFileSync(process.execPath, [script, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
const byFile = new Map(modules.map((module) => [module.file, module]));

test('inventory is sorted and does not duplicate files', () => {
  const files = modules.map((module) => module.file);
  assert.deepEqual(files, [...files].sort());
  assert.equal(byFile.size, files.length);
});

test('identifies the store React boundary and pure event normalizer candidate', () => {
  const store = byFile.get('src/stores/gameStore.ts');
  assert.ok(store.flags.includes('react-reachable'));
  assert.ok(store.flags.includes('zustand-direct'));
  assert.ok(store.imports.includes('src/i18n/index.ts'));
  assert.ok(store.typeImports.includes('src/adapter/types.ts'));
  assert.ok(byFile.get('src/animation/eventNormalizer.ts').flags.includes('no-detected-boundary'));
});

test('reports existing CSS as an asset rather than an unresolved module', () => {
  assert.ok(!byFile.get('src/main.tsx').unresolved.includes('./index.css'));
});
