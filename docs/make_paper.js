// Builds the CSCN16C final paper as a .docx (Arial 12, US Letter, 1" margins)
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  WidthType, ShadingType, AlignmentType, HeadingLevel, PageBreak, Footer,
  PageNumber, BorderStyle, LevelFormat, VerticalAlign,
} = require('docx');

const PROJ = process.argv[2];
const OUT = process.argv[3];
const SHOTS = path.join(PROJ, 'docs', 'screenshots');
const FONT = 'Arial';
const SIZE = 24; // 12 pt
const LABEL_FILL = 'F6D5E1';
const HEAD_FILL = 'F2C4D6';
const BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'D9A5B9' };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };

// ---------- helpers ----------
// text segments: string, or [text, {bold, italics}]
const runs = segs => (Array.isArray(segs) ? segs : [segs]).map(s =>
  typeof s === 'string' ? new TextRun(s) : new TextRun({ text: s[0], ...s[1] }));
const P = (segs, opts = {}) => new Paragraph({ children: runs(segs), spacing: { after: 160 }, ...opts });
const PJ = (segs, opts = {}) => P(segs, { alignment: AlignmentType.JUSTIFIED, ...opts });
const H1 = t => new Paragraph({ text: t, heading: HeadingLevel.HEADING_1 });
const H2 = t => new Paragraph({ text: t, heading: HeadingLevel.HEADING_2 });
const bullet = segs => new Paragraph({ children: runs(segs), numbering: { reference: 'bullets', level: 0 }, spacing: { after: 80 } });
const numbered = (segs, ref = 'objectives') => new Paragraph({ children: runs(segs), numbering: { reference: ref, level: 0 }, spacing: { after: 80 } });
// starts a new page without leaving a blank page when the previous table filled the page
const newPage = () => new Paragraph({ pageBreakBefore: true, spacing: { after: 0 }, children: [new TextRun({ text: '', size: 2 })] });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

function png(file, maxWidthPx) {
  const buf = fs.readFileSync(path.join(SHOTS, file));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const width = Math.min(maxWidthPx, w);
  return new ImageRun({ type: 'png', data: buf, transformation: { width, height: Math.round(h * width / w) } });
}

function cell(children, width, opts = {}) {
  return new TableCell({
    children, width: { size: width, type: WidthType.DXA }, borders: BORDERS,
    margins: { top: 80, bottom: 80, left: 120, right: 120 }, ...opts,
  });
}
const cellP = (segs, opts = {}) => new Paragraph({ children: runs(segs), spacing: { after: 60 }, ...opts });

// ---------- Part 4 feature tables ----------
const LABEL_W = 2200, VALUE_W = 7160;
function featureTable(f) {
  const row = (label, children) => new TableRow({
    cantSplit: label !== 'Screenshot',
    children: [
      cell([cellP([[label, { bold: true }]])], LABEL_W, { shading: { fill: LABEL_FILL, type: ShadingType.CLEAR, color: 'auto' } }),
      cell(children, VALUE_W),
    ],
  });
  // Screenshot row spans both columns so the images can be wide enough to read
  const shots = [cellP([['Screenshot', { bold: true }]], { keepNext: true }), ...f.shots.flatMap(([file, caption]) => [
    new Paragraph({ children: [png(file, f.wide && f.wide.includes(file) ? 600 : 480)], alignment: AlignmentType.CENTER, keepNext: true, keepLines: true, spacing: { before: 60, after: 40 } }),
    cellP([[caption, { italics: true, size: 20 }]], { alignment: AlignmentType.CENTER, spacing: { after: 120 } }),
  ])];
  return new Table({
    width: { size: LABEL_W + VALUE_W, type: WidthType.DXA },
    columnWidths: [LABEL_W, VALUE_W],
    rows: [
      new TableRow({ tableHeader: true, children: [
        cell([cellP([['Feature', { bold: true }]])], LABEL_W, { shading: { fill: HEAD_FILL, type: ShadingType.CLEAR, color: 'auto' } }),
        cell([cellP([[f.name, { bold: true }]])], VALUE_W, { shading: { fill: HEAD_FILL, type: ShadingType.CLEAR, color: 'auto' } }),
      ] }),
      row('What it does', f.does.map(t => cellP(t))),
      row('Prompt used', f.prompt.map(t => cellP(t))),
      row('How it was implemented', f.how.map(t => cellP(t))),
      new TableRow({ children: [cell(shots, LABEL_W + VALUE_W, { columnSpan: 2 })] }),
    ],
  });
}

const FEATURES = [
  {
    name: 'Feature 1: Lesson Upload and Text Extraction',
    does: [
      'Lets the user upload a lesson as a PDF, Word (DOCX), or TXT file, or paste the lesson text directly. The system reads the file and shows the extracted text with a character and word count. Unsupported files and scanned PDFs with no readable text show a clear error message. A "Load sample lesson" button fills in an example lesson for quick testing.',
    ],
    prompt: [
      [['Prompt 4: ', { bold: true }], '"is it possible to create a question maker by just blurring out words to make it seem like it\'s an actual quiz? or just blurring out the words and make a multiple question choices without an AI API key?"'],
      'The upload feature itself came from our project plan, which Claude read in Prompt 1. It was built together with the question maker in Prompt 4, since the question maker needs lesson text to work on.',
    ],
    how: [
      'Back end: Node.js with the Express framework. The route POST /api/extract receives the file using the multer library, reads PDFs with pdf-parse, reads Word files with mammoth, and reads TXT files directly. It returns the cleaned text as JSON.',
      'Front end: HTML, CSS, and JavaScript. The upload box supports both clicking and drag-and-drop, and sends the file to the server with fetch() and FormData. The AI tested this route with a DOCX file, a PDF file, and an unsupported image file.',
    ],
    shots: [['01-lesson-upload.png', 'Figure 3. A Word file (AI_Lesson.docx) uploaded and its text extracted.']],
  },
  {
    name: 'Feature 2: Blur-the-Keyword Question Maker',
    does: [
      'Reads the lesson and automatically makes up to 50 quiz questions. It finds the key terms in the lesson and blurs them out of the sentences. The user chooses multiple choice or fill in the blank. The system shows the key terms it found with their scores, then a preview of the questions. The user can click a blurred word to reveal it, uncheck questions they do not want, and save the rest to My Questions. After saving, the page shows clear buttons for the next step: take a quiz, view My Questions, or make more questions.',
    ],
    prompt: [
      [['Prompt 3: ', { bold: true }], '"let\'s drop the automatic question maker and think of something else."'],
      [['Prompt 4: ', { bold: true }], '"is it possible to create a question maker by just blurring out words to make it seem like it\'s an actual quiz? or just blurring out the words and make a multiple question choices without an AI API key?"'],
      [['Prompt 7 (our test results): ', { bold: true }], 'we reported that generating questions kept showing a "server" error and that the website was confusing to navigate. This led to the offline backup and the next-step buttons.'],
      [['Prompt 10 (our test results): ', { bold: true }], 'we reported that asking for 15 questions only gave 10. This led to the second pass described below.'],
    ],
    how: [
      'Built in public/questionMaker.js and called through the route POST /api/generate. No AI API is used. It uses a natural language processing technique called TF-IDF (term frequency-inverse document frequency):',
      '(1) The lesson is split into sentences. (2) Stop words such as "the", "is", and "of" are removed. (3) Each word gets a TF-IDF score, where each sentence is treated as one document. Words that appear often in the lesson, but not in every sentence, score highest. (4) Words before "is", "are", or "refers to" get a bonus, because they are usually the term being defined. (5) The best keyword in each sentence is replaced with a blank. If the user asks for more questions than this gives, a second pass uses the next-best keyword of the sentences that were skipped, so the same answer is never used twice. If the lesson is still too short, the page explains why fewer questions were made. (6) For multiple choice, the wrong choices are other key terms from the same lesson with a similar length, and all choices are shuffled.',
      'While testing, the AI noticed that some wrong choices were verbs like "happens" and "allows", so it changed the wrong choices to come only from the lesson\'s key terms. It also added a simple stemmer so that "machine" and "machines" are not both shown as choices. The blur effect uses the CSS filter: blur() property.',
      'Offline backup: the same questionMaker.js file is used by the back end (through require) and is also loaded by the browser. If the server cannot be reached, for example when the page is opened as a file instead of through http://localhost:3000, the questions are made in the browser instead, and a badge at the top of the page says "Offline mode".',
    ],
        shots: [
      ['02a-key-terms.png', 'Figure 4. Question settings and the key terms found, with their TF-IDF scores.'],
      ['02b-question-preview.png', 'Figure 5. Preview of the generated questions with the key terms blurred (Question 1 revealed).'],
      ['02c-saved-next-steps.png', 'Figure 6. After saving, the page shows what to do next.'],
    ],
  },
  {
    name: 'Feature 3: Question Bank with Categories and Starter Deck',
    does: [
      'The first time the website is opened, it loads 10 starter questions about Artificial Intelligence. The user can add their own multiple-choice or fill-in-the-blank questions, edit or delete any question, search the list, reset to the starter deck, or delete all questions. Questions stay saved even after the browser is closed. Each question is labeled as starter, manual, or generated. These questions are shown on the "My Questions" page.',
      'Every question belongs to a category, such as "Biology" or "Introduction to AI", because a student may be studying several subjects at once. A category is chosen or created in Make Questions (or in the add-question form), and My Questions groups the questions under each category. Each category can be shown or hidden, renamed, deleted, or quizzed by itself, and the chips at the top show one category at a time.',
    ],
    prompt: [
      [['Prompt 2: ', { bold: true }], '"Yes, start building"'],
      'This prompt approved the feature list Claude proposed after reading our project plan (Prompt 1), which included the Question Bank with Starter Deck. Saving generated questions to the bank was added as part of Prompt 4.',
      [['Prompt 14: ', { bold: true }], '"...it\'s still good to categorize data for questions. A student can be studying multiple things at once. in the make questions section: add a category where users can add categories to the questions they made. Each category will show up on \'my questions\' with its own questions made under that category."'],
    ],
    how: [
      'Front end JavaScript (public/app.js). Questions are stored in the browser with localStorage, so no database is needed. The form checks the input: it rejects an empty question, empty choices, duplicate choices, and an empty answer. Clicking Edit loads the question back into the same form.',
      'Categories: each question object has a category field, and the list of category names is saved in localStorage too. New category names are checked (not empty, under 40 characters, and not a copy of an existing name). Questions saved before categories existed are moved automatically: starter questions go to "Artificial Intelligence" and the rest to "General". Renaming a category updates all of its questions, and deleting one asks first in the website dialog box.',
    ],
        shots: [
      ['03a-question-bank.png', 'Figure 7. My Questions grouped by category: category chips, a folded category, and the questions of "Introduction to AI".'],
      ['03b-edit-question.png', 'Figure 8. Editing a generated question.'],
    ],
  },
  {
    name: 'Feature 4: Interactive Quiz Mode with Countdown Timer',
    does: [
      'The user chooses a category (or all categories), the number of questions, the time limit, and whether to shuffle the questions. The quiz shows 5 questions per page. The student scrolls down and clicks a large answer card for each question, then clicks the "Next page" button. A bar at the top stays on screen while scrolling and shows the timer, "Answered X of N", a progress bar, and numbered buttons to jump to any question. The timer turns red in the last 30 seconds and submits the quiz automatically at 00:00.',
      'The Submit button only appears at the end of the last page, away from the Next button, so it cannot be clicked by mistake. Before submitting, the website\'s own dialog box lists any unanswered questions and offers to go back to them.',
    ],
    prompt: [
      [['Prompt 2: ', { bold: true }], '"Yes, start building"'],
      'Built from the "Interactive Quiz Mode with Countdown Timer" feature in our project plan (Prompt 1). The blurred blanks in quiz questions come from Prompt 4.',
      [['Prompt 10: ', { bold: true }], '"...I mistake the submit button for the next button. In multiple choices, pressing the letter on the far left screen and then pressing next after every question is more of a hassle than taking the quiz itself. You can add scrolling and pagination to the questions of the quiz and a more conspicuous \'next\' button. Put the submit button in a place where the user wouldn\'t accidentally click it." (also: "instead of an html alert box, you could create the website\'s own alert.")'],
    ],
    how: [
      'JavaScript setInterval() updates the timer every second, and clearInterval() stops it when the quiz is submitted early or when time runs out. The questions are split into pages of 5 (pagination); the Previous page button is disabled on the first page, and the Next page button is replaced by the Submit area on the last page. Each answer choice is a large button that can be clicked anywhere. The answer choices are shuffled each time. To prevent cheating, the blur in the quiz hides placeholder letters, not the real answer.',
      'The browser\'s built-in confirm() boxes were replaced with the website\'s own dialog box (an HTML and CSS pop-up controlled by a JavaScript Promise). It is used when submitting, leaving a running quiz, deleting questions, and when the time runs out.',
    ],
    shots: [
      ['04a-quiz-settings.png', 'Figure 9. Quiz settings.'],
      ['04b-quiz-mode-timer.png', 'Figure 10. Quiz mode: answer cards, the progress bar, numbered question buttons, and the countdown timer.'],
      ['04c-submit-last-page.png', 'Figure 11. The last page: the Submit button is only in this separate box at the end.'],
      ['04d-submit-dialog.png', 'Figure 12. The website\'s own dialog box before submitting.'],
    ],
  },
  {
    name: 'Feature 5: Automatic Score and Pass/Fail',
    does: [
      'After the quiz is submitted or the time runs out, the system shows the score (for example, 4 out of 8), the percentage in a circle chart, the PASSED or FAILED status (passing mark: 75%), and the time used. Unanswered questions count as wrong. Typed answers are not case-sensitive, and one small spelling mistake is accepted for words with 6 or more letters.',
    ],
    prompt: [
      [['Prompt 2: ', { bold: true }], '"Yes, start building"'],
      'Built from the "Automatic Score and Percentage Calculator" feature in our project plan (Prompt 1). The typo-tolerant checking came from the "smart answer checking" idea Claude suggested in its reply to Prompt 3.',
    ],
    how: [
      'JavaScript compares each answer with the correct answer. For typed answers it uses the Levenshtein edit distance (the number of single-letter changes between two words) to accept small typos. The result is saved in localStorage, so it is still shown after the page is refreshed. The score circle uses a CSS conic-gradient. Right after a quiz, the circle fills and the number counts up (requestAnimationFrame), the message and icon change with the score (for example, a trophy and "Excellent work!" at 90% or higher), and a passing score shows confetti made from small HTML elements, without any animation library.',
    ],
    shots: [['05-score.png', 'Figure 13. Score, percentage, pass/fail status, and time used.']],
  },
  {
    name: 'Feature 6: Answer Key and Review Summary',
    does: [
      'Lists every question with the correct answer filled in, the user\'s answer, and the correct answer for each mistake. Correct answers are shown in green with a check mark; wrong answers are shown in red with a cross; skipped questions show "No answer". A "Show wrong answers only" filter helps the student focus on mistakes. The user can retake the quiz with the same settings or choose new settings.',
    ],
    prompt: [
      [['Prompt 2: ', { bold: true }], '"Yes, start building"'],
      'Built from the "Answer Key and Review Summary" feature in our project plan (Prompt 1).',
    ],
    how: [
      'JavaScript builds the review list from the saved quiz result and marks each item as right or wrong with CSS classes (green and red). Answers accepted with a small typo are labeled "accepted: small spelling mistake".',
    ],
    shots: [['06-answer-review.png', 'Figure 14. Answer review with correct answers in green and wrong answers in red.']],
  },
];

// ---------- Prompt log ----------
const PROMPTS = [
  ['1', 'Nov 27, 2026', '"read the guidelines and then read the project plan. Changes in the project plan: it will be a website instead of an app; we will not follow the prompt plan. I want you to tell me if features are feasible in two days with you help, if not, I want you to suggest features that is also related to AI since this subject is AI related."',
    'Read the guidelines and our project plan. Said all 6 features could be built in 2 days, but pointed out that the planned question generator was rule-based and not really AI. Suggested an AI (LLM) question generator and AI explanations in the answer review.'],
  ['2', 'Nov 27, 2026', '"Yes, start building"',
    'Set up a Node.js project with an Express back end and installed the libraries. Asked which AI service (Claude API or Google Gemini) the AI features should use.'],
  ['3', 'Nov 27, 2026', '"let\'s drop the automatic question maker and think of something else."',
    'Explained that the lesson upload would also lose its purpose and suggested 4 replacements: adaptive practice mode, smart answer checking, AI answer explainer, and AI study tutor chat.'],
  ['4', 'Nov 27, 2026', '"is it possible to create a question maker by just blurring out words to make it seem like it\'s an actual quiz? or just blurring out the words and make a multiple question choices without an AI API key?"',
    'Said yes, using TF-IDF keyword extraction with no API key. Built the whole website: back end (text extraction and question maker) and front end (Question Maker, Question Bank, Quiz with timer, scoring, answer review). While testing, improved the wrong choices (they were verbs like "happens") and made "machine"/"machines" count as one word. Tested all 6 features in the browser.'],
  ['5', 'Nov 27, 2026', '"did u use standard html, css, js?"',
    'Explained that the front end uses plain HTML, CSS, and JavaScript with no frameworks, and that the back end is Node.js with Express plus libraries for file uploads and reading PDF and Word files.'],
  ['6', 'Nov 27, 2026', '"give me a copy-ready test to test the reviewer and quiz"',
    'Wrote a test lesson about search algorithms and a step-by-step test checklist for all 6 features. While checking it, found that the question maker blanked the general word "possible", so it added more general words to the stop-word list.'],
  ['7', 'Nov 27, 2026', '"test results: I click questions and it\'s prompting me if the server is active; I think the questions generated, that good. The blurring and multiple choice looks good as well; UI is confusing to navigate through and unclear whether which page does what. Make sure it is intuitive.; After pasting the data of the reviewer and running generate questions, the website could not create another quiz and kept prompting if the server is running."',
    'Found that the page was opened as a file (not through http://localhost:3000), so it could not reach the server. Made the question maker also run in the browser as an offline backup, added a "Server connected / Offline mode" badge, and protected browser storage. Redesigned the navigation: a Home page with the 4 steps, numbered tabs, a description and Next button on each page, and next-step buttons after saving. Tested everything again.'],
  ['8', 'Nov 27, 2026', '"give me a random topic that can be used as a quiz"',
    'Wrote a lesson about the water cycle and checked it with the question maker. It made 12 questions, such as Transpiration, Condensation, Precipitation, Infiltration, and Runoff.'],
  ['9', 'Nov 27, 2026', '"give me a random reviewer pdf or docx to test the upload feature"',
    'Made a 2-page Photosynthesis reviewer as both a Word file and a PDF, and uploaded both through the website. Both were read correctly. Noticed that a subtitle line became a question, so the question maker now skips short lines without ending punctuation, such as titles and headings.'],
  ['10', 'Nov 27, 2026', '"The PDF/docx upload is working. However, upon further testing: \'make the questions\' has a feature where you can select how many questions you want to make. I tried 15 and it only gave me 10. Improvements that can be made: instead of an html alert box, you could create the website\'s own alert. UI/UX needs to be improved. Intuitively, I mistake the submit button for the next button. In multiple choices, pressing the letter on the far left screen and then pressing next after every question is more of a hassle than taking the quiz itself. You can add scrolling and pagination to the questions of the quiz and a more conspicuous \'next\' button. Put the submit button in a place where the user wouldn\'t accidentally click it. if you have any suggestions or questions, let me know."',
    'Added a second pass to the question maker so it can reach the number asked for (15 now gives 15), with a note when a lesson is too short. Replaced every browser pop-up with the website\'s own dialog box. Redesigned the quiz: 5 questions per page with large clickable answer cards, a bar that stays on top with the timer and progress, a large "Next page" button, and the Submit button only at the end of the last page, with a dialog that lists unanswered questions. Tested everything again.'],
  ['11', 'Nov 27, 2026', '"another request: everything works fine now, the problem is many parts of the system feels very bland and empty. I want you to add animations, icons, etc. tell me what you think of adding to see whether I approve of it or not, whether we can modify it or keep it as is."',
    'Proposed a visual plan (offline icons, a color for each step, page and answer animations, an animated score with confetti, livelier Home and empty pages) and showed a live preview of the main effects, without building anything yet.'],
  ['12', 'Nov 27, 2026', '"animations are approved; icons are approved. Make sure these icons fit the theme and current color of the website; do not add these colors; please do add a simple dark mode. Most students still study at night, adding dark mode lessens the strain on their eyes.; no to big animation libraries"',
    'Added 47 Tabler icons saved in the project (they take the website\'s own colors), animations made with plain CSS and JavaScript, confetti for passing scores, a best-score stat, and a dark mode with a moon/sun button that is remembered. Left out the extra step colors and animation libraries. Tested every feature in light mode, dark mode, and with "reduce motion" turned on.'],
  ['13', 'Nov 27, 2026', '"small UI and looks modification: use this as a reference for color palette fo light and dark more. For both of them, use red." (with a screenshot of a color palette)',
    'Changed the main color to red in both modes, following the palette: #E92C2C and its darker shades in light mode, #F74141 and its lighter shades in dark mode. Also used the palette\'s green and orange for correct answers and warnings, neutral grays for backgrounds, and a deeper red for wrong answers so they look different from buttons. Tested both modes.'],
  ['14', 'Nov 27, 2026', '"one last addition or update to the website. Although we do not have a database, it\'s still good to categorize data for questions. A student can be studying multiple things at once. in the make questions section: add a category where users can add categories to the questions they made. Each category will show up on \'my questions\' with its own questions made under that category."',
    'Added categories: a category picker with a New button in Make Questions and in the add-question form, My Questions grouped by category (chips to filter, fold or unfold, rename, delete, and a Quiz button for each category), a category choice in Take Quiz, and the category shown on each quiz question and in the results. Old saved questions were moved into categories automatically. Also fixed the My Questions count showing 0 after reloading the page. Tested every category action with no errors.'],
];

function promptLogTable() {
  const W = [600, 1300, 3960, 3500];
  const head = ['#', 'Date', 'Prompt', 'What the AI gave / What we did'];
  return new Table({
    width: { size: W.reduce((a, b) => a + b), type: WidthType.DXA },
    columnWidths: W,
    rows: [
      new TableRow({ tableHeader: true, children: head.map((h, i) =>
        cell([cellP([[h, { bold: true }]])], W[i], { shading: { fill: HEAD_FILL, type: ShadingType.CLEAR, color: 'auto' } })) }),
      ...PROMPTS.map(r => new TableRow({ cantSplit: true, children: r.map((t, i) => cell([cellP(t)], W[i])) })),
    ],
  });
}

// ---------- References (APA 6th edition) ----------
const REFS = [
  ['Agarwal, P. K., Nunes, L. D., & Blunt, J. R. (2021). Retrieval practice consistently benefits student learning: A systematic review of applied research in schools and classrooms. ', ['Educational Psychology Review, 33', { italics: true }], '(4), 1409–1453. doi:10.1007/s10648-021-09595-9'],
  ['Kasneci, E., Seßler, K., Küchemann, S., Bannert, M., Dementieva, D., Fischer, F., . . . Kasneci, G. (2023). ChatGPT for good? On opportunities and challenges of large language models for education. ', ['Learning and Individual Differences, 103', { italics: true }], ', 102274. doi:10.1016/j.lindif.2023.102274'],
  ['Liu, P., Yuan, W., Fu, J., Jiang, Z., Hayashi, H., & Neubig, G. (2023). Pre-train, prompt, and predict: A systematic survey of prompting methods in natural language processing. ', ['ACM Computing Surveys, 55', { italics: true }], '(9), 1–35. doi:10.1145/3560815'],
  ['Mulla, N., & Gharpure, P. (2023). Automatic question generation: A review of methodologies, datasets, evaluation metrics, and applications. ', ['Progress in Artificial Intelligence, 12', { italics: true }], '(1), 1–32. doi:10.1007/s13748-023-00295-9'],
  ['White, J., Fu, Q., Hays, S., Sandborn, M., Olea, C., Gilbert, H., . . . Schmidt, D. C. (2023). ', ['A prompt pattern catalog to enhance prompt engineering with ChatGPT', { italics: true }], ' (arXiv preprint arXiv:2302.11382). doi:10.48550/arXiv.2302.11382'],
];

// ---------- Document ----------
const cover = [
  new Paragraph({ spacing: { before: 2400 } }),
  P([['QUIZ REVIEWER', { bold: true }]], { alignment: AlignmentType.CENTER, spacing: { after: 120 } }),
  P([['A Website That Turns Lessons into Practice Quizzes', { bold: true }]], { alignment: AlignmentType.CENTER, spacing: { after: 1200 } }),
  P('Final Project in', { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
  P('CSCN16C – Artificial Intelligence (Lecture and Laboratory)', { alignment: AlignmentType.CENTER, spacing: { after: 1200 } }),
  P('Submitted by:', { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
  P([['Rosales, Ardge P.', { bold: true }]], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
  P([['Arceo, Juan Miguel', { bold: true }]], { alignment: AlignmentType.CENTER, spacing: { after: 600 } }),
  P('Section: CS-301-SE', { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
  P('November 30, 2026', { alignment: AlignmentType.CENTER }),
  pageBreak(),
];

const body = [
  H1('1. Background of the System'),
  PJ('Many college students review for quizzes and exams by re-reading their lecture notes and slides. Re-reading feels productive, but it is a passive way of studying. Research on retrieval practice shows that students remember more when they actively try to recall information, for example by answering practice questions (Agarwal, Nunes, & Blunt, 2021). The problem is that writing practice questions by hand takes time, so many students skip this step.'),
  PJ('Quiz Reviewer is a website that turns a student\'s own lesson into a practice quiz. The student uploads a lesson file (PDF, Word, or text) or pastes their notes. The system then finds the key terms in the lesson and blurs them out to create fill-in-the-blank and multiple-choice questions. Students can also add their own questions, take a timed quiz, and see their score and an answer review right after.'),
  PJ('The system is meant for college students preparing for quizzes and major exams, especially in subjects with many terms and definitions. Teachers can also use it to make quick drills from their own handouts. We chose the Quiz Reviewer topic because reviewing is something we do every week, and because it let us include an AI technique inside the system itself, not only in the way we built it. Automatic question generation is an active area of AI and natural language processing research (Mulla & Gharpure, 2023). We decided not to depend on an online AI service, so the system works without an internet connection or a paid API key, and the live demo cannot fail because of an outside service.'),

  H1('2. Objectives'),
  H2('General Objective'),
  PJ('To develop a web-based Quiz Reviewer that helps students turn their lessons into timed practice quizzes, using natural language processing to generate questions automatically, without a database.'),
  H2('Specific Objectives'),
  numbered('To extract text from uploaded lesson files in PDF, DOCX, and TXT format, or from pasted text.'),
  numbered('To automatically generate fill-in-the-blank and multiple-choice questions by finding key terms with TF-IDF and blurring them out of the lesson\'s sentences.'),
  numbered('To provide a question bank, preloaded with a starter deck, where users can add, edit, delete, and search questions saved in the browser, grouped into categories for each subject they are studying.'),
  numbered('To simulate real exam conditions with a quiz mode that shows one question at a time, with navigation and a countdown timer that submits the quiz automatically.'),
  numbered('To automatically compute the score, percentage, and pass/fail status, while accepting small spelling mistakes in typed answers.'),
  numbered('To show an answer review that compares the student\'s answers with the correct answers, so students can learn from their mistakes.'),
  new Paragraph({ spacing: { after: 80 } }),

  H1('3. AI Tools Used'),
  PJ([['Claude (by Anthropic). ', { bold: true }], 'We used Claude through the Code tab of the Claude desktop app, with the Claude Sonnet 5.5 model. Claude was our main AI tool for planning, designing, coding, testing, and documenting the system.']),
  PJ([['Why we chose it. ', { bold: true }], 'Unlike a regular chatbot, Claude in the desktop app works directly inside our project folder. It can create and edit files, install libraries, run the server, and open the website in a built-in browser to test it. This saved a lot of time compared with copying code back and forth between a chat window and a code editor. It could also read the project guidelines (PDF) and our project plan (Word file) directly, so its suggestions matched the requirements: at least 6 features, a front end and a back end, and a complete prompt log.']),
  PJ([['Which one was most useful, and why. ', { bold: true }], 'Claude was the most useful tool for three reasons. First, it explained trade-offs before building. When we decided to drop the AI-API question generator, it suggested other options, and when we asked whether a question maker could work by blurring words without an API key, it explained how TF-IDF could do this. Second, it tested its own work in the browser and fixed problems before we saw them, such as wrong answer choices that were verbs like "happens" and "allows". Third, it wrote plain-English comments and a README, which helps both of us understand and explain the code during the demo. One limitation is that it needs clear constraints: its first suggestion depended on a paid AI API, and we had to say that we wanted a solution without an API key.']),

  H1('4. Functions Implemented'),
  PJ('The system is a website with a Node.js and Express back end and an HTML, CSS, and JavaScript front end. Questions and results are saved in the browser using localStorage, so no database is needed. The website opens on a Home page that explains the four steps (Make Questions, My Questions, Take Quiz, Results). The tabs are numbered in that order, and every page says what it is for and has a button for the next step. We redesigned the navigation this way after our own testing showed that the first version was confusing. A badge at the top shows whether the server is connected. The tables below describe each of the six features.'),
  PJ('To make the website less plain, the AI added icons (Tabler Icons, a free open-source set, saved inside the project so they work offline), short animations (pages and questions slide in, answer cards pop when chosen, the score counts up, and confetti appears for a passing score), and a dark mode that students can switch on with the moon button at the top. Dark mode is easier on the eyes when studying at night, and the website remembers the choice. Students who turn on "reduce motion" in their computer settings see no animations. The colors follow a red palette: a base red (#E92C2C) with darker shades in light mode, and a slightly brighter red (#F74141) with lighter shades in dark mode, while green marks correct answers and orange marks warnings.'),
  new Paragraph({ children: [png('00-home.png', 560)], alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 40 } }),
  P([['Figure 1. The Home page in light mode.', { italics: true, size: 20 }]], { alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
  new Paragraph({ children: [png('00-home-dark.png', 560)], alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 40 } }),
  P([['Figure 2. The same page in dark mode, for studying at night.', { italics: true, size: 20 }]], { alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
  ...FEATURES.flatMap((f, i) => [...(i > 0 ? [newPage()] : []), featureTable(f)]),
  newPage(),

  H1('5. Conclusion'),
  PJ('We built a working Quiz Reviewer website with six features: lesson upload, an automatic blur-the-keyword question maker, a question bank, a timed quiz, automatic scoring, and an answer review. All six features were tested in the browser. The system needs no AI API key and no database, so it runs on any computer that has Node.js installed.'),
  PJ('We learned several things about prompting AI. First, context matters. Our first prompt gave the AI the project guidelines and our plan, so its later suggestions fit the requirements without us repeating them. Even a very short prompt like "Yes, start building" worked because the earlier messages already held the details. Second, constraints shape the answer. When we added "without an AI API key", the AI changed its whole approach from calling an online model to using TF-IDF. Saying what we do not want was as important as saying what we want, which matches the idea of reusable prompt patterns that make AI output more reliable (White et al., 2023). Third, asking "is it possible...?" instead of giving a command let the AI explain the options before writing code. In the same way, asking the AI to propose a design first ("tell me what you think of adding to see whether I approve of it or not") let us accept the animations, icons, and dark mode, and turn down the extra colors and animation libraries before any code was written. Prompting is now a recognized way of steering language models without retraining them (Liu et al., 2023), and this project showed us how much the wording of a prompt changes the result.'),
  PJ('What worked well was letting the AI test its own code in a browser, since it caught weak answer choices that we might have missed. What was difficult was deciding what counts as an "AI feature" without using an online AI service, and accepting the limits of a rule-based method: the question maker sometimes blurs a general word like "data" or "model" instead of the main idea of the sentence. When we tested the website ourselves, we found two problems the AI had not caught: the pages were confusing to move between, and generating questions failed with a "server" message when the page was opened as a file instead of through the running server. We reported both in one prompt, and the AI added a Home page with numbered steps and an offline backup. A second round of testing found that asking for 15 questions only gave 10, and that the quiz was tiring to use because each question had its own page and the Submit button looked like the Next button. The AI changed the quiz to pages of 5 questions with large answer cards, moved the Submit button to the end, and replaced the browser\'s pop-ups with the website\'s own dialog boxes. This showed us that testing by real users still matters, even when the AI tests its own code. We also had to make sure we understand the code ourselves, not just the AI, since either of us may be asked to explain any part of it.'),

  H1('6. Recommendation'),
  PJ('The following features and improvements can be added in the future:'),
  bullet([['AI explanations: ', { bold: true }], 'connect an optional large language model to explain why each correct answer is right, while keeping TF-IDF as the offline fallback. Such tools must be used carefully, since language models can give wrong answers and raise concerns about over-reliance in education (Kasneci et al., 2023).']),
  bullet([['Better questions: ', { bold: true }], 'use part-of-speech tagging so that only nouns are blurred, detect multi-word terms such as "machine learning", and use word embeddings to choose more similar wrong choices.']),
  bullet([['Adaptive practice: ', { bold: true }], 'show the questions a student often gets wrong more frequently, using spaced repetition.']),
  bullet([['Accounts and a database: ', { bold: true }], 'save question banks online so students can use them on any device and teachers can share decks with a class.']),
  bullet([['Scanned lessons: ', { bold: true }], 'add OCR (optical character recognition) so that photos and scanned PDFs can also be used.']),
  bullet([['Online hosting: ', { bold: true }], 'deploy the website on a hosting service so students can use it without installing anything.']),
  new Paragraph({ spacing: { after: 80 } }),

  H1('7. References'),
  ...REFS.map(r => new Paragraph({ children: runs(r), indent: { left: 720, hanging: 720 }, keepLines: true, spacing: { after: 200 } })),

  pageBreak(),
  H1('Appendix: Prompt Log'),
  PJ('The prompts we used to plan, build, and test the system, in order, with a short note on what the AI gave back.'),
  promptLogTable(),
  new Paragraph({ spacing: { after: 240 } }),
  H2('Screenshots of AI Chats'),
  P([['[Insert screenshots of our Claude conversation here.]', { italics: true }]]),
];

const doc = new Document({
  creator: 'Rosales, Ardge P.; Arceo, Juan Miguel',
  title: 'Quiz Reviewer - CSCN16C Final Project',
  styles: {
    default: { document: { run: { font: FONT, size: SIZE } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: SIZE, bold: true, color: '000000' },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: SIZE, bold: true, italics: true, color: '000000' },
        paragraph: { spacing: { before: 200, after: 120 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: 'objectives', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ] },
  sections: [
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      children: cover },
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
        pageNumbers: { start: 1 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        children: [new TextRun({ children: ['Page ', PageNumber.CURRENT], size: 20 })] })] }) },
      children: body },
  ],
});

Packer.toBuffer(doc).then(b => { fs.writeFileSync(OUT, b); console.log('wrote', OUT); });
