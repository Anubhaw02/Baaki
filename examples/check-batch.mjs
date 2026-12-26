import { parseArgs } from 'node:util'
import { answer, money, paise, reconcile, samples } from '../src/settlement.mjs'

function checkBatch() {
  const { values } = parseArgs({
    options: {
      accepted: { type: 'string' },
      applied: { type: 'string' },
      hi: { type: 'boolean' },
    },
  })
  const t = (en, hi) => (values.hi ? hi : en)
  let batch = samples[0]
  if (values.accepted !== undefined) {
    if (!/^\d+$/.test(values.accepted)) throw new Error('Use a whole number of repaired pieces.')
    batch = answer(batch, 'accepted', Number(values.accepted))
  }
  if (values.applied !== undefined) batch = answer(batch, 'applied', paise(values.applied))

  const result = reconcile(batch)
  const { title, hindi, pieces, rate, returned, paid, transfer } = batch
  console.log(t(title, hindi) + ' · ' + t('Example', 'उदाहरण'))
  console.log(
    pieces + ' × ' + money(rate) + ' · ' + returned + t(' returned for repair', ' सुधार के लिए वापस आए'),
  )
  console.log(
    t('Confirmed payment ', 'पक्का भुगतान ') +
      money(paid) +
      t(' · Separate payment ', ' · अलग भुगतान ') +
      money(transfer),
  )
  console.log()
  if (result.questions.length) {
    console.log(t('Possible balance', 'संभावित बकाया'), money(result.min), '–', money(result.max))
    console.log(
      t(
        'Examples at the limits. Partial answers can fall in between.',
        'आंशिक जवाब से बीच की राशि भी बन सकती है।',
      ),
    )
  }
  for (const row of result.rows) {
    console.log(
      row.count + ' × ' + money(rate) + ' − ' + money(row.paid) + ' = ' + money(row.balance),
      ' · ' + t('Repairs awaiting approval', 'मंज़ूरी बाकी') + ' ' + row.pending,
    )
  }
  const questions = {
    accepted:
      t('How many repaired pieces were approved?', 'मरम्मत के बाद कितने पीस मंज़ूर हुए?') +
      ' (--accepted 0–' +
      returned +
      ')',
    applied:
      t('How much of the separate payment belongs here?', 'अलग भुगतान का कितना हिस्सा इस बैच का है?') +
      ' (--applied 0–' +
      transfer / 100 +
      ')',
  }
  for (const key of result.questions) console.log(questions[key])
  if (result.pending > 0)
    console.log(
      t('Keep open until the contractor confirms the repairs.', 'सुधार की मंज़ूरी मिलने तक हिसाब खुला रखें।'),
    )
  if (result.status === 'due') console.log(t('Payment due', 'बाकी भुगतान'), money(result.min))
  if (result.status === 'settled') console.log(t('Batch settled.', 'हिसाब पूरा हुआ।'))
  if (result.status === 'review') console.log(t('Review the recorded payments.', 'दर्ज भुगतान जाँचें।'))
}

try {
  checkBatch()
} catch {
  console.error('Use --accepted 0 to 10 (whole pieces) and --applied 0 to 120 (rupees, up to two decimals).')
  process.exitCode = 1
}
