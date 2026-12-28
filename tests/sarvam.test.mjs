import assert from 'node:assert/strict'
import test from 'node:test'
import { sarvam } from '../api.mjs'

function fake(responses) {
  const calls = []
  const api = sarvam(
    'test-only',
    async (url, options) => {
      calls.push({
        url,
        body: options.body instanceof FormData ? options.body : options.body && JSON.parse(options.body),
      })
      return Response.json(responses.shift())
    },
    async () => {},
  )
  return { api, calls }
}
test('missing key never sends input', async () => {
  let sent = false
  await assert.rejects(
    sarvam('', async () => {
      sent = true
    }).extract({ text: 'private note' }),
    /key/,
  )
  assert.equal(sent, false)
})
test('Saaras and Bulbul requests use selected modes and speech data', async () => {
  const { calls, api } = fake([{ transcript: '100 पीस', request_id: 'request-1' }, { audios: ['WA=='] }])
  const result = await api.transcribe(Buffer.from('not a recording'), 'audio/webm')
  assert.equal(result.text, '100 पीस')
  assert.equal(result.receipt.id, 'request-1')
  assert.equal(result.receipt.model, 'saaras:v4')
  assert.equal(result.receipt.operation, 'transcribe')
  assert.ok(result.receipt.ms >= 0)
  assert.ok(result.receipt.at <= Date.now())
  assert.doesNotMatch(JSON.stringify(result.receipt), /test-only|पीस|recording/)
  assert.equal(calls[0].body.get('mode'), 'codemix')
  assert.equal(calls[0].body.get('model'), 'saaras:v4')
  assert.equal(calls[0].body.get('file').type, 'audio/webm')
  assert.equal((await api.speak({ text: 'एक', lang: 'hi-IN' })).audio, 'WA==')
  assert.equal(calls[1].body.language_code, 'hi-IN')
  assert.equal(calls[1].body.model, 'bulbul:v4-flash')
})
test('model values require a matching source excerpt, no balance or acceptance is imported', async () => {
  const data = {
    unsupported: false,
    title: 'Kurta',
    pieces: 100,
    rate: 1234,
    returned: 0,
    accepted: 10,
    applied: 800,
    quotes: { title: 'Kurta', pieces: '100', rate: '1234', accepted: '100' },
  }
  const { api, calls } = fake([{ choices: [{ message: { content: JSON.stringify(data) } }] }])
  const { draft } = await api.extract({ text: 'Kurta 100' })
  assert.deepEqual(draft, { title: 'Kurta', pieces: '100' })
  assert.equal(calls[0].url, 'https://api.sarvam.ai/v2/chat/completions')
})
test('Vision polls and gets document blocks without storing the image', async () => {
  const { api, calls } = fake([
    { job_id: 'abc', status: 'pending' },
    { status: 'completed' },
    { documents: [{ pages: [{ blocks: [{ text: 'Test slip' }, { text: '100 items' }] }] }] },
  ])
  const result = await api.parse(Buffer.from('mock'), 'image/png', 'hi-IN')
  assert.equal(result.text, 'Test slip\n100 items')
  assert.equal(result.receipt.id, 'abc')
  assert.equal(result.receipt.operation, 'parse')
  assert.equal(calls[0].body.get('model'), 'sarvam-vision-v1')
  assert.ok(calls[2].url.endsWith('/job/abc/results'))
})
test('voice input uses 105B, quotes the amount, and rejects fabricated excerpts', async () => {
  const { api, calls } = fake([
    { choices: [{ message: { content: '{"value":270,"quote":"270 rupees"}' } }] },
    { choices: [{ message: { content: '{"value":270,"quote":"700 rupees"}' } }] },
  ])
  const result = await api.voiceValue({ field: 'payment', text: 'I received 270 rupees today.' })
  assert.equal(result.value, '270')
  assert.equal(result.quote, '270 rupees')
  assert.equal(calls[0].body.model, 'sarvam-105b-conversations')
  await assert.rejects(
    api.voiceValue({ field: 'allocation', text: '270 rupees is for this batch.' }),
    /invalidDraft/,
  )
})

test('missing or unsafe provider references do not become fabricated receipt IDs', async () => {
  const { api } = fake([
    { audios: ['YQ=='] },
    { audios: ['YQ=='], request_id: 'test-only' },
    { audios: ['YQ=='], request_id: 'private details' },
  ])
  for (let i = 0; i < 3; i++) {
    const result = await api.speak({ text: 'abc', lang: 'en-IN' })
    assert.equal(result.receipt.id, undefined)
    assert.equal(result.receipt.model, 'bulbul:v4-flash')
  }
})
test('provider errors do not produce successful calls or echo raw response text', async () => {
  for (const [status, code] of [
    [401, 'auth'],
    [402, 'credits'],
    [429, 'limit'],
    [500, 'upstream'],
  ]) {
    const api = sarvam('fake', async () => new Response('private', { status }))
    await assert.rejects(api.extract({ text: 'hi' }), { message: code })
  }
})
test('refuse incomplete scans and conflicting notes', async () => {
  const { api } = fake([
    { job_id: 'abc', status: 'partially_completed' },
    { choices: [{ message: { content: '{"unsupported":true}' } }] },
  ])
  await assert.rejects(api.parse(Buffer.from('jpg'), 'image/jpeg', 'en-IN'), /incomplete/)
  await assert.rejects(api.extract({ text: 'three batches' }), /unsupported/)
})
