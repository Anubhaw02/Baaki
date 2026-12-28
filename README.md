# Baaki · बाकी

A Hindi and English piecework ledger for a garment worker who needs to know which batches can be closed. The first prototype handles one contractor, one rate per piece, returned items and one separate payment per batch. The proposed Sarvam Year-End Hackathon track is **Stop Procrastinating**. Baaki prepares a settlement statement and keeps unresolved work visible.

Start with the [walkthrough and presenter notes](WALKTHROUGH.md). In the app, **See example** opens a five-step practice run in the selected language.

## Check a work note

To try the text extraction on its own, set `SARVAM_API_KEY` in the local `.env` file. Run `node --env-file-if-exists=.env examples/read-note.mjs --hi` for Hindi or omit `--hi` for English. Each run sends a fictional note to Sarvam 105B and uses API credits. Compare the suggested amounts with the quoted text before using them. Run `node --test tests/notes.test.mjs` to try the offline checks.

## Run locally

Use Node 22.13+ or Node 24. In Windows PowerShell, run from the folder containing package.json.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [Baaki on this computer](http://127.0.0.1:4173). To work on the source with hot reload use `npm.cmd run dev` instead of the build and start commands. Both modes use the same local port. The server binds to the loopback address. It has no public multi-user account or authentication layer.

## Public demo on Render

The [Render Blueprint](render.yaml) declares a Node web service and temporary Postgres database in Singapore. Keep both in the same region. On an existing service, apply the same settings and configure the following environment secrets.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Internal Render Postgres connection string |
| `BAAKI_ACCESS_CODE` | A random workspace access code, 24 characters or more |
| `SARVAM_API_KEY` | Your private Sarvam API key |

Visitors can try sample batches, live voice entry, voice edits, payment drafts and spoken answers without signing in. Guest records stay in the browser. All guest visitors share 40 Sarvam calls per UTC day. A recording and extraction usually take two calls. Sign in to use slip scanning, read-aloud and private Postgres storage. The access code opens one shared workspace. Share it only with trusted collaborators. If another tab saves first, reload the ledger before trying again. The free database expires after 30 days. Move records to durable storage before relying on the app for ongoing work. To carry existing browser records into the hosted workspace, open **My ledger → Export ledger** in the original browser, then choose **Import ledger** while signed in on Render. Existing batch IDs are kept.

Use **Voice entry** for a new batch. Open **Edit batch → Voice or text** or **Voice edit** to correct an existing batch. Say which fields to replace, such as “Change the rate to 18 rupees per piece.” Check the suggested fields and choose **Save changes**. Use **Enter payment by voice** for a new payment and **Answer by voice** to confirm a repair count or payment allocation. Manual controls remain available on each screen.

## A one-minute test

1. Open **Sample data → Kurta stitching** and choose **View possibilities**. A worker delivered 100 pieces at ₹12 each. Ten needed repair. The worker received ₹960 for the batch and another ₹120 without a confirmed batch reference.
2. Notice that two explanations have the same ₹120 balance. They disagree about which pieces were accepted.
3. Select **None yet** and **Yes, all of it**. The balance reaches ₹0 and the batch stays open because the contractor still needs to approve ten repairs.
4. Choose **Review repairs → Yes, all 10**. The balance becomes ₹120. Select **Record payment**, enter 120, and confirm to settle. Choose **Batch statement** to copy or print a summary. The browser print dialog can save a PDF.
5. Restore the original samples from the selector beside the page title. New batches always go to **My ledger**. Use the language menu for Hindi.

A useful field test is to reenact a recent batch with invented figures, then compare Baaki to a paper slip. Count mistaken closures, corrections and time to reach a decision.

## Optional Sarvam integration

Manual entry and sample data need no credentials. If needed, copy `.env.example` to `.env` without replacing any existing key. Set `SARVAM_API_KEY` in that file locally. Keep the key private. The server also accepts the environment variable and prioritizes it over the file. After saving, use **Sarvam AI → Recheck**. This checks for a key. **Run live demo** makes billable requests with fictional data and displays each response, model, elapsed time and provider ID when available.

- **Voice entry** sends a browser recording of up to 28 seconds for [Saaras v4 mixed-language transcription](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api). Edit the transcript before extraction.
- **New batch → Scan slip** sends a JPEG, PNG or PDF of at most 6 MB to [Sarvam Document AI](https://docs.sarvam.ai/doc-ai/parse/overview). Choose the matching interface language and use a short single-batch slip. The server reads the returned text blocks. The original file is not saved to the ledger.
- **Extract details** sends the checked source text to [Sarvam 105B Conversations](https://docs.sarvam.ai/api/token-factory/chat-completions). The server requests source excerpts and excludes suggestions without a matching quote. A quote does not prove the extracted number is correct. Compare the proposed values with the original and complete missing fields, including zeros. Saving takes an explicit action.
- **Listen** sends the clarification question to [Bulbul v4 Flash](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) in the selected language.

Try the following synthetic note after adding a key.

> Meera Textiles. Kurta stitching. 100 pieces at 12 rupees per piece. 10 returned for repair and delivered again. 960 rupees paid for this batch. I also got 120 rupees but I am unsure which batch it was for.

Check the transcript and draft. No approval or payment allocation is inferred from this note. A resubmitted garment still needs confirmation. If recognition fails, use **Manual**. **Use example note** fills only a synthetic source note. **Extract details** uses Sarvam credits. Each saved assisted batch keeps its successful request metadata in **Batch record**. The separate recent activity list is kept in memory for this tab until refresh.

## What the math assumes

The settlement engine works in integer paise. Confirmed payments exclude the separate transfer. Count delivered pieces once, including the pieces that came back. The accepted count is delivered minus returned plus explicitly reapproved pieces. Assume that the contractor accepted the pieces that were never returned. The balance is accepted count times the unit price minus confirmed payments and the assigned share of the transfer.

The two largest sources of uncertainty are the returned count times the rate, and the separate payment. The larger value determines the first question. Repairs win ties. The table lists extreme outcomes and preserves equal balances with distinct histories. Partial approvals and split transfers can give intermediate results. Unknown answers remain open. A negative balance requires review. A zero balance with pending repairs stays open.

Assign the remainder of a split transfer to its other batch manually. There is no global bank matching, proof of payment verification, rate change history or automatic handling of deductions. Editing the original payment total replaces the per-payment log after a warning. Statements are personal records based on submitted information.

## Privacy and testing

Use fictional or de-identified records in demos. The browser saves batches and any included source note in local storage, readable to people using that profile. Clearing site data erases them. No cloud sync or encryption at rest is implemented. Keep a copy of important statements. Avoid concurrent edits from different tabs. The app server does not persist requests. Sarvam features send selected inputs to the provider for processing. Only send material you have permission to use.

```powershell
npm.cmd test
```

The JavaScript tests cover arithmetic, ambiguous states, partial amounts, validation and mocked API contracts. The tests run offline without a key. Live integration and worker usability require separate verification.
