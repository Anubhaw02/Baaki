import pg from 'pg'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { valid } from './src/settlement.mjs'

const hash = (text) => createHash('sha256').update(text).digest()
const initialSchema = `
  CREATE TABLE IF NOT EXISTS baaki_ledger (
    id integer PRIMARY KEY CHECK (id = 1),
    version integer NOT NULL DEFAULT 0,
    batches jsonb NOT NULL DEFAULT '[]'::jsonb
  );
  INSERT INTO baaki_ledger (id) VALUES (1) ON CONFLICT DO NOTHING;
  CREATE TABLE IF NOT EXISTS baaki_sessions (
    token_hash text PRIMARY KEY,
    expires_at timestamptz NOT NULL
  );
  CREATE TABLE IF NOT EXISTS baaki_guest_quota (
    day date PRIMARY KEY,
    used integer NOT NULL CHECK (used > 0)
  );
`

export function postgres(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  })
  pool.on('error', () => console.error('A Baaki database connection was interrupted.'))
  return pool
}

export function validLedger(input) {
  const { version, batches } = input || {}
  if (!Number.isSafeInteger(version) || version < 0 || !Array.isArray(batches) || batches.length > 500) {
    return false
  }
  const ids = new Set()
  for (const batch of batches) {
    if (
      !batch ||
      !valid(batch) ||
      typeof batch.id !== 'string' ||
      !batch.id ||
      batch.id.length > 100 ||
      ids.has(batch.id) ||
      typeof batch.title !== 'string' ||
      !batch.title.trim() ||
      batch.title.length > 80 ||
      typeof batch.client !== 'string' ||
      !batch.client.trim() ||
      batch.client.length > 80 ||
      typeof batch.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(batch.date) ||
      (batch.note !== undefined && (typeof batch.note !== 'string' || batch.note.length > 6000)) ||
      (batch.payments !== undefined &&
        (!Array.isArray(batch.payments) ||
          batch.payments.some(
            (payment) =>
              !payment ||
              typeof payment.id !== 'string' ||
              !Number.isSafeInteger(payment.amount) ||
              payment.amount <= 0 ||
              !Number.isSafeInteger(payment.at),
          ) ||
          batch.payments.reduce((sum, payment) => sum + payment.amount, 0) > batch.paid)) ||
      (batch.receipts !== undefined &&
        (!Array.isArray(batch.receipts) ||
          batch.receipts.some(
            (receipt) => !receipt || typeof receipt.model !== 'string' || !Number.isFinite(receipt.at),
          )))
    )
      return false
    ids.add(batch.id)
  }
  return true
}

export function workspace(db, passcode) {
  const expected = hash(passcode)
  const cookie = 'baaki_session'
  const cookieOptions = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' }
  const tokenHash = (token) => hash(token).toString('hex')
  const tokenFrom = (request) =>
    /(?:^|;\s*)baaki_session=([0-9a-f]{64})(?:;|$)/.exec(request.get('cookie') || '')?.[1]
  return {
    async init() {
      await db.query(initialSchema)
    },
    async authorized(request) {
      const token = tokenFrom(request)
      if (!token) return false
      const { rows } = await db.query(
        'SELECT 1 FROM baaki_sessions WHERE token_hash = $1 AND expires_at > now()',
        [tokenHash(token)],
      )
      return rows.length === 1
    },
    async signIn(pass, response) {
      if (typeof pass !== 'string' || !timingSafeEqual(hash(pass), expected)) return false
      const token = randomBytes(32).toString('hex')
      await db.query('DELETE FROM baaki_sessions WHERE expires_at <= now()')
      await db.query(
        "INSERT INTO baaki_sessions (token_hash, expires_at) VALUES ($1, now() + interval '12 hours')",
        [tokenHash(token)],
      )
      response.cookie(cookie, token, { ...cookieOptions, maxAge: 12 * 60 * 60 * 1000 })
      return true
    },
    async signOut(request, response) {
      const token = tokenFrom(request)
      if (token) await db.query('DELETE FROM baaki_sessions WHERE token_hash = $1', [tokenHash(token)])
      response.clearCookie(cookie, cookieOptions)
    },
    async claimGuestCall(maximum) {
      const { rows } = await db.query(
        `INSERT INTO baaki_guest_quota (day, used) VALUES ((now() AT TIME ZONE 'UTC')::date, 1)
         ON CONFLICT (day) DO UPDATE SET used = baaki_guest_quota.used + 1
         WHERE baaki_guest_quota.used < $1 RETURNING used`,
        [maximum],
      )
      return rows.length > 0
    },
    async load() {
      const { rows } = await db.query('SELECT version, batches FROM baaki_ledger WHERE id = 1')
      return rows[0]
    },
    async save(version, batches) {
      const { rows } = await db.query(
        `UPDATE baaki_ledger SET batches = $2::jsonb, version = version + 1
         WHERE id = 1 AND version = $1 RETURNING version, batches`,
        [version, JSON.stringify(batches)],
      )
      return rows.at(0) || null
    },
  }
}
