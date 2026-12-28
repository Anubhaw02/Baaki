export const models = {
  speak: 'bulbul:v4-flash',
  transcribe: 'saaras:v4',
  extract: 'sarvam-105b-conversations',
  parse: 'sarvam-vision-v1',
}

export const exampleNote = (t) =>
  t(
    'I stitched 100 kurtas for Meera Textiles at 12 rupees each. 10 were returned for repair. I delivered those again. I received 960 rupees for this batch. I got another 120 rupees but I am unsure which batch it was for.',
    'मीरा टेक्सटाइल्स के लिए 100 कुर्ते सिले, 12 रुपये प्रति पीस। 10 कुर्ते मरम्मत के लिए वापस आए। ठीक करके फिर दे दिए। इस बैच के 960 रुपये मिले। 120 रुपये अलग से मिले, पता नहीं किस बैच के थे।',
  )
