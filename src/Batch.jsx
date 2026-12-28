import React, { useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCheck,
  CircleCheck,
  Clock3,
  FileText,
  Info,
  Layers3,
  ListChecks,
  Pencil,
  RotateCcw,
  Undo2,
  Wallet,
  Plus,
  MessagesSquare,
  TriangleAlert,
  IndianRupee,
  RefreshCcw,
} from 'lucide-react'
import { reconcile, answer, confirmed, paise, money as m } from './settlement.mjs'
import { useApp, Status, label, Modal, Listen, dateLabel } from './ui.jsx'
import { VoiceField } from './Voice.jsx'
import { Receipts } from './Sarvam.jsx'

export function describe(b, t) {
  const s = reconcile(b)
  if (s.questions.length)
    return t(
      s.questions.length === 2
        ? 'Two details could change this amount.'
        : 'One detail could change this amount.',
      s.questions.length === 2
        ? 'दो बातों की पुष्टि से यह राशि बदल सकती है।'
        : 'एक बात की पुष्टि से यह राशि बदल सकती है।',
    )
  if (s.status === 'review')
    return t('Payments exceed the accepted work. Check the entries.', 'भुगतान मंज़ूर काम से ज़्यादा है। हिसाब जाँचें।')
  if (s.pending)
    return t(s.pending + ' repaired pieces still need approval.', s.pending + ' सुधारे पीस की मंज़ूरी बाकी है।')
  if (s.status === 'due') return t('This is the balance for accepted work.', 'मंज़ूर काम के लिए यह रकम बाकी है।')
  return t('All pieces accepted and paid for.', 'सभी पीस मंज़ूर हो गए। पूरा भुगतान मिल गया।')
}

const qtext = (b, key, t) =>
  key === 'accepted'
    ? t(
        'Were all ' + b.returned + ' repaired pieces accepted?',
        'क्या सुधारे गए सभी ' + b.returned + ' पीस मंज़ूर हुए?',
      )
    : t(
        'Was the ' + m(b.transfer) + ' payment for this batch?',
        'क्या ' + m(b.transfer) + ' का भुगतान इसी बैच के लिए था?',
      )

function clarify(b, key, t) {
  return key === 'accepted'
    ? t(
        'Only count pieces the contractor approved after the repair.',
        'मरम्मत के बाद ठेकेदार ने जितने पीस मंज़ूर किए, उतने ही गिनें।',
      )
    : t(
        'This payment is separate from the ' + m(b.paid) + ' already recorded.',
        'यह भुगतान पहले दर्ज ' + m(b.paid) + ' से अलग है।',
      )
}

export function Scenarios({ b, close }) {
  const { t } = useApp()
  const { rows, questions } = reconcile(b)
  return (
    <Modal wide title={t('How the balance works', 'हिसाब कैसे बनता है')} close={close}>
      <p className="desc">
        {t(
          'Accepted pieces × rate − payments for this batch. Negative amounts need a payment check.',
          'मंज़ूर पीस × दर − इस बैच का भुगतान। ऋणात्मक राशि हो तो भुगतान जाँचें।',
        )}
      </p>
      {questions.length > 0 && (
        <p>
          {t(
            'These examples show the limits. A partial approval or a split payment can fall in between.',
            'ये न्यूनतम और अधिकतम के उदाहरण हैं। कुछ पीस या आंशिक भुगतान से बीच की राशि भी बन सकती है।',
          )}
        </p>
      )}
      <div className="scenarios">
        {rows.map((r, i) => (
          <section key={i}>
            <div>
              <b>
                {r.count} {t('accepted', 'मंज़ूर')} · {m(r.paid)} {t('paid', 'मिले')}
              </b>
              <small>
                {r.pending
                  ? t(r.pending + ' repairs pending', 'मंज़ूरी बाकी ' + r.pending)
                  : t('All pieces accepted', 'सभी मंज़ूर')}
                {b.transfer > 0 &&
                  ' · ' + t(m(r.applied) + ' of the extra payment', 'अतिरिक्त भुगतान से ' + m(r.applied))}
              </small>
              <small>
                {r.count} × {m(b.rate)} − {m(r.paid)}
              </small>
            </div>
            <strong>{m(r.balance)}</strong>
          </section>
        ))}
      </div>
      {questions.length === 2 && (
        <p className="hint">
          <Info />
          {t(
            'We ask first about the detail that can change the balance most. If both have equal value, we ask about repairs first.',
            'जिस बात से सबसे बड़ा बदलाव आ सकता है, उसे पहले पूछते हैं। बराबर होने पर मरम्मत पहले पूछते हैं।',
          )}
        </p>
      )}
      <button className="primary full" onClick={close}>
        {t('Back to batch', 'बैच पर लौटें')}
      </button>
    </Modal>
  )
}

export function Settlement({ b, update, onEdit, onVoiceEdit, onPay, onStatement, onScenarios }) {
  const { t } = useApp()
  const s = reconcile(b)
  const [restore, setRestore] = useState(null)
  const [later, setLater] = useState(null)
  const [partial, setPartial] = useState(false)
  const [qty, setQty] = useState('')
  const [err, setErr] = useState(false)
  const unanswered = s.questions.filter((x) => x !== later)
  const field = unanswered[0] || s.questions[0]
  const rep = field === 'accepted'
  const cap = rep ? b.returned : b.transfer
  const showRange = s.questions.length > 0
  function changeAnswers(next, remember = false) {
    setQty('')
    setPartial(false)
    setErr(false)
    setLater(null)
    setRestore(
      remember
        ? {
            accepted: b.accepted,
            applied: b.applied,
            answerOrder: confirmed(b),
            pieces: b.pieces,
            returned: b.returned,
            transfer: b.transfer,
          }
        : null,
    )
    update(next)
  }
  function record(key, n) {
    changeAnswers(answer(b, key, n), n === null)
  }
  function unsure() {
    if (unanswered.length > 1) {
      setLater(field)
      return
    }
    setLater(null)
    onScenarios()
  }
  function submit(e) {
    e.preventDefault()
    const value = rep ? Number(qty) : paise(qty)
    if (!Number.isSafeInteger(value) || value <= 0 || value >= cap) {
      setErr(true)
      return
    }
    record(field, value)
  }
  const metrics = [
    [Layers3, t('Delivered', 'दिए'), b.pieces + ' ' + t('pcs', 'पीस')],
    [IndianRupee, t('Per piece', 'प्रति पीस'), m(b.rate)],
    [RefreshCcw, t('For repair', 'सुधार के लिए'), b.returned + ' ' + t('pcs', 'पीस')],
    [Wallet, t('Paid so far', 'मिल चुके'), m(b.paid + (b.applied ?? 0))],
  ]
  const past = confirmed(b)
  const canRestore = restore && ['pieces', 'returned', 'transfer'].every((k) => restore[k] === b[k])
  return (
    <div className="right">
      <div className="sheet card">
        <div className="sheethead">
          <div>
            <div className="titleline">
              <h2>{label(b, t)}</h2>
              <Status status={s.status} />
            </div>
            <p>
              {b.client}
              <span className="dot">·</span>
              {dateLabel(b, t)}
            </p>
          </div>
          <div className="actionrow">
            <button className="subtle" onClick={onEdit}>
              <Pencil />
              {t('Edit', 'बदलें')}
            </button>
            <button className="outline" onClick={onVoiceEdit}>
              {t('Voice edit', 'बोलकर बदलें')}
            </button>
          </div>
        </div>
        <div className="banner">
          <div>
            <div className="blabel">
              {showRange
                ? t('Possible balance', 'संभावित बकाया')
                : s.min < 0
                  ? t('Check this difference', 'अंतर की जाँच करें')
                  : t('Balance due', 'बाकी रकम')}
            </div>
            <div className="bigmoney" aria-live="polite">
              {m(s.min)}
              {showRange && (
                <>
                  {' '}
                  <span>–</span> {m(s.max)}
                </>
              )}
            </div>
            <p>{describe(b, t)}</p>
            <button onClick={onScenarios}>
              {showRange ? t('View possibilities', 'संभावनाएँ देखें') : t('View calculation', 'हिसाब देखें')}
              <ArrowRight />
            </button>
          </div>
        </div>
        <div className="metrics">
          {metrics.map(([Icon, lab, val]) => (
            <div key={lab}>
              <span>
                <Icon />
                {lab}
              </span>
              <b>{val}</b>
            </div>
          ))}
        </div>
        {(past.length > 0 || canRestore) && (
          <div className="answer-tools">
            {past.length > 0 && (
              <button className="link" onClick={() => record(past.at(-1), null)}>
                <Undo2 />
                {t('Back one answer', 'पिछला जवाब बदलें')}
              </button>
            )}
            {past.length > 1 && (
              <button
                className="link"
                onClick={() => changeAnswers({ ...b, accepted: null, applied: null, answerOrder: [] }, true)}
              >
                <RotateCcw />
                {t('Restart check', 'दोबारा जाँचें')}
              </button>
            )}
            {canRestore && (
              <button className="link" onClick={() => changeAnswers({ ...b, ...restore })}>
                <RotateCcw />
                {t('Restore answers', 'जवाब वापस लाएँ')}
              </button>
            )}
          </div>
        )}
      </div>
      {field ? (
        <div className="card confirm">
          <div className="eyeline">
            <div className="eyebrow">
              <span className="bubble">
                <MessagesSquare />
              </span>
              {t('Balance check', 'हिसाब की जाँच')}
            </div>
            <div className="steps">
              {t(s.questions.length + ' to confirm', s.questions.length + ' की पुष्टि बाकी')}{' '}
              <div className="stepbar">
                {[...past, ...s.questions].map((x, i) => (
                  <i key={x} className={i < past.length ? 'done' : x === field ? 'current' : ''} />
                ))}
              </div>
            </div>
          </div>
          <div className="qrow">
            <h3>{qtext(b, field, t)}</h3>
            <Listen text={qtext(b, field, t)} />
          </div>
          <p>{clarify(b, field, t)}</p>
          <VoiceField
            key={field}
            field={rep ? 'approval' : 'allocation'}
            label={t('Answer by voice', 'बोलकर जवाब दें')}
            hint={
              rep
                ? t(
                    'Say the total number of repairs the contractor approved.',
                    'बताएँ कि ठेकेदार ने कुल कितने सुधार मंज़ूर किए।',
                  )
                : t(
                    'Say how many rupees of the separate payment belong to this batch.',
                    'बताएँ अलग भुगतान के कितने रुपये इस बैच के हैं।',
                  )
            }
            parse={(raw) => {
              const n = rep ? Number(raw) : paise(raw)
              return Number.isSafeInteger(n) && n >= 0 && n <= cap
            }}
            apply={(raw) => record(field, rep ? Number(raw) : paise(raw))}
          />
          {partial ? (
            <form onSubmit={submit}>
              <div className="actionrow">
                <input
                  autoFocus
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  type="number"
                  min={rep ? 1 : 0.01}
                  max={rep ? cap - 1 : (cap - 1) / 100}
                  step={rep ? 1 : 0.01}
                  required
                  placeholder={
                    rep
                      ? t('Accepted pieces', 'मंज़ूर पीस')
                      : t('Amount for this batch (₹)', 'इस बैच का हिस्सा (₹)')
                  }
                  aria-label={t('Partial value', 'आंशिक मात्रा')}
                />
                <button className="primary">{t('Confirm', 'पुष्टि करें')}</button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setPartial(false)
                    setErr(false)
                  }}
                >
                  {t('Cancel', 'रद्द करें')}
                </button>
              </div>
              {err && <p className="error">{t('Enter a valid partial value.', 'सही आंशिक मात्रा भरें।')}</p>}
            </form>
          ) : (
            <div className="actionrow">
              <button className="primary" onClick={() => record(field, cap)}>
                <Check />
                {rep ? t('Yes, all ' + cap, 'हाँ, सभी ' + cap) : t('Yes, all of it', 'हाँ, पूरा')}
              </button>
              <button className="outline" onClick={() => record(field, 0)}>
                {rep ? t('None yet', 'अभी कोई नहीं') : t('Another batch', 'दूसरा बैच')}
              </button>
              {cap > 1 && (
                <button className="outline" onClick={() => setPartial(true)}>
                  {rep ? t('Some of them', 'कुछ पीस') : t('Split payment', 'कुछ राशि')}
                </button>
              )}
              <button className="ghost" onClick={unsure}>
                {t('Not sure', 'पता नहीं')}
              </button>
            </div>
          )}
          {later && (
            <button
              className="link back"
              onClick={() => {
                setLater(null)
                setPartial(false)
                setQty('')
              }}
            >
              <Undo2 />
              {t('Go back to skipped question', 'छोड़ा हुआ सवाल देखें')}
            </button>
          )}
          {b.transfer > 0 && b.applied === null && rep && (
            <div className="next">
              <Clock3 />
              {t('Also to check', 'अगली जाँच')} <span>·</span>{' '}
              {t(
                'Which batch was the ' + m(b.transfer) + ' payment for?',
                m(b.transfer) + ' किस बैच के लिए मिले?',
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="card confirm">
          <div className="eyeline">
            <div className="eyebrow">
              <span className="bubble">
                {s.status === 'settled' ? (
                  <CheckCheck />
                ) : s.status === 'review' ? (
                  <TriangleAlert />
                ) : (
                  <ListChecks />
                )}
              </span>
              {statusTextLocal(s, t)}
            </div>
            <Listen
              text={
                t(
                  'Accepted pieces, ' +
                    s.rows[0].count +
                    '. Payments, ' +
                    m(s.rows[0].paid) +
                    '. Balance, ' +
                    m(s.min) +
                    '. ',
                  'मंज़ूर पीस ' +
                    s.rows[0].count +
                    '। भुगतान ' +
                    m(s.rows[0].paid) +
                    '। बाकी रकम ' +
                    m(s.min) +
                    '। ',
                ) + describe(b, t)
              }
            />
          </div>
          <h3 className="summary">
            {s.rows[0].count} × {m(b.rate)} − {m(s.rows[0].paid)} = {m(s.min)}
          </h3>
          <p>
            {s.pending
              ? t(
                  'Keep this batch open. Update the repair count when the contractor confirms.',
                  'बैच खुला रखें। ठेकेदार की मंज़ूरी पर गिनती बदलें।',
                )
              : describe(b, t)}
          </p>
          <div className="actionrow">
            {s.pending > 0 && (
              <button className="primary" onClick={() => record('accepted', null)}>
                <RefreshCcw />
                {t('Review repairs', 'मंज़ूरी बदलें')}
              </button>
            )}
            {s.min > 0 && (
              <button className={s.pending ? 'outline' : 'primary'} onClick={onPay}>
                <Plus />
                {t('Record payment', 'भुगतान जोड़ें')}
              </button>
            )}
            {s.min < 0 && (
              <button className="primary" onClick={onEdit}>
                {t('Review entries', 'विवरण देखें')}
              </button>
            )}
            <button className={s.status === 'settled' ? 'primary' : 'outline'} onClick={onStatement}>
              <FileText />
              {t('View statement', 'विवरण देखें')}
            </button>
          </div>
        </div>
      )}
      {(past.length > 0 || b.note || b.receipts?.length > 0) && (
        <div className="card activity">
          <h4>{t('Batch record', 'बैच का रिकॉर्ड')}</h4>
          {b.receipts?.length > 0 && (
            <details className="batch-proof">
              <summary>{t('Prepared with Sarvam AI', 'Sarvam AI की मदद से बनाया गया')}</summary>
              <p className="helper">
                {t(
                  'These calls helped prepare the original draft. You can change the values at any time.',
                  'इन अनुरोधों से शुरुआती प्रारूप बना। आप जानकारी कभी भी बदल सकते हैं।',
                )}
              </p>
              <Receipts entries={b.receipts} />
            </details>
          )}
          {past.map((k) => (
            <div className="record" key={k}>
              <CircleCheck />
              <span>
                {k === 'accepted'
                  ? t(
                      b.accepted + ' of ' + b.returned + ' repairs approved',
                      b.returned + ' में से ' + b.accepted + ' मंज़ूर',
                    )
                  : t(
                      m(b.applied) + ' of ' + m(b.transfer) + ' assigned here',
                      m(b.transfer) + ' में से ' + m(b.applied) + ' यहाँ जोड़े',
                    )}
              </span>
              <button className="link" onClick={() => record(k, null)}>
                <RotateCcw />
                {t('Change', 'बदलें')}
              </button>
            </div>
          ))}
          {b.note && (
            <details>
              <summary>{t('Source note', 'मूल नोट')}</summary>
              <p className="source">{b.note}</p>
            </details>
          )}
        </div>
      )}
      <div className="footrow">
        <button className="link" onClick={onStatement}>
          <FileText />
          {t('Batch statement', 'बैच विवरण')}
        </button>
        <button className="link" onClick={onPay}>
          <Plus />
          {t('Record payment', 'भुगतान जोड़ें')}
        </button>
      </div>
    </div>
  )
}
function statusTextLocal(s, t) {
  return s.min < 0
    ? t('Check the payment amounts', 'भुगतान जाँचें')
    : s.pending
      ? t('Awaiting repair approval', 'मंज़ूरी बाकी')
      : s.min > 0
        ? t('Payment outstanding', 'भुगतान बाकी')
        : t('Batch settled', 'पूरा हिसाब हो गया')
}

export function statement(b, t) {
  const s = reconcile(b)
  return [
    label(b, t) + ' · ' + b.client + ' · ' + dateLabel(b, t),
    t('Delivered', 'दिए') + ' · ' + b.pieces + ' × ' + m(b.rate),
    t('Returned for repair', 'मरम्मत के लिए वापस') + ' · ' + b.returned,
    b.returned > 0
      ? t('Repaired pieces accepted', 'सुधार के बाद मंज़ूर') +
        ' · ' +
        (b.accepted ?? t('Unconfirmed', 'पुष्टि बाकी'))
      : null,
    t('Confirmed payments', 'पक्का भुगतान') + ' · ' + m(b.paid),
    b.transfer > 0
      ? t('Separate payment', 'अलग भुगतान') +
        ' ' +
        m(b.transfer) +
        ' · ' +
        t('Assigned here', 'इस बैच में') +
        ' ' +
        (b.applied === null ? t('Unconfirmed', 'पुष्टि बाकी') : m(b.applied))
      : null,
    s.questions.length
      ? t('Possible balance', 'संभावित बकाया') + ' ' + m(s.min) + ' – ' + m(s.max)
      : t('Balance', 'बाकी') + ' ' + m(s.min),
    describe(b, t),
    s.pending > 0 && s.status === 'review'
      ? t('Repairs still pending', 'मंज़ूरी बाकी') + ' · ' + s.pending
      : null,
    ...s.questions.map((q) => qtext(b, q, t)),
    t('Personal record · Please verify with the original slips.', 'निजी रिकॉर्ड · मूल पर्ची से जाँचें।'),
  ]
    .filter(Boolean)
    .join('\n')
}
