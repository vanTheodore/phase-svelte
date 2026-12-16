#!/usr/bin/env node
// A deterministic migration index, not an automated semantic port or certification.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mapPath = path.join(root, 'client-svelte/transmutation-map.json');
const inventory = path.join(root, 'client/scripts/transmutation-inventory.mjs');
function git(...args) { return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); }
function commit(ref) { return git('rev-parse', '--verify', `${ref}^{commit}`).trim(); }
const candidate = file => /^client\/src\/(components|pages)\/.*\.tsx$/.test(file) && !/\/(__tests__|test-utils)\/|\.(test|stories)\.tsx$/.test(file);
const subsystem = file => file.startsWith('client/src/pages/') ? 'pages' : file.split('/')[3] ?? 'other';

/** Git -z has a separate token for status and each pathname, including renames. */
export function parseChanges(raw) {
  const parts = raw.split('\0');
  const events = [];
  for (let i = 0; i < parts.length && parts[i];) {
    const status = parts[i++];
    const from = parts[i++];
    if (status[0] === 'R' || status[0] === 'C') events.push({ status, from, to: parts[i++] });
    else events.push({ status, from });
  }
  return events;
}

/** Runtime-only transitive closure. Dynamic imports are present in the AST inventory. */
export function dependencyClosure(start, graph) {
  const visited = new Set();
  const todo = [...(graph.get(start)?.imports ?? [])];
  while (todo.length) {
    const next = todo.pop();
    if (visited.has(next) || next === start) continue;
    visited.add(next);
    todo.push(...(graph.get(next)?.imports ?? []));
  }
  return [...visited].sort();
}
function safePath(file) { return typeof file === 'string' && !path.isAbsolute(file) && !file.split('/').includes('..'); }

export function report(targetRef = 'origin/main') {
  const target = commit(targetRef);
  const { entries, version } = JSON.parse(readFileSync(mapPath, 'utf8'));
  if (version !== 2 || !Array.isArray(entries)) throw new Error('Unsupported transmutation manifest');
  const { modules } = JSON.parse(execFileSync(process.execPath, [inventory, '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
  const graph = new Map(modules.map(m => [`client/${m.file}`, { ...m, imports: m.imports.map(file => `client/${file}`) }]));
  const targetFiles = git('ls-tree', '-r', '--name-only', '-z', target, '--', 'client/src/components', 'client/src/pages').split('\0').filter(candidate);
  const targetSet = new Set(targetFiles);
  const seen = new Set();
  const changes = new Map();
  const mapped = entries.map(entry => {
    if (seen.has(entry.react)) throw new Error(`Duplicate mapping: ${entry.react}`);
    seen.add(entry.react);
    if (!['partial', 'ported', 'blocked'].includes(entry.status) || !['translation', 'integration', 'certified'].includes(entry.stage) || !Array.isArray(entry.shared) || !Array.isArray(entry.tests)) throw new Error(`Invalid entry: ${entry.react}`);
    for (const file of [entry.react, entry.svelte, ...entry.shared, ...entry.tests]) if (!safePath(file)) throw new Error(`Invalid path: ${file}`);
    const missingLocal = [entry.react, entry.svelte, ...entry.shared, ...entry.tests].filter(file => !existsSync(path.join(root, file)));
    const ast = graph.get(entry.react);
    const base = commit(entry.upstream);
    if (!changes.has(base)) changes.set(base, parseChanges(git('diff', '--name-status', '-z', '--find-renames=50%', base, target, '--')));
    const direct = ast?.imports ?? [];
    const transitive = dependencyClosure(entry.react, graph);
    const tracked = new Set([entry.react, ...entry.shared, ...transitive]);
    const relevant = changes.get(base).filter(event => tracked.has(event.from) || (event.to && tracked.has(event.to)));
    const pending = [...new Set(relevant.flatMap(event => [event.from, event.to].filter(file => file && tracked.has(file))))].sort();
    const renamedTo = changes.get(base).find(event => event.from === entry.react && event.status.startsWith('R'))?.to ?? null;
    const linear = spawnSync('git', ['merge-base', '--is-ancestor', base, target], { cwd: root }).status === 0;
    return { ...entry, subsystem: subsystem(entry.react), astImports: direct, transitiveImports: transitive, pending, changes: relevant, renamedTo, targetMissing: !targetSet.has(entry.react), missingLocal, linear, stale: pending.length > 0 || missingLocal.length > 0 || !ast || !targetSet.has(entry.react) || !linear };
  });
  const mappedTargets = new Set(mapped.flatMap(entry => [entry.react, entry.renamedTo].filter(Boolean)));
  const unmapped = targetFiles.filter(file => !mappedTargets.has(file)).sort();
  const progress = {};
  for (const file of targetFiles) {
    const group = subsystem(file);
    progress[group] ??= { total: 0, unmapped: 0, translation: 0, integration: 0, certified: 0, stale: 0 };
    progress[group].total++;
    const match = mapped.find(entry => entry.react === file || entry.renamedTo === file);
    if (!match) progress[group].unmapped++;
    else { progress[group][match.stage]++; if (match.stale) progress[group].stale++; }
  }
  const upstreamChanges = [...changes].flatMap(([base, events]) => events.filter(event => candidate(event.from) || (event.to && candidate(event.to))).map(event => ({ base, ...event })));
  return { target, mapped, unmapped, progress, upstreamChanges };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.includes('--interactions')) {
      const { atlas } = await import('./interaction-atlas.mjs');
      const result = atlas();
      if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
      else console.log(`Interaction Atlas: ${result.items.length} protocol entries; ${result.unknown.length} unknown, ${result.removed.length} removed, ${result.changed.length} changed, ${result.invalid.length} invalid. ${result.limitations}`);
      if (args.includes('--check') && (result.unknown.length || result.removed.length || result.changed.length || result.invalid.length)) process.exitCode = 1;
    } else {
    const at = args.indexOf('--target');
    if (at !== -1 && !args[at + 1]) throw new Error('--target requires a Git commit or ref');
    const result = report(at === -1 ? undefined : args[at + 1]);
    if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`Target ${result.target}; ${result.mapped.length} mappings, ${result.unmapped.length} unmapped candidate files.`);
      for (const [name, p] of Object.entries(result.progress).sort()) console.log(`${name}: ${p.total} total, ${p.translation} translation, ${p.integration} integration, ${p.certified} certified, ${p.unmapped} unmapped, ${p.stale} stale`);
      for (const entry of result.mapped) console.log(`${entry.stage.padEnd(11)} ${entry.react} -> ${entry.svelte} | ${entry.pending.length} changed paths${entry.stale ? ' | REVIEW' : ''}`);
      console.log('Use --json for target changes (including renames), transitive imports, tests, and stale reasons. Static reachability is not semantic parity.');
    }
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
