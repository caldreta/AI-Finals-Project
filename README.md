# Quiz Reviewer

A website that turns lesson notes into practice quizzes. CSCN16C final project.

## How to run

1. Install [Node.js](https://nodejs.org) (version 18 or newer).
2. In this folder, run:

   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000 (do not double-click `index.html`; opened as a file, the page runs in offline mode and PDF/Word uploads are turned off)

## Deploying on Vercel

The repo is ready for Vercel: `public/` is served as the website, and `api/index.js` runs the same Express back end as a serverless function for every `/api/...` request (see `vercel.json`). Import the GitHub repo at https://vercel.com/new and deploy with the default settings.

## Features

| # | Feature | Where |
|---|---------|-------|
| 1 | Lesson upload and text extraction (PDF, DOCX, TXT, or paste) | `server/server.js` → `/api/extract` |
| 2 | Blur-the-keyword question maker (TF-IDF keyword extraction, no API key) | `public/questionMaker.js` → `/api/generate` (also runs in the browser in offline mode) |
| 3 | Question bank with starter deck (add, edit, delete, search; saved in localStorage) | `public/app.js` |
| 4 | Quiz mode with countdown timer (Next/Previous, question dots, auto-submit at 0:00) | `public/app.js` |
| 5 | Automatic score, percentage, and pass/fail (75% passing; typo-tolerant fill-in answers) | `public/app.js` |
| 6 | Answer key and review summary (green/red, wrong-only filter, retake) | `public/app.js` |

## How the question maker works

1. Split the lesson into sentences.
2. Remove stop words ("the", "is", "of", ...).
3. Score each word with **TF-IDF** (term frequency × inverse document frequency, with each sentence treated as a document). Words that are frequent in the lesson but not found in every sentence are the key terms.
4. Give extra weight to the term being defined in "X is ..." sentences.
5. Blur the best key term in each sentence. For multiple choice, the wrong choices are other key terms from the same lesson with a similar length.

## Project structure

```
server/server.js         Express back end (API routes + serves the website)
public/questionMaker.js  NLP question generator (used by the back end and the browser)
public/                  Front end (HTML, CSS, JavaScript)
docs/prompt-log.md       Every prompt used to build the system
```
