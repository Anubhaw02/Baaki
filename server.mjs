import express from 'express'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { Problem, sarvam } from './api.mjs'
import { postgres, validLedger, workspace } from './db.mjs'
import { isGuestWave } from './src/guest-audio.mjs'

const app = express()
const port = Number(process.env.PORT || 4173)
const dev = process.argv.includes('--dev')
const publicDemo = process.env.RENDER === 'true'
const renderUrl = publicDemo ? new URL(process.env.RENDER_EXTERNAL_URL) : null
const localHosts = new Set(['127.0.0.1:' + port, 'localhost:' + port])
const databaseUrl = process.env.DATABASE_URL
const passcode = process.env.BAAKI_ACCESS_CODE || ''
const cloud =
  publicDemo && databaseUrl && passcode.length >= 24 ? workspace(postgres(databaseUrl), passcode) : null
if (cloud) await cloud.init()
const guestVoice = !!cloud && process.env.BAAKI_GUEST_VOICE === 'true'
const guestOperations = new Set(['transcribe', 'extract', 'voice-value'])

function throttle(limit, period) {
  let count = 0
  let expires = 0
  return (req, res, next) => {
    if (Date.now() >= expires) {
      expires = Date.now() + period
      count = 0
    }
    if (++count > limit) return res.status(429).json({ error: 'limit' })
    next()
  }
}
if (publicDemo && (dev || renderUrl.protocol !== 'https:')) {
  throw new Error('Render must serve the production build over HTTPS.')
}
function getKey() {
  let file = {}
  try {
    file = parseEnv(readFileSync(new URL('./.env', import.meta.url), 'utf8'))
  } catch {}
  return (process.env.SARVAM_API_KEY || file.SARVAM_API_KEY || '').trim()
}
app.disable('x-powered-by')
app.use((req, res, next) => {
  const allowed = renderUrl ? req.headers.host === renderUrl.host : localHosts.has(req.headers.host)
  if (!allowed) return res.sendStatus(403)
  res.set('Referrer-Policy', 'no-referrer')
  next()
})
app.get('/healthz', (_, res) => res.sendStatus(200))
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    !['GET', 'HEAD'].includes(req.method) &&
    (req.get('origin') !== (renderUrl?.origin || 'http://' + req.headers.host) || req.get('X-Baaki') !== '1')
  )
    return res.sendStatus(403)
  next()
})
app.get('/api/status', async (req, res) => {
  if (!publicDemo) return res.json({ configured: !!getKey() })
  const signedIn = !!(cloud && (await cloud.authorized(req)))
  const keyAvailable = !!getKey()
  res.json({
    configured: signedIn && keyAvailable,
    guestVoice: !signedIn && guestVoice && keyAvailable,
    publicDemo: !signedIn,
    workspace: !!cloud,
    signedIn,
  })
})
const requireWorkspace = async (req, res, next) => {
  if (!cloud || !(await cloud.authorized(req))) return res.status(401).json({ error: 'workspace' })
  next()
}
app.post('/api/workspace/signin', throttle(12, 60_000), express.json({ limit: '2kb' }), async (req, res) => {
  if (!cloud || !(await cloud.signIn(req.body?.code, res)))
    return res.status(401).json({ error: 'workspace' })
  res.sendStatus(204)
})
app.post('/api/workspace/signout', requireWorkspace, async (req, res) => {
  await cloud.signOut(req, res)
  res.sendStatus(204)
})
app.get('/api/workspace/ledger', requireWorkspace, async (_, res) => res.json(await cloud.load()))
app.put('/api/workspace/ledger', requireWorkspace, express.json({ limit: '2mb' }), async (req, res) => {
  if (!validLedger(req.body)) return res.status(400).json({ error: 'invalid' })
  const saved = await cloud.save(req.body.version, req.body.batches)
  if (!saved) return res.status(409).json({ error: 'conflict' })
  res.json(saved)
})
const privateVoiceLimit = throttle(30, 60_000)
const hostedAi = publicDemo
  ? [
      async (req, res, next) => {
        if (cloud && (await cloud.authorized(req))) return privateVoiceLimit(req, res, next)
        if (!guestVoice || !guestOperations.has(req.params.operation)) {
          return res.status(401).json({ error: 'workspace' })
        }
        req.guestVoice = true
        next()
      },
    ]
  : []

app.post(
  '/api/:operation',
  ...hostedAi,
  express.json({ limit: '40kb' }),
  express.raw({ type: ['audio/*', 'image/*', 'application/pdf'], limit: '6mb' }),
  async (req, res) => {
    const api = sarvam(getKey())
    const type = req.get('content-type')?.split(';')[0]
    if (req.guestVoice) {
      if (!getKey()) return res.status(503).json({ error: 'key' })
      if (req.params.operation === 'transcribe') {
        if (type !== 'audio/wav' || !isGuestWave(req.body))
          return res.status(400).json({ error: 'guestAudio' })
      } else if (typeof req.body?.text !== 'string' || !req.body.text.trim() || req.body.text.length > 1600) {
        return res.status(400).json({ error: 'guestNote' })
      }
      if (!(await cloud.claimGuestCall(40))) return res.status(429).json({ error: 'guestLimit' })
    }
    switch (req.params.operation) {
      case 'transcribe':
        return res.json(await api.transcribe(req.body, type))
      case 'parse':
        return res.json(await api.parse(req.body, type, req.query.lang))
      case 'speak':
        return res.json(await api.speak(req.body))
      case 'extract':
        return res.json(await api.extract(req.body))
      case 'voice-value':
        return res.json(await api.voiceValue(req.body))
      default:
        throw new Problem(404, 'invalid')
    }
  },
)
app.use('/api', (e, req, res, next) => {
  if (e instanceof Problem) return res.status(e.status).json({ error: e.code })
  const reason = e.status === 413 ? 'size' : e.name === 'TimeoutError' ? 'timeout' : 'upstream'
  res.status(e.status === 413 ? 413 : 502).json({ error: reason })
})
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: { deny: ['.env', '.env.*', '**/.git/**', '**/research/**', '**/work/**', '**/*.pem'] },
    },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else app.use(express.static(fileURLToPath(new URL('./dist/', import.meta.url))))
const host = publicDemo ? '0.0.0.0' : '127.0.0.1'
app.listen(port, host, () =>
  console.log('Baaki available at ' + (renderUrl?.origin ?? 'http://127.0.0.1:' + port)),
)
