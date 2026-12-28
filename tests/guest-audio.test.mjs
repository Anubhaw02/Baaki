import assert from 'node:assert/strict'
import test from 'node:test'
import { guestSampleRate, guestWave, isGuestWave, maxGuestSeconds } from '../src/guest-audio.mjs'

test('guest clips use bounded mono PCM and reject malformed containers', () => {
  const maximum = new Uint8Array(guestWave(new Float32Array(guestSampleRate * (maxGuestSeconds + 1))))
  assert.ok(isGuestWave(maximum))
  assert.equal(maximum.length, 44 + guestSampleRate * maxGuestSeconds * 2)
  assert.equal(isGuestWave(new Uint8Array(guestWave(new Float32Array(0)))), false)
  assert.equal(isGuestWave(maximum.subarray(0, 48)), false)
  maximum[22] = 2
  assert.equal(isGuestWave(maximum), false)
})
