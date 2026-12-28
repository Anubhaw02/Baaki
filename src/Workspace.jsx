import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, useApp } from './ui.jsx'

export async function workspaceRequest(action, method = 'GET', payload) {
  const res = await fetch('/api/workspace/' + action, {
    method,
    headers: { 'X-Baaki': '1', 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })
  if (res.status === 204) return null
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || 'upstream')
  return result
}

export function useCloudLedger(signedIn) {
  const [ledger, setLedger] = useState(null)
  const [state, setState] = useState('loading')
  const live = useRef(null)
  const saving = useRef(false)
  const connection = useRef(0)
  const reload = useCallback(async () => {
    const active = ++connection.current
    live.current = null
    setLedger(null)
    setState('loading')
    try {
      const result = await workspaceRequest('ledger')
      if (active !== connection.current) return
      live.current = result
      setLedger(result)
      setState('ready')
    } catch {
      if (active === connection.current) setState('unavailable')
    }
  }, [])
  useEffect(() => {
    if (signedIn) reload()
    else {
      connection.current++
      live.current = null
      setLedger(null)
      setState('loading')
    }
    return () => {
      connection.current++
    }
  }, [signedIn, reload])

  async function save(batches) {
    if (saving.current) throw new Error('busy')
    if (!live.current) throw new Error('unavailable')
    const active = connection.current
    saving.current = true
    try {
      const result = await workspaceRequest('ledger', 'PUT', { version: live.current.version, batches })
      if (active !== connection.current) throw new Error('unavailable')
      live.current = result
      setLedger(result)
      setState('ready')
    } catch (error) {
      if (error.message === 'conflict' && active === connection.current) {
        live.current = null
        setState('conflict')
      }
      throw error
    } finally {
      saving.current = false
    }
  }
  return { ledger, state, reload, save }
}

export function WorkspaceLogin({ close, onSuccess }) {
  const { t } = useApp()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function signIn(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await workspaceRequest('signin', 'POST', { code: code.trim() })
      setCode('')
      await onSuccess()
    } catch (problem) {
      setError(
        problem.message === 'limit'
          ? t('Too many attempts. Try again in a minute.', 'बहुत बार कोशिश हुई। एक मिनट बाद फिर कोशिश करें।')
          : t('Could not sign in. Check the workspace access code.', 'साइन इन नहीं हुआ। वर्कस्पेस कोड जाँचें।'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={t('Open your workspace', 'अपना वर्कस्पेस खोलें')} close={close}>
      <form onSubmit={signIn}>
        <p>
          {t(
            'Sign in to save your ledger and use live voice tools.',
            'खाता सेव करने और बोलकर भरने के लिए साइन इन करें।',
          )}
        </p>
        <label>
          {t('Workspace access code', 'वर्कस्पेस कोड')}
          <input
            type="password"
            autoComplete="current-password"
            value={code}
            required
            maxLength={256}
            onChange={(event) => setCode(event.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modalbar">
          <button className="primary" disabled={busy}>
            {t('Sign in', 'साइन इन करें')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
