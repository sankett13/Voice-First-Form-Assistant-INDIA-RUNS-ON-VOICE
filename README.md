# Voice-First Form Assistant

**Speak in your language. Verify before it is written. Submit in the form's language.**

A prototype that helps a person fill in a form by speaking in Hindi, English or Gujarati. It detects the language, asks one question at a time in that language, and puts only confirmed answers on the form, shown in the form's own language and as a translation, ready to print or save as a PDF.

Built for Round 2 of "India Runs on Voice" (theme: public infrastructure and civic services).

## Run it

With Docker:

```bash
docker compose up --build
```

Then open http://localhost:3000 (use `localhost`; browsers only allow the microphone there or on HTTPS).

**No API key or `.env` file is needed to start the app.**

| | Without a key | With a Groq key |
|---|---|---|
| Main screen, recorded questions, forms, print and PDF | Work | Work |
| Answering | Type with the keyboard | Speak, or type |
| Language | Choose with a button | Detected from your name, or choose with a button |

Without a key, pressing Start shows a "speech-to-text key is not set" message. Typed answers are read by simple rules in the app, with the same checks and confirmation. Type just the answer. Names are converted between Hindi and Gujarati script; English letters are kept as typed. For a choice, type one of the listed options. Amounts work in digits or Hindi words. With a key, these rules also read typed answers if the answer-reading service fails; spoken answers cannot be processed then.

### Turn on voice (optional)

```bash
cp .env.example .env     # then replace the GROQ_API_KEY placeholder with your key
docker compose up --build
```

The key is read by the server and never sent to the browser. Never commit `.env`. `.env.example` also lists two optional settings, `GROQ_STT_MODEL` and `GROQ_LLM_MODEL`, to change the models.

Without Docker (Node.js 24):

```bash
cd frontend
npm ci
npm run dev   # optional, for voice: put GROQ_API_KEY=... in frontend/.env.local
```

Checks: `npm test` and `npm run lint` (inside `frontend/`).

## Browser support

Recording uses `getUserMedia` and `MediaRecorder`, which current browsers generally provide. Recognition goes to Groq Whisper first. If Groq speech-to-text cannot be reached, the browser's own recognition (such as Chrome or Safari) takes over for the chosen language, and the applicant repeats the answer once. It cannot detect a language, so detection needs Groq; the language buttons work without it. Brave has no working built-in recognition, so it has no speech fallback. Reading a spoken answer still needs the Groq language model.

Question audio is pre-recorded MP3, so it plays in every browser and needs no Hindi voice on the device.

**What has been checked:** unit tests, lint, the type check, a Docker build, and filling all three forms by keyboard without a key in headless Google Chrome.

**Not yet verified:** voice with a real Groq key, and browsers other than Chrome.

## How it works

1. **Language:** the applicant says their name. Groq Whisper reports the language (Hindi, English or Gujarati); the app confirms it with a spoken yes/no, and three language buttons are always there to correct it.
2. **Form:** the applicant picks one of three dummy forms: A (Hindi), B (Gujarati), C (English). The screen is in the applicant's language; the form is in its own.
3. **Questions:** each field has a conversational question in all three languages, played from pre-recorded audio (`public/audio`). No AI is involved in asking.
4. **Answers:** speech goes to Groq Whisper (the browser's own recognition is the fallback), then `qwen/qwen3.8-27b` (thinking off) reads the question and answer and returns just the value. Code validates it (10-digit mobile number, positive amount, choice from the form's list) before it reaches the form. The applicant confirms with yes or no.
5. **Output:** the original form and a translation in the applicant's language fill in side by side. After review, print or save as PDF; only the original prints. Nothing is submitted anywhere.

Answers are shown on screen but not read back aloud yet.

## Audio

The spoken prompts and questions are generated once with Edge TTS and committed. Text comes from `frontend/src/i18n/prompts.json` and the form files, so audio and screen text match. After changing any of that text:

```bash
pip install edge-tts
python frontend/scripts/generate-audio.py --force
```

## Current limitations

- All three forms are **dummy layouts with invented fields**, not official government forms.
- The Hindi and Gujarati text (screen and audio) has not been reviewed by a native reader.
- Language detection from a spoken name is a weak signal; the language buttons exist for that reason.
- The model's output for names, amounts and mobile numbers has not been tested against real voices.
- Audio is sent to Groq (and the browser's speech service if Groq fails), so use made-up details only.
- The server code is two routes that call Groq and one that reports whether a key is set. The Groq routes have no login or rate limit, so on a public deployment with a key, anyone with the link can use its quota.
- Edge TTS is an unofficial endpoint, used only to generate the audio files once.
- No backend or database.

## Project layout

```
frontend/src/app/interview/   Screens and the flow (assistant.tsx)
frontend/src/app/api/         stt (Whisper), extract (Qwen) and status routes
frontend/src/engine/          Interview state machine, answer validation, typed-answer rules, yes/no
frontend/src/forms/           The three form definitions (JSON)
frontend/src/i18n/            Languages, screen text, spoken prompts
frontend/src/llm/             Browser-side call to the answer-reading route
frontend/src/server/          Server-only check for the Groq key
frontend/src/speech/          Recording, recognition engines, audio playback
frontend/scripts/             Audio generator
frontend/public/audio/        Recorded prompts and questions
docker-compose.yml            Runs the app on port 3000
.env.example                  Placeholders for the optional settings
```
