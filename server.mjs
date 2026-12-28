import express from 'express'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { Problem, sarvam } from './api.mjs'

const app = express()
const port = Number(process.env.PORT || 4173)
const dev = process.argv.includes('--dev')
function getKey() {
  let file = {}
  try {
    file = parseEnv(readFileSync(new URL('./.env', import.meta.url), 'utf8'))
  } catch {}
  return (process.env.SARVAM_API_KEY || file.SARVAM_API_KEY || '').trim()
}
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return res.sendStatus(403)
  res.set('Referrer-Policy', 'no-referrer')
  next()
})
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    req.method === 'POST' &&
    (req.get('origin') !== 'http://' + req.headers.host || req.get('X-Baaki') !== '1')
  )
    return res.sendStatus(403)
  next()
})
app.get('/api/status', (_, res) => res.json({ configured: !!getKey() }))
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
app.listen(port, '127.0.0.1', () => console.log('Baaki available at http://127.0.0.1:' + port))
