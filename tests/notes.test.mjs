import assert from 'node:assert/strict'
import test from 'node:test'
import { sarvam } from '../api.mjs'
import { exampleNote } from '../src/services.mjs'

const note = exampleNote((en, hi) => hi)

function respondWith(content) {
  return sarvam('test-only', async (_url, request) => {
    const body = JSON.parse(request.body)
    assert.equal(body.model, 'sarvam-105b-conversations')
    assert.equal(body.messages.at(-1).content, note)
    return Response.json({ choices: [{ message: { content } }] })
  })
}

test('keep an unassigned payment separate from confirmed pay in a Hindi note', async () => {
  const response = {
    pieces: 100,
    rate: 12,
    returned: 10,
    paid: 960,
    transfer: 120,
    accepted: 10,
    applied: 120,
    balance: 0,
    unsupported: false,
    quotes: {
      pieces: '100 कुर्ते',
      rate: '12 रुपये',
      returned: '10 कुर्ते',
      paid: '960 रुपये मिले',
      transfer: '120 रुपये अलग से मिले',
      accepted: '10 कुर्ते',
      applied: '120 रुपये',
      balance: '0',
    },
  }
  const { draft, quotes } = await respondWith(JSON.stringify(response)).extract({ text: note })
  assert.deepEqual(draft, { pieces: '100', rate: '12', returned: '10', paid: '960', transfer: '120' })
  assert.equal(quotes.transfer, '120 रुपये अलग से मिले')
})

test('omit suggestions without a source and keep unknown values blank', async () => {
  const content = JSON.stringify({
    pieces: 100,
    rate: 20,
    paid: null,
    transfer: -10,
    returned: 10,
    unsupported: false,
    quotes: { pieces: '100 कुर्ते', rate: '20 रुपये प्रति पीस', transfer: '10 कुर्ते' },
  })
  const { draft } = await respondWith(content).extract({ text: note })
  assert.deepEqual(draft, { pieces: '100' })
})

test('reject malformed, unsupported or entirely ungrounded drafts', async () => {
  for (const [content, reason] of [
    ['{', 'invalidDraft'],
    ['{"unsupported":true}', 'unsupported'],
    ['{"unsupported":false,"rate":50}', 'invalidDraft'],
  ]) {
    await assert.rejects(respondWith(content).extract({ text: note }), { code: reason })
  }
})
