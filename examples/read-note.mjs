import { sarvam, Problem } from '../api.mjs'
import { exampleNote } from '../src/services.mjs'

const args = process.argv.slice(2)
const hindi = args.includes('--hi')
const text = exampleNote((en, hi) => (hindi ? hi : en))
const key = process.env.SARVAM_API_KEY?.trim()

if (args.some((arg) => arg !== '--hi')) {
  console.error('Usage: node --env-file-if-exists=.env examples/read-note.mjs [--hi]')
  process.exitCode = 1
} else if (!key) {
  console.error('Set SARVAM_API_KEY in .env to try the sample. The tests run without a key.')
  process.exitCode = 1
} else {
  try {
    const { draft, quotes, receipt } = await sarvam(key).extract({ text })
    console.log(text)
    console.log('\nDraft for review · ' + receipt.model)
    console.table(
      ['title', 'client', 'pieces', 'rate', 'returned', 'paid', 'transfer'].map((field) => ({
        field,
        value: draft[field] ?? 'Check manually',
        source: quotes[field] ?? '',
      })),
    )
    console.log('Check each number against the note. Amounts are in rupees.')
    if (Number(draft.returned) > 0) {
      console.log('How many of the repaired pieces has the contractor accepted?')
    }
    if (Number(draft.transfer) > 0) {
      console.log('How much of the separate ₹' + draft.transfer + ' payment belongs to this batch?')
    }
  } catch (error) {
    const reason = error instanceof Problem ? error.code : 'connection or response error'
    console.error('Could not prepare the draft (' + reason + ').')
    process.exitCode = 1
  }
}
