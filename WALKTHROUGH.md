# Baaki · बाकी

**Can a worker close a batch when the balance says ₹0?** Only when the work is accepted, the payments match and the disputed details are resolved. Baaki helps a pieceworker check that before leaving a contractor’s shop.

Open [the local app](http://127.0.0.1:4173). Refresh once after an update. Choose **See example** or the question mark for a guided practice run. Use the language menu to switch to Hindi. The walkthrough leaves your saved entries alone.

## Read the Kurta stitching screen

Meera Textiles received 100 kurtas at ₹12 each and sent 10 back. The worker fixed and redelivered them. Count those pieces once. Baaki assumes the 90 that never came back were accepted. The worker received ₹960 for this batch and another ₹120 whose purpose is unclear.

There are two independent questions. Has the contractor accepted the repaired kurtas? How much of that separate ₹120 belongs to this batch?

| Repairs accepted | Separate payment counted here | Calculation | What happens next |
| --- | --- | --- | --- |
| None | ₹0 | 90 × ₹12 − ₹960 = **₹120** | Collect ₹120 and check 10 repairs. This is the screenshot. |
| None | ₹120 | 90 × ₹12 − ₹1,080 = **₹0** | Ask about 10 repairs. Keep the batch open. |
| All 10 | ₹120 | 100 × ₹12 − ₹1,080 = **₹120** | Collect ₹120. All work is accepted. |
| All 10 | ₹0 | 100 × ₹12 − ₹960 = **₹240** | Collect ₹240. Account for the separate payment elsewhere. |

Before either answer, **View possibilities** shows the four extreme cases. A partial approval or split can fall in between. For example, four accepted repairs and ₹40.50 assigned give 94 × ₹12 − ₹1,000.50 = **₹127.50**. The six other repairs stay open.

Baaki asks about the larger possible change first. Ten repairs are worth ₹120 and the extra payment is ₹120, so repairs win the tie. Choosing **Not sure** leaves a question open. Negative balances prompt a review of the entries.

## Try it in one minute

1. In **Sample data → Kurta stitching**, use **Restart check** if both questions are already answered. To restore the original five examples including their payments, choose **Sample data → Reset sample**. This replaces all edits in the sample ledger.
2. Choose **None yet → Another batch**. Point to ₹120 due and 10 repairs pending.
3. Choose **Back one answer → Yes, all of it**. The same ₹120 transfer now counts here. The balance is ₹0 but the repairs are still open.
4. Choose **Review repairs → Yes, all 10**. Approval adds ₹120 of accepted work. The contractor now owes ₹120.
5. Simulate a *new* ₹120 payment with **Record payment → Save payment**. Now all 100 kurtas are accepted, ₹1,200 is paid and the batch is settled. **View statement** gives a copyable summary and a print or PDF option.

## Turn on Sarvam

1. In VS Code, open the project’s `.env` file. Paste your private Indus key after `SARVAM_API_KEY=` and save. Keep the file out of screenshots, chat and version control.
2. Choose **Sarvam AI → Recheck**. “API key detected” only means the server found a value.
3. Choose **Run live demo** to spend credits on fictional inputs. Bulbul reads a note aloud, Saaras transcribes the resulting audio, 105B extracts fields, and Vision reads a separate English sample slip. If speech fails, the panel identifies when the draft uses the original text. The demo never creates a batch.
4. Check each result, including the transcript, proposed numbers and OCR text. The panel shows successes, failures, elapsed times and provider IDs when returned. A successful request alone cannot establish whether a number is right. **Recent requests** shows up to 20 attempts since refresh.

## Show how a worker would use it

Open **Voice entry**. Record up to 28 seconds or select **Use example note**. For a spoken demo, try this fictional account.

> मीरा टेक्सटाइल्स के लिए सौ कुर्ते सिले, बारह रुपये प्रति पीस। दस कुर्ते मरम्मत के लिए वापस आए। ठीक करके फिर दे दिए। इस बैच के नौ सौ साठ रुपये मिले। एक सौ बीस रुपये अलग मिले, पता नहीं किस बैच के थे।

| Action | What you see | Who decides |
| --- | --- | --- |
| Record and stop | Saaras returns editable text. | The worker checks what was heard. |
| Alternatively, **New batch → Scan slip** | Vision reads a JPEG, PNG or PDF up to 6 MB. Set the app language to match the slip. | The worker compares the text with the original slip. |
| **Extract details** | Sarvam 105B proposes fields and quotes the source. Fields without matching excerpts stay blank. | The worker checks numbers, date, contractor and blank values before saving. |
| **Save batch** | A new entry appears in **My ledger**. | The worker confirms repairs and payment allocation. Baaki calculates in integer paise. |
| **Listen** | Bulbul speaks the current question or summary in the selected language. | The worker chooses the next action. |
| **Batch record → Prepared with Sarvam AI** | Successful request metadata stays with the original assisted draft. | The worker may still edit the entries. The metadata records API use. |

For the example, check that 100, 12, 10, 960 and 120 are in the correct fields. Confirmed payments exclude the separate transfer. If using typed text, the microphone step is skipped. Manual entry and built-in samples run locally without Sarvam. Use fictional information when presenting.

## Edit an existing batch by voice

Open **Voice edit** on a batch, or choose **Voice or text** from the edit form. Record a single correction, such as “Change the rate to 18 rupees per piece.” Check the transcript, extract the details, and review the highlighted source quote before saving. Fields you did not mention retain their existing values. Use **Enter payment by voice** in **Record payment** to add a payment and **Answer by voice** in **Balance check** to confirm repairs or allocate a payment.

On Render, anyone can use **Voice entry** or **Voice edit** for live transcription and extraction. The guest allowance is 40 Sarvam calls per UTC day across the site. Sign in to a private workspace for Postgres storage, slip scanning, and read-aloud. **Export ledger** creates a backup, and **Import ledger** adds missing batches to the signed-in workspace.

## Corrections and limits

- **Back one answer** reopens the latest answer. **Restart check** reopens both. **Restore answers** undoes the last reopening while you stay on that batch and before you answer again. **Batch record → Change** targets either specific answer. These controls preserve the payment log.
- Browser Back and Forward navigate between screens. Use **Edit** to correct the initial numbers. Changing the delivered or returned count reopens repair approval. Changing the separate payment reopens its allocation. Editing the confirmed total replaces the individual payment log after a warning.
- **Payments** records a new payment or reverses a later entry using the bin icon. Assign any remainder of a split to the other batch manually. **Statements** lists printable summaries.
- Each batch supports one rate, one contractor and one uncertain transfer. There is no automatic bank matching, deduction handling, contractor verification or collection of money. The record is an estimate based on the inputs.
- The local app and the public sample use browser storage. A signed-in hosted workspace stores its ledger in Postgres. The temporary database expires after 30 days. Use **Export ledger** to keep a backup. Selected inputs are sent to Sarvam when you use an AI feature.

## How to explain the build

“A worker can have zero due today and still have ten repaired pieces waiting for approval. Baaki turns a spoken account or job slip into a record the worker can correct. It asks which pieces were approved and which payments belong here, then shows the arithmetic and keeps unfinished work open.”

The React screens are in `src/main.jsx`, `src/Editor.jsx` and `src/Batch.jsx`. The browser sends selected inputs to `server.mjs`. That server reads the private key and calls Sarvam through `api.mjs`. The local calculation lives in `src/settlement.mjs`. See the [README](README.md) for setup, links to the Sarvam API documentation and test commands.
