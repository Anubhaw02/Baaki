import React, { useState, useEffect, useRef } from 'react'
import { Mic, FileUp, Square, Sparkles, LoaderCircle, Trash2, Pencil, Info, ArrowRight } from 'lucide-react'
import { useApp, Modal, errors, Garment } from './ui.jsx'
import { exampleNote } from './services.mjs'
import { Receipts } from './Sarvam.jsx'
import { paise, valid } from './settlement.mjs'

const empty = {
  title: '',
  client: '',
  kind: 'kurta',
  pieces: '',
  rate: '',
  returned: '0',
  paid: '0',
  transfer: '0',
  note: '',
}
const today = () => new Date().toLocaleDateString('sv-SE')
export function Editor({ original, initialMode, save, remove, close }) {
  const { t, configured, publicDemo, lang, ask } = useApp()
  const [data, set] = useState(() =>
    original
      ? {
          ...original,
          rate: original.rate / 100,
          paid: original.paid / 100,
          transfer: original.transfer / 100,
        }
      : { ...empty, date: today() },
  )
  const [mode, go] = useState(initialMode)
  const [quotes, setQuotes] = useState({})
  const [receipts, track] = useState(original?.receipts || [])
  const [sourceMode, setSource] = useState(null)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState('')
  const [elapsed, tick] = useState(0)
  const [confirmDrop, drop] = useState(false)
  const rec = useRef()
  const mounted = useRef(true)
  const fieldRefs = useRef()
  const update = (key, value) => {
    set((d) => ({ ...d, [key]: value }))
    setQuotes((q) => (key === 'note' ? {} : Object.fromEntries(Object.entries(q).filter(([k]) => k !== key))))
    if (key === 'note' && !value.trim() && !original) track([])
    fail('')
  }
  const changeMode = (m) => {
    go(m)
    fail('')
  }
  useEffect(
    () => () => {
      mounted.current = false
      stop()
    },
    [],
  )
  function stop() {
    const x = rec.current
    if (x) {
      clearInterval(x.interval)
      if (x.recorder.state !== 'inactive') x.recorder.stop()
      x.stream.getTracks().forEach((track) => track.stop())
      rec.current = null
    }
  }
  async function record() {
    if (rec.current) {
      stop()
      return
    }
    let stream
    try {
      setBusy('opening')
      fail('')
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      const chunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onstop = async () => {
        if (!mounted.current) return
        setBusy('transcribe')
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType.split(';')[0] })
          const r = await ask('transcribe', blob)
          track((entries) => [...entries, r.receipt])
          update('note', data.note ? data.note + '\n' + r.text : r.text)
        } catch (e) {
          fail(errors(e.message, t))
        } finally {
          setBusy('')
        }
      }
      recorder.start()
      let i = 0
      tick(0)
      setBusy('record')
      rec.current = {
        stream,
        recorder,
        interval: setInterval(() => {
          tick(++i)
          if (i === 28) stop()
        }, 1000),
      }
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      fail(errors('mic', t))
      setBusy('')
    }
  }
  async function upload(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 6 * 1024 * 1024) {
      fail(errors('size', t))
      return
    }
    setBusy('parse')
    fail('')
    try {
      const r = await ask('parse?lang=' + lang, file)
      track((entries) => [...entries, r.receipt])
      update('note', data.note ? data.note + '\n' + r.text : r.text)
    } catch (e) {
      fail(errors(e.message, t))
    } finally {
      setBusy('')
    }
  }
  async function extract() {
    setBusy('extract')
    fail('')
    try {
      const r = await ask('extract', { text: data.note })
      track((entries) => [...entries, r.receipt])
      setSource(mode)
      set((d) => ({
        ...d,
        ...Object.fromEntries(
          ['title', 'client', 'rate', 'pieces', 'returned', 'paid', 'transfer'].map((k) => [
            k,
            r.draft[k] ?? '',
          ]),
        ),
      }))
      setQuotes(r.quotes)
      go('manual')
    } catch (e) {
      fail(errors(e.message, t))
    } finally {
      setBusy('')
    }
  }
  function submit(e) {
    e.preventDefault()
    const b = {
      ...data,
      receipts,
      id: original?.id || crypto.randomUUID(),
      title: data.title.trim(),
      client: data.client.trim(),
      note: data.note.trim(),
      pieces: Number(data.pieces),
      rate: paise(data.rate),
      returned: Number(data.returned),
      paid: paise(data.paid),
      transfer: paise(data.transfer),
      accepted: null,
      applied: null,
    }
    if (original) {
      if (original.pieces === b.pieces && original.returned === b.returned) b.accepted = original.accepted
      if (original.transfer === b.transfer) b.applied = original.applied
      if (b.title !== original.title) delete b.hindi
      if (b.paid !== original.paid) b.payments = []
    }
    if (!valid(b) || !b.title || !b.client || !b.date) {
      fail(
        t(
          'Check your entries. Repairs cannot exceed pieces delivered.',
          'जानकारी जाँचें। मरम्मत कुल पीस से ज़्यादा नहीं हो सकती।',
        ),
      )
      return
    }
    save(b)
  }
  const fields = [
    ['title', t('Batch name', 'बैच का नाम'), t('e.g. Kurta stitching', 'जैसे कुर्ता सिलाई')],
    ['client', t('Contractor', 'ठेकेदार'), t('Name or alias', 'नाम या उपनाम')],
    ['date', t('Delivery date', 'देने की तारीख़')],
    ['pieces', t('Total pieces delivered', 'कुल दिए पीस')],
    ['rate', t('Rate per piece (₹)', 'प्रति पीस दर (₹)')],
    ['returned', t('Returned for repair', 'सुधार के लिए वापस')],
    ['paid', t('Confirmed payments (₹)', 'पक्का भुगतान (₹)')],
    ['transfer', t('Unassigned payment (₹)', 'अस्पष्ट भुगतान (₹)')],
  ]
  const voice = mode === 'voice'
  const manual = mode === 'manual'
  return (
    <Modal close={close} title={original ? t('Edit batch', 'बैच बदलें') : t('New batch', 'नया बैच')}>
      {!original && (
        <div className="tabs">
          {[
            ['manual', Pencil, t('Manual', 'खुद भरें')],
            ['voice', Mic, t('Voice or text', 'बोलें या लिखें')],
            ['scan', FileUp, t('Scan slip', 'पर्ची पढ़ें')],
          ].map(([key, Icon, title]) => (
            <button
              disabled={!!busy}
              className={mode === key ? 'chosen' : ''}
              key={key}
              onClick={() => changeMode(key)}
            >
              <Icon />
              {title}
            </button>
          ))}
        </div>
      )}
      {!manual ? (
        <section className="entry">
          <div className="model-line">
            <Sparkles />
            {voice ? 'Saaras v4' : 'Sarvam Vision'} → Sarvam 105B
          </div>
          <p className="desc">
            {voice
              ? t(
                  'Describe one batch in Hindi, English or Hinglish. Include the rate, number of pieces, repairs and payments.',
                  'एक बैच का वर्णन हिंदी, अंग्रेज़ी या हिंग्लिश में करें। दर, पीस, मरम्मत और भुगतान बताएँ।',
                )
              : t(
                  'Upload one clear job slip. Use the display language that matches the slip.',
                  'एक साफ़ पर्ची दें। पर्ची के अनुसार ऐप की भाषा चुनें।',
                )}
          </p>
          {configured ? (
            <p className="hint">
              <Info />
              {t(
                'Recording, uploading or extracting sends that input to Sarvam. Get permission first and remove sensitive details.',
                'रिकॉर्डिंग, अपलोड या जानकारी निकालने पर डेटा Sarvam को जाता है। पहले अनुमति लें और निजी जानकारी हटाएँ।',
              )}
            </p>
          ) : (
            <p className="hint">
              <Info />
              {publicDemo
                ? t(
                    'Live Sarvam tools are available in the local app. Choose Manual to enter a batch here.',
                    'Sarvam के लाइव टूल स्थानीय ऐप में उपलब्ध हैं। यहाँ बैच दर्ज करने के लिए खुद भरें चुनें।',
                  )
                : errors('key', t)}
            </p>
          )}
          {voice ? (
            <button
              className={'recordbtn ' + (busy === 'record' ? 'active' : '')}
              disabled={!configured || (!!busy && busy !== 'record')}
              onClick={record}
            >
              {busy === 'record' ? (
                <>
                  <Square />
                  {t('Stop', 'रोकें')} · {elapsed}/28s
                </>
              ) : (
                <>
                  <Mic />
                  {t('Record up to 28 seconds', '28 सेकंड तक रिकॉर्ड करें')}
                </>
              )}
            </button>
          ) : (
            <>
              <input
                hidden
                ref={fieldRefs}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={upload}
              />
              <button
                className="recordbtn"
                disabled={!configured || !!busy}
                onClick={() => fieldRefs.current.click()}
              >
                <FileUp />
                {t('Choose a photo or PDF · 6 MB max', 'फ़ोटो या PDF चुनें · 6 MB तक')}
              </button>
            </>
          )}
          {busy && busy !== 'record' && (
            <p role="status">
              <LoaderCircle className="spin" />{' '}
              {busy === 'parse'
                ? t('Reading with Sarvam Vision…', 'Sarvam Vision पर्ची पढ़ रहा है…')
                : busy === 'extract'
                  ? t('Drafting with Sarvam 105B…', 'Sarvam 105B जानकारी भर रहा है…')
                  : busy === 'transcribe'
                    ? t('Transcribing with Saaras…', 'Saaras लिख रहा है…')
                    : t('Opening microphone…', 'माइक चालू हो रहा है…')}
            </p>
          )}
          <label>
            {t('Check the source text', 'मूल नोट जाँचें')}
            <textarea
              rows={5}
              value={data.note}
              disabled={!!busy}
              maxLength={6000}
              onChange={(e) => update('note', e.target.value)}
              placeholder={t('Write or paste the details here…', 'यहाँ जानकारी लिखें…')}
            />
          </label>
          {!!receipts.length && <Receipts entries={receipts.slice(-1)} />}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="modalbar">
            <button
              className="link"
              disabled={!!busy || !!data.note.trim()}
              onClick={() => update('note', exampleNote(t))}
            >
              {t('Use example note', 'उदाहरण भरें')}
            </button>
            <button
              className="primary"
              onClick={extract}
              disabled={!!busy || !configured || !data.note.trim() || data.note.length > 6000}
            >
              <Sparkles />
              {t('Extract details', 'जानकारी निकालें')}
            </button>
          </div>
        </section>
      ) : (
        <form onSubmit={submit}>
          {sourceMode && (
            <button className="link" type="button" onClick={() => changeMode(sourceMode)}>
              ← {t('Back to source', 'मूल नोट पर लौटें')}
            </button>
          )}
          {receipts.length > 0 && (
            <details className="batch-proof">
              <summary>
                {t('Sarvam AI requests', 'Sarvam AI अनुरोध')} · {receipts.length}
              </summary>
              <Receipts entries={receipts} />
            </details>
          )}
          {original?.id.startsWith('sample-') && (
            <p className="hint">
              <Info />
              {t(
                'You are editing a sample. Use New batch for personal records.',
                'यह नमूना है। निजी काम के लिए नया बैच बनाएँ।',
              )}
            </p>
          )}
          {Object.keys(quotes).length > 0 && (
            <p className="hint">
              <Info />
              {t(
                'Sarvam 105B draft. Check every value against its quote. Confirm the date and fill any blanks, including zeros.',
                'Sarvam 105B का प्रारूप। हर जानकारी मूल नोट से जाँचें। तारीख़ जाँचें और शून्य समेत खाली खाने भरें।',
              )}
            </p>
          )}
          <div className="garmentrow">
            {['kurta', 'blouse', 'shirt', 'cloth', 'pants'].map((k, i) => (
              <button
                key={k}
                type="button"
                aria-pressed={data.kind === k}
                aria-label={t(
                  ['Kurta', 'Blouse', 'Shirt', 'Fabric', 'Trousers'][i],
                  ['कुर्ता', 'ब्लाउज़', 'शर्ट', 'कपड़ा', 'पतलून'][i],
                )}
                onClick={() => update('kind', k)}
              >
                <Garment kind={k} />
              </button>
            ))}
          </div>
          <div className="formgrid">
            {fields.map(([k, title, ex]) => {
              const whole = k === 'pieces' || k === 'returned'
              return (
                <label key={k}>
                  {title}
                  <input
                    name={k}
                    value={data[k]}
                    type={ex ? 'text' : k === 'date' ? 'date' : 'number'}
                    maxLength={80}
                    placeholder={ex}
                    min={k === 'pieces' ? 1 : k === 'rate' ? 0.01 : k === 'date' ? '1900-01-01' : 0}
                    max={
                      k === 'returned'
                        ? data.pieces
                        : k === 'date'
                          ? '2100-12-31'
                          : whole || k === 'rate'
                            ? 1e6
                            : 1e10
                    }
                    step={whole || k === 'date' ? 1 : 0.01}
                    required
                    onChange={(e) => update(k, e.target.value)}
                  />
                  {quotes[k] && <small>“{quotes[k]}”</small>}
                </label>
              )
            })}
          </div>
          <p className="helper">
            {t(
              'Count repaired pieces only once in the total. Keep the unassigned payment separate from confirmed payments. Use 0 if none.',
              'सुधारे पीस कुल में एक बार गिनें। अस्पष्ट भुगतान को पक्के भुगतान में न जोड़ें। नहीं है तो 0 भरें।',
            )}
          </p>
          <label>
            {t('Source note (optional)', 'मूल नोट (वैकल्पिक)')}
            <textarea
              rows={2}
              maxLength={6000}
              value={data.note}
              onChange={(e) => update('note', e.target.value)}
            />
          </label>
          {original?.payments?.length > 0 && paise(data.paid) !== original.paid && (
            <p className="error">
              {t(
                'Editing the paid total will replace the individual payment entries for this batch.',
                'कुल राशि में बदलाव से इस बैच का पुराना भुगतान विवरण हटेगा।',
              )}
            </p>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <p className="helper">
            {t(
              'Saved in this browser. Anyone using this browser profile can access these records.',
              'इसी ब्राउज़र में सेव होगा। इस प्रोफ़ाइल का उपयोग करने वाले ये रिकॉर्ड देख सकते हैं।',
            )}
          </p>
          <div className="modalbar">
            {original ? (
              <button className="link danger" type="button" onClick={() => drop(true)}>
                <Trash2 />
                {t('Delete', 'हटाएँ')}
              </button>
            ) : (
              <button type="button" className="ghost" onClick={close}>
                {t('Cancel', 'रद्द करें')}
              </button>
            )}
            <button className="primary">
              {original ? t('Save changes', 'बदलाव सेव करें') : t('Save batch', 'बैच सेव करें')}
              <ArrowRight />
            </button>
          </div>
          {confirmDrop && (
            <div className="deletebox">
              <p>
                {t('Permanently remove this batch and its payments?', 'यह बैच और इसके भुगतान हमेशा के लिए हटाएँ?')}
              </p>
              <button type="button" className="outline" onClick={() => drop(false)}>
                {t('Keep', 'रखें')}
              </button>{' '}
              <button type="button" className="danger outline" onClick={remove}>
                {t('Yes, delete', 'हाँ, हटाएँ')}
              </button>
            </div>
          )}
        </form>
      )}
    </Modal>
  )
}
