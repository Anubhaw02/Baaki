// All cash amounts are integer paise. null is a deliberately unanswered question.
export const money = (amount) =>
  (amount < 0 ? '−' : '') +
  '₹' +
  (Math.abs(amount) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })

export function paise(value) {
  const raw = String(value).trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return NaN
  const [rs, p = ''] = raw.split('.')
  return Number(rs) * 100 + Number(p.padEnd(2, '0'))
}

export function valid(b) {
  const within = (x, max) => Number.isSafeInteger(x) && x >= 0 && x <= max
  return (
    within(b.pieces, 1e6) &&
    b.pieces > 0 &&
    within(b.rate, 1e8) &&
    b.rate > 0 &&
    within(b.returned, b.pieces) &&
    within(b.paid, 1e14) &&
    within(b.transfer, 1e14) &&
    (b.accepted === null || within(b.accepted, b.returned)) &&
    (b.applied === null || within(b.applied, b.transfer))
  )
}

export function reconcile(b) {
  if (!valid(b)) throw new RangeError('Invalid piece count, rate or payment')
  const hasRepairs = b.returned > 0 && b.accepted === null
  const hasTransfer = b.transfer > 0 && b.applied === null
  const repairs = hasRepairs ? [0, b.returned] : [b.accepted ?? 0]
  const payments = hasTransfer ? [b.transfer, 0] : [b.applied ?? 0]
  // Endpoints bound any partial answer. Rows are not collapsed by numeric balance.
  const rows = repairs.flatMap((accepted) =>
    payments.map((applied) => {
      const count = b.pieces - b.returned + accepted
      const earned = count * b.rate
      const paid = b.paid + applied
      return {
        accepted,
        applied,
        count,
        earned,
        paid,
        balance: earned - paid,
        pending: b.returned - accepted,
      }
    }),
  )
  const min = rows[0].balance,
    max = rows.at(-1).balance
  // Ask about the larger source of uncertainty first. A tie favours pieces.
  const questions = []
  if (hasRepairs) questions.push('accepted')
  if (hasTransfer) questions.push('applied')
  if (b.transfer > b.returned * b.rate) questions.reverse()
  const pending = hasRepairs ? null : rows[0].pending
  const status = questions.length
    ? 'check'
    : min < 0
      ? 'review'
      : pending
        ? 'waiting'
        : min > 0
          ? 'due'
          : 'settled'
  return { rows, min, max, questions, status, pending }
}

export function confirmed(b) {
  // Ledgers saved before answer order was recorded use the default question order.
  const order = b.transfer > b.returned * b.rate ? ['applied', 'accepted'] : ['accepted', 'applied']
  const saved = Array.isArray(b.answerOrder) ? b.answerOrder : []
  return [...new Set([...saved, ...order])].filter((k) => order.includes(k) && b[k] !== null)
}

export function answer(b, field, value) {
  if (!['applied', 'accepted'].includes(field)) throw new Error('Unexpected field')
  const answerOrder = confirmed(b).filter((k) => k !== field)
  if (value !== null) answerOrder.push(field)
  const next = { ...b, [field]: value, answerOrder }
  if (!valid(next)) throw new RangeError('Value outside batch')
  return next
}

export const samples = [
  ['Kurta stitching', 'कुर्ता सिलाई', 'Meera Textiles', 'kurta', 24, 100, 12, 10, 960, 120, null, null],
  ['Blouse embroidery', 'ब्लाउज़ कढ़ाई', 'Sharma Boutique', 'blouse', 22, 48, 35, 0, 1200, 0, null, null],
  ['Shirt finishing', 'शर्ट फ़िनिशिंग', 'Anand Garments', 'shirt', 19, 80, 15, 4, 1140, 0, 0, null],
  ['Dupatta hemming', 'दुपट्टा तुरपाई', 'Meera Textiles', 'cloth', 16, 60, 8, 0, 480, 0, null, null],
  ['Trouser stitching', 'पतलून सिलाई', 'Asha Collections', 'pants', 12, 25, 32, 0, 800, 0, null, null],
].map(([title, hindi, client, kind, d, pieces, rate, returned, paid, transfer, accepted, applied], i) => ({
  id: 'sample-' + i,
  title,
  hindi,
  client,
  kind,
  date: '2026-12-' + d,
  pieces,
  rate: rate * 100,
  returned,
  paid: paid * 100,
  transfer: transfer * 100,
  accepted,
  applied,
  note: '',
}))
