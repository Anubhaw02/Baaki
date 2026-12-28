import express from 'express'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { Problem, sarvam } from './api.mjs'

const app = express()
const port = Number(process.env.PORT || 4173)
const dev = process.argv.includes('--dev')
const publicDemo = process.env.RENDER === 'true'
const renderUrl = publicDemo ? new URL(process.env.RENDER_EXTERNAL_URL) : null
const localHosts = new Set(['127.0.0.1:' + port, 'localhost:' + port])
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
  if (publicDemo && req.method === 'POST') return res.status(503).json({ error: 'key' })
  if (
    req.method === 'POST' &&
    (req.get('origin') !== 'http://' + req.headers.host || req.get('X-Baaki') !== '1')
  )
    return res.sendStatus(403)
  next()
})
app.get('/api/status', (_, res) => {
  res.json(publicDemo ? { configured: false, publicDemo: true } : { configured: !!getKey() })
})
app.post(
  '/api/:operation',
  express.json({ limit: '40kb' }),
  express.raw({ type: ['audio/*', 'image/*', 'application/pdf'], limit: '6mb' }),
  async (req, res) => {
    const api = sarvam(getKey())
    const type = req.get('content-type')?.split(';')[0]
    switch (req.params.operation) {
      case 'transcribe':
        return res.json(await api.transcribe(req.body, type))
      case 'parse':
        return res.json(await api.parse(req.body, type, req.query.lang))
      case 'speak':
        return res.json(await api.speak(req.body))
      case 'extract':
        return res.json(await api.extract(req.body))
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
