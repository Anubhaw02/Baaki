# Baaki · बाकी

**Which batch was that ₹120 for?**

Baaki helps garment workers paid by the piece check their earnings with a contractor. This first release turns one work note into a draft a worker can verify, using [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions).

> मीरा टेक्सटाइल्स के लिए 100 कुर्ते सिले, 12 रुपये प्रति पीस। 10 कुर्ते मरम्मत के लिए वापस आए। ठीक करके फिर दे दिए। इस बैच के 960 रुपये मिले। 120 रुपये अलग से मिले, पता नहीं किस बैच के थे।

A worker stitched 100 kurtas for ₹12 each and repaired 10 of them. The worker received ₹960 for this batch and a separate ₹120. Two questions are still open.

- How many repaired kurtas did the contractor accept?
- How much of that ₹120 belongs to this batch?

## Try the example

Use Node.js 22.13 or newer. This command-line example has no package dependencies.

```sh
git clone https://github.com/Anubhaw02/Baaki.git
cd Baaki
node --test
```

The tests use simulated responses and run offline. For a live example, copy `.env.example` to `.env` and add your private [Indus](https://indus.sarvam.ai/) key after `SARVAM_API_KEY=`. Keep this file local. Each command below sends one fictional note to Sarvam and consumes API credits.

```sh
# Hindi
node --env-file-if-exists=.env examples/read-note.mjs --hi

# English
node --env-file-if-exists=.env examples/read-note.mjs
```

## Check the draft

The terminal prints each suggested value beside a short quote. Here is what to look for in the Hindi example.

| Field | Expected value | Evidence |
| --- | ---: | --- |
| Pieces delivered | 100 | 100 कुर्ते सिले |
| Rate per piece | ₹12 | 12 रुपये प्रति पीस |
| Returned for repair | 10 | 10 कुर्ते मरम्मत के लिए वापस आए |
| Confirmed payment | ₹960 | इस बैच के 960 रुपये मिले |
| Unassigned payment | ₹120 | 120 रुपये अलग से मिले |

The extractor drops fields without an exact source excerpt. A matching quote can still be misinterpreted. Check every value, especially the two payments. A blank means the worker needs to confirm a detail. The example leaves repair approval and payment allocation to the worker and saves nothing to a ledger.

**Sarvam Year-End Hackathon 2026** · Stop Procrastinating
