/*
  Google Apps Script Drive storage endpoint for the ElGamal & Message Authentication CT.

  What it does:
  - Receives the report JSON from your GitHub Pages exam website.
  - Saves every submission into the fixed Google Drive folder provided by the teacher.
  - Saves a PDF result report.
  - Saves a JSON backup report.
  - Appends a row to a Google Sheet named "MACIT CT Submission Index".
  - Works for both Student Mode and Teacher Preview Mode.

  Deploy steps:
  1. Go to https://script.google.com/
  2. Create New project
  3. Paste this whole file into Code.gs
  4. Deploy -> New deployment -> Web app
  5. Execute as: Me
  6. Who has access: Anyone
  7. Deploy and authorize Drive/Sheets permissions
  8. Copy the Web App URL ending with /exec
  9. Paste it into app.js at CONFIG.appsScriptWebAppUrl
*/

const TARGET_FOLDER_ID = '1viltrb3b1258lV6j-iGMYDRzoxvfYXFH';
const INDEX_SHEET_NAME = 'MACIT CT Submission Index';
const PROP_SHEET_ID = 'MACIT_CT_INDEX_SHEET_ID';

function doGet(e) {
  const params = e && e.parameter ? e.parameter : {};
  if (params.test === '1') {
    const folder = getOrCreateResultsFolder_();
    const sheet = getOrCreateIndexSheet_(folder);
    const now = new Date().toISOString();
    sheet.appendRow([now, 'TEST', 'TEST', 'Apps Script test', 'teacher', 'N/A', 0, 0, 0, 0, 'Endpoint test row', folder.getUrl(), '', '']);
    const testFile = folder.createFile('MACIT_TEST_' + safeFilePart_(now) + '.txt', 'Drive endpoint test successful at ' + now, MimeType.PLAIN_TEXT);
    return json_({ ok: true, message: 'Drive endpoint test successful', folderUrl: folder.getUrl(), testFileUrl: testFile.getUrl() });
  }
  return ContentService
    .createTextOutput('MACIT CT Drive storage endpoint is active. Add ?test=1 to create a test file in Drive.')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const report = payload.report || payload;

    const folder = getOrCreateResultsFolder_();
    const sheet = getOrCreateIndexSheet_(folder);
    const student = report.student || {};
    const prefix = buildFilePrefix_(report);

    const pdfHtml = buildPdfHtml_(report);
    const pdfBlob = Utilities
      .newBlob(pdfHtml, MimeType.HTML, prefix + '.html')
      .getAs(MimeType.PDF)
      .setName(prefix + '.pdf');
    const pdfFile = folder.createFile(pdfBlob);

    const jsonBlob = Utilities
      .newBlob(JSON.stringify(report, null, 2), MimeType.JSON, prefix + '.json');
    const jsonFile = folder.createFile(jsonBlob);

    const flags = report.flags || [];
    const high = flags.filter(function(f) { return f.severity === 'high'; }).length;
    const medium = flags.filter(function(f) { return f.severity === 'medium'; }).length;
    const summary = report.cheatingSummary && report.cheatingSummary.summary ? report.cheatingSummary.summary : 'No cheating summary available.';

    sheet.appendRow([
      new Date(),
      student.id || '',
      student.name || '',
      student.section || '',
      report.mode || '',
      report.validForStudentSubmission ? 'YES' : 'NO',
      report.score || 0,
      report.maxScore || 0,
      flags.length,
      high,
      medium,
      summary,
      pdfFile.getUrl(),
      jsonFile.getUrl()
    ]);

    return json_({
      ok: true,
      message: 'Saved to Google Drive',
      folderUrl: folder.getUrl(),
      pdfUrl: pdfFile.getUrl(),
      jsonUrl: jsonFile.getUrl()
    });
  } catch (err) {
    try {
      const folder = getOrCreateResultsFolder_();
      folder.createFile('MACIT_ERROR_' + safeFilePart_(new Date().toISOString()) + '.txt', String(err && err.stack ? err.stack : err), MimeType.PLAIN_TEXT);
    } catch (_) {}
    return json_({ ok: false, error: String(err && err.stack ? err.stack : err) });
  }
}

function getOrCreateResultsFolder_() {
  if (!TARGET_FOLDER_ID || TARGET_FOLDER_ID === 'PASTE_GOOGLE_DRIVE_FOLDER_ID_HERE') {
    throw new Error('TARGET_FOLDER_ID is missing in Code.gs.');
  }
  try {
    return DriveApp.getFolderById(TARGET_FOLDER_ID);
  } catch (err) {
    throw new Error('Cannot access the configured Google Drive folder ID: ' + TARGET_FOLDER_ID + '. Make sure the Apps Script owner account has access to this folder. Original error: ' + err);
  }
}

function getOrCreateIndexSheet_(folder) {
  const props = PropertiesService.getScriptProperties();
  const existingId = props.getProperty(PROP_SHEET_ID);
  if (existingId) {
    try { return SpreadsheetApp.openById(existingId).getSheets()[0]; } catch (_) {}
  }

  const ss = SpreadsheetApp.create(INDEX_SHEET_NAME);
  const sheet = ss.getSheets()[0];
  sheet.setName('Submissions');
  sheet.appendRow([
    'Received At', 'Student ID/Roll', 'Student Name', 'Section', 'Mode', 'Valid Student Submission',
    'Score', 'Max Score', 'Total Flags', 'High Flags', 'Medium Flags', 'Cheating/Proctoring Summary',
    'PDF File URL', 'JSON File URL'
  ]);
  sheet.setFrozenRows(1);

  const file = DriveApp.getFileById(ss.getId());
  folder.addFile(file);
  try { DriveApp.getRootFolder().removeFile(file); } catch (_) {}
  props.setProperty(PROP_SHEET_ID, ss.getId());
  return sheet;
}

function buildFilePrefix_(report) {
  const student = report.student || {};
  const when = safeFilePart_(new Date().toISOString()).replace(/_/g, '-');
  return [
    'MACIT_CT',
    safeFilePart_(student.id || 'unknownID'),
    safeFilePart_(student.name || 'unknownName'),
    safeFilePart_(report.mode || 'unknownMode'),
    when
  ].join('_');
}

function buildPdfHtml_(report) {
  const student = report.student || {};
  const answers = report.answers || [];
  const flags = report.flags || [];
  const summary = report.cheatingSummary && report.cheatingSummary.summary ? report.cheatingSummary.summary : 'No cheating summary available.';
  const validity = report.validForStudentSubmission ? 'Valid student-mode report' : 'NOT VALID FOR STUDENT SUBMISSION';

  let html = '';
  html += '<!doctype html><html><head><meta charset="utf-8"><style>';
  html += 'body{font-family:Arial,sans-serif;font-size:12px;color:#111;}';
  html += 'h1{font-size:20px;margin-bottom:4px;} h2{font-size:15px;margin-top:18px;}';
  html += 'table{border-collapse:collapse;width:100%;margin:8px 0 14px;}';
  html += 'th,td{border:1px solid #999;padding:6px;text-align:left;vertical-align:top;}';
  html += 'th{background:#eee;} .bad{color:#b00020;font-weight:bold;} .ok{color:#006b2e;font-weight:bold;}';
  html += '.small{font-size:10px;color:#444;}';
  html += '</style></head><body>';

  html += '<h1>' + esc_(report.examTitle || 'Online CT Result') + '</h1>';
  html += '<p><strong>Course:</strong> ' + esc_(report.course || '-') + '<br>';
  html += '<strong>Subject:</strong> ' + esc_(report.subject || '-') + '</p>';

  html += '<h2>Student and Submission Summary</h2>';
  html += '<table>';
  html += row_('Name', student.name || '-');
  html += row_('ID / Roll', student.id || '-');
  html += row_('Section', student.section || '-');
  html += row_('Mode', report.mode || '-');
  html += row_('Validity', validity);
  html += row_('Score', (report.score || 0) + ' / ' + (report.maxScore || 0) + ' (' + (report.percentage || 0) + '%)');
  html += row_('Started', report.startedAt || '-');
  html += row_('Submitted', report.submittedAt || '-');
  html += row_('Camera Required', report.cameraRequired ? 'Yes' : 'No');
  html += row_('Camera Started', report.cameraStarted ? 'Yes' : 'No');
  html += row_('Teacher Mode Used', report.teacherModeUsed ? 'Yes' : 'No');
  html += row_('Teacher Attempt Before Student Exam', report.teacherAttemptedBeforeStudentExam ? 'Yes' : 'No');
  html += '</table>';

  html += '<h2>Cheating / Proctoring Summary</h2>';
  html += '<p class="' + (flags.length ? 'bad' : 'ok') + '">' + esc_(summary) + '</p>';
  html += '<table><tr><th>Time</th><th>Severity</th><th>Code</th><th>Message</th></tr>';
  if (!flags.length) html += '<tr><td colspan="4">No proctoring flags recorded.</td></tr>';
  flags.forEach(function(f) {
    html += '<tr><td>' + esc_(f.time || '-') + '</td><td>' + esc_(f.severity || '-') + '</td><td>' + esc_(f.code || '-') + '</td><td>' + esc_(f.message || '-') + '</td></tr>';
  });
  html += '</table>';

  html += '<h2>Answer Details</h2>';
  html += '<table><tr><th>Q</th><th>Topic</th><th>Student Answer</th><th>Correct Answer</th><th>Status</th><th>Marks</th></tr>';
  answers.forEach(function(a, i) {
    const marks = a.isCorrect ? a.points : 0;
    html += '<tr><td>' + (i + 1) + '</td><td>' + esc_(a.title || '-') + '</td><td>' + esc_(a.studentAnswer || '(blank)') + '</td><td>' + esc_(a.correctAnswer || '-') + '</td><td>' + (a.isCorrect ? 'Correct' : 'Wrong') + '</td><td>' + marks + ' / ' + esc_(a.points || 0) + '</td></tr>';
  });
  html += '</table>';

  html += '<p class="small">Generated automatically by the Online CT system. Proctoring flags are indicators for review, not automatic proof of cheating.</p>';
  html += '</body></html>';
  return html;
}

function row_(label, value) {
  return '<tr><th>' + esc_(label) + '</th><td>' + esc_(value) + '</td></tr>';
}

function esc_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeFilePart_(value) {
  return String(value || 'unknown').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
