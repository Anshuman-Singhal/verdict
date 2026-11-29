'use strict';
// T-U8 and T-U9 (PLAN 9.4): citation building.
const test = require('node:test');
const assert = require('node:assert');
const { buildCitationList } = require('../../src/engine/citations');

function item(id, title) {
  return { id, source: { title, publisher: 'Publisher ' + id, url: 'https://example.com/' + id } };
}

test('T-U8: markers follow first appearance order and repeat citations merge', () => {
  const evidenceById = new Map([
    ['ev-1', item('ev-1', 'First source')],
    ['ev-2', item('ev-2', 'Second source')]
  ]);
  const claims = [
    { id: 'cl-1', evidenceIds: ['ev-2'] },
    { id: 'cl-2', evidenceIds: ['ev-1', 'ev-2'] },
    { id: 'cl-3', evidenceIds: ['ev-2'] }
  ];
  const list = buildCitationList(claims, evidenceById);
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].evidenceId, 'ev-2');
  assert.strictEqual(list[0].marker, 1);
  assert.deepStrictEqual(list[0].claimIds, ['cl-1', 'cl-2', 'cl-3']);
  assert.strictEqual(list[1].evidenceId, 'ev-1');
  assert.strictEqual(list[1].marker, 2);
  assert.deepStrictEqual(list[1].claimIds, ['cl-2']);
});

test('T-U9: a missing evidence id makes citation building throw', () => {
  const evidenceById = new Map([['ev-1', item('ev-1', 'Only source')]]);
  const claims = [{ id: 'cl-1', evidenceIds: ['ev-missing'] }];
  assert.throws(() => buildCitationList(claims, evidenceById), (err) => err.name === 'CitationError');
});
