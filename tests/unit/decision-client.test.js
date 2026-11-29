'use strict';
// Unit tests for the Jev live adapter (with a stub fetch) and the fixture
// decision client. No network is used.
const test = require('node:test');
const assert = require('node:assert');
const { createJevClient, JEV_ENDPOINT, JEV_MODEL } = require('../../src/decision/jev-client');
const { createFixtureDecisionClient } = require('../../src/decision/fixture-client');

const QUESTIONS = {
  'win:option-a': { type: 'noul', instructions: 'Is option A the best choice?' },
  'win:option-b': { type: 'noul', instructions: 'Is option B the best choice?' }
};
const STATE = { decisionId: 'some-decision', title: 'A test decision' };

test('jev client: sends the documented request shape and parses answers', async () => {
  let captured = null;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        answers: {
          'win:option-a': { type: 'noul', noul: 0.82, confidence: 0.9 },
          'win:option-b': { type: 'noul', noul: 0.21, confidence: 0.7 }
        }
      })
    };
  };
  const client = createJevClient({ apiKey: 'test-key-123', fetchImpl });
  assert.strictEqual(client.model, 'typesafe/jev-1.14');
  const result = await client.decide(STATE, QUESTIONS);
  assert.strictEqual(captured.url, 'https://openrouter.ai/api/alpha/decisions');
  assert.strictEqual(captured.url, JEV_ENDPOINT);
  assert.strictEqual(captured.init.method, 'POST');
  assert.strictEqual(captured.init.headers.Authorization, 'Bearer test-key-123');
  const body = JSON.parse(captured.init.body);
  assert.strictEqual(body.model, JEV_MODEL);
  assert.strictEqual(body.model, 'typesafe/jev-1.14');
  assert.deepStrictEqual(body.state, STATE);
  assert.deepStrictEqual(body.questions, QUESTIONS);
  assert.strictEqual(body.questions['win:option-a'].type, 'noul');
  assert.strictEqual(result.source, 'jev');
  assert.strictEqual(result.answers['win:option-a'].noul, 0.82);
  assert.strictEqual(result.answers['win:option-b'].noul, 0.21);
  assert.strictEqual(typeof result.latencyMs, 'number');
});

test('jev client: clamps probabilities into 0 to 1', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      answers: {
        'win:option-a': { type: 'noul', noul: 1.4, confidence: 2 },
        'win:option-b': { type: 'noul', noul: -0.25 }
      }
    })
  });
  const client = createJevClient({ apiKey: 'k', fetchImpl });
  const result = await client.decide(STATE, QUESTIONS);
  assert.strictEqual(result.answers['win:option-a'].noul, 1);
  assert.strictEqual(result.answers['win:option-a'].confidence, 1);
  assert.strictEqual(result.answers['win:option-b'].noul, 0);
  assert.strictEqual(result.answers['win:option-b'].confidence, null);
});

test('jev client: throws on HTTP 500', async () => {
  const fetchImpl = async () => ({ ok: false, status: 500, json: async () => ({}) });
  const client = createJevClient({ apiKey: 'k', fetchImpl });
  await assert.rejects(() => client.decide(STATE, QUESTIONS), /HTTP 500/);
});

test('jev client: throws when an answer is missing', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ answers: { 'win:option-a': { type: 'noul', noul: 0.5 } } })
  });
  const client = createJevClient({ apiKey: 'k', fetchImpl });
  await assert.rejects(() => client.decide(STATE, QUESTIONS), /win:option-b/);
});

test('jev client: throws when no API key is set', async () => {
  const client = createJevClient({ apiKey: '', fetchImpl: async () => { throw new Error('should not be called'); } });
  await assert.rejects(() => client.decide(STATE, QUESTIONS), /OPENROUTER_API_KEY/);
});

test('fixture client: returns recorded answers for a known decision id', async () => {
  const client = createFixtureDecisionClient();
  assert.strictEqual(client.source, 'jev-fixture');
  const result = await client.decide(
    { decisionId: 'laptop-m3-vs-xps14' },
    {
      'win:macbook-air-m3': { type: 'noul', instructions: 'x' },
      'evidence:strength': { type: 'noul', instructions: 'y' }
    }
  );
  assert.strictEqual(result.source, 'jev-fixture');
  assert.strictEqual(typeof result.answers['win:macbook-air-m3'].noul, 'number');
  assert.ok(result.answers['win:macbook-air-m3'].noul >= 0 && result.answers['win:macbook-air-m3'].noul <= 1);
  assert.strictEqual(typeof result.answers['evidence:strength'].noul, 'number');
  assert.strictEqual(result.latencyMs, null);
});

test('fixture client: throws on an unknown question id', async () => {
  const client = createFixtureDecisionClient();
  await assert.rejects(
    () => client.decide(
      { decisionId: 'laptop-m3-vs-xps14' },
      { 'win:no-such-option': { type: 'noul', instructions: 'x' } }
    ),
    /win:no-such-option/
  );
});

test('fixture client: throws on an unknown decision id', async () => {
  const client = createFixtureDecisionClient();
  await assert.rejects(
    () => client.decide(
      { decisionId: 'no-such-decision' },
      { 'evidence:strength': { type: 'noul', instructions: 'x' } }
    ),
    /no-such-decision/
  );
});
