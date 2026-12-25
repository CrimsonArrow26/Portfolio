// Shared top 10 and visitor count. Deploy: 1) New Google Sheet > Extensions > Apps Script, paste this, Save.
// 2) Deploy > New deployment > Select type: Web app. Execute as: Me. Who has access: Anyone.
// 3) Deploy, allow access, copy the Web app URL ending in /exec.
// After editing this code: Deploy > Manage deployments > Edit > Version: New version > Deploy.
// That keeps the same address. A "New deployment" would give a different one.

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

function doGet(e) {
  return reply(function () {
    if (e && e.parameter && e.parameter.views) return { views: readViews() };
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    // Lock only when the tab has to be made, so two visitors cannot both create it.
    if (!sheet || sheet.getLastRow() === 0) sheet = withLock(getSheet);
    return { scores: publicList(readTop(sheet)) };
  });
}

function doPost(e) {
  return reply(function () {
    if (e && e.postData && e.postData.contents === '{"view":true}') return withLock(addView);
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
  if (recent >= VIEWS_PER_MINUTE) return { views: readViews() }; // a flood is not counted
  cache.put('views', String(recent + 1), 60);
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var count = readViews() + 1;
  var sheet = book.getSheetByName(VIEWS_NAME) || book.insertSheet(VIEWS_NAME);
  sheet.getRange(1, 1, 1, 2).setValues([['Visitors', count]]);
  return { views: count };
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

function withLock(work) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) refuse(BUSY);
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
