import React, { useState, useEffect, useRef } from 'react'
import {
  AudioLines,
  ScanText,
  Sparkles,
  Volume2,
  RefreshCw,
  Play,
  CircleCheck,
  LoaderCircle,
  CircleAlert,
} from 'lucide-react'
import { Modal, useApp, errors } from './ui.jsx'
import { exampleNote, models } from './services.mjs'

const icons = { speak: Volume2, transcribe: AudioLines, extract: Sparkles, parse: ScanText }
const description = (t) => ({
  speak: t('Bulbul reads a question or balance aloud.', 'Bulbul सवाल या बाकी रकम पढ़कर सुनाता है।'),
  transcribe: t('Saaras turns speech into an editable note.', 'Saaras बोली से नोट बनाता है।'),
  extract: t(
    'Sarvam 105B suggests fields with source quotes.',
    'Sarvam 105B नोट से सबूत सहित जानकारी निकालता है।',
  ),
  parse: t('Vision reads a photo or PDF of a work slip.', 'Vision पर्ची की फ़ोटो या PDF पढ़ता है।'),
})

export function SarvamButton() {
  const { t, showSarvam, configured, publicDemo, entries } = useApp()
  const last = entries[0]
  const state = publicDemo
    ? t('Public demo', 'सार्वजनिक डेमो')
    : configured === null
      ? t('Check server', 'सर्वर जाँचें')
      : !configured
        ? t('Set up', 'सेटअप')
        : last?.error
          ? t('Check error', 'त्रुटि देखें')
          : last
            ? t('Live call', 'अनुरोध सफल')
            : t('Test', 'जाँचें')
  return (
    <button className="ai-button" onClick={showSarvam} title={state}>
      <i className={configured && last && !last.error ? 'ok' : ''} /> Sarvam AI <span>· {state}</span>
    </button>
  )
}

function Receipt({ entry }) {
  const { t } = useApp()
  return (
    <div className="receipt">
      <small>
        {entry.demo && t('Demo · ', 'डेमो · ')}
        {new Date(entry.at).toLocaleTimeString()} ·{' '}
        {entry.error ? t('Failed', 'असफल') : t('Success', 'सफल') + ' · ' + entry.ms + ' ms'}
      </small>
      {entry.id && (
        <small>
          {entry.operation === 'parse' ? t('Job ID', 'जॉब आईडी') : t('Request ID', 'अनुरोध आईडी')} ·{' '}
          <code>{entry.id}</code>
        </small>
      )}
      {entry.error && <p className="error">{errors(entry.error, t)}</p>}
    </div>
  )
}
export function Receipts({ entries }) {
  return (
    <div className="receipts">
      {entries.map((entry, i) => (
        <div key={i}>
          <b>{entry.model || models[entry.operation]}</b>
          <Receipt entry={entry} />
        </div>
      ))}
    </div>
  )
}

// No ledger input goes into the synthetic slip or the speech demo.
async function exampleSlip() {
  const sheet = document.createElement('canvas')
  sheet.width = 900
  sheet.height = 480
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 900, 480)
  ctx.fillStyle = '#142923'
  const lines = [
    'MEERA TEXTILES     /     SAMPLE JOB SLIP',
    'Work        Kurta stitching',
    'Delivered   100 pieces',
    'Rate        Rs 12 per piece',
    'Repairs     10 pieces returned',
    'Paid        Rs 960',
  ]
  lines.forEach((line, i) => {
    ctx.font = i ? '32px monospace' : 'bold 34px sans-serif'
    ctx.fillText(line, 45, 68 + 70 * i)
  })
  return new Promise((resolve, reject) =>
    sheet.toBlob((file) => (file ? resolve(file) : reject(new Error('image'))), 'image/png'),
  )
}

export function SarvamPanel({ close }) {
  const {
    t,
    configured,
    publicDemo,
    guestVoice,
    workspaceAvailable,
    showWorkspace,
    refresh,
    entries,
    ask,
    lang,
  } = useApp()
  const [running, setRunning] = useState('')
  const [demo, setDemo] = useState({})
  const [checking, check] = useState(false)
  const active = useRef(true)
  useEffect(
    () => () => {
      active.current = false
    },
    [],
  )
  const note = exampleNote(t)
  const descriptions = description(t)
  const successCount = Object.values(demo).filter((result) => result.receipt).length
  const exampleLabels = {
    title: t('Work', 'काम'),
    client: t('Contractor', 'ठेकेदार'),
    pieces: t('Delivered', 'कुल पीस'),
    rate: t('Rate per piece (₹)', 'प्रति पीस दर (₹)'),
    returned: t('For repair', 'सुधार के लिए'),
    paid: t('Confirmed (₹)', 'पक्का भुगतान (₹)'),
    transfer: t('Unassigned (₹)', 'अस्पष्ट भुगतान (₹)'),
  }
  async function run() {
    if (running || !configured) return
    setDemo({})
    let blocked = false
    async function step(operation, payload, source) {
      if (!active.current) return
      if (blocked) {
        setDemo((prev) => ({ ...prev, [operation]: { blocked: true } }))
        return
      }
      setRunning(operation)
      try {
        const data = await ask(operation === 'parse' ? 'parse?lang=en-IN' : operation, await payload(), true)
        setDemo((prev) => ({ ...prev, [operation]: { ...data, source } }))
        return data
      } catch (e) {
        blocked = ['auth', 'key', 'credits', 'limit'].includes(e.message)
        setDemo((prev) => ({ ...prev, [operation]: { error: e.message } }))
      }
    }
    try {
      const speech = await step('speak', () => ({ text: note, lang }))
      let transcript
      if (speech) {
        transcript = await step(
          'transcribe',
          () =>
            new Blob([Uint8Array.from(atob(speech.audio), (c) => c.charCodeAt(0))], { type: 'audio/wav' }),
        )
      } else {
        setDemo((prev) => ({ ...prev, transcribe: { skipped: true } }))
      }
      await step(
        'extract',
        () => ({ text: transcript?.text || note }),
        transcript
          ? t('From the transcript', 'आवाज़ से बने नोट से')
          : t('From the original example text', 'लिखे हुए उदाहरण से'),
      )
      await step('parse', exampleSlip)
    } finally {
      setRunning('')
    }
  }
  if (publicDemo) {
    return (
      <Modal title={t('Sarvam AI in Baaki', 'Baaki में Sarvam AI')} close={close}>
        <p className="hint">
          {t(
            guestVoice
              ? 'Use Voice entry or Voice edit to try Sarvam without signing in. Sign in for your private ledger, slip scanning, and read-aloud.'
              : 'Try Sample data or sign into your workspace to use live Sarvam tools.',
            guestVoice
              ? 'साइन इन किए बिना वॉइस एंट्री या वॉइस एडिट आज़माएँ। निजी खाता, पर्ची स्कैन और सुनने के लिए साइन इन करें।'
              : 'नमूना डेटा आज़माएँ या लाइव Sarvam टूल इस्तेमाल करने के लिए साइन इन करें।',
          )}
        </p>
        {workspaceAvailable && (
          <button className="primary" onClick={showWorkspace}>
            {t('Sign in to workspace', 'वर्कस्पेस में साइन इन करें')}
          </button>
        )}
        <p>
          <a href="https://github.com/Anubhaw02/Baaki#run-locally">
            {t('Local setup guide', 'अपने कंप्यूटर पर चलाने की जानकारी')}
          </a>
        </p>
      </Modal>
    )
  }
  return (
    <Modal title={t('Sarvam AI in Baaki', 'Baaki में Sarvam AI')} close={close} wide>
      <div className="connection">
        <strong>
          {configured === null
            ? t('Server unavailable', 'सर्वर उपलब्ध नहीं')
            : configured
              ? t('API key detected', 'API कुंजी मिली')
              : t('Set up live calls', 'लाइव अनुरोध चालू करें')}
        </strong>
        <button
          className="link"
          disabled={checking || !!running}
          onClick={async () => {
            check(true)
            await refresh()
            check(false)
          }}
        >
          <RefreshCw className={checking ? 'spin' : ''} />
          {t('Recheck', 'फिर जाँचें')}
        </button>
      </div>
      {!configured ? (
        <p className="hint">
          {configured === null
            ? t('Start the local Baaki server, then recheck.', 'Baaki सर्वर शुरू करें और फिर जाँचें।')
            : t(
                'In the project’s .env file, paste your private key after SARVAM_API_KEY= and save. Click Recheck. Keep your key out of chat and screenshots.',
                'प्रोजेक्ट की .env फ़ाइल में SARVAM_API_KEY= के बाद अपनी निजी कुंजी लगाकर सेव करें। फिर जाँचें दबाएँ। कुंजी चैट या स्क्रीनशॉट में न दिखाएँ।',
              )}
        </p>
      ) : (
        <p>
          {t(
            'The live demo uses credits. It reads a fictional note aloud, transcribes the audio, drafts fields and scans a separate sample slip. Your ledger stays untouched.',
            'लाइव डेमो क्रेडिट खर्च करता है। एक काल्पनिक नोट पढ़ता है, आवाज़ से जानकारी भरता है और एक नमूना पर्ची पढ़ता है। आपके खाते में बदलाव नहीं होगा।',
          )}
        </p>
      )}
      <details className="demo-note">
        <summary>{t('See the example inputs', 'नमूने देखें')}</summary>
        <p>{note}</p>
        <p>
          {t('Sample slip in English', 'अंग्रेज़ी में नमूना पर्ची')} · Meera Textiles · 100 kurtas × ₹12 · 10 returned
          · ₹960 paid
        </p>
      </details>
      <button className="primary full" disabled={!configured || !!running} onClick={run}>
        {running ? <LoaderCircle className="spin" /> : <Play />}
        {running ? t('Running live demo…', 'लाइव डेमो चल रहा है…') : t('Run live demo', 'लाइव डेमो चलाएँ')}
      </button>
      {Object.keys(demo).length > 0 && (
        <p className="hint" role="status">
          {t(
            successCount + ' of 4 demo steps succeeded. Check the results below.',
            '4 में से ' + successCount + ' चरण सफल हुए। नतीजे नीचे जाँचें।',
          )}
        </p>
      )}
      <div className="pipeline" aria-live="polite">
        {Object.keys(models).map((k) => {
          const r = demo[k]
          const Icon =
            running === k ? LoaderCircle : r?.error ? CircleAlert : r?.receipt ? CircleCheck : icons[k]
          return (
            <section key={k}>
              <span className={'bubble ' + (r?.error ? 'error' : '')}>
                <Icon className={running === k ? 'spin' : ''} />
              </span>
              <div>
                <b>{models[k]}</b>
                <small>{descriptions[k]}</small>
                {r?.receipt && <Receipt entry={r.receipt} />}
                {r?.error && <p className="error">{errors(r.error, t)}</p>}
                {r?.blocked && (
                  <small>
                    {t('Skipped after an access or usage error.', 'अनुमति या उपयोग की समस्या के कारण छोड़ दिया।')}
                  </small>
                )}
                {r?.skipped && (
                  <small>{t('Skipped because no audio was returned.', 'आवाज़ न मिलने से यह चरण छूटा।')}</small>
                )}
                {r?.audio && <audio controls src={'data:audio/wav;base64,' + r.audio} />}
                {r?.text && <p className="output">{r.text}</p>}
                {r?.draft && (
                  <>
                    <p>{r.source}</p>
                    <dl>
                      {Object.entries(r.draft).map(([key, value]) => (
                        <div key={key}>
                          <dt>{exampleLabels[key]}</dt>
                          <dd>
                            {value}
                            <small>“{r.quotes[key]}”</small>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </div>
            </section>
          )
        })}
      </div>
      <h4>
        {t('Recent requests', 'हाल के अनुरोध')} · {entries.length}
      </h4>
      <p>
        {t(
          'Last 20 attempts in this tab since refresh. A successful call confirms a response. Check the numbers yourself.',
          'इस टैब में रिफ़्रेश के बाद के आखिरी 20 प्रयास। सफल जवाब के बाद भी संख्याएँ खुद जाँचें।',
        )}
      </p>
      {entries.length ? (
        <Receipts entries={entries} />
      ) : (
        <small>{t('No requests in this session.', 'अभी तक कोई अनुरोध नहीं।')}</small>
      )}
      <button className="outline full" onClick={close}>
        {t('Back to Baaki', 'Baaki पर लौटें')}
      </button>
    </Modal>
  )
}
