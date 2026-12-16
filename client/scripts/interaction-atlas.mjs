#!/usr/bin/env node
// Mechanical protocol census. Source references are search leads, not evidence
// that a renderer handles a variant or that a family is functionally covered.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const ts = require('typescript');
const manifestPath = path.join(root, 'client-svelte/interaction-coverage.json');
export const stages = ['unported', 'translated', 'integrated', 'engine-tested', 'react-compared'];

function source(file) {
  return ts.createSourceFile(file, readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}
function typeMembers(alias) {
  const t = alias.type;
  if (ts.isUnionTypeNode(t)) return t.types.flatMap(node => {
    if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return [{ variant: node.literal.text, definition: node.getText() }];
    if (!ts.isTypeLiteralNode(node)) return [];
    const prop = node.members.find(m => ts.isPropertySignature(m) && m.name?.getText().replaceAll('"', '') === 'type');
    return prop?.type && ts.isLiteralTypeNode(prop.type) && ts.isStringLiteral(prop.type.literal) ? [{ variant: prop.type.literal.text, definition: node.getText() }] : [];
  });
  return [];
}
/** Enumerate every generated alias, each literal/discriminant, and object fields. */
export function protocolInventory() {
  const items = [];
  for (const [file, only] of [['client/src/adapter/types.ts', new Set(['WaitingFor', 'GameAction'])], ['client/src/adapter/generated/interaction/index.ts', null]]) {
    const sf = source(file);
    for (const node of sf.statements) {
      if (!ts.isTypeAliasDeclaration(node) || (only && !only.has(node.name.text)) || (!only && !node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword))) continue;
      const name = node.name.text;
      const members = typeMembers(node);
      if (ts.isUnionTypeNode(node.type) && members.length !== node.type.types.length) {
        // A non-discriminated union must never disappear silently from the census.
        items.push({ key: `${name}.$shape`, contract: file, definition: node.type.getText(sf) });
      } else if (members.length) {
        const occurrences = new Map();
        for (const { variant, definition } of members) {
          const n = (occurrences.get(variant) ?? 0) + 1; occurrences.set(variant, n);
          items.push({ key: `${name}.${variant}${n > 1 ? `#${n}` : ''}`, contract: file, variant, definition });
        }
      } else {
        items.push({ key: `${name}.$shape`, contract: file, definition: node.type.getText(sf) });
      }
      if (name === 'ViewerInteraction' && ts.isTypeLiteralNode(node.type)) {
        for (const member of node.type.members) if (ts.isPropertySignature(member) && member.name) items.push({ key: `ViewerInteraction.field.${member.name.getText(sf)}`, contract: file, definition: member.getText(sf) });
      }
    }
  }
  const duplicates = items.map(x => x.key).filter((key, i, all) => all.indexOf(key) !== i);
  if (duplicates.length) throw Error(`Duplicate protocol keys: ${duplicates.join(', ')}`);
  return items.map(item => ({ ...item, signature: createHash('sha256').update(item.definition ?? '').digest('hex') }));
}

export function compareInventory(inventory, manifest) {
  const keys = new Set(inventory.map(item => item.key));
  const unknown = inventory.filter(item => !(item.key in manifest.entries)).map(item => item.key);
  const removed = Object.keys(manifest.entries).filter(key => !keys.has(key));
  const changed = inventory.filter(item => manifest.entries[item.key] && manifest.entries[item.key].signature !== item.signature).map(item => item.key);
  const invalid = Object.entries(manifest.entries).filter(([, value]) => !stages.includes(value.stage) || (value.stage !== 'unported' && (!Array.isArray(value.evidence) || value.evidence.length === 0 || value.evidence.some(file => typeof file !== 'string' || path.isAbsolute(file) || file.split('/').includes('..') || !existsSync(path.join(root, file)))))).map(([key]) => key);
  return { unknown, removed, changed, invalid };
}
function tsFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === '__tests__' || entry.name === 'test') return [];
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? tsFiles(file) : /\.(tsx|ts)$/.test(entry.name) && !/\.(test|stories)\./.test(entry.name) ? [file] : [];
  });
}
function presentationReferences(names) {
  const wanted = new Set(names);
  const references = new Map();
  for (const dir of ['components', 'pages', 'viewmodel', 'game']) for (const file of tsFiles(path.join(root, 'client/src', dir))) {
    const text = readFileSync(file, 'utf8');
    // Most files do not refer to any requested discriminant; avoid parsing them.
    if (![...wanted].some(name => text.includes(`"${name}"`) || text.includes(`'${name}'`))) continue;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const seen = new Set();
    function walk(node) { if (ts.isStringLiteral(node) && wanted.has(node.text)) seen.add(node.text); ts.forEachChild(node, walk); }
    walk(sf);
    for (const name of seen) { const list = references.get(name) ?? []; list.push(path.relative(root, file)); references.set(name, list); }
  }
  return references;
}
/** Source-derived semantic codes, distinct from the live opportunity's response.
 * Fail closed if the anchored classifier or a protocol variant is missing. */
export function engineClassification() {
  const file = 'crates/engine/src/game/interaction.rs';
  const text = readFileSync(path.join(root, file), 'utf8');
  const start = text.indexOf('fn classify_waiting_for(');
  const end = text.indexOf('\nfn waiting_for_kind(', start);
  if (start < 0 || end < 0) throw Error('Engine waiting classifier not found');
  const body = text.slice(start, end);
  const codes = new Map();
  const arms = body.matchAll(/(WaitingFor::[\s\S]*?)=>\s*\(\s*InteractionWaitingForCode::(\w+)/g);
  for (const arm of arms) {
    const code = arm[2][0].toLowerCase() + arm[2].slice(1);
    for (const match of arm[1].matchAll(/WaitingFor::(\w+)/g)) {
      const found = codes.get(match[1]) ?? new Set(); found.add(code); codes.set(match[1], found);
    }
  }
  return { codes, signature: createHash('sha256').update(body).digest('hex'), file };
}

function familyLeads(files) {
  const groups = new Set();
  for (const file of files) {
    if (/components\/modal\/(CardChoiceModal|cardChoice\/|ChoiceModal|ChoiceOverlay)/.test(file)) groups.add('card-choice');
    if (/components\/.*(ManaPayment|PayAmount|AssistPayment)/.test(file)) groups.add('payment');
    if (/components\/.*Target/.test(file)) groups.add('targeting');
    if (/components\/combat\//.test(file)) groups.add('combat');
    if (/pages\/GamePage/.test(file)) groups.add('game-page');
  }
  return [...groups].sort();
}
export function atlas() {
  const inventory = protocolInventory();
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.version !== 1) throw Error('Unsupported coverage manifest');
  const checks = compareInventory(inventory, manifest);
  const classifier = engineClassification();
  if (classifier.signature !== manifest.classifierSignature) checks.changed.push('engine:classify_waiting_for');
  const waitingVariants = new Set(inventory.filter(item => item.key.startsWith('WaitingFor.') && item.variant).map(item => item.variant));
  for (const variant of waitingVariants) if (!classifier.codes.has(variant)) checks.unknown.push(`engine-classification:${variant}`);
  for (const variant of classifier.codes.keys()) if (!waitingVariants.has(variant)) checks.unknown.push(`engine-only:${variant}`);
  const refs = presentationReferences(inventory.filter(item => item.key.startsWith('WaitingFor.') && item.variant).map(item => item.variant));
  const items = inventory.map(item => ({ ...item, ...(manifest.entries[item.key] ?? { stage: 'unknown' }), ...(item.key.startsWith('WaitingFor.') && item.variant ? { mechanism: manifest.entries[item.key]?.mechanism ?? 'unclassified', engineCodes: [...(classifier.codes.get(item.variant) ?? [])].sort(), engineClassifier: classifier.file, familyLeads: familyLeads(refs.get(item.variant) ?? []), referenceLeads: refs.get(item.variant) ?? [] } : {}) }));
  return { items, ...checks, limitations: 'AST string references are leads, not proven responsibility or coverage. Unported and unknown are not playable.' };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--initialize')) {
      if (existsSync(manifestPath)) throw Error('Refusing to overwrite an existing coverage manifest');
      const entries = Object.fromEntries(protocolInventory().map(({ key, signature }) => [key, { stage: 'unported', signature }]));
      writeFileSync(manifestPath, JSON.stringify({ version: 1, classifierSignature: engineClassification().signature, entries }, null, 2) + '\n');
    } else {
      const report = atlas();
      if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
      else console.log(`${report.items.length} protocol entries; ${report.unknown.length} unknown, ${report.removed.length} removed, ${report.changed.length} changed, ${report.invalid.length} invalid. ${report.limitations}`);
      if (process.argv.includes('--check') && (report.unknown.length || report.removed.length || report.changed.length || report.invalid.length)) process.exitCode = 1;
    }
  } catch (error) { console.error(error); process.exitCode = 1; }
}
