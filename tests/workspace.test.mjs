import assert from 'node:assert/strict'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { validLedger, workspace } from '../db.mjs'
import { samples } from '../src/settlement.mjs'

test('workspace isolates signed-out visitors, persists batches, and rejects stale edits', async () => {
  const database = new PGlite()
  const code = 'test-only-workspace-access-code'
  const db = {
    query: (sql, values) =>
      sql.startsWith('\n  CREATE TABLE') ? database.exec(sql) : database.query(sql, values),
  }
  const ledger = workspace(db, code)
  let cookieHeader
  let cleared = false
  const request = { get: () => cookieHeader }
  const response = {
    cookie(name, token, options) {
      assert.ok(options.secure && options.httpOnly)
      assert.equal(options.sameSite, 'strict')
      cookieHeader = name + '=' + token
    },
    clearCookie() {
      cleared = true
    },
  }
  try {
    await ledger.init()
    assert.equal(await ledger.authorized(request), false)
    assert.equal(await ledger.signIn('wrong', response), false)
    assert.equal(await ledger.signIn(code, response), true)
    assert.equal(await ledger.authorized(request), true)
    assert.deepEqual(await ledger.load(), { version: 0, batches: [] })
    assert.deepEqual(await Promise.all([ledger.claimGuestCall(2), ledger.claimGuestCall(2)]), [true, true])
    assert.equal(await ledger.claimGuestCall(2), false)
    assert.deepEqual(await ledger.load(), { version: 0, batches: [] })
    const first = { ...samples[0], id: 'saved-batch' }
    assert.ok(validLedger({ version: 0, batches: [first] }))
    assert.equal((await ledger.save(0, [first])).version, 1)
    assert.equal(await ledger.save(0, []), null)
    const reopened = workspace(db, code)
    await reopened.init()
    assert.deepEqual(await reopened.load(), { version: 1, batches: [first] })
    await ledger.signOut(request, response)
    assert.ok(cleared)
    assert.equal(await ledger.authorized(request), false)
  } finally {
    await database.close()
  }
})

test('workspace rejects duplicate IDs and invalid payment history', () => {
  assert.equal(validLedger(null), false)
  assert.equal(validLedger({ version: 0, batches: [samples[0], samples[0]] }), false)
  assert.equal(
    validLedger({
      version: 0,
      batches: [{ ...samples[0], payments: [{ id: 'p', amount: samples[0].paid + 1, at: 123 }] }],
    }),
    false,
  )
})
