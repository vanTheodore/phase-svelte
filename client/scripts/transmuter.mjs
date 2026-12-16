#!/usr/bin/env node
// Mapping + existing AST inventory: a triage aid, not a semantic port checker.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mapPath = path.join(root, 'client-svelte/transmutation-map.json');
const inventory = path.join(root, 'client/scripts/transmutation-inventory.mjs');
function git(...args) { return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim(); }
function commit(ref) { return git('rev-parse', '--verify', `${ref}^{commit}`); }
function changed(base, target) {
  // --no-renames reports both old and new paths, including deletions.
  return new Set(git('diff', '--name-only', '-z', '--no-renames', base, target, '--').split('\0').filter(Boolean));
}

export function report(targetRef = 'origin/main') {
  const target = commit(targetRef);
  const { entries, version } = JSON.parse(readFileSync(mapPath, 'utf8'));
  if (version !== 1 || !Array.isArray(entries)) throw new Error('Unsupported transmutation manifest');
  const { modules } = JSON.parse(execFileSync(process.execPath, [inventory, '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
  const byPath = new Map(modules.map(module => [`client/${module.file}`, module]));
  const seen = new Set();
  const changes = new Map();
  const mapped = entries.map(entry => {
    if (seen.has(entry.react)) throw new Error(`Duplicate mapping: ${entry.react}`);
    seen.add(entry.react);
    if (!['partial', 'ported', 'blocked'].includes(entry.status) || !Array.isArray(entry.shared) || !Array.isArray(entry.tests)) throw new Error(`Invalid entry: ${entry.react}`);
    for (const file of [entry.react, entry.svelte, ...entry.shared, ...entry.tests]) {
      if (typeof file !== 'string' || path.isAbsolute(file) || file.split('/').includes('..') || !existsSync(path.join(root, file))) throw new Error(`Missing or invalid path: ${file}`);
    }
    const ast = byPath.get(entry.react);
    if (!ast) throw new Error(`React source absent from AST inventory: ${entry.react}`);
    const base = commit(entry.upstream);
    if (!changes.has(base)) changes.set(base, changed(base, target));
    const tracked = [entry.react, ...entry.shared, ...ast.imports.map(file => `client/${file}`)];
    const pending = [...new Set(tracked.filter(file => changes.get(base).has(file)))].sort();
    const linear = spawnSync('git', ['merge-base', '--is-ancestor', base, target], { cwd: root }).status === 0;
    return { ...entry, astImports: ast.imports.map(file => `client/${file}`), pending, linear };
  });
  const unmapped = modules.map(module => `client/${module.file}`).filter(file => /^client\/src\/(components|pages)\/.*\.tsx$/.test(file) && !/\/(__tests__|test-utils)\/|\.(test|stories)\.tsx$/.test(file) && !seen.has(file));
  return { target, mapped, unmapped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const at = args.indexOf('--target');
    if (at !== -1 && !args[at + 1]) throw new Error('--target requires a Git commit or ref');
    const result = report(at === -1 ? undefined : args[at + 1]);
    if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`Target ${result.target}; ${result.mapped.length} mapped, ${result.unmapped.length} unmapped React component/page files (current AST inventory).`);
      for (const entry of result.mapped) console.log(`${entry.status.padEnd(7)} ${entry.react} -> ${entry.svelte} | ${entry.pending.length} changed dependencies${entry.linear ? '' : ' | non-linear history: review required'}`);
      console.log('Use --json for unmapped files, AST imports, tests, and pending paths. No semantic parity is inferred.');
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
