import React, { useState, useContext, useEffect, useRef, createContext } from 'react'
import { X, Volume2, LoaderCircle, Pause } from 'lucide-react'

export const Context = createContext(null)
export const useApp = () => useContext(Context)
export function label(b, t) {
  return t(b.title, b.hindi || b.title)
}
export function dateLabel(b, t) {
  return new Date(b.date + 'T12:00:00').toLocaleDateString(t('en-IN', 'hi-IN'), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
export const statusText = (s, t) =>
  ({
    check: t('Needs review', 'जाँच बाकी'),
    waiting: t('Repairs pending', 'मंज़ूरी बाकी'),
    review: t('Check payment', 'भुगतान जाँचें'),
    due: t('Balance due', 'भुगतान बाकी'),
    settled: t('Settled', 'हिसाब पूरा'),
  })[s]

export function Status({ status }) {
  const { t } = useApp()
  return (
    <span className={'tag ' + status}>
      <i />
      {statusText(status, t)}
    </span>
  )
}
export function Modal({ children, title, close, wide = false }) {
  const { t } = useApp()
  const ref = useRef()
  useEffect(() => {
    const dlg = ref.current
    dlg.showModal()
    return () => dlg.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className={wide ? 'wide' : ''}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-in">
        <header className="modalhead">
          <h2>{title}</h2>
          <button className="icon" aria-label={t('Close', 'बंद करें')} onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Garment({ kind }) {
  const cloth = {
    kurta: (
      <>
        <path d="M14 6 6 10 2 25l5 2 6-12-3 20h20l-3-20 6 12 5-2-4-15-8-4z" />
        <path d="M15 6q5 11 10 0M20 12v9M12 31h16" />
      </>
    ),
    blouse: (
      <>
        <path d="m14 8-7 3-5 10 7 3 3-6-2 13h20l-2-13 3 6 7-3-5-10-7-3q-6 14-12 0Z" />
        <path d="M11 27h18M11 9q9 19 18 0M20 19v7" />
      </>
    ),
    shirt: (
      <>
        <path d="M14 6 8 9 2 19l7 4 3-5-1 16h18l-1-16 3 5 7-4-6-10-6-3z" />
        <path d="M14 6l1 8 5-3 5 3 1-8-6 5v23M23 18h4v4h-4Z" />
      </>
    ),
    pants: (
      <>
        <path d="M12 5h16l3 30H22L20 15l-2 20H9Z" />
        <path d="M12 9h16M12 16q5-2 5-6M28 16q-5-2-5-6" />
      </>
    ),
    cloth: (
      <>
        <path d="m6 10 8-4 21 5-1 21-9 3-20-5z" />
        <path d="m6 10 19 5 10-4M25 15v20M10 11l-1 20m6-19-1 20" />
      </>
    ),
  }
  return (
    <span className={'garment ' + kind}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 40 40"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {cloth[kind] || cloth.cloth}
      </svg>
    </span>
  )
}

export function errors(k, t) {
  return (
    {
      key: t(
        'Add SARVAM_API_KEY to the local .env file, then refresh this page.',
        'स्थानीय .env फ़ाइल में SARVAM_API_KEY दर्ज करके पेज रिफ़्रेश करें।',
      ),
      auth: t('Check your Sarvam key and access.', 'अपनी Sarvam कुंजी जाँचें।'),
      workspace: t(
        'Sign in to your Baaki workspace to use live voice tools.',
        'बोलकर भरने के लिए Baaki वर्कस्पेस में साइन इन करें।',
      ),
      guestLimit: t(
        'The public voice allowance has been used today. Continue manually or sign in.',
        'आज की सार्वजनिक वॉइस सीमा पूरी हो गई। हाथ से भरें या साइन इन करें।',
      ),
      guestAudio: t('Try a fresh recording under 28 seconds.', '28 सेकंड से कम की नई रिकॉर्डिंग करें।'),
      guestNote: t('Use a shorter note for guest voice.', 'अतिथि वॉइस के लिए छोटा नोट दें।'),
      credits: t('Sarvam credits have run out.', 'Sarvam क्रेडिट उपलब्ध नहीं हैं।'),
      limit: t('Sarvam is busy. Try again shortly.', 'थोड़ी देर में दोबारा कोशिश करें।'),
      empty: t(
        'No readable content. Try again or enter by hand.',
        'जानकारी नहीं मिली। दोबारा प्रयास करें या हाथ से भरें।',
      ),
      incomplete: t('Incomplete scan. Check the slip manually.', 'पर्ची पूरी नहीं पढ़ी गई। खुद जाँचें।'),
      timeout: t('The request timed out. Try manual entry.', 'समय समाप्त हुआ। हाथ से भरें।'),
      size: t('Please choose a file under 6 MB.', '6 MB से छोटी फ़ाइल चुनें।'),
      long: t('Please use a shorter slip or just one page.', 'एक छोटी पर्ची या सिर्फ़ एक पेज दें।'),
      unsupported: t(
        'Separate the batches or enter a single piece rate manually.',
        'अलग-अलग बैच भरें या एक दर खुद दर्ज करें।',
      ),
      invalidDraft: t(
        'No fields could be verified against the note. Enter them manually.',
        'जानकारी का मिलान नहीं हुआ। हाथ से भरें।',
      ),
      mic: t(
        'Microphone unavailable. Check browser permission or type your note.',
        'माइक उपलब्ध नहीं है। अनुमति जाँचें या लिखें।',
      ),
    }[k] ||
    t(
      'Could not complete the request. Try again or enter manually.',
      'अनुरोध पूरा नहीं हुआ। फिर कोशिश करें या हाथ से भरें।',
    )
  )
}
async function ask(path, payload) {
  const file = payload instanceof Blob
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'X-Baaki': '1', 'Content-Type': file ? payload.type : 'application/json' },
    body: file ? payload : JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

export function useSarvam() {
  const [configured, setConfigured] = useState(null)
  const [publicDemo, setPublicDemo] = useState(false)
  const [guestVoice, setGuestVoice] = useState(false)
  const [workspaceAvailable, setWorkspaceAvailable] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [entries, setEntries] = useState([])
  const refresh = async () => {
    try {
      const status = await fetch('/api/status', { cache: 'no-store' }).then((r) => r.json())
      setConfigured(!!status.configured)
      setPublicDemo(status.publicDemo === true)
      setGuestVoice(status.guestVoice === true)
      setWorkspaceAvailable(status.workspace === true)
      setSignedIn(status.signedIn === true)
      return status
    } catch {
      setConfigured(null)
    }
  }
  useEffect(() => {
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  async function request(path, payload, demo = false) {
    const log = (entry) => setEntries((previous) => [{ ...entry, demo }, ...previous].slice(0, 20))
    try {
      const data = await ask(path, payload)
      if (!data.receipt) throw new Error('upstream')
      log(data.receipt)
      return data
    } catch (e) {
      if (e.message === 'key' || e.message === 'workspace') setConfigured(false)
      log({ operation: path.split('?')[0], error: e.message || 'upstream', at: Date.now() })
      throw e
    }
  }
  return { configured, publicDemo, guestVoice, workspaceAvailable, signedIn, refresh, entries, ask: request }
}
export function Listen({ text }) {
  const { t, configured, notify, lang, ask, showSarvam } = useApp()
  const [state, set] = useState('')
  const active = useRef(null)
  useEffect(() => {
    set('')
    return () => {
      active.current?.pause?.()
      active.current = null
    }
  }, [text])
  async function play() {
    if (active.current) {
      active.current.pause?.()
      active.current = null
      set('')
      return
    }
    if (!configured) {
      showSarvam()
      return
    }
    set('loading')
    const token = {}
    active.current = token
    try {
      const data = await ask('speak', { text, lang })
      if (active.current !== token) return
      const audio = new Audio('data:audio/wav;base64,' + data.audio)
      active.current = audio
      audio.onended = () => {
        active.current = null
        set('')
      }
      set('playing')
      await audio.play()
    } catch (e) {
      notify(errors(e.message, t))
      set('')
      active.current = null
    }
  }
  return (
    <button
      className="link listen"
      type="button"
      onClick={play}
      title={t('Listen with Sarvam Bulbul', 'Sarvam Bulbul से सुनें')}
    >
      {state === 'playing' ? <Pause /> : state ? <LoaderCircle className="spin" /> : <Volume2 />}
      {state ? t('Stop', 'रोकें') : t('Listen', 'सुनें')}
    </button>
  )
}
