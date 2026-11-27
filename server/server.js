// server.js - back end for the Quiz Reviewer website
// Routes:
//   POST /api/extract   upload a PDF, DOCX or TXT lesson and get its text back
//   POST /api/generate  turn lesson text into fill-in-the-blank questions
// Everything else serves the front end from the /public folder.
// No database: questions are saved in the user's browser (localStorage).

const path = require('path');
const express = require('express');
const multer = require('multer');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const { generateQuestions } = require('../public/questionMaker');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check: the front end calls this to show whether the server is online
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Feature 1: Lesson upload and text extraction
app.post('/api/extract', upload.single('lesson'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file was uploaded.' });
    const name = req.file.originalname.toLowerCase();
    let text = '';

    if (name.endsWith('.pdf')) {
      text = (await pdfParse(req.file.buffer)).text;
    } else if (name.endsWith('.docx')) {
      text = (await mammoth.extractRawText({ buffer: req.file.buffer })).value;
    } else if (name.endsWith('.txt')) {
      text = req.file.buffer.toString('utf8');
    } else {
      return res.status(400).json({ error: 'Unsupported file type. Please upload a PDF, DOCX, or TXT file.' });
    }

    text = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) {
      return res.status(400).json({ error: 'No readable text was found. Scanned PDFs (images) are not supported.' });
    }
    res.json({ text, characters: text.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not read the file. Make sure it is not corrupted or password-protected.' });
  }
});

// Feature 2: Blur-the-keyword question maker
app.post('/api/generate', (req, res) => {
  const { text, count, type } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Please paste or upload a lesson first.' });
  }
  const n = Math.max(1, Math.min(parseInt(count, 10) || 10, 50));
  const t = type === 'fill' ? 'fill' : 'mc';
  const result = generateQuestions(text, { count: n, type: t });
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Quiz Reviewer running at http://localhost:${PORT}`));
}

module.exports = app;
