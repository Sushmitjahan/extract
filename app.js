'use strict';

/*
  Syllabus-focused Online CT
  Topics: ElGamal public-key encryption, ElGamal digital signature mathematics,
  cryptographic hash requirements, and basic Message Authentication Code protocol.

  Front end: GitHub Pages static website.
  Drive/PDF storage: included Google Apps Script backend in Code.gs.
*/

const CONFIG = {
  examTitle: 'ElGamal & Message Authentication Online CT',
  durationMinutes: 30,
  teacherPasscode: 'V9!qT#72mL@xR4$zP8&nK',
  acceptedTeacherPasscodes: ['V9!qT#72mL@xR4$zP8&nK'],
  teacherEmail: 'sushmitrose@gmail.com',

  // To make automatic Google Drive storage work:
  // 1) Deploy the included Code.gs as a Google Apps Script Web App. Code.gs already uses Drive folder ID: 1viltrb3b1258lV6j-iGMYDRzoxvfYXFH
  // 2) Copy the Web App URL ending with /exec.
  // 3) Replace the placeholder below with that URL.
  appsScriptWebAppUrl: 'https://script.google.com/macros/s/AKfycbx0flqoZxBnVfdzVxLpMAJ6nCVE_HHXORlqdxbOx88tt5D6SIbfO5IZQNJfoOyw35YS/exec',

  course: 'Cryptography and Network Security',
  subject: 'ElGamal Digital Signature Mathematics and Basic Message Authentication Protocol',
  localStorageKey: 'macit_elgamal_mac_syllabus_ct_v4',
  teacherAttemptKey: 'macit_teacher_attempted_v4',
  activeTabKey: 'macit_active_exam_tab_v4'
};

const el = (id) => document.getElementById(id);

const entryScreen = el('entryScreen');
const teacherPassScreen = el('teacherPassScreen');
const setupScreen = el('setupScreen');
const examScreen = el('examScreen');
const resultScreen = el('resultScreen');
const modePill = el('modePill');
const setupTitle = el('setupTitle');
const teacherWarning = el('teacherWarning');
const cameraBox = el('cameraBox');
const cameraPreview = el('cameraPreview');
const examCameraPreview = el('examCameraPreview');
const cameraStatus = el('cameraStatus');
const hiddenCanvas = el('hiddenCanvas');
const startExamBtn = el('startExamBtn');
const backBtn = el('backBtn');
const teacherModeBanner = el('teacherModeBanner');
const questionForm = el('questionForm');
const timerEl = el('timer');
const modeLabel = el('modeLabel');
const cameraLabel = el('cameraLabel');
const flagCount = el('flagCount');
const flagList = el('flagList');
const resultSummary = el('resultSummary');
const answerReview = el('answerReview');
const mailStatus = el('mailStatus');

let state = {
  mode: null,
  student: {},
  startedAt: null,
  submittedAt: null,
  timeLeft: CONFIG.durationMinutes * 60,
  cameraRequired: false,
  cameraStarted: false,
  questions: [],
  answers: {},
  flags: [],
  score: 0,
  maxScore: 0,
  finalized: false,
  tabId: Math.random().toString(36).slice(2),
  teacherAttemptedBeforeStudentExam: false,
  teacherPasscodeVerified: false,
  emailAttempted: false,
  emailConfigured: false
};

let timerInterval = null;
let proctorInterval = null;
let activeTabInterval = null;
let cameraStream = null;
let faceDetector = null;

function nowIso() { return new Date().toISOString(); }

function show(screen) {
  [entryScreen, teacherPassScreen, setupScreen, examScreen, resultScreen].forEach(s => s.classList.add('hidden'));
  screen.classList.remove('hidden');
}

function addFlag(code, message, severity = 'medium') {
  const flag = { time: nowIso(), code, message, severity, mode: state.mode };
  state.flags.push(flag);
  renderFlags();
  saveState();
}

function renderFlags() {
  flagCount.textContent = String(state.flags.length);
  flagList.innerHTML = '';
  state.flags.slice(-12).forEach(f => {
    const li = document.createElement('li');
    li.textContent = `${new Date(f.time).toLocaleTimeString()} - ${f.code}: ${f.message}`;
    flagList.appendChild(li);
  });
}

function saveState() {
  try { localStorage.setItem(CONFIG.localStorageKey, JSON.stringify({ ...state })); } catch (_) {}
}

function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[;|]/g, ',')
    .replace(/[()]/g, '')
    .replace(/option/g, '');
}

function normalizeWords(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function choiceGrader(correctLetter) {
  const c = normalizeAnswer(correctLetter).replace('.', '');
  return function(student) {
    const s = normalizeAnswer(student).replace('.', '');
    return s === c || s === `option${c}`;
  };
}

function exactGrader(student, correct) {
  return normalizeAnswer(student) === normalizeAnswer(correct);
}

function acceptedGrader(accepted) {
  const set = accepted.map(normalizeWords);
  return function(student) { return set.includes(normalizeWords(student)); };
}

function bigModPow(base, exp, mod) {
  base = BigInt(base); exp = BigInt(exp); mod = BigInt(mod);
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return result;
}

function egcd(a, b) {
  a = BigInt(a); b = BigInt(b);
  if (b === 0n) return [a, 1n, 0n];
  const [g, x1, y1] = egcd(b, a % b);
  return [g, y1, x1 - (a / b) * y1];
}

function modInv(a, m) {
  a = ((BigInt(a) % BigInt(m)) + BigInt(m)) % BigInt(m);
  const [g, x] = egcd(a, m);
  if (g !== 1n) throw new Error(`No inverse for ${a} mod ${m}`);
  return ((x % BigInt(m)) + BigInt(m)) % BigInt(m);
}

function makeQuestions() {
  // These are intentionally scenario-based and do not include calculation formulas/laws in the question text.
  const questions = [];

  questions.push({
    id: 'q1', points: 4,
    title: 'MAC Definition and Application',
    text: `A hospital monitoring device sends a patient-reading message to a server. The server must check that the message was not changed and that it came from a device that knows the shared secret key. Which statement best describes the required mechanism?\nA. A MAC is only compression of a message for saving storage.\nB. A MAC is a keyed authentication value used to check message integrity and source authentication; it is used in secure message exchange.\nC. A MAC is a public-key certificate used to identify websites only.\nD. A MAC is the same as plaintext encryption without a key.`,
    format: 'A/B/C/D',
    correct: 'B',
    grader: choiceGrader('B')
  });

  questions.push({
    id: 'q2', points: 5,
    title: 'ElGamal Public-Key Encryption and Probabilistic Nature',
    text: `A secure grade-notification system uses ElGamal public-key encryption. The same notice may need to be encrypted more than once for the same receiver. Which statement correctly describes the scheme and why it is probabilistic?\nA. The sender and receiver use one shared secret key, so the same plaintext always gives the same ciphertext.\nB. The receiver publishes a public key, but the sender never uses any fresh value during encryption.\nC. The receiver has a private key and publishes a public key; the sender uses a fresh ephemeral value during encryption, so the same plaintext can produce different ciphertext pairs.\nD. ElGamal is probabilistic because decryption gives a random plaintext each time.`,
    format: 'A/B/C/D',
    correct: 'C',
    grader: choiceGrader('C')
  });

  questions.push({
    id: 'q3', points: 7,
    title: 'ElGamal Encryption Calculation',
    text: `Bob receives encrypted emergency codes using ElGamal. The public setting is p = 23 and g = 5. Bob's private key is d = 3. Alice wants to send the message x = 7 and chooses the ephemeral value kE = 4.\nCompute Bob's public key beta and the ciphertext pair that Alice sends.`,
    format: 'beta,y1,y2',
    correct: '10,4,11',
    grader: exactGrader
  });

  questions.push({
    id: 'q4', points: 4,
    title: 'ElGamal Decryption Calculation',
    text: `Using the same emergency-code setting from the previous question, Bob receives the ciphertext pair y1 = 4, y2 = 11. Bob's private key is d = 3 and the prime modulus is p = 23.\nRecover the original message.`,
    format: 'x',
    correct: '7',
    grader: exactGrader
  });

  questions.push({
    id: 'q5', points: 4,
    title: 'Cryptographic Hash Function Requirements',
    text: `A department stores only hash values of submitted documents. Which option best lists the required security properties of a cryptographic hash function?\nA. It should be slow, reversible, and always produce different length outputs.\nB. It should work only when a secret key is available.\nC. It should be deterministic, efficient, fixed-length, preimage resistant, second-preimage resistant, and collision resistant.\nD. It should hide the sender identity without using any authentication method.`,
    format: 'A/B/C/D',
    correct: 'C',
    grader: choiceGrader('C')
  });

  questions.push({
    id: 'q6', points: 4,
    title: 'Generator Check in Multiplicative Group',
    text: `In a Diffie-Hellman setup, the multiplicative group modulo a prime is used. Let p = 19. A candidate base is g = 10.\nCheck whether this candidate is a generator of the group or not.`,
    format: 'generator / not generator',
    correct: 'generator',
    grader: acceptedGrader(['generator', 'yes', 'yes generator', 'g is generator', '10 is generator'])
  });

  questions.push({
    id: 'q7', points: 8,
    title: 'ElGamal Digital Signature Calculation',
    text: `A university notice board verifies signed notices using ElGamal digital signature. The public setting is p = 31 and alpha = 3. Bob chooses private key d = 3. A notice has hash value x = 9. Alice chooses the ephemeral signing value kE = 7.\nCompute Bob's public key beta and the signature components.`,
    format: 'beta,r,s',
    correct: '27,17,24',
    grader: exactGrader
  });

  questions.push({
    id: 'q8', points: 4,
    title: 'Basic Message Authentication Protocol',
    text: `A bank ATM and server already share a secret key K. The ATM sends a withdrawal request M. The server must reject modified messages and messages from parties that do not know K. Which packet design is best?\nA. Send M only.\nB. Send M together with MAC_K(M).\nC. Send only the customer's public username.\nD. Send M with no authentication value because the network is private.`,
    format: 'A/B/C/D',
    correct: 'B',
    grader: choiceGrader('B')
  });

  return questions;
}

function renderQuestions() {
  questionForm.innerHTML = '';
  state.maxScore = state.questions.reduce((sum, q) => sum + q.points, 0);
  state.questions.forEach((q, idx) => {
    const div = document.createElement('div');
    div.className = 'question-card';
    div.innerHTML = `
      <span class="points">${q.points} marks</span>
      <h3>Question ${idx + 1}: ${escapeHtml(q.title)}</h3>
      <div class="question-text">${escapeHtml(q.text)}</div>
      <p class="answer-format"><strong>Answer format:</strong> ${escapeHtml(q.format)}</p>
      <label>Your Answer
        <input name="${q.id}" id="answer_${q.id}" type="text" autocomplete="off" placeholder="Type answer here" />
      </label>
    `;
    questionForm.appendChild(div);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>'"]/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[ch]));
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    addFlag('camera-api-missing', 'Browser does not support camera API.', 'high');
    throw new Error('Camera API is not available. Use Chrome/Edge with HTTPS or localhost.');
  }
  cameraStatus.textContent = 'Requesting camera permission...';
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  cameraStream = stream;
  cameraPreview.srcObject = stream;
  examCameraPreview.srcObject = stream;
  state.cameraStarted = true;
  cameraStatus.textContent = 'Camera is active.';
  cameraLabel.textContent = 'Active';
  try {
    if ('FaceDetector' in window) faceDetector = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
  } catch (_) { faceDetector = null; }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
}

function sampleCameraForFlags() {
  if (!state.cameraRequired || !state.cameraStarted || !cameraStream) return;
  const video = examCameraPreview;
  if (!video.videoWidth || !video.videoHeight) {
    addFlag('camera-frame-unavailable', 'Camera frame could not be read.', 'medium');
    return;
  }
  const ctx = hiddenCanvas.getContext('2d', { willReadFrequently: true });
  hiddenCanvas.width = Math.min(320, video.videoWidth);
  hiddenCanvas.height = Math.floor(hiddenCanvas.width * video.videoHeight / video.videoWidth);
  ctx.drawImage(video, 0, 0, hiddenCanvas.width, hiddenCanvas.height);
  const img = ctx.getImageData(0, 0, hiddenCanvas.width, hiddenCanvas.height).data;
  let brightness = 0;
  let samples = 0;
  for (let i = 0; i < img.length; i += 80) {
    brightness += (img[i] + img[i + 1] + img[i + 2]) / 3;
    samples++;
  }
  brightness = brightness / Math.max(1, samples);
  if (brightness < 25) addFlag('camera-dark', 'Camera image is too dark or blocked.', 'medium');

  if (faceDetector) {
    faceDetector.detect(hiddenCanvas).then(faces => {
      if (!faces || faces.length === 0) addFlag('face-missing', 'No face detected in camera frame.', 'medium');
      if (faces && faces.length > 1) addFlag('face-multiple', 'Multiple faces detected in camera frame.', 'high');
    }).catch(() => {});
  }
}

function normalizePasscode(pass) { return String(pass || '').trim(); }
function acceptedTeacherPasscode(pass) { return CONFIG.acceptedTeacherPasscodes.includes(normalizePasscode(pass)); }

function showTeacherPassScreen() {
  try { localStorage.setItem(CONFIG.teacherAttemptKey, nowIso()); } catch (_) {}
  state.teacherPasscodeVerified = false;
  modePill.textContent = 'Teacher Passcode Required';
  el('teacherGatePasscode').value = '';
  show(teacherPassScreen);
  setTimeout(() => el('teacherGatePasscode').focus(), 50);
}

function unlockTeacherMode() {
  const pass = el('teacherGatePasscode').value;
  try { localStorage.setItem(CONFIG.teacherAttemptKey, nowIso()); } catch (_) {}
  if (!acceptedTeacherPasscode(pass)) {
    alert('Wrong teacher passcode. This attempt has been marked locally.');
    el('teacherGatePasscode').value = '';
    el('teacherGatePasscode').focus();
    return;
  }
  state.teacherPasscodeVerified = true;
  enterMode('teacher');
}

function enterMode(mode) {
  if (mode === 'teacher' && !state.teacherPasscodeVerified) {
    showTeacherPassScreen();
    return;
  }
  if (mode === 'student') state.teacherPasscodeVerified = false;
  state.mode = mode;
  state.cameraRequired = mode === 'student';
  modePill.textContent = mode === 'student' ? 'Student Exam Mode' : 'Teacher Preview Mode';
  setupTitle.textContent = mode === 'student' ? 'Student Exam Setup' : 'Teacher Preview Setup';
  teacherWarning.classList.toggle('hidden', mode !== 'teacher');
  cameraBox.classList.toggle('hidden', mode !== 'student');
  if (mode === 'teacher') {
    try { localStorage.setItem(CONFIG.teacherAttemptKey, nowIso()); } catch (_) {}
  }
  show(setupScreen);
}

function validateSetup() {
  const name = el('studentName').value.trim();
  const id = el('studentId').value.trim();
  const section = el('studentSection').value.trim();
  if (!name || !id) {
    alert('Please enter student name and student ID/roll.');
    return null;
  }
  return { name, id, section };
}

async function startExam() {
  if (state.mode === 'teacher' && !state.teacherPasscodeVerified) {
    showTeacherPassScreen();
    return;
  }
  const student = validateSetup();
  if (!student) return;
  startExamBtn.disabled = true;
  try {
    state.student = student;
    state.startedAt = nowIso();
    state.timeLeft = CONFIG.durationMinutes * 60;
    state.questions = makeQuestions();
    state.teacherAttemptedBeforeStudentExam = Boolean(localStorage.getItem(CONFIG.teacherAttemptKey));
    state.flags = [];
    state.answers = {};
    state.score = 0;
    state.finalized = false;
    state.emailAttempted = false;

    if (state.mode === 'student') {
      await startCamera();
      if (state.teacherAttemptedBeforeStudentExam) {
        addFlag('teacher-option-attempted-before-student-exam', 'Teacher entry option was attempted on this browser before student exam mode.', 'high');
      }
    } else {
      addFlag('teacher-mode-used', 'Exam was started in Teacher Preview Mode. Camera was not required.', 'high');
      addFlag('not-valid-student-submission', 'This report is not valid as a student submission because teacher mode was used.', 'high');
      cameraLabel.textContent = 'Not required in teacher mode';
    }

    modeLabel.textContent = state.mode === 'student' ? 'Student Exam Mode' : 'Teacher Preview Mode';
    teacherModeBanner.classList.toggle('hidden', state.mode !== 'teacher');
    examCameraPreview.classList.toggle('hidden', state.mode !== 'student');
    renderQuestions();
    renderFlags();
    show(examScreen);
    saveState();
    beginTimer();
    beginProctoring();

    try { await document.documentElement.requestFullscreen(); }
    catch (_) { addFlag('fullscreen-not-started', 'Fullscreen could not be started.', 'medium'); }
  } catch (err) {
    alert(err.message || 'Could not start exam.');
    if (state.mode === 'student') addFlag('camera-start-failed', 'Student mode could not start because camera permission failed.', 'high');
  } finally {
    startExamBtn.disabled = false;
  }
}

function beginTimer() {
  clearInterval(timerInterval);
  updateTimer();
  timerInterval = setInterval(() => {
    state.timeLeft -= 1;
    updateTimer();
    saveState();
    if (state.timeLeft <= 0) {
      addFlag('time-over', 'Time expired. Auto-submitting exam.', 'medium');
      submitExam(true);
    }
  }, 1000);
}

function updateTimer() {
  const m = Math.max(0, Math.floor(state.timeLeft / 60));
  const s = Math.max(0, state.timeLeft % 60);
  timerEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function beginProctoring() {
  clearInterval(proctorInterval);
  clearInterval(activeTabInterval);
  proctorInterval = setInterval(sampleCameraForFlags, 15000);
  activeTabInterval = setInterval(() => {
    const payload = { tabId: state.tabId, time: Date.now(), mode: state.mode, studentId: state.student.id };
    const previousRaw = localStorage.getItem(CONFIG.activeTabKey);
    if (previousRaw) {
      try {
        const previous = JSON.parse(previousRaw);
        if (previous.tabId !== state.tabId && Date.now() - previous.time < 8000) {
          addFlag('multiple-tabs-detected', 'Another active exam tab was detected in this browser.', 'high');
        }
      } catch (_) {}
    }
    localStorage.setItem(CONFIG.activeTabKey, JSON.stringify(payload));
  }, 5000);
}

function collectAnswers() {
  const formData = new FormData(questionForm);
  const answers = {};
  for (const q of state.questions) answers[q.id] = String(formData.get(q.id) || '').trim();
  state.answers = answers;
}

function gradeExam() {
  collectAnswers();
  let score = 0;
  const details = state.questions.map(q => {
    const studentAnswer = state.answers[q.id] || '';
    const correct = q.correct;
    const ok = q.grader(studentAnswer, correct);
    if (ok) score += q.points;
    return { id: q.id, title: q.title, points: q.points, studentAnswer, correctAnswer: correct, isCorrect: ok };
  });
  state.score = score;
  state.maxScore = state.questions.reduce((sum, q) => sum + q.points, 0);
  return details;
}

function submitExam(auto = false) {
  if (state.finalized) return;
  const confirmText = state.mode === 'teacher'
    ? 'Submit teacher preview report? It will be marked invalid for student submission but will still be stored in Google Drive if the Drive endpoint is configured.'
    : 'Submit final CT? You cannot edit after submission.';
  if (!auto && state.timeLeft > 0 && !confirm(confirmText)) return;

  state.finalized = true;
  state.submittedAt = nowIso();
  const details = gradeExam();
  clearInterval(timerInterval);
  clearInterval(proctorInterval);
  clearInterval(activeTabInterval);
  stopCamera();
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (_) {}
  renderResult(details);
  saveState();
  show(resultScreen);
  submitReportToTeacher(reportObject(details));
}

function cheatingSummary() {
  const flags = state.flags || [];
  const high = flags.filter(f => f.severity === 'high');
  const medium = flags.filter(f => f.severity === 'medium');
  let decision = 'No proctoring flag recorded.';
  if (flags.length > 0) decision = `${flags.length} proctoring flag(s): ${high.length} high, ${medium.length} medium.`;
  if (state.mode === 'teacher') decision += ' Teacher Preview Mode used: not valid for student submission.';
  if (state.teacherAttemptedBeforeStudentExam && state.mode === 'student') decision += ' Teacher option was attempted before student exam mode.';
  return { totalFlags: flags.length, highFlags: high.length, mediumFlags: medium.length, summary: decision };
}

function reportObject(details = null) {
  const reviewDetails = details || gradeExam();
  return {
    examTitle: CONFIG.examTitle,
    course: CONFIG.course,
    subject: CONFIG.subject,
    teacherEmail: CONFIG.teacherEmail,
    mode: state.mode,
    cameraRequired: state.cameraRequired,
    cameraStarted: state.cameraStarted,
    validForStudentSubmission: state.mode === 'student',
    invalidReason: state.mode === 'teacher' ? 'Teacher Preview Mode used; camera not required.' : '',
    teacherModeUsed: state.mode === 'teacher',
    teacherPasscodeGateRequired: true,
    teacherPasscodeVerified: state.mode === 'teacher' ? state.teacherPasscodeVerified : false,
    teacherAttemptedBeforeStudentExam: state.teacherAttemptedBeforeStudentExam,
    student: state.student,
    startedAt: state.startedAt,
    submittedAt: state.submittedAt,
    durationMinutes: CONFIG.durationMinutes,
    score: state.score,
    maxScore: state.maxScore,
    percentage: state.maxScore ? Number(((state.score / state.maxScore) * 100).toFixed(2)) : 0,
    cheatingSummary: cheatingSummary(),
    flags: state.flags,
    answers: reviewDetails
  };
}

function renderResult(details) {
  const report = reportObject(details);
  const validity = report.validForStudentSubmission
    ? '<span class="correct">Valid student-mode report</span>'
    : '<span class="wrong">NOT VALID FOR STUDENT SUBMISSION - Teacher Preview Mode used</span>';
  const flagText = report.flags.length ? `<span class="warningText">${escapeHtml(report.cheatingSummary.summary)}</span>` : 'No proctoring flag recorded.';

  mailStatus.textContent = 'The system will attempt to save the PDF result, JSON report, and cheating summary to the configured Google Drive folder after submission.';

  resultSummary.innerHTML = `
    <table class="result-table">
      <tr><th>Name</th><td>${escapeHtml(report.student.name)}</td></tr>
      <tr><th>ID/Roll</th><td>${escapeHtml(report.student.id)}</td></tr>
      <tr><th>Section</th><td>${escapeHtml(report.student.section || '-')}</td></tr>
      <tr><th>Mode</th><td>${escapeHtml(report.mode)}</td></tr>
      <tr><th>Validity</th><td>${validity}</td></tr>
      <tr><th>Score</th><td><strong>${report.score} / ${report.maxScore}</strong> (${report.percentage}%)</td></tr>
      <tr><th>Cheating / Proctoring Summary</th><td>${flagText}</td></tr>
      <tr><th>Started</th><td>${escapeHtml(report.startedAt)}</td></tr>
      <tr><th>Submitted</th><td>${escapeHtml(report.submittedAt)}</td></tr>
    </table>
  `;

  if (state.mode === 'teacher') {
    answerReview.innerHTML = '<h3>Teacher Answer Review</h3>' + details.map((d, idx) => `
      <div class="question-card">
        <h3>Q${idx + 1}. ${escapeHtml(d.title)} <span class="${d.isCorrect ? 'correct' : 'wrong'}">${d.isCorrect ? 'Correct' : 'Wrong'}</span></h3>
        <p><strong>Student answer:</strong> ${escapeHtml(d.studentAnswer || '(blank)')}</p>
        <p><strong>Correct answer:</strong> ${escapeHtml(d.correctAnswer)}</p>
        <p><strong>Marks:</strong> ${d.isCorrect ? d.points : 0} / ${d.points}</p>
      </div>
    `).join('');
  } else {
    answerReview.innerHTML = '<p class="notice">Submission completed. Correct answers are not shown in Student Mode. The teacher receives the detailed PDF/JSON report in Google Drive when the Google Apps Script Drive endpoint is configured.</p>'; 
  }
}

function submitReportToTeacher(report) {
  const url = CONFIG.appsScriptWebAppUrl;
  const configured = url && !url.includes('PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE');
  state.emailConfigured = configured;
  if (!configured) {
    mailStatus.innerHTML = '<strong>Drive save not sent:</strong> Google Apps Script Web App URL is not configured in app.js. Deploy the included Code.gs as a Web App, paste the deployed /exec URL here, then re-upload app.js.';
    saveState();
    return;
  }

  const payload = JSON.stringify({ report });
  state.emailAttempted = true;
  saveState();
  mailStatus.textContent = `Drive save request sent. Check the configured Google Drive folder for the PDF, JSON, and summary sheet.`;

  try {
    const blob = new Blob([payload], { type: 'text/plain;charset=utf-8' });
    if (navigator.sendBeacon && navigator.sendBeacon(url, blob)) return;
  } catch (_) {}

  try {
    fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: payload });
  } catch (_) {
    mailStatus.innerHTML = '<strong>Drive save failed locally:</strong> download the backup JSON/CSV and send it manually.';
  }
}

function download(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function safeFilePart(str) { return String(str || 'unknown').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 60); }

function downloadJson() {
  const report = reportObject();
  const filename = `ELGAMAL_MAC_CT_${safeFilePart(report.student.id)}_${safeFilePart(report.mode)}.json`;
  download(filename, JSON.stringify(report, null, 2), 'application/json');
}

function downloadCsv() {
  const report = reportObject();
  const lines = [];
  lines.push(['Field', 'Value'].join(','));
  const flat = {
    examTitle: report.examTitle,
    course: report.course,
    subject: report.subject,
    mode: report.mode,
    validForStudentSubmission: report.validForStudentSubmission,
    invalidReason: report.invalidReason,
    studentName: report.student.name,
    studentId: report.student.id,
    section: report.student.section,
    startedAt: report.startedAt,
    submittedAt: report.submittedAt,
    score: report.score,
    maxScore: report.maxScore,
    percentage: report.percentage,
    cameraRequired: report.cameraRequired,
    cameraStarted: report.cameraStarted,
    teacherModeUsed: report.teacherModeUsed,
    teacherPasscodeGateRequired: report.teacherPasscodeGateRequired,
    teacherPasscodeVerified: report.teacherPasscodeVerified,
    teacherAttemptedBeforeStudentExam: report.teacherAttemptedBeforeStudentExam,
    cheatingSummary: report.cheatingSummary.summary,
    flagCount: report.flags.length
  };
  for (const [k, v] of Object.entries(flat)) lines.push([csv(k), csv(v)].join(','));
  lines.push('');
  lines.push(['Question', 'Title', 'Student Answer', 'Correct Answer', 'Correct', 'Points'].map(csv).join(','));
  report.answers.forEach((a, i) => lines.push([i + 1, a.title, a.studentAnswer, a.correctAnswer, a.isCorrect, a.points].map(csv).join(',')));
  lines.push('');
  lines.push(['Flag Time', 'Code', 'Severity', 'Message'].map(csv).join(','));
  report.flags.forEach(f => lines.push([f.time, f.code, f.severity, f.message].map(csv).join(',')));
  const filename = `ELGAMAL_MAC_CT_${safeFilePart(report.student.id)}_${safeFilePart(report.mode)}.csv`;
  download(filename, lines.join('\n'), 'text/csv');
}

function csv(value) { const s = String(value ?? ''); return `"${s.replace(/"/g, '""')}"`; }

el('studentEnterBtn').addEventListener('click', () => enterMode('student'));
el('teacherEnterBtn').addEventListener('click', showTeacherPassScreen);
el('unlockTeacherBtn').addEventListener('click', unlockTeacherMode);
el('teacherPassBackBtn').addEventListener('click', () => { state.teacherPasscodeVerified = false; show(entryScreen); });
el('teacherGatePasscode').addEventListener('keydown', (e) => { if (e.key === 'Enter') unlockTeacherMode(); });
startExamBtn.addEventListener('click', startExam);
backBtn.addEventListener('click', () => { state.teacherPasscodeVerified = false; show(entryScreen); });
el('submitBtnTop').addEventListener('click', () => submitExam(false));
el('submitBtnBottom').addEventListener('click', () => submitExam(false));
el('downloadJsonBtn').addEventListener('click', downloadJson);
el('downloadCsvBtn').addEventListener('click', downloadCsv);
el('printBtn').addEventListener('click', () => window.print());

window.addEventListener('blur', () => {
  if (!examScreen.classList.contains('hidden') && !state.finalized) addFlag('window-focus-lost', 'Browser window lost focus.', 'medium');
});

document.addEventListener('visibilitychange', () => {
  if (!examScreen.classList.contains('hidden') && !state.finalized && document.hidden) {
    addFlag('tab-hidden', 'Exam page became hidden / possible tab switch.', 'high');
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!examScreen.classList.contains('hidden') && !state.finalized && !document.fullscreenElement) {
    addFlag('fullscreen-exited', 'Fullscreen mode was exited.', 'medium');
  }
});

['copy', 'cut', 'paste', 'contextmenu'].forEach(evt => {
  document.addEventListener(evt, (e) => {
    if (!examScreen.classList.contains('hidden') && !state.finalized) {
      addFlag(`${evt}-attempt`, `${evt} action was attempted during exam.`, 'medium');
      if (evt !== 'copy') e.preventDefault();
    }
  });
});

document.addEventListener('keydown', (e) => {
  if (examScreen.classList.contains('hidden') || state.finalized) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a', 'p', 's', 'u'].includes(key)) {
    addFlag('shortcut-attempt', `Keyboard shortcut Ctrl/Cmd+${key.toUpperCase()} attempted.`, 'medium');
    if (['v', 'x', 'p', 's', 'u'].includes(key)) e.preventDefault();
  }
});

window.addEventListener('beforeunload', (e) => {
  if (!examScreen.classList.contains('hidden') && !state.finalized) {
    e.preventDefault();
    e.returnValue = '';
  }
});

show(entryScreen);
