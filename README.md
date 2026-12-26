# Baaki · बाकी

**Which batch was that ₹120 for?**

Baaki helps garment workers paid by the piece check their earnings with a contractor. Baaki checks how repair approvals and split payments change the balance. It can also turn a work note into a draft using [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions).

> मीरा टेक्सटाइल्स के लिए 100 कुर्ते सिले, 12 रुपये प्रति पीस। 10 कुर्ते मरम्मत के लिए वापस आए। ठीक करके फिर दे दिए। इस बैच के 960 रुपये मिले। 120 रुपये अलग से मिले, पता नहीं किस बैच के थे।

A worker stitched 100 kurtas for ₹12 each and repaired 10 of them. The worker received ₹960 for this batch and a separate ₹120. Two questions are still open.

- How many repaired kurtas did the contractor accept?
- How much of that ₹120 belongs to this batch?

## Run the examples

Use Node.js 22.13 or newer. This command-line example has no package dependencies.

```sh
git clone https://github.com/Anubhaw02/Baaki.git
cd Baaki
node --test
```

## Check the balance offline

After checking the work note, try the same fictional batch with different answers. The offline calculator uses the printed example quantities. You can try it without a key or a network connection.

```sh
# Explore four possibilities while both questions are open.
node examples/check-batch.mjs

# The ₹120 belongs here. Only the first 90 pieces were accepted.
node examples/check-batch.mjs --accepted 0 --applied 120

# The contractor then approves all ten repairs.
node examples/check-batch.mjs --accepted 10 --applied 120

# Try a partial approval and a split payment in Hindi.
node examples/check-batch.mjs --hi --accepted 4 --applied 40.50
```

| Repairs approved | Share of the separate payment | Balance | Next action |
| ---: | ---: | ---: | --- |
| 0 | ₹120 | ₹0 | Follow up on 10 repaired kurtas |
| 10 | ₹120 | ₹120 | Collect payment |
| 4 | ₹40.50 | ₹127.50 | Follow up on 6 repairs and the unpaid amount |

An omitted answer stays unknown. Use `--accepted` for the number of repaired pieces approved and `--applied` for the amount in rupees assigned to this batch. The first question is the one that could change the balance most. Repairs take priority in a tie.

The calculator counts the pieces that were never returned as accepted. It adds approved repairs once, multiplies by the rate, and subtracts confirmed payments and the assigned amount. Amounts use integer paise. A batch closes only when the work is approved and fully paid. The program processes one rate and one separate payment per batch, and never transfers money.

## Read a work note with Sarvam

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
