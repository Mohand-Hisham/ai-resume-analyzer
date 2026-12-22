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

There are no API keys to set. Sign-in, storage and AI run through [Puter](https://puter.com) in each user's own account. Job links are read by the app's server (`/api/job`), so deploy it with a Node server, not as static files.

## Where things are

| Path | What it does |
| --- | --- |
| `app/lib/ai.ts` | Prompts and the list of AI models |
| `app/lib/ats.ts` | ATS checks and their weights |
| `app/lib/scoring.ts` | Turns evidence into scores |
| `app/lib/cv.ts` | CV data, layout blocks, tailoring rules |
| `app/lib/document.ts` | Reads PDF and Word files |
| `app/lib/export.ts` | Creates PDF and Word files |
| `app/lib/job-parse.ts`, `job-fetch.server.ts` | Reads job links safely |

Scores: with a job, 45% job match, 25% ATS readability, 30% writing. Without one, 45% ATS and 55% writing. The AI rates the writing and finds evidence; code checks that evidence against the CV and calculates the result.
