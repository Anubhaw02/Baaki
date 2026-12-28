import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Wallet,
  FileText,
  ChevronDown,
  Languages,
  CircleHelp,
  Check,
  Plus,
  Mic,
  Search,
  SlidersHorizontal,
  ChevronRight,
  Database,
  RotateCcw,
  ShieldCheck,
  Printer,
  Copy,
  X,
  Info,
  Trash2,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/noto-sans-devanagari'
import './style.css'
import './modal.css'
import { samples, reconcile, paise, money as m, valid } from './settlement.mjs'
import { Context, useApp, useSarvam, Status, label, dateLabel, Modal, Garment, statusText } from './ui.jsx'
import { Settlement, Scenarios, statement } from './Batch.jsx'
import { Editor } from './Editor.jsx'
import { SarvamPanel, SarvamButton } from './Sarvam.jsx'
import { Guide } from './Guide.jsx'
import { VoiceField } from './Voice.jsx'
import { WorkspaceLogin, useCloudLedger, workspaceRequest } from './Workspace.jsx'
import './guide.css'

function Dropdown({ children, name, icon, ariaLabel }) {
  const [open, set] = useState(false)
  const ref = useRef()
  useEffect(() => {
    const outside = (e) => {
      if (!ref.current?.contains(e.target) || e.key === 'Escape') set(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', outside)
    }
  }, [])
  return (
    <div className="dropdown" ref={ref}>
      <button
        className={name ? 'picker' : 'icon'}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {icon}
        {name}
        {name && <ChevronDown className="down" />}
      </button>
      {open && (
        <div className="menu" onClick={() => set(false)}>
          {children}
        </div>
      )}
    </div>
  )
}

function LedgerList({ list, current, choose }) {
  const { t } = useApp()
  const [query, search] = useState('')
  const [filter, filterBy] = useState('')
  const validRows = list.filter(
    (b) =>
      (!filter || reconcile(b).status === filter) &&
      [b.title, b.hindi, b.client].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  )
  return (
    <aside className="card batches">
      <div className="listhead">
        <h2>
          {t('Batches', 'बैच')} <small>{list.length}</small>
        </h2>
        <Dropdown icon={<SlidersHorizontal />} ariaLabel={t('Filter batches', 'बैच फ़िल्टर')}>
          {['', 'check', 'due', 'waiting', 'review', 'settled'].map((s) => (
            <button key={s} onClick={() => filterBy(s)}>
              {s ? statusText(s, t) : t('All batches', 'सभी बैच')}
              {filter === s && <Check />}
            </button>
          ))}
        </Dropdown>
      </div>
      <label className="search">
        <Search />
        <input
          value={query}
          placeholder={t('Search batches…', 'बैच खोजें…')}
          type="search"
          aria-label={t('Search batches', 'बैच खोजें')}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {filter && (
        <button className="tag" onClick={() => filterBy('')}>
          {statusText(filter, t)} <X />
        </button>
      )}
      <div className="list">
        {validRows.map((b) => (
          <button
            key={b.id}
            onClick={() => choose(b.id)}
            className={'batchitem ' + (current === b.id ? 'selected' : '')}
            aria-current={current === b.id}
          >
            <Garment kind={b.kind} />
            <div>
              <b>{label(b, t)}</b>
              <small>{b.client}</small>
              <Status status={reconcile(b).status} />
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
      {!validRows.length && <p className="quiet">{t('No matching batches.', 'कोई बैच नहीं मिला।')}</p>}
    </aside>
  )
}

function Records({ list, tab, view }) {
  const { t } = useApp()
  return (
    <section className="card records">
      {list.map((b) => {
        const { min, max, questions, status } = reconcile(b)
        return (
          <button className="line" key={b.id} onClick={() => view(b)}>
            <Garment kind={b.kind} />
            <div>
              <b>{label(b, t)}</b>
              <small>
                {b.client} · {dateLabel(b, t)}
              </small>
            </div>
            <Status status={status} />
            <div className="fig">
              {tab === 'payments' ? (
                <>
                  <b>{m(b.paid + (b.applied ?? 0))}</b>
                  <small>{t('Payments recorded', 'दर्ज भुगतान')}</small>
                </>
              ) : (
                <>
                  <b>
                    {m(min)}
                    {questions.length > 0 && ' – ' + m(max)}
                  </b>
                  <small>{t('Balance', 'बकाया')}</small>
                </>
              )}
            </div>
            <ChevronRight />
          </button>
        )
      })}
    </section>
  )
}

function Payment({ b, save, close }) {
  const { t } = useApp()
  const [amount, set] = useState('')
  const [error, fail] = useState(false)
  const previous = b.payments || []
  const base = b.paid - previous.reduce((sum, p) => sum + p.amount, 0)
  function submit(e) {
    e.preventDefault()
    const value = paise(amount)
    if (!value || value < 0 || b.paid + value > 1e12) {
      fail(true)
      return
    }
    save({
      ...b,
      paid: b.paid + value,
      payments: [...previous, { id: crypto.randomUUID(), amount: value, at: Date.now() }],
    })
  }
  return (
    <Modal title={t('Record payment', 'भुगतान जोड़ें')} close={close}>
      <h3>
        {label(b, t)} · {b.client}
      </h3>
      <div className="record">
        <span>{t('Initial payments', 'शुरुआती भुगतान')}</span>
        <b>{m(base)}</b>
      </div>
      {previous.map((p) => (
        <div className="record" key={p.id}>
          <span>{new Date(p.at).toLocaleDateString()}</span>
          <b>{m(p.amount)}</b>
          <button
            className="icon danger"
            aria-label={t('Reverse payment', 'भुगतान वापस लें')}
            onClick={() => {
              if (confirm(t('Remove this payment?', 'यह भुगतान हटाएँ?')))
                save({ ...b, paid: b.paid - p.amount, payments: previous.filter((x) => x.id !== p.id) })
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {b.transfer > 0 && (
        <p className="hint">
          <Info />
          {t(
            'The separate ' + m(b.transfer) + ' payment is handled in Balance check. Do not add it again.',
            m(b.transfer) + ' अलग भुगतान की जाँच बैच में करें। इसे फिर से न जोड़ें।',
          )}
        </p>
      )}
      <form onSubmit={submit}>
        <VoiceField
          field="payment"
          label={t('Enter payment by voice', 'बोलकर भुगतान भरें')}
          hint={t('Say the amount you received in this new payment.', 'इस नए भुगतान में मिली राशि बताएँ।')}
          parse={(raw) => {
            const value = paise(raw)
            return Number.isSafeInteger(value) && value > 0 && b.paid + value <= 1e12
          }}
          apply={(raw) => {
            set(raw)
            fail(false)
          }}
        />
        <label>
          {t('New payment received (₹)', 'नया भुगतान (₹)')}
          <input
            autoFocus
            type="number"
            required
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {error && <p className="error">{t('Enter a valid amount.', 'सही राशि भरें।')}</p>}
        <div className="modalbar">
          <button type="button" className="ghost" onClick={close}>
            {t('Cancel', 'रद्द करें')}
          </button>
          <button className="primary">{t('Save payment', 'भुगतान सेव करें')}</button>
        </div>
      </form>
    </Modal>
  )
}

function Statement({ b, close, demo }) {
  const { t, notify } = useApp()
  const text = (demo ? t('SAMPLE · ', 'नमूना · ') : '') + 'Baaki\n' + statement(b, t)
  return (
    <Modal title={t('Batch statement', 'बैच विवरण')} close={close}>
      <div className="printout">{text}</div>
      <div className="modalbar">
        <button
          className="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              notify(t('Copied', 'कॉपी हुआ'))
            } catch {
              notify(t('Select the text to copy it.', 'कॉपी करने के लिए विवरण चुनें।'))
            }
          }}
        >
          <Copy />
          {t('Copy', 'कॉपी करें')}
        </button>
        <button className="primary" onClick={() => window.print()}>
          <Printer />
          {t('Print or save PDF', 'प्रिंट या PDF सेव करें')}
        </button>
      </div>
    </Modal>
  )
}

function initial() {
  try {
    const data = JSON.parse(localStorage.getItem('baaki.v1'))
    if (data && [...data.mine, ...data.sample].every(valid)) return data
  } catch {}
  return { mine: [], sample: samples, demo: true, hi: false }
}
function App() {
  const [db, change] = useState(initial)
  const { hi } = db
  const t = (en, hin) => (hi ? hin : en)
  const [view, setView] = useState({
    tab: 'ledger',
    id: db.selected,
    demo: db.demo,
    modal: null,
    mobileList: false,
  })
  const { tab, id, demo, modal, mobileList } = view
  const sarvam = useSarvam()
  const cloud = useCloudLedger(sarvam.signedIn)
  const [message, msg] = useState('')
  const timer = useRef()
  const importInput = useRef(null)
  const mine = sarvam.signedIn ? cloud.ledger?.batches || [] : db.mine
  const list = demo ? db.sample : mine
  const current = list.find((b) => b.id === id) || list[0]
  const notify = (text) => {
    clearTimeout(timer.current)
    msg(text)
    timer.current = setTimeout(() => msg(''), 4200)
  }
  // Only navigation goes in browser history. Back never replays financial changes.
  function visit(changes, replace = false) {
    const next = { ...view, modal: null, ...changes }
    history[replace ? 'replaceState' : 'pushState']({ baaki: next }, '')
    setView(next)
    if (!next.modal && !view.modal) window.scrollTo(0, 0)
  }
  const open = (modal) => visit({ modal })
  const close = () => history.back()
  useEffect(() => {
    history.replaceState({ baaki: view }, '')
    const restore = (e) => {
      if (e.state?.baaki) setView(e.state.baaki)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    if (modal) sarvam.refresh()
  }, [modal])
  useEffect(() => {
    document.documentElement.lang = hi ? 'hi' : 'en'
  }, [hi])
  const items = [
    ['ledger', BookOpen, t('Work ledger', 'काम का हिसाब')],
    ['payments', Wallet, t('Payments', 'भुगतान')],
    ['statements', FileText, t('Statements', 'विवरण')],
  ]
  function commit(next) {
    try {
      localStorage.setItem('baaki.v1', JSON.stringify(next))
      change(next)
      return true
    } catch {
      notify(
        t('Browser storage unavailable. Changes were not saved.', 'ब्राउज़र में जगह नहीं है। बदलाव सेव नहीं हुए।'),
      )
      return false
    }
  }
  function choose(id) {
    visit({ id, mobileList: false })
  }
  function switchLedger(sample) {
    if (commit({ ...db, demo: sample, selected: null }))
      visit({ demo: sample, id: null, tab: 'ledger', mobileList: false })
  }
  async function saveMine(batches, changes) {
    if (!sarvam.signedIn) return commit({ ...db, ...changes, mine: batches })
    try {
      await cloud.save(batches)
      return true
    } catch (problem) {
      const messages = {
        conflict: t(
          'Another tab saved changes. Copy your draft and reload before trying again.',
          'दूसरे टैब में बदलाव हुए हैं। अपना ड्राफ़्ट कॉपी करके पेज फिर खोलें।',
        ),
        busy: t('A save is in progress. Please wait.', 'बदलाव सेव हो रहे हैं। कुछ देर रुकें।'),
        workspace: t(
          'Your session expired. Sign in again before saving.',
          'सेशन समाप्त हुआ। सेव करने से पहले फिर साइन इन करें।',
        ),
      }
      notify(
        messages[problem.message] ||
          t('Could not save to the workspace. Try again.', 'वर्कस्पेस में सेव नहीं हुआ। फिर कोशिश करें।'),
      )
      return false
    }
  }
  async function update(b, info) {
    const batches = list.map((entry) => (b.id === entry.id ? b : entry))
    const saved = demo
      ? commit({ ...db, demo, selected: b.id, sample: batches })
      : await saveMine(batches, { demo, selected: b.id })
    if (!saved) return
    if (info) notify(info)
    if (modal) close()
  }
  async function create(b) {
    if (!(await saveMine([b, ...mine], { selected: b.id, demo: false }))) return
    visit({ tab: 'ledger', demo: false, id: b.id, mobileList: false }, true)
    window.scrollTo(0, 0)
    notify(t('Batch saved to My ledger', 'बैच मेरे खाते में सेव हुआ'))
  }
  async function remove() {
    const batches = list.filter((entry) => entry.id !== current.id)
    const saved = demo
      ? commit({ ...db, selected: null, sample: batches })
      : await saveMine(batches, { selected: null })
    if (!saved) return
    visit({ id: null }, true)
  }
  function exportLedger() {
    const blob = new Blob([JSON.stringify({ format: 'baaki-ledger-v1', batches: mine }, null, 2)], {
      type: 'application/json',
    })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.href = url
    link.download = 'baaki-ledger.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importLedger(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file || !sarvam.signedIn) return
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('size')
      const backup = JSON.parse(await file.text())
      if (
        backup?.format !== 'baaki-ledger-v1' ||
        !Array.isArray(backup.batches) ||
        backup.batches.some((batch) => !batch || !valid(batch) || typeof batch.id !== 'string')
      ) {
        throw new Error('invalid')
      }
      const ids = new Set(mine.map((batch) => batch.id))
      const additions = backup.batches.filter((batch) => {
        if (ids.has(batch.id)) return false
        ids.add(batch.id)
        return true
      })
      if (!additions.length) {
        notify(t('There are no new batches in this file.', 'इस फ़ाइल में कोई नया बैच नहीं है।'))
        return
      }
      if (await saveMine([...mine, ...additions], {})) {
        notify(t('Imported ' + additions.length + ' batches.', additions.length + ' बैच जोड़े गए।'))
      }
    } catch {
      notify(t('Choose a valid Baaki ledger export under 2 MB.', '2 MB से छोटी सही Baaki खाता फ़ाइल चुनें।'))
    }
  }
  const openNew = () => open('manual')
  const showWorkspace = () => open('workspace')
  async function signOut() {
    try {
      await workspaceRequest('signout', 'POST')
      await sarvam.refresh()
      switchLedger(true)
    } catch {
      notify(t('Could not sign out. Try again.', 'साइन आउट नहीं हुआ। फिर कोशिश करें।'))
    }
  }
  const title = items.find((x) => x[0] === tab)[2]
  const details = tab === 'ledger'
  const paying = tab === 'payments'
  return (
    <Context.Provider
      value={{
        t,
        lang: hi ? 'hi-IN' : 'en-IN',
        ...sarvam,
        notify,
        showWorkspace,
        showSarvam: () => open('sarvam'),
      }}
    >
      <header className="top">
        <div className="frame">
          <button
            className="brand"
            onClick={() => {
              visit({ tab: 'ledger', mobileList: false })
            }}
          >
            <img src="/mark.svg" alt="" />
            Baaki
          </button>
          <nav>
            {items.map(([key, Icon, name]) => (
              <button
                className={tab === key ? 'on' : ''}
                key={key}
                onClick={() => {
                  if (key !== tab || mobileList) visit({ tab: key, mobileList: false })
                }}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="tools">
            {sarvam.workspaceAvailable && (
              <button
                className="outline workspace-access"
                onClick={sarvam.signedIn ? signOut : showWorkspace}
              >
                <Database />
                <span>{sarvam.signedIn ? t('Sign out', 'साइन आउट') : t('Sign in', 'साइन इन')}</span>
              </button>
            )}
            <SarvamButton />
            <Dropdown icon={<Languages />} name={t('English', 'हिन्दी')}>
              {[false, true].map((h) => (
                <button key={String(h)} onClick={() => commit({ ...db, hi: h })}>
                  {h ? 'हिन्दी' : 'English'}
                  {h === hi && <Check />}
                </button>
              ))}
            </Dropdown>
            <div className="divider" />
            <button
              className="icon"
              onClick={() => open('help')}
              aria-label={t('How Baaki works', 'Baaki कैसे काम करता है')}
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main className="frame">
        <div className="pagehead">
          <div>
            <div className="page-title">
              <h1>{title}</h1>
              <Dropdown
                icon={<Database />}
                name={demo ? t('Sample data', 'नमूना') : t('My ledger', 'मेरा खाता')}
              >
                <button onClick={() => switchLedger(false)}>
                  {t('My ledger', 'मेरा खाता')}
                  {!demo && <Check />}
                </button>
                <button onClick={() => switchLedger(true)}>
                  {t('Sample data', 'नमूना')}
                  {demo && <Check />}
                </button>
                {demo && (
                  <button
                    onClick={() => {
                      if (confirm(t('Restore the original sample batches?', 'नमूने फिर से शुरू करें?'))) {
                        if (commit({ ...db, demo: true, sample: samples, selected: null }))
                          visit({ id: null, tab: 'ledger', mobileList: false })
                      }
                    }}
                  >
                    <RotateCcw />
                    {t('Reset sample', 'नमूना रीसेट करें')}
                  </button>
                )}
              </Dropdown>
            </div>
            <p>
              {details
                ? t(
                    'Track your piecework and check what’s left to be paid.',
                    'पीस के हिसाब से काम और बाकी भुगतान की जाँच करें।',
                  )
                : paying
                  ? t('Choose a batch to review or record a payment.', 'भुगतान देखने या जोड़ने के लिए बैच चुनें।')
                  : t(
                      'Choose a batch to copy or print its statement.',
                      'विवरण कॉपी या प्रिंट करने के लिए बैच चुनें।',
                    )}{' '}
              {details && (
                <button className="link tour-link" onClick={() => open('help')}>
                  {t('See example', 'उदाहरण देखें')}
                </button>
              )}
            </p>
          </div>
          <div className="actions">
            <button className="outline" onClick={() => open('voice')}>
              <Mic />
              {t('Voice entry', 'बोलकर भरें')}
            </button>
            <button className="primary" onClick={openNew}>
              <Plus />
              {t('New batch', 'नया बैच')}
            </button>
          </div>
        </div>
        {sarvam.signedIn && !demo && cloud.state !== 'ready' && (
          <div className="hint" role="status">
            {cloud.state === 'loading'
              ? t('Loading your workspace…', 'वर्कस्पेस खुल रहा है…')
              : cloud.state === 'conflict'
                ? t(
                    'Records changed in another tab. Reload when you’re ready.',
                    'दूसरे टैब में रिकॉर्ड बदले। तैयार होने पर फिर खोलें।',
                  )
                : t('Workspace unavailable. Check your connection.', 'वर्कस्पेस उपलब्ध नहीं। कनेक्शन जाँचें।')}
            {cloud.state !== 'loading' && (
              <button className="link" onClick={cloud.reload}>
                {t('Reload records', 'रिकॉर्ड फिर लोड करें')}
              </button>
            )}
          </div>
        )}
        {!current ? (
          <section className="empty card">
            <Garment kind="kurta" />
            <h2>{t('No batches yet', 'अभी कोई बैच नहीं')}</h2>
            <p>
              {t('Start with the work you delivered and the rate per piece.', 'दिए गए काम और दर से शुरुआत करें।')}
            </p>
            <button className="primary" onClick={openNew}>
              <Plus />
              {t('New batch', 'नया बैच')}
            </button>
          </section>
        ) : details ? (
          <div className={'layout ' + (mobileList ? 'show-list' : '')}>
            <button className="switch-mobile" onClick={() => visit({ mobileList: !mobileList })}>
              <BookOpen />
              {mobileList
                ? t('Return to batch', 'बैच पर लौटें')
                : t('All batches', 'सभी बैच') + ' (' + list.length + ')'}
              <ChevronDown />
            </button>
            <LedgerList list={list} current={current.id} choose={choose} />
            <Settlement
              key={current.id}
              b={current}
              update={update}
              onEdit={() => open('edit')}
              onVoiceEdit={() => open('voiceEdit')}
              onPay={() => open('pay')}
              onStatement={() => open('statement')}
              onScenarios={() => open('scenarios')}
            />
          </div>
        ) : (
          <Records
            list={list}
            tab={tab}
            view={(b) => {
              visit({ id: b.id, modal: paying ? 'pay' : 'statement' })
            }}
          />
        )}
        <footer>
          <ShieldCheck />
          {sarvam.signedIn && !demo
            ? t('Saved in your workspace', 'वर्कस्पेस में सेव')
            : t('Saved in this browser', 'इसी ब्राउज़र में सेव')}
          {!demo && mine.length > 0 && (
            <button className="link" onClick={exportLedger}>
              {t('Export ledger', 'खाता डाउनलोड करें')}
            </button>
          )}
          {!demo && sarvam.signedIn && (
            <>
              <input
                hidden
                ref={importInput}
                type="file"
                accept=".json,application/json"
                onChange={importLedger}
              />
              <button
                className="link"
                disabled={cloud.state !== 'ready'}
                onClick={() => importInput.current?.click()}
              >
                {t('Import ledger', 'खाता आयात करें')}
              </button>
            </>
          )}
          <span>·</span>
          <button onClick={() => open('help')}>{t('How Baaki works', 'Baaki कैसे काम करता है')}</button>
        </footer>
      </main>
      {modal === 'workspace' && (
        <WorkspaceLogin
          close={close}
          onSuccess={async () => {
            const status = await sarvam.refresh()
            if (!status?.signedIn) throw new Error('workspace')
            visit({ demo: false, id: null, tab: 'ledger', mobileList: false }, true)
          }}
        />
      )}
      {(['manual', 'voice'].includes(modal) || (current && ['edit', 'voiceEdit'].includes(modal))) && (
        <Editor
          original={['edit', 'voiceEdit'].includes(modal) ? current : null}
          initialMode={modal === 'voiceEdit' ? 'voice' : modal === 'edit' ? 'manual' : modal}
          save={
            ['edit', 'voiceEdit'].includes(modal)
              ? (b) => update(b, t('Changes saved', 'बदलाव सेव हुए'))
              : create
          }
          remove={remove}
          close={close}
        />
      )}
      {current && modal === 'pay' && (
        <Payment
          b={current}
          close={close}
          save={(b) => update(b, t('Payment record updated', 'भुगतान सेव हुआ'))}
        />
      )}
      {current && modal === 'statement' && <Statement b={current} close={close} demo={demo} />}
      {modal === 'help' && <Guide close={close} />}
      {modal === 'sarvam' && <SarvamPanel close={close} />}
      {current && modal === 'scenarios' && <Scenarios b={current} close={close} />}
      {message && (
        <div
          key={message}
          role="status"
          className="toast"
          ref={(el) => {
            if (
              el &&
              el.parentElement === document.getElementById('root') &&
              document.querySelector('dialog[open]')
            ) {
              if (el.matches(':popover-open')) el.hidePopover?.()
              el.popover = 'manual'
              el.showPopover?.()
            }
          }}
        >
          {message}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
