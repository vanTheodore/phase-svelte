import assert from 'node:assert/strict';
import test from 'node:test';
import { compareInventory, protocolInventory, engineClassification, atlas } from './interaction-atlas.mjs';

test('discovers WaitingFor, generated response variants, choices and viewer fields through AST', () => {
  const keys = new Set(protocolInventory().map(item => item.key));
  for (const key of ['WaitingFor.DiscardToHandSize', 'GameAction.SelectCards', 'ViewerInteraction.field.opportunities', 'InteractionOpportunityResponse.schema', 'InteractionResponseSpec.select', 'InteractionResponse.select', 'SelectionConstraint.count', 'InteractionChoice.$shape']) assert.ok(keys.has(key), key);
});

test('classifies all WaitingFor variants using the original engine classifier, including conditional cases', () => {
  const { codes } = engineClassification();
  for (const item of protocolInventory().filter(item => item.key.startsWith('WaitingFor.') && item.variant)) assert.ok(codes.has(item.variant), item.variant);
  assert.deepEqual([...codes.get('DeclareBlockers')], ['relations']);
  assert.deepEqual([...codes.get('DiscardChoice')].sort(), ['choose', 'select']);
  assert.deepEqual([...codes.get('PayCost')].sort(), ['assignAmounts', 'select']);
});

test('flags new, deleted and structurally changed protocol entries and unsupported stages', () => {
  const inventory = [{ key: 'WaitingFor.Existing', signature: 'new' }, { key: 'WaitingFor.New', signature: 'n' }];
  const manifest = { entries: { 'WaitingFor.Existing': { stage: 'integrated', signature: 'old' }, 'WaitingFor.Removed': { stage: 'unported', signature: 'x' } } };
  assert.deepEqual(compareInventory(inventory, manifest), { unknown: ['WaitingFor.New'], removed: ['WaitingFor.Removed'], changed: ['WaitingFor.Existing'], invalid: ['WaitingFor.Existing'] });
});

test('the manifest is complete, with unsupported decisions explicitly unported', () => {
  const result = atlas();
  assert.deepEqual([result.unknown, result.removed, result.changed, result.invalid], [[], [], [], []]);
  assert.equal(result.items.find(row => row.key === 'WaitingFor.DeclareBlockers').stage, 'engine-tested');
  assert.equal(result.items.find(row => row.key === 'WaitingFor.AssignCombatDamage').stage, 'unported');
  assert.ok(result.items.find(row => row.key === 'WaitingFor.DiscardToHandSize').referenceLeads.some(file => file.endsWith('CardChoiceModal.tsx')));
});
