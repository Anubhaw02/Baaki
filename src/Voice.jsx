import React, { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { errors, useApp } from './ui.jsx'
import './voice.css'
import { guestSampleRate, guestWave, maxGuestSeconds } from './guest-audio.mjs'

async function guestClip(blob) {
  const audio = new OfflineAudioContext(1, 1, guestSampleRate)
  const decoded = await audio.decodeAudioData(await blob.arrayBuffer())
  const frames = Math.min(decoded.length, guestSampleRate * maxGuestSeconds)
  const render = new OfflineAudioContext(1, frames, guestSampleRate)
  const source = render.createBufferSource()
  source.buffer = decoded
  source.connect(render.destination)
  source.start(0)
  const mono = await render.startRendering()
  return new Blob([guestWave(mono.getChannelData(0))], { type: 'audio/wav' })
}

export function VoiceRecorder({ receive, disabled = false, onBusy = () => {} }) {
  const { t, ask, configured, guestVoice } = useApp()
  const enabled = configured || guestVoice
  const [state, setState] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const recording = useRef(null)
  const mounted = useRef(false)

  function stop() {
    const active = recording.current
    if (!active) return
    recording.current = null
    clearInterval(active.timer)
    if (active.recorder.state !== 'inactive') active.recorder.stop()
    active.stream.getTracks().forEach((track) => track.stop())
  }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      stop()
    }
  }, [])

  function change(next) {
    setState(next)
    onBusy(next !== '')
  }

  async function start() {
    if (!enabled || disabled || state) return
    let stream
    change('opening')
    setError('')
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      const chunks = []
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      recorder.onerror = () => {
        stop()
        if (mounted.current) {
          setError(errors('mic', t))
          change('')
        }
      }
      recorder.onstop = async () => {
        if (!mounted.current) return
        change('transcribe')
        try {
          const clip = new Blob(chunks, { type: recorder.mimeType.split(';')[0] })
          if (!clip.size) throw new Error('empty')
          const result = await ask('transcribe', guestVoice ? await guestClip(clip) : clip)
          if (mounted.current) receive(result)
        } catch (problem) {
          if (mounted.current) setError(errors(problem.message, t))
        } finally {
          if (mounted.current) change('')
        }
      }
      recorder.start()
      change('record')
      setElapsed(0)
      let seconds = 0
      recording.current = {
        recorder,
        stream,
        timer: setInterval(() => {
          setElapsed(++seconds)
          if (seconds >= 28) stop()
        }, 1000),
      }
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      if (mounted.current) {
        setError(errors('mic', t))
        change('')
      }
    }
  }

  return (
    <div className="voice-controls">
      <button
        type="button"
        className="outline"
        disabled={state !== 'record' && (!enabled || disabled || !!state)}
        onClick={state === 'record' ? stop : start}
      >
        {state === 'record' ? <Square /> : <Mic />}
        {state === 'record'
          ? t('Stop recording', 'रिकॉर्डिंग रोकें') + ' · ' + elapsed + '/28s'
          : state === 'transcribe'
            ? t('Transcribing…', 'लिख रहे हैं…')
            : state === 'opening'
              ? t('Opening microphone…', 'माइक खोल रहे हैं…')
              : t('Record voice', 'बोलकर रिकॉर्ड करें')}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function VoiceField({ field, label, hint, parse, apply }) {
  const { t, configured, guestVoice, ask, publicDemo } = useApp()
  const enabled = configured || guestVoice
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function setSource(source) {
    setText(source)
    setDraft(null)
    setError('')
  }
  async function suggest() {
    setBusy(true)
    setDraft(null)
    setError('')
    try {
      const result = await ask('voice-value', { text, field })
      if (!parse(result.value)) throw new Error('invalidDraft')
      setDraft(result)
    } catch (problem) {
      setError(errors(problem.message, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="voice-field">
      <summary>
        <Mic size={16} /> {label}
      </summary>
      <p>{hint}</p>
      {publicDemo && !guestVoice && (
        <p className="hint">{t('Sign in to use live voice tools.', 'बोलकर भरने के लिए साइन इन करें।')}</p>
      )}
      <VoiceRecorder disabled={busy} onBusy={setRecording} receive={(result) => setSource(result.text)} />
      <label>
        {t('Review transcript', 'लिखा हुआ नोट जाँचें')}
        <textarea
          value={text}
          maxLength={1600}
          rows={2}
          disabled={busy || recording}
          onChange={(event) => setSource(event.target.value)}
        />
      </label>
      <button
        type="button"
        className="outline"
        disabled={!enabled || busy || recording || !text.trim()}
        onClick={suggest}
      >
        {busy ? t('Reading…', 'पढ़ रहे हैं…') : t('Suggest value', 'राशि या संख्या सुझाएँ')}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {draft && (
        <div className="hint">
          <p>
            {t('Suggested value', 'सुझाव')} <strong>{draft.value}</strong> · “{draft.quote}”
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              apply(draft.value)
              setDraft(null)
            }}
          >
            {t('Use this value', 'यह मान इस्तेमाल करें')}
          </button>
        </div>
      )}
    </details>
  )
}
