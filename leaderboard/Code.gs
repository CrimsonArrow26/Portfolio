// Shared top 10, visitor count, contact messages and endorsements.
// Deploy: 1) New Google Sheet > Extensions > Apps Script, paste this, Save.
// 2) Deploy > New deployment > Select type: Web app. Execute as: Me. Who has access: Anyone.
// 3) Deploy, allow access, copy the Web app URL ending in /exec.
//
// Updating an existing deployment (keeps the same address), in this order:
// 1) Paste this over the old code and Save.
// 2) In the toolbar pick the function sendTestEmail and press Run. Google asks for the new
//    permission to send email: allow it, then check that the test email arrived.
// 3) Only then: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
// A "New deployment" would give a different address.
//
// Messages arrive in the 'Messages' tab and by email. Endorsements arrive in the 'Endorsements'
// tab and by email. One is shown on the page only after you type yes in its Show cell (or make
// that cell a checkbox and tick it). Clear the cell to hide it again.

/**
 * @OnlyCurrentDoc
 */

var SHEET_NAME = 'Scores';
var TOP = 10;
var MAX_SCORE = 99999;
var MAX_BODY = 500;
var MAX_NAME = 10;
var SAVES_PER_MINUTE = 20;
var VIEWS_NAME = 'Views';
var VIEWS_PER_MINUTE = 60;
var BUSY = 'The leaderboard is busy. Please try again.';
var MAX_MESSAGE_BODY = 6000;
var MESSAGES_PER_MINUTE = 5;
var MESSAGES_PER_DAY = 60;
var MESSAGES_NAME = 'Messages';
var ENDORSEMENTS_NAME = 'Endorsements';
var ENDORSEMENTS_SHOWN = 12;
var NOT_SENT_BUSY = 'Busy right now. Please try again.';

function doGet(e) {
  return reply(function () {
    // forms: true tells the page that this version can take messages.
    if (e && e.parameter && e.parameter.views) return { views: readViews(), forms: true };
    if (e && e.parameter && e.parameter.endorsements) return { endorsements: readEndorsements() };
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    // Lock only when the tab has to be made, so two visitors cannot both create it.
    if (!sheet || sheet.getLastRow() === 0) sheet = withLock(getSheet);
    return { scores: publicList(readTop(sheet)) };
  });
}

function doPost(e) {
  var notice = null; // the email to send once the message is saved and the lock is free
  var response = reply(function () {
    if (e && e.postData && e.postData.contents === '{"view":true}') return withLock(addView);
    var message = readMessage(e);
    if (message) {
      if (message.website) return { sent: true }; // only a bot fills the hidden field
      var checked = checkMessage(message);
      withLock(function () { saveMessage(checked); }, NOT_SENT_BUSY);
      notice = checked;
      return { sent: true };
    }
    var entry = parseEntry(e);
    return withLock(function () {
      var sheet = getSheet();
      var top = readTop(sheet);
      // A tie with 10th place does not get in, because older scores rank first.
      if (top.length === TOP && entry.score <= top[TOP - 1].score) {
        return { saved: false, scores: publicList(top) };
      }
      var recent = recentSaves();
      if (recent.length >= SAVES_PER_MINUTE) refuse('Too many scores right now. Try again in a minute.');
      var now = new Date();
      append(sheet, entry, now);
      recent.push(now.getTime());
      CacheService.getScriptCache().put('saves', JSON.stringify(recent), 60);
      top.push({ name: entry.name, score: entry.score, time: now.getTime(), row: Infinity });
      return { saved: true, scores: publicList(top.sort(byRank).slice(0, TOP)) };
    });
  });
  if (notice) notify(notice);
  return response;
}

// Visitors: one number in its own tab, which you may edit. Nothing about the visitor is kept.
function readViews() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VIEWS_NAME);
  var count = sheet ? Number(sheet.getRange(1, 2, 1, 1).getValues()[0][0]) : 0;
  return count > 0 ? Math.floor(count) : 0;
}

function addView() {
  var cache = CacheService.getScriptCache();
  var recent = Number(cache.get('views')) || 0;
  if (recent >= VIEWS_PER_MINUTE) return { views: readViews(), forms: true }; // a flood is not counted
  cache.put('views', String(recent + 1), 60);
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var count = readViews() + 1;
  var sheet = book.getSheetByName(VIEWS_NAME) || book.insertSheet(VIEWS_NAME);
  sheet.getRange(1, 1, 1, 2).setValues([['Visitors', count]]);
  return { views: count, forms: true };
}

// The message in a request, or null when the request is something else, such as a score.
function readMessage(e) {
  var body = e && e.postData && e.postData.contents;
  if (typeof body !== 'string' || body.length > MAX_MESSAGE_BODY) return null;
  var data;
  try {
    data = JSON.parse(body);
  } catch (err) {
    return null;
  }
  var message = data && data.message;
  return message && typeof message === 'object' ? message : null;
}

function checkMessage(data) {
  var kind = data.kind;
  if (kind !== 'message' && kind !== 'endorsement') refuse('Please choose a message or an endorsement.');
  var endorsing = kind === 'endorsement';
  var name = oneLine(data.name);
  if (!name) refuse('Please add your name.');
  if (length(name) > 60) refuse('Please keep your name to 60 characters or fewer.');
  var email = oneLine(data.email);
  if ((email || !endorsing) && !isEmail(email)) refuse('Please enter an email address like name@example.com.');
  var role = endorsing ? oneLine(data.role) : '';
  if (endorsing && !role) refuse('Please say how you know me.');
  if (length(role) > 80) refuse('Please keep how you know me to 80 characters or fewer.');
  var text = manyLines(data.text);
  if (length(text) < 10) refuse('Please write at least 10 characters.');
  if (length(text) > 2000) refuse('Please keep it to 2000 characters or fewer.');
  return { kind: kind, name: name, email: email, role: role, text: text };
}

function length(value) {
  return Array.from(value).length;
}

function isEmail(value) {
  return value.length <= 120 && /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:".]+$/.test(value);
}

// Text with control characters and direction overrides removed; line breaks stay.
function manyLines(raw) {
  if (typeof raw !== 'string') return '';
  return raw.normalize('NFC')
    .replace(/\r\n?|\u2028|\u2029/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function oneLine(raw) {
  return manyLines(raw).replace(/\s+/g, ' ');
}

// Saves one checked message, unless there have been too many lately. Only times are kept for that.
function saveMessage(m) {
  var store = PropertiesService.getScriptProperties();
  var now = new Date();
  var times = JSON.parse(store.getProperty('messageTimes') || '[]')
    .filter(function (t) { return t > now.getTime() - 86400000; });
  if (times.filter(function (t) { return t > now.getTime() - 60000; }).length >= MESSAGES_PER_MINUTE) {
    refuse('Too many messages right now. Try again in a minute.');
  }
  if (times.length >= MESSAGES_PER_DAY) refuse('No more messages can be taken today. Please send an email instead.');
  if (m.kind === 'endorsement') {
    addRow(ENDORSEMENTS_NAME, ['Date', 'Name', 'Role', 'Endorsement', 'Email', 'Show'], [now, m.name, m.role, m.text, m.email]);
  } else {
    addRow(MESSAGES_NAME, ['Date', 'Name', 'Email', 'Message'], [now, m.name, m.email, m.text]);
  }
  times.push(now.getTime());
  store.setProperty('messageTimes', JSON.stringify(times));
}

// The first value is the date, the rest are words from a stranger.
function addRow(tab, header, values) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(tab) || book.insertSheet(tab);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, header.length).setValues([header]);
  var row = sheet.getLastRow() + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
  var range = sheet.getRange(row, 1, 1, values.length);
  // Set the format first: '@' is plain text.
  range.setNumberFormats([values.map(function (v, i) { return i ? '@' : 'yyyy-mm-dd hh:mm:ss'; })]);
  // A leading apostrophe also marks a cell as text, so nothing is ever read as a formula.
  range.setValues([values.map(function (v, i) { return i && /^[=+\-@']/.test(v) ? "'" + v : v; })]);
}

// Approved endorsements, newest first. Name, role and words only: never an email address.
function readEndorsements() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENDORSEMENTS_NAME);
  if (!sheet) return [];
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var show = rows[i][5];
    if (show !== true && !/^\s*(yes|true)\s*$/i.test(String(show))) continue;
    var words = [rows[i][1], rows[i][2], rows[i][3]].map(function (v) {
      return manyLines(String(v)).replace(/^'(?=[=+\-@'])/, '');
    });
    if (!words[0] || !words[2]) continue;
    var date = rows[i][0];
    var time = (date && date.getTime ? date.getTime() : Date.parse(date)) || 0;
    list.push({ name: words[0], role: words[1], text: words[2], time: time, row: i });
  }
  list.sort(function (a, b) { return b.time - a.time || b.row - a.row; });
  return list.slice(0, ENDORSEMENTS_SHOWN).map(function (item) {
    return { name: item.name, role: item.role, text: item.text };
  });
}

// Tells you about a new message. It is already saved, so a mail problem is only logged.
function notify(m) {
  try {
    var mail = {
      to: Session.getEffectiveUser().getEmail(),
      subject: 'Portfolio ' + m.kind + ' from ' + m.name,
      body: 'Name: ' + m.name + '\nEmail: ' + (m.email || 'not given') +
        (m.role ? '\nRole: ' + m.role : '') + '\n\n' + m.text +
        (m.kind === 'endorsement' ? '\n\nTo show it on the page, type yes in its Show cell in the Endorsements tab.' : ''),
    };
    if (m.email) mail.replyTo = m.email;
    MailApp.sendEmail(mail);
  } catch (err) {
    console.error(err);
  }
}

// Run this once from the editor: it asks for the permission to send email and sends you a test.
function sendTestEmail() {
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: 'Portfolio test email',
    body: 'Email notices for your portfolio messages work.',
  });
}

// Every answer is JSON. Unexpected errors are logged for the owner, never sent out.
function reply(work) {
  var result;
  try {
    result = work();
  } catch (err) {
    if (!err || !err.refusal) console.error(err);
    result = { error: (err && err.refusal) || 'Something went wrong. Please try again.' };
  }
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function refuse(message) {
  throw { refusal: message };
}

function withLock(work, busy) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) refuse(busy || BUSY);
  try {
    try {
      return work();
    } finally {
      SpreadsheetApp.flush(); // write everything before the next request gets in
    }
  } finally {
    lock.releaseLock();
  }
}

function parseEntry(e) {
  var body = e && e.postData && e.postData.contents;
  if (typeof body !== 'string' || !body) refuse('No score was sent.');
  if (body.length > MAX_BODY) refuse('That request is too long.');
  var data;
  try {
    data = JSON.parse(body);
  } catch (err) {
    refuse('That request could not be read.');
  }
  if (!data || typeof data !== 'object') refuse('That request could not be read.');
  if (typeof data.name !== 'string') refuse('Please enter a name.');
  var name = cleanName(data.name);
  if (!name) refuse('Please enter a name.');
  if (!isScore(data.score)) refuse('That score is not valid.');
  return { name: name, score: data.score };
}

function isScore(n) {
  return Number.isInteger(n) && n >= 1 && n <= MAX_SCORE;
}

function cleanName(raw) {
  var name = raw.normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, '')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '') // invisible leftovers, e.g. from emoji
    .replace(/ +/g, ' ')
    // No leading formula characters, and no accent marks with nothing to sit on.
    .replace(/^[ =+\-@\p{M}]+/u, '');
  return Array.from(name).slice(0, MAX_NAME).join('').trim(); // counts emoji-sized characters once
}

// Makes the tab and header if they are missing.
function getSheet() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, 3).setValues([['Name', 'Score', 'Date']]);
  return sheet;
}

// Best 10 from whatever is in the tab. The header and any bad rows are skipped.
function readTop(sheet) {
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var rawName = rows[i][0];
    var rawScore = rows[i][1];
    var score = typeof rawScore === 'string' && /^\s*\d+\s*$/.test(rawScore) ? Number(rawScore) : rawScore;
    if (!isScore(score)) continue;
    if (typeof rawName !== 'string' && typeof rawName !== 'number') continue;
    var name = cleanName(String(rawName));
    if (!name) continue;
    // A row typed by hand with no date counts as the oldest.
    var date = rows[i][2];
    var time = (date && date.getTime ? date.getTime() : Date.parse(date)) || 0;
    list.push({ name: name, score: score, time: time, row: i });
  }
  return list.sort(byRank).slice(0, TOP);
}

// Highest first, then oldest, so sorting the sheet by hand changes nothing.
function byRank(a, b) {
  return b.score - a.score || a.time - b.time || a.row - b.row;
}

function publicList(list) {
  return list.map(function (item) {
    return { name: item.name, score: item.score };
  });
}

// Times of the saves in the last minute. Only times are kept, nothing about the player.
function recentSaves() {
  var stored = CacheService.getScriptCache().get('saves');
  var cutoff = Date.now() - 60000;
  return (stored ? JSON.parse(stored) : []).filter(function (t) { return t > cutoff; });
}

function append(sheet, entry, date) {
  var row = sheet.getLastRow() + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
  var range = sheet.getRange(row, 1, 1, 3);
  // Set the format first: '@' is plain text, so 1E5 or a date stays a name.
  range.setNumberFormats([['@', '0', 'yyyy-mm-dd hh:mm:ss']]);
  range.setValues([[entry.name, entry.score, date]]);
}
