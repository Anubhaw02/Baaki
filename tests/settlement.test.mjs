import test from 'node:test'
import assert from 'node:assert/strict'
import { money, paise, samples, valid, reconcile, answer, confirmed } from '../src/settlement.mjs'

const [sample] = samples
test('reopen the last answer even after a skipped question and a reload, without changing recorded payments', () => {
  const b = answer(answer({ ...sample, payments: [{ amount: 200 }] }, 'applied', 0), 'accepted', 0)
  assert.deepEqual(confirmed(JSON.parse(JSON.stringify(b))), ['applied', 'accepted'])
  const next = answer(b, confirmed(b).at(-1), null)
  assert.deepEqual(confirmed(next), ['applied'])
  assert.deepEqual(reconcile(next).questions, ['accepted'])
  assert.equal(next.paid, b.paid)
  assert.deepEqual(next.payments, b.payments)
  assert.deepEqual(confirmed({ ...sample, accepted: 0, applied: 0 }), ['accepted', 'applied'])
})
test('the sample has four distinct explanations, even when two totals match', () => {
  const s = reconcile(sample)
  assert.deepEqual([s.min, s.max], [0, 24000])
  assert.deepEqual(
    s.rows.map((x) => [x.balance, x.pending]),
    [
      [0, 10],
      [12000, 10],
      [12000, 0],
      [24000, 0],
    ],
  )
  assert.deepEqual(s.questions, ['accepted', 'applied'])
})
test('zero with open repairs cannot close the batch', () => {
  const s = reconcile(answer(answer(sample, 'accepted', 0), 'applied', 12000))
  assert.equal(s.min, 0)
  assert.equal(s.status, 'waiting')
  assert.equal(s.pending, 10)
  assert.equal(reconcile({ ...sample, paid: 108000, accepted: 10, applied: 12000 }).status, 'settled')
})
test('the same possible amounts can require different first questions', () => {
  const x = reconcile({ ...sample, returned: 15, transfer: 6000 })
  const y = reconcile({ ...sample, returned: 5, transfer: 18000 })
  assert.deepEqual(x.rows.map((r) => r.balance).sort(), y.rows.map((r) => r.balance).sort())
  assert.equal(x.questions[0], 'accepted')
  assert.equal(y.questions[0], 'applied')
})
test('partial, fractional, negative and reopened records', () => {
  const b = answer(answer(sample, 'applied', 4050), 'accepted', 4)
  assert.deepEqual([reconcile(b).min, reconcile(b).max], [12750, 12750])
  assert.equal(reconcile(answer(b, 'applied', null)).questions[0], 'applied')
  assert.equal(reconcile({ ...b, paid: 120000 }).status, 'review')
  assert.equal(paise('12.05'), 1205)
  assert.equal(paise('0.5'), 50)
  assert.ok(Number.isNaN(paise('2.201')))
  assert.equal(money(-10000050), '−₹1,00,000.50')
})
test('impossible input fails validation', () => {
  for (const value of [
    { returned: 101 },
    { paid: -1 },
    { pieces: 0 },
    { rate: 0 },
    { accepted: 11 },
    { applied: 12001 },
    { pieces: 10.3 },
  ])
    assert.equal(valid({ ...sample, ...value }), false)
  assert.throws(() => answer(sample, 'accepted', -1))
  assert.throws(() => answer(sample, 'applied', 12001))
})
test('all partial answers fit inside the extrema and cannot settle a pending batch', () => {
  for (let returned = 0; returned <= 12; returned++) {
    for (let transfer = 0; transfer <= 20; transfer++) {
      const b = { ...sample, rate: 117, paid: 11000, returned, transfer }
      const { min, max } = reconcile(b)
      for (let i = 0; i <= returned; i++)
        for (let j = 0; j <= transfer; j++) {
          const s = reconcile({ ...b, accepted: i, applied: j })
          assert.ok(s.min >= min && s.min <= max)
          assert.equal(s.min, (100 - returned + i) * 117 - 11000 - j)
          assert.equal(s.status === 'settled', i === returned && s.min === 0)
        }
    }
  }
})
