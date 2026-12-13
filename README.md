# FormSaathi

**Speak in your language. Fill the form in theirs.**

A person fills a form by speaking in Hindi, English, Gujarati, Marathi, Bengali or Kannada. The app detects the language, asks one question at a time, reads every answer back, stores it only after a "yes", and prints the finished form in the office's language.

Built for "India Runs on Voice". The three forms are sample layouts, not official documents.

## Run it

Node.js 20 or newer (Docker images use Node 24). Two terminals:

```bash
cd backend  && cp .env.example .env && npm install && npm run dev   # http://localhost:4000
cd frontend && npm install && npm run dev                            # http://localhost:3000
```

Or with Docker:

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:3000. Browsers allow the microphone only on `localhost` or HTTPS.

## Keys

No key is needed to start. Put keys in `backend/.env` (or the root `.env` for Docker). Never commit them.

| | No keys | `SARVAM_API_KEY` | `GROQ_API_KEY` or `OPENAI_API_KEY` |
|---|---|---|---|
| Forms, typing, tapping, print / PDF | Work | Work | Work |
| Questions read aloud, spoken answers, language detection | Off | On | |
| Reading answers | Simple rules on typed text | | GPT OSS 20B or GPT-6 Luna |

With `LLM_PROVIDER=openai`, the filling screen also offers to fill the form from a photo of an identity document the form takes (Aadhaar unless the form says otherwise). The photo is sent to OpenAI and is not saved; its values are stored only after a "yes".

`LLM_PROVIDER` picks who reads the answers: `groq` (the default) or `openai`. Only the chosen one's key is used. Restart the backend after changing `.env`.

Without a language-model key, names are converted only between Hindi and Gujarati script. A Hindi name typed into an English form stays in Devanagari.

## Checks

```bash
cd backend  && npm run typecheck && npm test
cd frontend && npm test && npm run lint && npm run build
```

## Layout

| Path | What is there |
|---|---|
| `backend/src` | Express API: conversation state machine, validation, speech and LLM providers |
| `backend/forms/<formId>/<lang>.json` | The forms (3 forms × 6 languages), checked against a schema at start-up |
| `frontend/src` | Next.js app: one route per step |
| `screenshots/` | Reference for every screen |

The specification is in [00-INDEX.md](00-INDEX.md) and the files it lists. After changing `backend/scripts/generate-forms.ts`, run `npm run forms:generate` in `backend/`.
