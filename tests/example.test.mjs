import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const file = fileURLToPath(new URL('../examples/check-batch.mjs', import.meta.url))
const run = (...args) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8' })

test('a missing answer leaves a range, while an explicit zero is a decision', () => {
  const open = run('--applied', '120')
  assert.equal(open.status, 0)
  assert.match(open.stdout, /₹0 – ₹120/)
  assert.match(open.stdout, /--accepted/)
  const waiting = run('--accepted', '0', '--applied', '120')
  assert.equal(waiting.status, 0)
  assert.match(waiting.stdout, /90 × ₹12 − ₹1,080 = ₹0/)
  assert.match(waiting.stdout, /Keep open/)
  assert.doesNotMatch(waiting.stdout, /Batch settled/)
})

test('Hindi partial example reports the outstanding amount and pending pieces', () => {
  const partial = run('--hi', '--accepted', '4', '--applied', '40.50')
  assert.equal(partial.status, 0)
  assert.match(partial.stdout, /₹127.50/)
  assert.match(partial.stdout, /मंज़ूरी बाकी 6/)
})

test('out-of-range answers and accidental blank input fail safely', () => {
  for (const args of [
    ['--accepted', '11'],
    ['--accepted', ''],
    ['--applied', '120.01'],
  ]) {
    assert.equal(run(...args).status, 1)
  }
})
