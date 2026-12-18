#!/usr/bin/env node
// Candidate inventory, not a substitute for reviewing module semantics.
// Run from any directory after `pnpm install --frozen-lockfile` in client/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(client, 'src');
const configPath = path.join(client, 'tsconfig.app.json');
const config = ts.readConfigFile(configPath, ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
const options = ts.parseJsonConfigFileContent(config.config, ts.sys, client).options;
const host = ts.sys;
const cache = ts.createModuleResolutionCache(client, (name) => name, options);
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(?:ts|tsx|js|jsx)$/.test(entry.name)) files.push(full);
  }
}
walk(src);
files.sort();
const nodes = new Map(files.map((file) => [file, { file, runtime: new Set(), typeOnly: new Set(), external: new Set(), unresolved: new Set() }]));
function relative(file) { return path.relative(client, file).split(path.sep).join('/'); }
function record(node, specifier, typeOnly) {
  const name = specifier.text;
  const resolved = ts.resolveModuleName(name, node.file, options, host, cache).resolvedModule;
  if (resolved && nodes.has(path.normalize(resolved.resolvedFileName))) {
    (typeOnly ? node.typeOnly : node.runtime).add(path.normalize(resolved.resolvedFileName));
  } else if (name.startsWith('.') || name.startsWith('@wasm/')) {
    // TypeScript does not resolve CSS as modules here, but Vite handles it.
    const existingAsset = name.startsWith('.') && fs.existsSync(path.resolve(path.dirname(node.file), name));
    if (!resolved && !existingAsset) node.unresolved.add(name);
  } else {
    // Track package roots and subpaths verbatim, including type-only imports.
    node.external.add(name);
  }
}
for (const node of nodes.values()) {
  const text = fs.readFileSync(node.file, 'utf8');
  const kind = node.file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(node.file, text, ts.ScriptTarget.Latest, true, kind);
  function visit(n) {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const clause = n.importClause;
      const named = clause?.namedBindings;
      const onlyNamedTypes = !clause?.name && named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly);
      record(node, n.moduleSpecifier, Boolean(clause?.isTypeOnly || onlyNamedTypes));
    } else if (ts.isExportDeclaration(n) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
      const named = n.exportClause;
      const onlyNamedTypes = named && ts.isNamedExports(named) && named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly);
      record(node, n.moduleSpecifier, Boolean(n.isTypeOnly || onlyNamedTypes));
    } else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference) && n.moduleReference.expression && ts.isStringLiteral(n.moduleReference.expression)) {
      record(node, n.moduleReference.expression, n.isTypeOnly);
    } else if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments.length === 1 && ts.isStringLiteral(n.arguments[0])) {
      record(node, n.arguments[0], false);
    }
    ts.forEachChild(n, visit);
  }
  visit(source);
}
// Conservative fixed point: cycles and dynamic imports are included. External
// type-only imports can overstate React coupling; that is safer for triage.
const reactPackage = /^(?:(?:react|react-dom|react-router|react-i18next|@testing-library\/react|@storybook\/react(?:-vite)?)(?:\/|$)|zustand(?:\/react)?$)/;
const replacementPackage = /^(framer-motion|motion)(?:\/|$)/;
const react = new Set([...nodes.values()].filter((n) => [...n.external].some((s) => reactPackage.test(s))).map((n) => n.file));
const replacement = new Set([...nodes.values()].filter((n) => [...n.external].some((s) => replacementPackage.test(s))).map((n) => n.file));
function propagate(set) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes.values()) if (!set.has(n.file) && [...n.runtime].some((dep) => set.has(dep))) { set.add(n.file); changed = true; }
  }
}
propagate(react);
propagate(replacement);
const rows = [...nodes.values()].map((n) => {
  const file = relative(n.file);
  const flags = [];
  if (/\/generated\/|\.generated\./.test(file)) flags.push('generated-candidate');
  if (/\/(?:native|tauri|p2p|multiplayer|draft|replay|cloudSync|visualPacks)[^/]*\//i.test(file) || /\/(?:native|tauri|p2p|multiplayer|draft|replay)[^/]*\.[^.]+$/i.test(file)) flags.push('platform-or-feature-candidate');
  if (react.has(n.file)) flags.push('react-reachable');
  if (replacement.has(n.file)) flags.push('motion-reachable');
  if ([...n.external].some((s) => /^zustand(?:\/|$)/.test(s))) flags.push('zustand-direct');
  if (/\/(?:__tests__|test-utils)\/|\.(?:test|stories)\.[^.]+$/.test(file)) flags.push('test-or-story');
  if (flags.length === 0) flags.push('no-detected-boundary');
  return { file, flags, imports: [...n.runtime].map(relative).sort(), typeImports: [...n.typeOnly].map(relative).sort(), external: [...n.external].sort(), unresolved: [...n.unresolved].sort() };
});
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ reference: 'client/src', modules: rows }, null, 2));
} else {
  const groups = ['adapter', 'game', 'services', 'stores', 'viewmodel', 'animation', 'hooks', 'components', 'pages'];
  console.log('Static candidate inventory (runtime reachability; not a semantic classification)');
  for (const group of groups) {
    const selected = rows.filter((r) => r.file.startsWith(`src/${group}/`));
    const count = (flag) => selected.filter((r) => r.flags.includes(flag)).length;
    console.log(`${group}: ${selected.length} modules; React-reachable=${count('react-reachable')}, motion-reachable=${count('motion-reachable')}, generated=${count('generated-candidate')}, no-detected-boundary=${count('no-detected-boundary')}`);
  }
  console.log(`Total: ${rows.length}; unresolved relative/wasm specifiers: ${rows.reduce((sum, r) => sum + r.unresolved.length, 0)} (details: --json)`);
}
