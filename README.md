# Resumind

Check a CV against a real job, tailor it, and build an ATS-ready CV.

- **Check a CV**: upload a PDF or .docx, with or without a job. Get a score, requirement-by-requirement evidence, missing keywords, layout checks and the text an ATS sees.
- **Tailor to a job**: paste a job link or description, then accept or reject each suggested change.
- **Build a CV**: import an old CV or start blank, use AI help per section, and export PDF, Word or plain text.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test
npm run typecheck
npm run build && npm start
```

## Set up

Copy `.env.example` to `.env` and fill in three values. All of them are free.

1. **Accounts and storage:** create a [Firebase](https://console.firebase.google.com) project on the free Spark plan. Turn on Google and Email/Password under Authentication, create a Firestore database, paste `firestore.rules` into its Rules tab and publish. Add your site's domain under Authentication > Settings > Authorized domains.
2. **AI:** create a key at [Groq](https://console.groq.com/keys). Any service with an OpenAI-compatible API works through `AI_BASE_URL` and `AI_MODELS`.

The free AI limit is shared by everyone using the site. When it's reached, the app waits or asks the visitor to try again later.

Deploy with a Node server, not as static files: `/api/ai` keeps the AI key secret and `/api/job` reads job links.

## Where things are

| Path | What it does |
| --- | --- |
| `app/lib/ai.ts` | AI features, as called by the pages |
| `app/lib/prompts.server.ts` | Prompts |
| `app/lib/ai-provider.server.ts` | AI service, models and token limits |
| `app/lib/auth.ts`, `session.server.ts` | Sign-in, and checking it on the server |
| `app/lib/storage.ts`, `firestore.rules` | Saved records, and who may read them |
| `app/lib/ats.ts` | ATS checks and their weights |
| `app/lib/scoring.ts` | Turns evidence into scores |
| `app/lib/cv.ts` | CV data, layout blocks, tailoring rules |
| `app/lib/document.ts` | Reads PDF and Word files (`ocr.ts` reads scans) |
| `app/lib/export.ts` | Creates PDF and Word files |
| `app/lib/job-parse.ts`, `job-fetch.server.ts` | Reads job links safely |

Scores: with a job, 45% job match, 25% ATS readability, 30% writing. Without one, 45% ATS and 55% writing. The AI rates the writing and finds evidence; code checks that evidence against the CV and calculates the result.
