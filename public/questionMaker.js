// questionMaker.js
// Turns lesson text into fill-in-the-blank quiz questions WITHOUT any AI API.
// This one file is shared: the back end (server.js) uses it through require(),
// and the browser loads it too, as a backup when the server cannot be reached.
(function (root) {
//
// How it works (Natural Language Processing steps):
//   1. Split the lesson into sentences.
//   2. Break every sentence into words and remove "stop words" (the, is, of...).
//   3. Score every remaining word with TF-IDF:
//        TF  = how often the word appears in the whole lesson
//        IDF = log(number of sentences / number of sentences containing the word)
//      Words that appear often but not in EVERY sentence get the highest score,
//      which is usually the lesson's key terms.
//   4. In each sentence, hide (blur) the highest-scoring keyword.
//   5. For multiple choice, the wrong choices are other keywords from the same
//      lesson, picked to have a similar length so they look believable.

const STOP_WORDS = new Set(`
a about above after again against all also although am an and any are as at be because been
before being below between both but by can could did do does doing done down during each either
etc even every few for from further had has have having he her here hers herself him himself his
how however i if in into is it its itself just let like made make makes many may me might more most
much must my myself no nor not now of off often on once one only or other our ours ourselves out
over own per rather same she should since so some such than that the their theirs them themselves
then there these they this those through thus to too under until up upon us use used uses using
usually very via was we well were what when where whether which while who whom whose why will with
within without would yet you your yours yourself yourselves called known refers refer referred
include includes including example examples first second third another way ways means mean thing
things something also called new two three four five several various different important
happens happen allows allow finds find checks check produces produce enables enable gives give
takes take helps help shows show makes common hidden known useful well enough good better best
possible real overall final extra always never every step steps keeps keep needs need goes
`.split(/\s+/).filter(Boolean));

const MIN_WORDS = 6;   // skip sentences that are too short to make a good question
const MAX_WORDS = 45;  // skip very long run-on sentences
const BLANK = '_____'; // marker the front end turns into a blurred box

// --- Step 1: split text into sentences -------------------------------------
function splitSentences(text) {
  return text
    .replace(/\r/g, '')
    .replace(/[•▪◦●]/g, '. ')               // bullet characters end a sentence
    .split(/(?<=[.!?])\s+|\n{2,}|\n(?=[A-Z0-9•\-])/) // split on . ! ? or line breaks
    .map(s => s.replace(/\s+/g, ' ').trim())
    .map(s => s.replace(/^[-–\d.)\s]+/, ''))  // remove list numbers like "1." or "-"
    .filter(s => {
      const n = s.split(' ').length;
      // Short lines with no ending punctuation are titles or headings, not sentences
      if (!/[.!?]$/.test(s) && n < 8) return false;
      return n >= MIN_WORDS && n <= MAX_WORDS;
    });
}

// --- Step 2: find candidate keywords in a sentence -------------------------
function tokenize(sentence) {
  const words = sentence.match(/[A-Za-z][A-Za-z'-]*[A-Za-z]/g) || [];
  return words.filter(w => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));
}

// --- Step 3: TF-IDF scoring ------------------------------------------------
function scoreKeywords(sentences) {
  const tf = new Map(); // total count of each word in the lesson
  const df = new Map(); // number of sentences that contain each word
  const display = new Map(); // most common spelling (keeps capital letters)

  for (const s of sentences) {
    const seen = new Set();
    for (const w of tokenize(s)) {
      const key = w.toLowerCase();
      tf.set(key, (tf.get(key) || 0) + 1);
      if (!seen.has(key)) {
        df.set(key, (df.get(key) || 0) + 1);
        seen.add(key);
      }
      // Keep the lowercase spelling if the word ever appears in lowercase
      // (so "Machine" at the start of a sentence is shown as "machine")
      if (!display.has(key) || w === key) display.set(key, w);
    }
  }

  const N = sentences.length;
  const scores = new Map();
  for (const [key, count] of tf) {
    const idf = Math.log((N + 1) / (df.get(key) + 0.5));
    let score = count * idf;
    // Bonus: capitalized words in the middle of a sentence are often names/terms
    if (/^[A-Z]/.test(display.get(key))) score *= 1.3;
    // Bonus: longer words tend to be technical terms
    score *= 1 + Math.min(key.length, 12) / 24;
    scores.set(key, score);
  }
  return { scores, display };
}

// --- Helpers ---------------------------------------------------------------
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Pick 3 wrong choices: other keywords with a similar length to the answer.
// Simple stemmer so "machine" and "machines" count as the same word
const stem = w => w.toLowerCase().replace(/(ing|es|s)$/, '');

function pickDistractors(answerKey, keywordPool, display) {
  const others = keywordPool.filter(k => stem(k) !== stem(answerKey));
  const byCloseness = shuffle(
    others
      .map(k => ({ k, diff: Math.abs(k.length - answerKey.length) + Math.random() * 3 }))
      .sort((a, b) => a.diff - b.diff)
      .slice(0, 8)
  );
  const picked = [];
  const usedStems = new Set([stem(answerKey)]);
  for (const { k } of byCloseness) {
    if (usedStems.has(stem(k))) continue; // no two choices that are the same word
    usedStems.add(stem(k));
    picked.push(display.get(k));
    if (picked.length === 3) break;
  }
  return picked;
}

// Make all choices start with the same letter case as the answer,
// so the correct answer does not stand out.
// (Words that are names, like "Turing", keep their capital letter.)
function matchCase(word, answer) {
  if (/^[A-Z]/.test(answer)) return word.charAt(0).toUpperCase() + word.slice(1);
  return word;
}

// --- Main function ---------------------------------------------------------
// text: the lesson text
// count: how many questions to make
// type: 'mc' (multiple choice) or 'fill' (type the answer)
function generateQuestions(text, { count = 10, type = 'mc' } = {}) {
  const sentences = splitSentences(text);
  if (sentences.length < 2) {
    return { questions: [], keywords: [], error: 'The lesson is too short. Paste at least a few full sentences.' };
  }

  const { scores, display } = scoreKeywords(sentences);
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const keywordPool = ranked.slice(0, 40); // top keywords used as wrong choices

  if (type === 'mc' && keywordPool.length < 4) {
    return { questions: [], keywords: [], error: 'Not enough key terms were found to build multiple-choice options.' };
  }

  // For each sentence, rank its keywords from best to worst
  const candidates = [];
  for (const s of sentences) {
    const words = tokenize(s);
    if (!words.length) continue;
    // Definition pattern: in "X is/are/refers to ...", X is the term being taught,
    // so words before that verb get a bonus.
    const defMatch = s.match(/^(.{3,60}?)\s+(is|are|refers to|means|happens|occurs)\b/i);
    const subjectWords = new Set(defMatch ? tokenize(defMatch[1]).map(w => w.toLowerCase()) : []);
    const seen = new Set();
    const ranked = [];
    for (const w of words) {
      const key = w.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      let sc = scores.get(key);
      if (subjectWords.has(key)) sc *= 1.6;
      ranked.push({ word: w, score: sc });
    }
    ranked.sort((a, b) => b.score - a.score);
    candidates.push({ sentence: s, ranked, score: ranked[0].score });
  }

  // Wrong choices come first from the other key terms that were picked as answers
  // (the "main idea" word of each sentence), then from the top-scoring keywords.
  const answerTerms = [...new Set(candidates.map(c => c.ranked[0].word.toLowerCase()))];
  const distractorPool = [...new Set([...answerTerms, ...keywordPool])].slice(0, Math.max(12, answerTerms.length));

  // Best sentences first. Each sentence gives at most one question,
  // and the same keyword is never the answer twice.
  candidates.sort((a, b) => b.score - a.score);
  const usedAnswers = new Set();
  const usedSentences = new Set();
  const picks = [];

  // Pass 1: each sentence's BEST keyword.
  // Pass 2: if more questions are needed, sentences that were skipped (because
  //         their best keyword was already used) use their next-best keyword.
  for (const pass of [1, 2]) {
    for (const c of candidates) {
      if (picks.length >= count) break;
      if (usedSentences.has(c)) continue;
      const options = pass === 1 ? c.ranked.slice(0, 1) : c.ranked.slice(1, 4);
      const pick = options.find(r => !usedAnswers.has(r.word.toLowerCase()));
      if (!pick) continue;
      usedAnswers.add(pick.word.toLowerCase());
      usedSentences.add(c);
      picks.push({ sentence: c.sentence, word: pick.word });
    }
  }

  const questions = picks.map(c => {
    const key = c.word.toLowerCase();
    // Replace EVERY appearance of the keyword in the sentence so it isn't given away
    const question = c.sentence.replace(new RegExp(`\\b${escapeRegex(c.word)}\\b`, 'gi'), BLANK);
    const q = { question, answer: c.word, type, source: 'generated', original: c.sentence };
    if (type === 'mc') {
      let wrong = pickDistractors(key, distractorPool, display);
      if (wrong.length < 3) wrong = pickDistractors(key, keywordPool, display); // small lessons
      wrong = wrong.map(w => matchCase(w, c.word));
      q.choices = shuffle([c.word, ...wrong]);
    }
    return q;
  });

  return {
    questions,
    keywords: ranked.slice(0, 15).map(k => ({ term: display.get(k), score: +scores.get(k).toFixed(2) })),
    sentenceCount: sentences.length,
    maxPossible: candidates.length, // one question per usable sentence
  };
}

const api = { generateQuestions, splitSentences, BLANK };
if (typeof module !== 'undefined' && module.exports) module.exports = api; // Node.js (back end)
else root.QuestionMaker = api;                                            // browser (front end)
})(typeof window !== 'undefined' ? window : globalThis);
