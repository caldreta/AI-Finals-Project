// app.js - front end logic for the Quiz Reviewer website
// Data is saved in the browser with localStorage (no database needed).

const STORAGE_KEY = 'quizReviewer.questions';
const RESULT_KEY = 'quizReviewer.lastResult';
const BEST_KEY = 'quizReviewer.bestScore';
const THEME_KEY = 'quizReviewer.theme';
// true when the student turned on "reduce motion" on their computer
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BLANK = '_____';
const PASSING_PERCENT = 75;

// ------------------------------------------------------------------
// Starter deck: loaded the first time the website is opened
// ------------------------------------------------------------------
const STARTER_DECK = [
  { question: 'What does AI stand for?', type: 'mc', choices: ['Automated Internet', 'Artificial Intelligence', 'Advanced Integration', 'Analog Interface'], answer: 'Artificial Intelligence' },
  { question: '_____ learning trains a model using labeled data.', type: 'mc', choices: ['Unsupervised', 'Reinforcement', 'Supervised', 'Transfer'], answer: 'Supervised' },
  { question: 'Which type of learning uses rewards and penalties to train an agent?', type: 'mc', choices: ['Reinforcement learning', 'Supervised learning', 'Clustering', 'Regression'], answer: 'Reinforcement learning' },
  { question: 'What does NLP stand for?', type: 'mc', choices: ['Neural Logic Program', 'Natural Language Processing', 'Network Layer Protocol', 'New Learning Process'], answer: 'Natural Language Processing' },
  { question: 'A _____ happens when a model memorizes the training data and performs poorly on new data.', type: 'mc', choices: ['bias', 'gradient', 'overfitting', 'dataset'], answer: 'overfitting' },
  { question: 'Who proposed the Turing Test?', type: 'mc', choices: ['Alan Turing', 'John McCarthy', 'Geoffrey Hinton', 'Ada Lovelace'], answer: 'Alan Turing' },
  { question: 'Which search algorithm uses a heuristic plus the path cost to find the shortest path?', type: 'mc', choices: ['Breadth-first search', 'Depth-first search', 'A* search', 'Linear search'], answer: 'A* search' },
  { question: 'A neural network is made of layers of connected _____.', type: 'fill', answer: 'neurons' },
  { question: 'The practice of writing clear instructions to get better results from an AI model is called prompt _____.', type: 'fill', answer: 'engineering' },
  { question: 'Grouping unlabeled data into similar groups is called:', type: 'mc', choices: ['Classification', 'Clustering', 'Regression', 'Prompting'], answer: 'Clustering' },
];

const SAMPLE_LESSON = `Introduction to Artificial Intelligence

Artificial intelligence is the simulation of human intelligence by computer systems. Machine learning is a branch of artificial intelligence that allows computers to learn from data without being explicitly programmed.

Supervised learning uses labeled data, where each example has a known correct answer. Unsupervised learning finds hidden patterns or groups in unlabeled data. Clustering is an unsupervised technique that groups similar data points together. Reinforcement learning trains an agent through rewards and penalties as it interacts with its environment.

A neural network is a model inspired by the human brain and is made of layers of connected neurons. Deep learning uses neural networks with many hidden layers to recognize complex patterns such as faces and speech.

Natural language processing allows computers to understand, interpret, and generate human language. Chatbots and translation tools are common applications of natural language processing. Computer vision enables machines to identify objects in images and videos.

Overfitting happens when a model memorizes the training data and performs poorly on new data. Underfitting happens when a model is too simple to capture the patterns in the data. A dataset is usually split into a training set and a testing set to measure accuracy.

The Turing Test, proposed by Alan Turing in 1950, checks whether a machine can imitate human conversation well enough to fool a person. Prompt engineering is the practice of writing clear instructions so that an AI model produces useful results.`;

// ------------------------------------------------------------------
// Small helpers
// ------------------------------------------------------------------
const $ = id => document.getElementById(id);

// Safe browser storage: some browsers block localStorage (for example when the
// page is opened as a file), so every read and write is wrapped in try/catch.
const store = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  },
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Small pop-up message at the bottom. type: 'info', 'success', 'warning', or 'error'
const TOAST_ICONS = { info: 'info-circle', success: 'circle-check', warning: 'alert-triangle', error: 'circle-x' };
function toast(message, type = 'info') {
  const t = $('toast');
  t.className = 'toast ' + type;
  t.innerHTML = icon(TOAST_ICONS[type] || 'info-circle') + `<span>${escapeHtml(message)}</span>`;
  void t.offsetWidth; // restart the slide-in animation
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

// Counts a number up from 0 (used on the Home page and the score)
function countUp(el, target, suffix = '', duration = 800) {
  if (reduceMotion()) { el.textContent = target + suffix; return; }
  const start = performance.now();
  const step = now => {
    const k = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - k, 3); // slows down at the end
    el.textContent = Math.round(target * eased) + suffix;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Confetti for passing scores, made from small colored boxes (no library needed)
function launchConfetti() {
  if (reduceMotion()) return;
  const layer = $('confetti');
  const colors = ['#e92c2c', '#f96767', '#fcb3b3', '#00ba34', '#f98600']; // red palette + green + orange
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[i % colors.length];
    piece.style.width = 6 + Math.random() * 6 + 'px';
    piece.style.animationDuration = 2 + Math.random() * 1.6 + 's';
    piece.style.animationDelay = Math.random() * 0.6 + 's';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 4500);
  }
}

// Restarts a CSS animation class on an element
function replayAnimation(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// ------------------------------------------------------------------
// Dark mode: the choice is saved, and the icon shows what clicking will switch to
// ------------------------------------------------------------------
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const dark = theme === 'dark';
  $('themeToggle').innerHTML = icon(dark ? 'sun' : 'moon');
  $('themeToggle').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
}
$('themeToggle').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* storage blocked */ }
  toast(next === 'dark' ? 'Dark mode on' : 'Light mode on');
});

// ------------------------------------------------------------------
// The website's own dialog box (used instead of the browser's confirm/alert).
// Returns a Promise: true = the main button was clicked, false = cancel.
// ------------------------------------------------------------------
// With input: {value, placeholder}, it shows a text box and resolves with the typed text.
// validate(value) can return an error message to keep the dialog open.
function showDialog({ title, message, okText = 'OK', cancelText = 'Cancel', danger = false, iconName, input, validate }) {
  return new Promise(resolve => {
    $('modalInputWrap').classList.toggle('hidden', !input);
    $('modalError').textContent = '';
    if (input) {
      $('modalInput').value = input.value || '';
      $('modalInput').placeholder = input.placeholder || '';
    }
    $('modalIcon').className = 'modal-icon' + (danger ? ' danger' : '');
    $('modalIcon').innerHTML = icon(iconName || (danger ? 'alert-triangle' : 'info-circle'));
    $('modalTitle').textContent = title;
    $('modalMessage').textContent = message;
    $('modalOk').textContent = okText;
    $('modalOk').className = 'btn ' + (danger ? 'danger' : 'primary');
    $('modalCancel').textContent = cancelText || '';
    $('modalCancel').classList.toggle('hidden', !cancelText);
    $('modal').classList.remove('hidden');
    if (input) { $('modalInput').focus(); $('modalInput').select(); } else $('modalOk').focus();
    const close = result => {
      $('modal').classList.add('hidden');
      $('modalOk').onclick = $('modalCancel').onclick = $('modal').onclick = document.onkeydown = $('modalInput').onkeydown = null;
      resolve(result);
    };
    const confirmOk = () => {
      if (!input) return close(true);
      const value = $('modalInput').value;
      const problem = validate ? validate(value) : '';
      if (problem) { $('modalError').textContent = problem; return; }
      close(value);
    };
    $('modalOk').onclick = confirmOk;
    $('modalInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); confirmOk(); } };
    $('modalCancel').onclick = () => close(false);
    $('modal').onclick = e => { if (e.target === $('modal')) close(false); }; // click outside = cancel
    document.onkeydown = e => { if (e.key === 'Escape') close(false); };
  });
}

// Fake letters shown under the blur so the real answer can't be read
function fakeWord(length) {
  const letters = 'loremipsumdolorsitametconsectetur';
  return letters.slice(0, Math.max(4, Math.min(length, letters.length)));
}

// Show a question with its blank(s) as a blurred box.
// mode 'reveal' = the real answer is blurred and can be clicked to reveal (preview)
// mode 'hidden' = a fake blurred word (quiz, so students can't cheat)
// mode 'filled' = the answer is shown in green (answer review)
function renderQuestionText(q, mode) {
  const parts = String(q.question).split(BLANK).map(escapeHtml);
  if (parts.length === 1) return parts[0];
  let blankHtml;
  if (mode === 'reveal') blankHtml = `<span class="blur-word" title="Click to reveal">${escapeHtml(q.answer)}</span>`;
  else if (mode === 'filled') blankHtml = `<span class="fill-word">${escapeHtml(q.answer)}</span>`;
  else blankHtml = `<span class="blur-blank">${fakeWord(q.answer.length)}</span>`;
  return parts.join(blankHtml);
}

// Levenshtein distance: number of single-letter edits between two words.
// Used so a fill-in answer with one small typo still counts.
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

const normalize = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// Returns 'exact', 'near' (accepted with a typo), or 'wrong'
function checkAnswer(q, given) {
  if (!given) return 'wrong';
  const a = normalize(q.answer);
  const g = normalize(given);
  if (a === g) return 'exact';
  if (q.type === 'fill' && a.length >= 6 && editDistance(a, g) <= 1) return 'near';
  return 'wrong';
}

// ------------------------------------------------------------------
// Tabs
// ------------------------------------------------------------------
function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
  if (name === 'quiz') updateQuizSetup();
  if (name === 'home') renderHome();
  window.scrollTo({ top: 0 });
}

// Go to a page: used by the tabs and by every button with data-goto="pageName"
async function goTo(name) {
  if (quiz.active && name !== 'quiz') {
    const leave = await showDialog({
      title: 'Leave the quiz?', iconName: 'clock',
      message: 'Your quiz is still running and the timer will keep counting down. You can come back to it from the Take Quiz tab.',
      okText: 'Leave anyway', cancelText: 'Stay in the quiz',
    });
    if (!leave) return;
  }
  showTab(name);
}
document.addEventListener('click', e => {
  const target = e.target.closest('[data-tab], [data-goto]');
  if (target) goTo(target.dataset.tab || target.dataset.goto);
});

// Home page numbers
function renderHome() {
  const onHome = $('tab-home').classList.contains('active');
  const show = (el, value, suffix) => {
    if (value === null || value === undefined) { el.textContent = '\u2013'; return; }
    if (onHome) countUp(el, value, suffix); else el.textContent = value + suffix;
  };
  show($('statQuestions'), questions.length, '');
  const usedCategories = new Set(questions.map(q => q.category)).size;
  $('statQuestionsLabel').textContent = `questions in ${usedCategories} categor${usedCategories === 1 ? 'y' : 'ies'}`;
  const last = store.get(RESULT_KEY);
  show($('statLastScore'), last ? last.percent : null, '%');
  show($('statBestScore'), store.get(BEST_KEY), '%');
}

// ------------------------------------------------------------------
// Server status: online = full website; offline = questions are made in
// the browser instead (pasted text and .txt files only)
// ------------------------------------------------------------------
let serverOnline = false;

async function checkServer() {
  try {
    if (!location.protocol.startsWith('http')) throw new Error('opened as a file');
    const res = await fetch('/api/health', { cache: 'no-store' });
    serverOnline = res.ok;
  } catch (e) {
    serverOnline = false;
  }
  const pill = $('serverStatus');
  pill.className = 'status ' + (serverOnline ? 'online' : 'offline');
  $('serverStatusText').textContent = serverOnline ? 'Server connected' : 'Offline mode';
  $('serverStatusIcon').innerHTML = icon(serverOnline ? 'plug-connected' : 'plug-connected-x');
  pill.title = serverOnline
    ? 'The back end is running. All features are available.'
    : 'The back end is not reachable. Questions are made in the browser, and PDF/Word uploads are off.';
  $('offlineBanner').classList.toggle('hidden', serverOnline);
  return serverOnline;
}

// ==================================================================
// CATEGORIES: every question belongs to one category (a subject such as
// "Biology"), so a student can study several subjects at the same time.
// The list of categories is saved in localStorage, like the questions.
// ==================================================================
const CATEGORY_KEY = 'quizReviewer.categories';
const LAST_CATEGORY_KEY = 'quizReviewer.lastCategory';
const DEFAULT_CATEGORY = 'General';
const STARTER_CATEGORY = 'Artificial Intelligence';
const MAX_CATEGORY_LENGTH = 40;
let categories = [];
const collapsedCategories = new Set(); // categories folded closed on My Questions
let bankFilter = 'all';                // which category chip is selected on My Questions

const cleanCategoryName = name => String(name || '').replace(/\s+/g, ' ').trim();
const findCategory = name => categories.find(c => c.toLowerCase() === cleanCategoryName(name).toLowerCase());
const countInCategory = name => questions.filter(q => q.category === name).length;

function saveCategories() {
  if (!categories.length) categories = [DEFAULT_CATEGORY]; // there is always at least one category
  store.set(CATEGORY_KEY, categories);
}

// Loads the saved categories and makes sure every question has one
// (questions saved before categories existed are moved to a category here)
function loadCategories() {
  const saved = store.get(CATEGORY_KEY);
  categories = Array.isArray(saved) ? saved.filter(c => typeof c === 'string' && c.trim()) : [];
  let changed = false;
  questions.forEach(q => {
    if (!q.category) {
      q.category = q.source === 'starter' ? STARTER_CATEGORY : DEFAULT_CATEGORY;
      changed = true;
    }
    if (!findCategory(q.category)) categories.push(q.category);
  });
  if (!categories.length) categories = [STARTER_CATEGORY, DEFAULT_CATEGORY];
  saveCategories();
  if (changed) store.set(STORAGE_KEY, questions);
}

// Returns an error message, or '' if the name can be used
function categoryNameError(name, except) {
  const clean = cleanCategoryName(name);
  if (!clean) return 'Type a name for the category.';
  if (clean.length > MAX_CATEGORY_LENGTH) return `Keep the name under ${MAX_CATEGORY_LENGTH} characters.`;
  const existing = findCategory(clean);
  if (existing && existing !== except) return `"${existing}" already exists.`;
  return '';
}

// Adds a category (or returns the existing one with the same name)
function addCategory(name) {
  const existing = findCategory(name);
  if (existing) return existing;
  const clean = cleanCategoryName(name);
  categories.push(clean);
  saveCategories();
  refreshCategoryViews();
  return clean;
}

// Fills a <select> with the categories and their question counts
function fillCategorySelect(select, selected) {
  select.innerHTML = categories.map(c =>
    `<option value="${escapeHtml(c)}">${escapeHtml(c)} (${countInCategory(c)})</option>`).join('');
  select.value = findCategory(selected) || categories[0];
}

// Category picker = a dropdown, a "+ New" button, and a small box to type a new name.
// It is used twice: in Make Questions ("gen") and in the add-question form ("q").
function setupCategoryPicker(prefix) {
  const select = $(prefix + 'Category');
  const box = $(prefix + 'NewCat');
  const input = $(prefix + 'NewCatInput');
  const error = $(prefix + 'NewCatError');
  const open = () => {
    box.classList.remove('hidden');
    error.textContent = '';
    input.value = '';
    input.focus();
  };
  const close = () => box.classList.add('hidden');
  const save = () => {
    const problem = categoryNameError(input.value);
    if (problem && !findCategory(input.value)) { error.textContent = problem; return; }
    const name = addCategory(input.value);
    select.value = name;
    select.dispatchEvent(new Event('change'));
    close();
    toast(`Category "${name}" is ready`, 'success');
  };
  $(prefix + 'NewCatBtn').addEventListener('click', open);
  $(prefix + 'NewCatSave').addEventListener('click', save);
  $(prefix + 'NewCatCancel').addEventListener('click', close);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); save(); }
    if (e.key === 'Escape') close();
  });
  input.addEventListener('input', () => { error.textContent = ''; });
}

// Redraws everything that shows categories
function refreshCategoryViews() {
  fillCategorySelect($('genCategory'), $('genCategory').value || store.get(LAST_CATEGORY_KEY));
  fillCategorySelect($('qCategory'), $('qCategory').value || $('genCategory').value);
  updateSaveTarget();
  renderBank();
  updateQuizSetup();
  renderHome();
}

// "Saving to: Biology" next to the Save button in Make Questions
function updateSaveTarget() {
  $('saveTarget').innerHTML = `${icon('folder')}Saving to <strong>${escapeHtml($('genCategory').value)}</strong>`;
}
$('genCategory').addEventListener('change', () => {
  store.set(LAST_CATEGORY_KEY, $('genCategory').value);
  updateSaveTarget();
});

// Rename a category (all its questions move with it)
async function renameCategory(oldName) {
  const newName = await showDialog({
    title: 'Rename category', message: `Type a new name for "${oldName}".`, iconName: 'pencil',
    okText: 'Rename', input: { value: oldName, placeholder: 'Category name' },
    validate: value => categoryNameError(value, oldName),
  });
  if (!newName) return;
  const clean = cleanCategoryName(newName);
  if (clean === oldName) return;
  categories = categories.map(c => (c === oldName ? clean : c));
  questions.forEach(q => { if (q.category === oldName) q.category = clean; });
  if (bankFilter === oldName) bankFilter = clean;
  saveCategories();
  saveQuestions();
  refreshCategoryViews();
  toast(`Renamed to "${clean}"`, 'success');
}

// Delete a category together with its questions
async function deleteCategory(name) {
  const n = countInCategory(name);
  const ok = await showDialog({
    title: `Delete "${name}"?`, danger: true, iconName: 'trash', okText: 'Delete category',
    message: n ? `This category and its ${n} question${n > 1 ? 's' : ''} will be deleted. This cannot be undone.`
      : 'This empty category will be removed.',
  });
  if (!ok) return;
  categories = categories.filter(c => c !== name);
  questions = questions.filter(q => q.category !== name);
  if (bankFilter === name) bankFilter = 'all';
  saveCategories();
  saveQuestions();
  refreshCategoryViews();
  toast(`Category "${name}" deleted`, 'info');
}

// Open Take Quiz with one category already chosen
async function quizCategory(name) {
  await goTo('quiz');
  if (quiz.active || !$('tab-quiz').classList.contains('active')) return; // a quiz is already running
  $('quizCategory').value = name;
  updateQuizSetup();
}

// ==================================================================
// FEATURE 3: QUESTION BANK (localStorage CRUD + starter deck)
// ==================================================================
let questions = [];

function loadQuestions() {
  const saved = store.get(STORAGE_KEY);
  if (Array.isArray(saved)) { questions = saved; return; }
  questions = STARTER_DECK.map(q => ({ ...q, id: newId(), source: 'starter', category: STARTER_CATEGORY }));
  saveQuestions();
}

function saveQuestions() {
  store.set(STORAGE_KEY, questions);
  if ($('bankCount').textContent !== String(questions.length)) replayAnimation($('bankCount'), 'bump');
  $('bankCount').textContent = questions.length;
  $('bankTotal').textContent = `(${questions.length})`;
  renderHome();
}

function renderBank() {
  // keep the question counts correct (also right after the page loads)
  $('bankCount').textContent = questions.length;
  $('bankTotal').textContent = `(${questions.length})`;
  const term = normalize($('bankSearch').value);
  const matches = q => !term || normalize(q.question + ' ' + q.answer).includes(term);

  // Category chips: "All" plus one chip per category, with question counts
  if (bankFilter !== 'all' && !categories.includes(bankFilter)) bankFilter = 'all';
  $('categoryChips').innerHTML =
    `<button class="cat-chip ${bankFilter === 'all' ? 'active' : ''}" data-filter="all">${icon('folders')}All <span class="cat-count">${questions.length}</span></button>` +
    categories.map(c => `<button class="cat-chip ${bankFilter === c ? 'active' : ''}" data-filter="${escapeHtml(c)}">${icon('folder')}${escapeHtml(c)} <span class="cat-count">${countInCategory(c)}</span></button>`).join('') +
    `<button class="cat-chip add" id="bankNewCatBtn">${icon('folder-plus')}New category</button>`;

  if (!questions.length && categories.every(c => !countInCategory(c)) && !term && bankFilter === 'all' && categories.length <= 1) {
    $('bankList').innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('books', 'xl')}</span><h3>No questions yet</h3><p class="muted">Add your own question, or make some from a lesson.</p><div class="row"><button class="btn primary" data-goto="maker">${icon('sparkles')}Make Questions</button></div></div>`;
    return;
  }

  const SOURCE_TAGS = { starter: ['star', 'starter'], manual: ['user', 'made by you'], generated: ['sparkles', 'generated'] };
  const shown = bankFilter === 'all' ? categories : [bankFilter];
  let delay = 0;
  const sections = shown.map(cat => {
    const list = questions.filter(q => q.category === cat && matches(q));
    if (term && !list.length) return ''; // while searching, hide categories with no matches
    const total = countInCategory(cat);
    const collapsed = collapsedCategories.has(cat) && !term && bankFilter === 'all';
    const items = list.map((q, i) => `
      <div class="q-item" style="animation-delay:${Math.min(delay++, 12) * 30}ms">
        <div class="q-body">
          <p class="q-text"><strong>${i + 1}.</strong> ${renderQuestionText(q, 'filled')}</p>
          <div>
            <span class="tag ${q.source}">${icon((SOURCE_TAGS[q.source] || SOURCE_TAGS.manual)[0])}${(SOURCE_TAGS[q.source] || SOURCE_TAGS.manual)[1]}</span>
            <span class="tag">${q.type === 'mc' ? icon('list-check') + 'multiple choice' : icon('forms') + 'fill in'}</span>
          </div>
          ${q.type === 'mc' ? `<div class="q-choices">${q.choices.map(c =>
            `<span class="${c === q.answer ? 'correct' : ''}">${escapeHtml(c)}</span>`).join(' · ')}</div>`
          : `<div class="q-choices">Answer: <span class="correct">${escapeHtml(q.answer)}</span></div>`}
        </div>
        <div class="row">
          <button class="btn ghost sm" data-edit="${q.id}">${icon('pencil')}Edit</button>
          <button class="btn danger-ghost sm" data-delete="${q.id}">${icon('trash')}Delete</button>
        </div>
      </div>`).join('');
    const emptyNote = total ? '' : `<p class="cat-empty">${icon('info-circle')}No questions in this category yet. Pick it in <button class="link-btn" data-goto="maker">Make Questions</button> or in the form on the right.</p>`;
    return `
      <section class="cat-section ${collapsed ? 'collapsed' : ''}" data-category="${escapeHtml(cat)}">
        <div class="cat-head">
          <button class="cat-toggle" data-toggle="${escapeHtml(cat)}" title="Show or hide these questions">
            ${icon('chevron-down', 'chev')}
            <span class="cat-icon">${icon('folder')}</span>
            <span class="cat-name">${escapeHtml(cat)}</span>
            <span class="badge">${total} question${total === 1 ? '' : 's'}</span>
          </button>
          <div class="row cat-actions">
            <button class="btn ghost sm" data-quiz-cat="${escapeHtml(cat)}" ${total ? '' : 'disabled'} title="Take a quiz on this category">${icon('player-play')}Quiz</button>
            <button class="btn ghost sm icon-only" data-rename-cat="${escapeHtml(cat)}" title="Rename category" aria-label="Rename category">${icon('pencil')}</button>
            <button class="btn danger-ghost sm icon-only" data-delete-cat="${escapeHtml(cat)}" title="Delete category" aria-label="Delete category">${icon('trash')}</button>
          </div>
        </div>
        <div class="cat-body">${items}${emptyNote}</div>
      </section>`;
  }).join('');

  $('bankList').innerHTML = sections ||
    `<div class="empty-state"><span class="empty-icon">${icon('search', 'xl')}</span><h3>No questions match your search</h3><p class="muted">Try a different word.</p></div>`;
}

// Category chips (filter) and the "New category" chip
$('categoryChips').addEventListener('click', async e => {
  const chip = e.target.closest('[data-filter]');
  if (chip) { bankFilter = chip.dataset.filter; renderBank(); return; }
  if (e.target.closest('#bankNewCatBtn')) {
    const name = await showDialog({
      title: 'New category', message: 'Type the subject, for example "Biology" or "Philippine History".',
      iconName: 'folder-plus', okText: 'Create', input: { placeholder: 'Category name' },
      validate: value => categoryNameError(value),
    });
    if (!name) return;
    const created = addCategory(name);
    bankFilter = created;
    fillCategorySelect($('qCategory'), created);
    renderBank();
    toast(`Category "${created}" created`, 'success');
  }
});

$('bankSearch').addEventListener('input', renderBank);

$('bankList').addEventListener('click', async e => {
  const catBtn = e.target.closest('[data-toggle], [data-quiz-cat], [data-rename-cat], [data-delete-cat]');
  if (catBtn) {
    const d = catBtn.dataset;
    if (d.toggle) {
      if (collapsedCategories.has(d.toggle)) collapsedCategories.delete(d.toggle); else collapsedCategories.add(d.toggle);
      catBtn.closest('.cat-section').classList.toggle('collapsed');
    }
    if (d.quizCat) quizCategory(d.quizCat);
    if (d.renameCat) renameCategory(d.renameCat);
    if (d.deleteCat) deleteCategory(d.deleteCat);
    return;
  }
  const btn = e.target.closest('[data-edit], [data-delete]');
  if (!btn) return;
  const editId = btn.dataset.edit;
  const delId = btn.dataset.delete;
  if (editId) startEdit(editId);
  if (delId && await showDialog({ title: 'Delete this question?', message: 'This question will be removed from My Questions.', okText: 'Delete', danger: true, iconName: 'trash' })) {
    questions = questions.filter(q => q.id !== delId);
    saveQuestions();
    refreshCategoryViews();
    if ($('editId').value === delId) resetForm();
    toast('Question deleted', 'info');
  }
});

// --- Add / edit form ---
function toggleTypeFields() {
  const isMc = $('qType').value === 'mc';
  $('mcFields').classList.toggle('hidden', !isMc);
  $('fillFields').classList.toggle('hidden', isMc);
}
$('qType').addEventListener('change', toggleTypeFields);

function resetForm() {
  $('questionForm').reset();
  $('editId').value = '';
  $('formTitle').textContent = 'Add your own question';
  $('saveQuestionBtn').innerHTML = icon('plus') + 'Add Question';
  fillCategorySelect($('qCategory'), bankFilter !== 'all' ? bankFilter : $('qCategory').value);
  $('cancelEditBtn').classList.add('hidden');
  $('formError').textContent = '';
  toggleTypeFields();
}
$('cancelEditBtn').addEventListener('click', resetForm);

function startEdit(id) {
  const q = questions.find(x => x.id === id);
  if (!q) return;
  $('editId').value = q.id;
  $('qText').value = q.question;
  $('qType').value = q.type;
  fillCategorySelect($('qCategory'), q.category);
  const inputs = document.querySelectorAll('.qChoice');
  if (q.type === 'mc') {
    inputs.forEach((inp, i) => { inp.value = q.choices[i] || ''; });
    $('qCorrect').value = Math.max(0, q.choices.indexOf(q.answer));
  } else {
    inputs.forEach(inp => { inp.value = ''; });
    $('qFillAnswer').value = q.answer;
  }
  toggleTypeFields();
  $('formTitle').textContent = 'Edit Question';
  $('saveQuestionBtn').innerHTML = icon('device-floppy') + 'Save Changes';
  $('cancelEditBtn').classList.remove('hidden');
  $('formError').textContent = '';
  $('qText').focus();
}

$('questionForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('qText').value.trim();
  const type = $('qType').value;
  const category = $('qCategory').value || DEFAULT_CATEGORY;
  let choices, answer;

  // Input checking: no empty fields
  if (!text) return ($('formError').textContent = 'Please type the question.');
  if (type === 'mc') {
    choices = [...document.querySelectorAll('.qChoice')].map(i => i.value.trim());
    if (choices.some(c => !c)) return ($('formError').textContent = 'Please fill in all four choices.');
    if (new Set(choices.map(normalize)).size < 4) return ($('formError').textContent = 'The four choices must be different.');
    answer = choices[+$('qCorrect').value];
  } else {
    answer = $('qFillAnswer').value.trim();
    if (!answer) return ($('formError').textContent = 'Please type the correct answer.');
  }

  const id = $('editId').value;
  if (id) {
    const q = questions.find(x => x.id === id);
    Object.assign(q, { question: text, type, answer, category, choices: type === 'mc' ? choices : undefined });
    toast('Question updated', 'success');
  } else {
    questions.push({ id: newId(), question: text, type, answer, category, choices: type === 'mc' ? choices : undefined, source: 'manual' });
    toast('Question added', 'success');
  }
  saveQuestions();
  refreshCategoryViews();
  resetForm();
});

$('resetDeckBtn').addEventListener('click', async () => {
  if (!await showDialog({ title: 'Reset to starter questions?', message: 'All your questions will be replaced with the 10 starter questions.', okText: 'Reset', danger: true, iconName: 'refresh' })) return;
  questions = STARTER_DECK.map(q => ({ ...q, id: newId(), source: 'starter', category: STARTER_CATEGORY }));
  if (!findCategory(STARTER_CATEGORY)) { categories.unshift(STARTER_CATEGORY); saveCategories(); }
  saveQuestions();
  refreshCategoryViews();
  toast('Starter deck loaded', 'success');
});

$('clearBankBtn').addEventListener('click', async () => {
  if (!questions.length) return;
  if (!await showDialog({ title: 'Delete all questions?', message: `All ${questions.length} questions in My Questions will be deleted. This cannot be undone.`, okText: 'Delete all', danger: true, iconName: 'trash' })) return;
  questions = [];
  saveQuestions();
  refreshCategoryViews();
  toast('All questions deleted', 'info');
});

// ==================================================================
// FEATURE 1: LESSON UPLOAD AND TEXT EXTRACTION
// ==================================================================
function updateLessonStats() {
  const text = $('lessonText').value;
  const words = (text.match(/\S+/g) || []).length;
  $('lessonStats').textContent = `${text.length.toLocaleString()} characters · ${words.toLocaleString()} words`;
}
$('lessonText').addEventListener('input', updateLessonStats);

async function uploadLesson(file) {
  if (!file) return;
  const ok = /\.(pdf|docx|txt)$/i.test(file.name);
  if (!ok) return toast('Unsupported file. Please use PDF, DOCX, or TXT.', 'error');
  $('dropText').innerHTML = `Reading <strong>${escapeHtml(file.name)}</strong>...`;

  // Offline: .txt files can still be read in the browser; PDF and Word need the server
  if (!(await checkServer())) {
    if (/\.txt$/i.test(file.name)) {
      $('lessonText').value = await file.text();
      updateLessonStats();
      $('dropText').innerHTML = `Loaded <strong>${escapeHtml(file.name)}</strong>. Click to upload another file.`;
      return toast('Lesson loaded', 'success');
    }
    resetDropText();
    return toast('PDF and Word files need the server. Run "npm start", or paste the text instead.', 'warning');
  }

  const form = new FormData();
  form.append('lesson', file);
  try {
    const res = await fetch('/api/extract', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed.');
    $('lessonText').value = data.text;
    updateLessonStats();
    $('dropText').innerHTML = `Loaded <strong>${escapeHtml(file.name)}</strong>. Click to upload another file.`;
    toast('Lesson text extracted', 'success');
  } catch (err) {
    resetDropText();
    toast(err.message === 'Failed to fetch' ? 'Could not reach the server. Paste the text instead, or run "npm start".' : err.message, 'error');
    checkServer();
  }
}

function resetDropText() {
  $('dropText').innerHTML = '<strong>Click to upload</strong> or drag a file here<br><span class="small">PDF, Word (.docx), or .txt</span>';
}

$('fileInput').addEventListener('change', e => { uploadLesson(e.target.files[0]); e.target.value = ''; });
const dz = $('dropzone');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag'); });
dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('drag'); uploadLesson(e.dataTransfer.files[0]); });

$('sampleBtn').addEventListener('click', () => { $('lessonText').value = SAMPLE_LESSON; updateLessonStats(); });
$('clearLessonBtn').addEventListener('click', () => {
  $('lessonText').value = '';
  updateLessonStats();
  resetDropText();
});

// ==================================================================
// FEATURE 2: BLUR-THE-KEYWORD QUESTION MAKER
// ==================================================================
let preview = []; // generated questions waiting to be saved

$('generateBtn').addEventListener('click', async () => {
  const text = $('lessonText').value.trim();
  if (!text) return toast('Paste or upload a lesson first.', 'warning');
  const btn = $('generateBtn');
  btn.disabled = true;
  btn.innerHTML = icon('loader-2', 'spin') + 'Finding key terms\u2026';
  try {
    const count = Math.max(1, Math.min(parseInt($('genCount').value, 10) || 10, 50));
    const type = $('genType').value;
    let data, madeOffline = false;
    try {
      // Normal case: the back end makes the questions
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, count, type }),
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate questions.');
    } catch (err) {
      if (err instanceof TypeError || !location.protocol.startsWith('http')) {
        // Server not reachable: run the same question maker in the browser
        data = QuestionMaker.generateQuestions(text, { count, type });
        if (data.error) throw new Error(data.error);
        madeOffline = true;
        checkServer();
      } else throw err;
    }
    preview = data.questions.map(q => ({ ...q, id: newId(), include: true }));
    $('keywordChips').innerHTML = data.keywords
      .map((k, i) => `<span class="chip" style="animation-delay:${i * 40}ms">${escapeHtml(k.term)}<b>${k.score}</b></span>`).join('');
    $('keywordBox').classList.remove('hidden');
    $('savedCard').classList.add('hidden');
    renderPreview();
    toast(`${preview.length} questions generated${madeOffline ? ' (offline mode)' : ''}`, 'success');
    $('genNote').classList.toggle('hidden', preview.length >= count);
    $('genNote').innerHTML = icon('info-circle') + `<span>You asked for ${count}, but this lesson only has enough sentences for ${preview.length} questions. Add more text to the lesson to get more.</span>`;
    $('previewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = icon('sparkles') + 'Generate Questions';
  }
});

function renderPreview() {
  $('previewCard').classList.toggle('hidden', !preview.length);
  const kept = preview.filter(q => q.include).length;
  $('previewCount').textContent = `(${kept} of ${preview.length} selected)`;
  $('previewList').innerHTML = preview.map((q, i) => `
    <div class="q-item ${q.include ? '' : 'excluded'}" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <input type="checkbox" data-pick="${q.id}" ${q.include ? 'checked' : ''}>
      <div class="q-body">
        <p class="q-text"><strong>${i + 1}.</strong> ${renderQuestionText(q, 'reveal')}</p>
        ${q.type === 'mc' ? `<div class="q-choices">Choices: ${q.choices.map(escapeHtml).join(' · ')}</div>` : ''}
      </div>
    </div>`).join('');
}

$('previewList').addEventListener('click', e => {
  if (e.target.classList.contains('blur-word')) e.target.classList.toggle('revealed');
});
$('previewList').addEventListener('change', e => {
  const q = preview.find(x => x.id === e.target.dataset.pick);
  if (q) {
    q.include = e.target.checked;
    e.target.closest('.q-item').classList.toggle('excluded', !q.include);
    $('previewCount').textContent = `(${preview.filter(x => x.include).length} of ${preview.length} selected)`;
  }
});
$('revealAllBtn').addEventListener('click', () => {
  const words = document.querySelectorAll('#previewList .blur-word');
  const anyHidden = [...words].some(w => !w.classList.contains('revealed'));
  words.forEach(w => w.classList.toggle('revealed', anyHidden));
  $('revealAllBtn').innerHTML = anyHidden ? icon('eye-off') + 'Blur all' : icon('eye') + 'Reveal all';
});

$('saveGeneratedBtn').addEventListener('click', () => {
  const chosen = preview.filter(q => q.include);
  if (!chosen.length) return toast('Select at least one question.', 'warning');
  const category = $('genCategory').value || DEFAULT_CATEGORY;
  chosen.forEach(q => questions.push({
    id: newId(), question: q.question, type: q.type, answer: q.answer, category,
    choices: q.type === 'mc' ? q.choices : undefined, source: 'generated',
  }));
  saveQuestions();
  refreshCategoryViews();
  preview = [];
  renderPreview();
  $('savedText').textContent = `${chosen.length} questions saved to "${category}". It now has ${countInCategory(category)} questions.`;
  $('savedCard').classList.remove('hidden');
  $('savedCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('makeMoreBtn').addEventListener('click', () => {
  $('savedCard').classList.add('hidden');
  $('lessonText').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ==================================================================
// FEATURE 4: INTERACTIVE QUIZ MODE WITH COUNTDOWN TIMER
// Questions are shown in pages of 5. The student scrolls down the page,
// clicks an answer card for each question, then clicks "Next page".
// The Submit button only appears at the end of the last page.
// ==================================================================
const PER_PAGE = 5;
const quiz = { active: false, items: [], answers: [], page: 0, secondsLeft: 0, totalSeconds: 0, timerId: null, settings: null };

const pageCount = () => Math.ceil(quiz.items.length / PER_PAGE);
const answeredCount = () => quiz.answers.filter(a => a.trim() !== '').length;

// The questions the quiz can use: all of them, or one category
function quizPool(category) {
  return category && category !== 'all' ? questions.filter(q => q.category === category) : questions;
}

function updateQuizSetup() {
  if (quiz.active) return;
  // category dropdown: "All categories" + every category that has questions
  const current = $('quizCategory').value || 'all';
  $('quizCategory').innerHTML = `<option value="all">All categories (${questions.length})</option>` +
    categories.filter(c => countInCategory(c)).map(c =>
      `<option value="${escapeHtml(c)}">${escapeHtml(c)} (${countInCategory(c)})</option>`).join('');
  $('quizCategory').value = [...$('quizCategory').options].some(o => o.value === current) ? current : 'all';
  const n = quizPool($('quizCategory').value).length;
  $('quizEmpty').classList.toggle('hidden', questions.length > 0);
  $('quizSetup').classList.toggle('hidden', questions.length === 0);
  $('setupInfo').textContent = $('quizCategory').value === 'all'
    ? `You have ${n} questions in ${categories.filter(c => countInCategory(c)).length} categories. The quiz will pick from all of them.`
    : `"${$('quizCategory').value}" has ${n} questions. The quiz will pick from this category only.`;
  $('quizCount').max = n;
  if (+$('quizCount').value > n || !+$('quizCount').value) $('quizCount').value = Math.min(10, n);
  $('startQuizBtn').disabled = !n;
}

function startQuiz(settings) {
  const source = quizPool(settings.category);
  const count = Math.min(settings.count, source.length);
  const pool = settings.shuffle ? shuffle(source) : [...source];
  // Shuffle the choices too, so the answer is not always in the same spot
  quiz.items = pool.slice(0, count).map(q => ({ ...q, choices: q.type === 'mc' ? shuffle(q.choices) : undefined }));
  quiz.answers = new Array(count).fill('');
  quiz.page = 0;
  quiz.totalSeconds = settings.minutes * 60;
  quiz.secondsLeft = quiz.totalSeconds;
  quiz.settings = settings;
  quiz.active = true;

  $('quizSetup').classList.add('hidden');
  $('quizEmpty').classList.add('hidden');
  $('quizHead').classList.add('hidden');
  $('quizBox').classList.remove('hidden');
  showTab('quiz');
  renderQuizPage();
  updateTimer();
  clearInterval(quiz.timerId);
  quiz.timerId = setInterval(() => {
    quiz.secondsLeft--;
    updateTimer();
    if (quiz.secondsLeft <= 0) {
      submitQuiz();
      showDialog({ title: "Time's up!", message: 'Your quiz was submitted automatically. Here are your results.', okText: 'See my results', cancelText: null, iconName: 'hourglass' });
    }
  }, 1000);
}

$('startQuizBtn').addEventListener('click', () => {
  const count = parseInt($('quizCount').value, 10);
  const minutes = parseInt($('quizMinutes').value, 10);
  const category = $('quizCategory').value || 'all';
  const available = quizPool(category).length;
  $('setupError').textContent = '';
  if (!available) return ($('setupError').textContent = 'There are no questions to quiz yet.');
  if (!count || count < 1) return ($('setupError').textContent = 'Enter how many questions you want.');
  if (count > available) return ($('setupError').textContent = `This only has ${available} questions.`);
  if (!minutes || minutes < 1) return ($('setupError').textContent = 'The time limit must be at least 1 minute.');
  startQuiz({ count, minutes, shuffle: $('quizShuffle').checked, category });
});

function updateTimer() {
  const s = Math.max(0, quiz.secondsLeft);
  $('timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('timer').parentElement.classList.toggle('low', s <= 30);
}

// Progress bar, "Answered X of N", and the numbered question buttons
function updateQuizProgress() {
  const total = quiz.items.length;
  const done = answeredCount();
  $('quizAnsweredText').textContent = `Answered ${done} of ${total}`;
  $('quizProgressBar').style.width = `${(done / total) * 100}%`;
  const first = quiz.page * PER_PAGE;
  $('quizDots').innerHTML = quiz.items.map((_, j) => {
    const onPage = j >= first && j < first + PER_PAGE;
    return `<button class="dot ${quiz.answers[j].trim() ? 'answered' : ''} ${onPage ? 'current' : ''}" data-go="${j}" title="Question ${j + 1}">${j + 1}</button>`;
  }).join('');
  $('finishAnswered').textContent = `You answered ${done} of ${total} questions.`;
}

// Show the questions on the current page
function renderQuizPage() {
  const first = quiz.page * PER_PAGE;
  const last = Math.min(first + PER_PAGE, quiz.items.length);
  let html = '';
  for (let i = first; i < last; i++) {
    const q = quiz.items[i];
    let answerHtml;
    if (q.type === 'mc') {
      answerHtml = `<div class="options" role="radiogroup">${q.choices.map((c, k) => `
        <button type="button" class="option ${quiz.answers[i] === c ? 'selected' : ''}" data-q="${i}" data-value="${escapeHtml(c)}" role="radio" aria-checked="${quiz.answers[i] === c}">
          <span class="letter">${'ABCD'[k]}</span><span>${escapeHtml(c)}</span>${icon('circle-check', 'opt-check')}
        </button>`).join('')}</div>`;
    } else {
      answerHtml = `<input type="text" class="fill-input" data-q="${i}" placeholder="Type your answer here..." value="${escapeHtml(quiz.answers[i])}" autocomplete="off">`;
    }
    html += `
      <div class="card question-card ${quiz.answers[i].trim() ? 'is-answered' : ''}" id="qcard-${i}">
        <div class="q-number">Question ${i + 1} of ${quiz.items.length} ${icon('circle-check', 'done')}<span class="q-cat">${icon('folder')}${escapeHtml(q.category || '')}</span></div>
        <p class="question-text">${renderQuestionText(q, 'hidden')}</p>
        ${answerHtml}
      </div>`;
  }
  $('quizQuestions').innerHTML = html;
  replayAnimation($('quizQuestions'), 'page-in'); // questions slide in on every page change

  const lastPage = quiz.page === pageCount() - 1;
  $('pageText').textContent = `Page ${quiz.page + 1} of ${pageCount()}`;
  $('prevBtn').disabled = quiz.page === 0;              // no Previous on the first page
  $('nextBtn').classList.toggle('hidden', lastPage);    // no Next on the last page
  $('finishBox').classList.toggle('hidden', !lastPage); // Submit only on the last page
  updateQuizProgress();
}

function goToQuizPage(page, questionIndex) {
  quiz.page = Math.max(0, Math.min(page, pageCount() - 1));
  renderQuizPage();
  const target = questionIndex !== undefined ? $('qcard-' + questionIndex) : $('quizBox');
  target.scrollIntoView({ behavior: 'smooth', block: questionIndex !== undefined ? 'center' : 'start' });
}

// Click an answer card to choose it
$('quizQuestions').addEventListener('click', e => {
  const opt = e.target.closest('.option');
  if (!opt) return;
  const i = +opt.dataset.q;
  quiz.answers[i] = opt.dataset.value;
  const card = $('qcard-' + i);
  card.querySelectorAll('.option').forEach(o => {
    const on = o === opt;
    o.classList.toggle('selected', on);
    o.setAttribute('aria-checked', on);
  });
  card.classList.add('is-answered');
  updateQuizProgress();
});
// Type an answer for fill-in-the-blank questions
$('quizQuestions').addEventListener('input', e => {
  if (!e.target.classList.contains('fill-input')) return;
  const i = +e.target.dataset.q;
  quiz.answers[i] = e.target.value;
  $('qcard-' + i).classList.toggle('is-answered', e.target.value.trim() !== '');
  updateQuizProgress();
});
// Enter in a typed answer jumps to the next question box
$('quizQuestions').addEventListener('keydown', e => {
  if (!e.target.classList.contains('fill-input') || e.key !== 'Enter') return;
  const next = $('qcard-' + (+e.target.dataset.q + 1));
  if (next) next.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('quizDots').addEventListener('click', e => {
  if (e.target.dataset.go === undefined) return;
  const i = +e.target.dataset.go;
  goToQuizPage(Math.floor(i / PER_PAGE), i);
});
$('prevBtn').addEventListener('click', () => goToQuizPage(quiz.page - 1));
$('nextBtn').addEventListener('click', () => goToQuizPage(quiz.page + 1));
$('submitQuizBtn').addEventListener('click', async () => {
  const missing = quiz.answers.map((a, i) => (a.trim() ? null : i + 1)).filter(Boolean);
  const choice = await showDialog(missing.length ? {
    title: `${missing.length} question${missing.length > 1 ? 's are' : ' is'} not answered`,
    message: `Unanswered: Question ${missing.join(', ')}. These will be counted as wrong if you submit now.`,
    okText: 'Submit anyway', cancelText: 'Go to unanswered', danger: true, iconName: 'alert-triangle',
  } : {
    title: 'Submit your quiz?',
    message: 'You answered every question. You can still go back and change your answers.',
    okText: 'Submit Quiz', cancelText: 'Keep reviewing', iconName: 'send',
  });
  if (choice) submitQuiz();
  else if (missing.length) goToQuizPage(Math.floor((missing[0] - 1) / PER_PAGE), missing[0] - 1);
});

// ==================================================================
// FEATURE 5: AUTOMATIC SCORE AND PASS/FAIL
// ==================================================================
function submitQuiz() {
  if (!quiz.active) return;
  clearInterval(quiz.timerId); // stop the timer when the quiz is submitted
  quiz.active = false;

  const review = quiz.items.map((q, i) => {
    const given = quiz.answers[i].trim();
    const result = checkAnswer(q, given); // unanswered counts as wrong
    return { question: q.question, type: q.type, answer: q.answer, given, result };
  });
  const correct = review.filter(r => r.result !== 'wrong').length;
  const total = review.length;
  const percent = Math.round((correct / total) * 100);

  const lastResult = {
    correct, total, percent,
    passed: percent >= PASSING_PERCENT,
    timeUsed: quiz.totalSeconds - Math.max(0, quiz.secondsLeft),
    timedOut: quiz.secondsLeft <= 0,
    date: new Date().toLocaleString(),
    review,
    settings: quiz.settings,
  };
  store.set(RESULT_KEY, lastResult);
  store.set(BEST_KEY, Math.max(store.get(BEST_KEY) || 0, percent));
  renderHome();

  $('quizBox').classList.add('hidden');
  $('quizHead').classList.remove('hidden');
  $('quizSetup').classList.remove('hidden');
  showTab('results');
  renderResults(lastResult, true);
}

// The message and icon change with the score
function scoreMessage(percent) {
  if (percent >= 90) return ['trophy', 'Excellent work!'];
  if (percent >= PASSING_PERCENT) return ['circle-check', 'Great job, you passed!'];
  if (percent >= 50) return ['book-2', 'Almost there. Keep practicing!'];
  return ['bulb', 'Keep practicing. You can do it!'];
}

// animate = true right after a quiz: the ring fills, the number counts up,
// and there is confetti for a passing score (or a small shake for a failing one)
function renderResults(r, animate = false) {
  $('noResults').classList.add('hidden');
  $('resultsBox').classList.remove('hidden');
  $('scoreRing').style.setProperty('--ring-color', r.passed ? 'var(--success)' : 'var(--danger)');
  if (animate && !reduceMotion()) {
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start) / 1100);
      const value = Math.round(r.percent * (1 - Math.pow(1 - k, 3)));
      $('scoreRing').style.setProperty('--pct', value);
      $('scorePercent').textContent = `${value}%`;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (r.passed) setTimeout(launchConfetti, 600);
    else replayAnimation($('scoreCard'), 'fail-shake');
  } else {
    $('scorePercent').textContent = `${r.percent}%`;
    $('scoreRing').style.setProperty('--pct', r.percent);
  }
  const [titleIcon, titleText] = scoreMessage(r.percent);
  $('scoreTitle').className = 'score-title ' + (r.passed ? 'pass' : 'fail');
  $('scoreTitle').innerHTML = icon(titleIcon) + `<span>${titleText}</span>`;
  $('scoreLine').textContent = `You got ${r.correct} out of ${r.total} correct.`;
  $('scoreStatus').textContent = r.passed ? `PASSED (passing: ${PASSING_PERCENT}%)` : `FAILED (passing: ${PASSING_PERCENT}%)`;
  $('scoreStatus').className = 'status-text ' + (r.passed ? 'pass' : 'fail');
  const m = Math.floor(r.timeUsed / 60), s = r.timeUsed % 60;
  const cat = r.settings && r.settings.category && r.settings.category !== 'all' ? r.settings.category : 'All categories';
  $('scoreMeta').textContent = `${cat} · Time used: ${m}m ${s}s${r.timedOut ? ' (time ran out)' : ''} · ${r.date}`;
  renderReview(r);
}

// ==================================================================
// FEATURE 6: ANSWER KEY AND REVIEW SUMMARY
// ==================================================================
function renderReview(r) {
  const wrongOnly = $('wrongOnly').checked;
  const items = r.review.map((x, i) => ({ ...x, n: i + 1 })).filter(x => !wrongOnly || x.result === 'wrong');
  if (!items.length) {
    $('reviewList').innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('trophy', 'xl')}</span><h3>No wrong answers</h3><p class="muted">Perfect score. Nothing to review.</p></div>`;
    return;
  }
  $('reviewList').innerHTML = items.map((x, i) => {
    const ok = x.result !== 'wrong';
    return `
    <div class="review-item ${ok ? 'right' : 'wrong'}" style="animation-delay:${Math.min(i, 15) * 50}ms">
      <p><strong>${x.n}.</strong> ${renderQuestionText(x, 'filled')}</p>
      <p>Your answer: ${x.given
        ? `<span class="${ok ? 'ans-right' : 'ans-wrong'}">${escapeHtml(x.given)}</span>`
        : '<em class="muted">No answer</em>'} ${ok ? icon('circle-check', 'mark-right') : icon('circle-x', 'mark-wrong')}
        ${x.result === 'near' ? '<span class="near">(accepted: small spelling mistake)</span>' : ''}</p>
      ${ok ? '' : `<p>Correct answer: <span class="ans-right">${escapeHtml(x.answer)}</span></p>`}
    </div>`;
  }).join('');
}

$('wrongOnly').addEventListener('change', () => {
  const r = store.get(RESULT_KEY);
  if (r) renderReview(r);
});
$('retakeBtn').addEventListener('click', () => {
  const r = store.get(RESULT_KEY);
  if (r && r.settings && questions.length) {
    // if the category was deleted since, use all questions instead
    const category = quizPool(r.settings.category).length ? r.settings.category : 'all';
    startQuiz({ ...r.settings, category, count: Math.min(r.settings.count, quizPool(category).length) });
  } else showTab('quiz');
});

// ------------------------------------------------------------------
// Start-up
// ------------------------------------------------------------------
hydrateIcons();
applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
loadQuestions();
loadCategories();
setupCategoryPicker('gen');
setupCategoryPicker('q');
refreshCategoryViews();
$('quizCategory').addEventListener('change', updateQuizSetup);
toggleTypeFields();
updateLessonStats();
const last = store.get(RESULT_KEY);
if (last) renderResults(last);
renderHome();
checkServer();
