import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { Modal, useApp, Status } from './ui.jsx'
import { money as m, samples, reconcile } from './settlement.mjs'

export function Guide({ close }) {
  const { t, showSarvam } = useApp()
  const [index, step] = useState(0)
  const sample = samples[0]
  const steps = [
    [
      null,
      null,
      0,
      t('Start with the worker’s account', 'काम का हिसाब दर्ज करें'),
      t(
        '100 kurtas at ₹12 each. The contractor returned 10 for repair. The worker received ₹960 and a separate ₹120. Which batch was that extra payment for?',
        '100 कुर्ते, ₹12 प्रति पीस। ठेकेदार ने 10 मरम्मत के लिए लौटाए। ₹960 और अलग से ₹120 मिले। अलग भुगतान किस बैच के लिए था?',
      ),
      t(
        'The 90 pieces that were never returned count as accepted. Two questions remain.',
        'जो 90 पीस वापस नहीं आए, उन्हें मंज़ूर मानते हैं। दो सवाल बाकी हैं।',
      ),
    ],
    [
      0,
      0,
      0,
      t('Why does Baaki show ₹120?', '₹120 बाकी क्यों हैं?'),
      t(
        'Choose “None yet” for repair approval and “Another batch” for the separate payment. Only 90 pieces and ₹960 count here.',
        'मरम्मत पर “अभी कोई नहीं” और भुगतान पर “दूसरा बैच” चुनें। यहाँ सिर्फ़ 90 पीस और ₹960 गिने गए।',
      ),
      t(
        'The contractor still needs to confirm 10 repairs. Returning the fixed items does not prove approval.',
        '10 पीस की मंज़ूरी अभी बाकी है। सुधार कर वापस देना मंज़ूरी की गारंटी नहीं है।',
      ),
    ],
    [
      0,
      12000,
      0,
      t('Can ₹0 still mean unfinished work?', 'क्या ₹0 पर भी काम बाकी है?'),
      t(
        'Suppose the contractor says the separate ₹120 belongs here. Use “Back one answer” and choose “Yes, all of it”. Don’t record a second payment.',
        'अगर ठेकेदार ने बताया कि ₹120 इसी बैच के हैं, तो “पिछला जवाब बदलें” और “हाँ, पूरा” चुनें। इसे दोबारा न जोड़ें।',
      ),
      t(
        'The accepted pieces are paid. Baaki keeps the batch open for the 10 repairs.',
        'मंज़ूर पीस के पैसे पूरे मिले हैं। 10 पीस की मंज़ूरी अभी भी बाकी है।',
      ),
    ],
    [
      10,
      12000,
      0,
      t('The same balance can mean two things', 'एक ही बकाया, दो अलग हालात'),
      t(
        'The contractor approves all 10 repairs. Choose “Review repairs” and “Yes, all 10”. The accepted count rises to 100.',
        'ठेकेदार ने सभी 10 पीस मंज़ूर किए। “मंज़ूरी बदलें” और “हाँ, सभी 10” चुनें। अब 100 पीस गिने जाएँगे।',
      ),
      t(
        '₹120 is due again. This time only payment is pending.',
        '₹120 फिर बाकी हैं। इस बार सिर्फ़ भुगतान बाकी है।',
      ),
    ],
    [
      10,
      12000,
      12000,
      t('Settle and share the record', 'हिसाब पूरा करें'),
      t(
        'Only after a new ₹120 arrives, use “Record payment”. Open “View statement” to copy the calculation or save it as a PDF.',
        'नए ₹120 मिलने पर ही “भुगतान जोड़ें” दबाएँ। “विवरण देखें” से हिसाब कॉपी करें या PDF बनाएँ।',
      ),
      t(
        'All 100 accepted, ₹1,200 paid and no open questions.',
        '100 पीस मंज़ूर हैं। पूरे ₹1,200 मिल गए। कोई सवाल बाकी नहीं है।',
      ),
    ],
  ]
  const [accepted, applied, extra, title, body, lesson] = steps[index]
  const s = reconcile({ ...sample, accepted, applied, paid: sample.paid + extra })
  const r = s.rows[0]
  return (
    <Modal close={close} wide title={t('How Baaki works', 'Baaki कैसे काम करता है')}>
      <div className="lesson">
        <small>
          {t('Practice only · Your records stay unchanged', 'सिर्फ़ अभ्यास · आपका खाता नहीं बदलेगा')} · {index + 1}
          /{steps.length}
        </small>
        <div className="lesson-progress">
          {steps.map((_, i) => (
            <i key={i} className={i <= index ? 'filled' : ''} />
          ))}
        </div>
        <article aria-live="polite">
          <h3>{title}</h3>
          <p>{body}</p>
          <div className="lesson-result">
            <div className="eyeline">
              <b>{t('Kurta stitching', 'कुर्ता सिलाई')}</b>
              <Status status={s.status} />
            </div>
            <strong>
              {s.questions.length
                ? m(s.min) + ' – ' + m(s.max)
                : r.count + ' × ' + m(sample.rate) + ' − ' + m(r.paid) + ' = ' + m(r.balance)}
            </strong>
            <p>{lesson}</p>
          </div>
        </article>
        <div className="modalbar">
          <button disabled={!index} className="outline" onClick={() => step(index - 1)}>
            <ArrowLeft />
            {t('Back', 'पीछे')}
          </button>
          {index < steps.length - 1 ? (
            <button className="primary" onClick={() => step(index + 1)}>
              {t('Next step', 'अगला कदम')}
              <ArrowRight />
            </button>
          ) : (
            <button className="primary" onClick={close}>
              {t('Return to ledger', 'खाते में लौटें')}
            </button>
          )}
        </div>
      </div>
      <details>
        <summary>{t('How to enter work and correct answers', 'काम कैसे भरें और जवाब कैसे बदलें')}</summary>
        <p>
          {t(
            'Use New batch for one job at a single rate. Enter each delivered piece once, including repairs. The date defaults to today. New records go to My ledger. Switch to Sample data beside the page title to practise.',
            'एक ही दर के काम के लिए नया बैच बनाएँ। सभी पीस एक बार गिनें, मरम्मत वाले भी। तारीख़ जाँचें। नए बैच मेरे खाते में जाते हैं। अभ्यास के लिए नमूना चुनें।',
          )}
        </p>
        <p>
          {t(
            'Use Edit for the rate or counts. Use Change in Batch record for either answer. Restart check reopens both questions. Restore answers undoes that step until you answer again or leave the batch.',
            'दर या पीस के लिए बदलें दबाएँ। जवाब के लिए बैच का रिकॉर्ड खोलें। दोबारा जाँचें दोनों सवाल खोलता है। फिर जवाब देने या बैच छोड़ने से पहले पुराने जवाब वापस ला सकते हैं।',
          )}
        </p>
        <p>
          {t(
            'Payments lets you record or reverse a later payment. Statements shows each batch for copying or printing.',
            'भुगतान में बाद में मिली राशि जोड़ें या हटाएँ। विवरण में किसी बैच का हिसाब कॉपी या प्रिंट करें।',
          )}
        </p>
      </details>
      <details>
        <summary>{t('How the balance is calculated', 'हिसाब कैसे बनता है')}</summary>
        <p>
          {t(
            'Accepted pieces = delivered − returned + repairs approved. Balance = accepted pieces × rate − confirmed payments − the part of the separate payment assigned here. Baaki uses whole paise and asks the higher-value question first.',
            'मंज़ूर पीस = कुल दिए − लौटाए + सुधार के बाद मंज़ूर। बकाया = मंज़ूर पीस × दर − पक्का भुगतान − अलग भुगतान का इस बैच का हिस्सा। Baaki पैसों में हिसाब करता है और बड़े फ़र्क वाला सवाल पहले पूछता है।',
          )}
        </p>
        <p>
          {t(
            'Use Some of them or Split payment for partial amounts. Assign any remainder in the other batch manually. Choose Not sure to keep a range. A negative balance means you should review the entries.',
            'कुछ पीस या कुछ राशि चुनकर आंशिक हिसाब दें। बची राशि दूसरे बैच में खुद जोड़ें। पता नहीं चुनने से संभावित सीमा दिखती है। ऋणात्मक बकाया हो तो हिसाब जाँचें।',
          )}
        </p>
      </details>
      <details>
        <summary>{t('What Sarvam does and where data goes', 'Sarvam क्या करता है और डेटा कहाँ जाता है')}</summary>
        <p>
          {t(
            'Use Voice entry or Scan slip, correct the source, then Extract details. Sarvam suggests values. Check each quote before saving. Only you confirm approvals and payment shares. Listen sends the current question or balance to Bulbul.',
            'बोलें या पर्ची पढ़ें। नोट जाँचें फिर जानकारी निकालें। Sarvam के सुझाए अंक जाँचकर सेव करें। मंज़ूरी और भुगतान का हिस्सा आप तय करते हैं। सुनें दबाने पर सवाल या बकाया Bulbul को जाता है।',
          )}
        </p>
        <p>
          {t(
            'Only send inputs you have permission to share with Sarvam. Batches and notes are saved in this browser profile. Clearing site data removes them. Print important statements for backup.',
            'Sarvam को अनुमति लेकर ही जानकारी भेजें। बैच और नोट इसी ब्राउज़र में सेव होते हैं। साइट डेटा हटाने से ये मिट जाएँगे। ज़रूरी विवरण प्रिंट करें।',
          )}
        </p>
        <button className="link" onClick={showSarvam}>
          <ShieldCheck />
          {t('See Sarvam requests', 'Sarvam अनुरोध देखें')}
        </button>
      </details>
    </Modal>
  )
}
