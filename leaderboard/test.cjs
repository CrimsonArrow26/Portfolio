// Runs Code.gs against in-memory stand-ins for the Google services: node leaderboard/test.cjs
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');

function fakeSheet(maxRows) {
  const cells = []; // cells[row][col] = { v, f }
  const at = (r, c) => ((cells[r] = cells[r] || [])[c] = cells[r][c] || { v: '', f: '' });
  const lastRow = () => {
    for (let r = cells.length - 1; r >= 0; r--) if ((cells[r] || []).some(x => x && x.v !== '')) return r + 1;
    return 0;
  };
  const sheet = {
    getLastRow: lastRow,
    getMaxRows: () => maxRows,
    insertRowAfter: () => { maxRows++; },
    getDataRange: () => ({
      getValues: () => Array.from({ length: Math.max(lastRow(), 1) }, (_, r) => [0, 1, 2].map(c => at(r, c).v)),
    }),
    getRange(row, col, rows, cols) {
      if (row + rows - 1 > maxRows) throw new Error('out of bounds');
      const each = (grid, fn) => grid.forEach((line, r) => line.forEach((x, c) => fn(at(row - 1 + r, col - 1 + c), x)));
      return {
        setNumberFormats: grid => each(grid, (cell, f) => { cell.f = f; }),
        getValues: () => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => at(row - 1 + r, col - 1 + c).v)),
        setValues(grid) {
          if (sheet.failWrite) throw new Error('secret internal detail');
          each(grid, (cell, v) => {
            assert.ok(!(typeof v === 'string' && v.startsWith('=')), 'formula written');
            // Sheets turns number-like text into a number unless the cell is plain text.
            cell.v = typeof v === 'string' && cell.f !== '@' && v.trim() !== '' && !isNaN(v) ? Number(v) : v;
          });
        },
      };
    },
    // test helpers
    put: (...rows) => rows.forEach((line, i) => { const r = lastRow(); line.forEach((v, c) => { at(r, c).v = v; }); }),
    cell: at,
    cells,
  };
  return sheet;
}

function load({ maxRows = 1000 } = {}) {
  const state = { sheets: {}, cache: new Map(), held: false, busy: false, events: [], logged: [], now: 1_000_000_000_000 };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [state.now])); }
    static now() { return state.now; }
  }
  const book = {
    getSheetByName: name => state.sheets[name] || null,
    insertSheet: name => {
      assert.ok(state.held, 'tab created without the lock');
      assert.ok(!state.sheets[name], 'duplicate tab');
      return (state.sheets[name] = fakeSheet(maxRows));
    },
  };
  const context = vm.createContext({
    Date: Clock,
    console: { error: e => state.logged.push(e) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => book,
      flush: () => { state.events.push('flush'); if (state.failFlush) throw new Error('flush detail'); },
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: ms => {
          assert.strictEqual(ms, 10000);
          if (state.busy || state.held) return false;
          state.held = true;
          state.events.push('lock');
          return true;
        },
        releaseLock: () => { state.held = false; state.events.push('release'); },
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: k => { const x = state.cache.get(k); return x && x.until > state.now ? x.v : null; },
        put: (k, v, s) => {
          assert.strictEqual(typeof v, 'string');
          state.cache.set(k, { v, until: state.now + s * 1000 });
        },
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: text => ({ text, setMimeType(type) { this.type = type; return this; } }),
    },
  });
  vm.runInContext(source, context);
  const read = out => {
    assert.strictEqual(out.type, 'application/json');
    assert.ok(!state.held, 'lock left held');
    return JSON.parse(out.text);
  };
  const api = {
    state,
    get: () => read(context.doGet({})),
    ask: e => read(context.doGet(e)),
    raw: e => read(context.doPost(e)),
    post: body => api.raw({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }),
    save: (name, score) => { state.now += 5000; return api.post({ name, score }); },
    get sheet() { return state.sheets.Scores; },
  };
  return api;
}

const names = result => result.scores.map(s => s.name);
let passed = 0;
function test(title, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + title);
  } catch (err) {
    process.exitCode = 1;
    console.log('FAIL ' + title + '\n' + err.stack);
  }
}

test('has @OnlyCurrentDoc', () => assert.match(source, /\/\*\*[\s*]*@OnlyCurrentDoc/));

test('GET creates the Scores tab with its header', () => {
  const app = load();
  assert.deepStrictEqual(app.get(), { scores: [] });
  assert.deepStrictEqual(app.sheet.getDataRange().getValues(), [['Name', 'Score', 'Date']]);
});

test('POST works on a new spreadsheet and returns the contract shape', () => {
  const app = load();
  assert.deepStrictEqual(app.save('ANA', 120), { saved: true, scores: [{ name: 'ANA', score: 120 }] });
  assert.deepStrictEqual(app.get(), { scores: [{ name: 'ANA', score: 120 }] });
  assert.strictEqual(app.sheet.cell(1, 0).f, '@');
  assert.strictEqual(app.sheet.getLastRow(), 2);
});

test('cleared tab gets its header back', () => {
  const app = load();
  app.get();
  app.sheet.cells.length = 0;
  app.save('ANA', 1);
  assert.strictEqual(app.sheet.cell(0, 0).v, 'Name');
  assert.deepStrictEqual(names(app.get()), ['ANA']);
});

test('best 10, highest first, ties oldest first', () => {
  const app = load();
  [['a', 5], ['b', 9], ['c', 5], ['d', 7]].forEach(x => app.save(...x));
  assert.deepStrictEqual(names(app.get()), ['b', 'd', 'a', 'c']);
  for (let i = 0; i < 8; i++) app.save('p' + i, 100 + i);
  const scores = app.get().scores;
  assert.strictEqual(scores.length, 10);
  assert.deepStrictEqual(scores.slice(-2), [{ name: 'b', score: 9 }, { name: 'd', score: 7 }]);
});

test('appends only when the score reaches the top 10', () => {
  const app = load();
  for (let i = 0; i < 10; i++) app.save('p' + i, 50);
  const rows = app.sheet.getLastRow();
  for (const score of [1, 50]) {
    const result = app.save('low', score);
    assert.strictEqual(result.saved, false);
    assert.strictEqual(result.scores.length, 10);
  }
  assert.strictEqual(app.sheet.getLastRow(), rows);
  const result = app.save('high', 51);
  assert.strictEqual(result.saved, true);
  assert.strictEqual(result.scores[0].name, 'high');
  assert.ok(!names(result).includes('p9'));
  assert.deepStrictEqual(app.get().scores, result.scores);
});

test('name cleaning: emoji, accents, Hindi, spaces, length', () => {
  const app = load();
  const cases = [
    ['  ANA   MARIA  ', 'ANA MARIA'],
    ['Jose\u0301', 'Jos\u00e9'],
    ['प्रिया', 'प्रिया'],
    ['Zoë 🚀🔥', 'Zoë'],
    ['❤️BO', 'BO'],
    ['a\nb\tc', 'a b c'],
    ['x_y.z-1', 'x_y.z-1'],
    ['<b>"hi"</b>', 'bhib'],
    ['abcdefghijklmnop', 'abcdefghij'],
    ['abcdefghi jk', 'abcdefghi'],
    ['𠮷'.repeat(12), '𠮷'.repeat(10)],
  ];
  cases.forEach(([input, want], i) => {
    assert.strictEqual(app.save(input, 1000 - i).saved ?? true, true);
    assert.strictEqual(app.sheet.cell(app.sheet.getLastRow() - 1, 0).v, want, JSON.stringify(input));
    if (i === 9) app.sheet.cells.length = 1; // keep room in the top 10
  });
});

test('formula-like names are defused, number and date names stay text', () => {
  const app = load();
  ['=SUM(A1)', '+1', '-2+3', '@me', ' - =x', '1E5', '2024-01-02', '007'].forEach((n, i) => app.save(n, 100 - i));
  assert.deepStrictEqual(names(app.get()), ['SUMA1', '1', '23', 'me', 'x', '1E5', '2024-01-02', '007']);
  assert.strictEqual(app.sheet.cell(6, 0).v, '1E5');
});

test('refuses names that end up empty or are not strings', () => {
  const app = load();
  for (const name of ['', '   ', '🚀', '❤️', '=+-@', '\u3164', '\u0301', 5, null, undefined, ['A'], {}]) {
    assert.deepStrictEqual(app.post({ name, score: 5 }), { error: 'Please enter a name.' }, String(name));
  }
});

test('refuses scores that are not integers from 1 to 99999', () => {
  const app = load();
  for (const score of [0, -5, 1.5, '12', 100000, null, undefined, true, [5]]) {
    assert.deepStrictEqual(app.post({ name: 'A', score }), { error: 'That score is not valid.' }, String(score));
  }
  assert.ok(app.post('{"name":"A","score":1e400}').error);
  assert.strictEqual(app.save('A', 1).saved, true);
  assert.strictEqual(app.save('B', 99999).saved, true);
});

test('refuses bad JSON, missing postData and long bodies, always as JSON', () => {
  const app = load();
  for (const body of ['{', 'name=A&score=1', 'null', '5', '"x"', '[]']) assert.ok(app.post(body).error, body);
  for (const e of [undefined, {}, { postData: {} }, { postData: { contents: '' } }]) {
    assert.deepStrictEqual(app.raw(e), { error: 'No score was sent.' });
  }
  const body = JSON.stringify({ name: 'A', score: 5 });
  assert.strictEqual(app.post(body.padEnd(500)).saved, true);
  assert.deepStrictEqual(app.post(body.padEnd(501)), { error: 'That request is too long.' });
});

test('reading survives a hand-edited sheet', () => {
  const app = load();
  app.get();
  app.sheet.put(
    ['late', 40, new Date(2000)],
    ['', '', ''],
    ['text', 'lots', ''],
    ['neg', -1, ''],
    ['half', 2.5, ''],
    ['huge', 1e9, ''],
    ['', 90, ''],
    ['🚀', 90, ''],
    ['typed', 80],
    ['asText', '70', 'not a date'],
    ['early', 40, new Date(1000)],
    [12345, 60, ''],
    ['=HYPERLINK', 30, ''],
  );
  assert.deepStrictEqual(names(app.get()), ['typed', 'asText', '12345', 'early', 'late', 'HYPERLINK']);
  app.sheet.cells.splice(0, 1); // header row deleted
  assert.strictEqual(names(app.get())[0], 'typed');
});

test('appending works when the sheet has no spare rows', () => {
  const app = load({ maxRows: 1 });
  assert.strictEqual(app.save('A', 1).saved, true);
  assert.strictEqual(app.save('B', 2).saved, true);
});

test('flushes before releasing the lock', () => {
  const app = load();
  app.save('A', 1);
  assert.deepStrictEqual(app.state.events, ['lock', 'flush', 'release']);
});

test('busy lock gives a friendly error and writes nothing', () => {
  const app = load();
  app.save('A', 1);
  app.state.busy = true;
  assert.deepStrictEqual(app.post({ name: 'B', score: 2 }), { error: 'The leaderboard is busy. Please try again.' });
  assert.strictEqual(app.sheet.getLastRow(), 2);
  assert.deepStrictEqual(names(app.get()), ['A']); // reading needs no lock
});

test('lock is released after errors and exception text is not leaked', () => {
  const app = load();
  app.save('A', 1);
  app.sheet.failWrite = true;
  const generic = { error: 'Something went wrong. Please try again.' };
  assert.deepStrictEqual(app.post({ name: 'B', score: 2 }), generic);
  assert.strictEqual(app.state.held, false);
  app.sheet.failWrite = false;
  app.state.failFlush = true;
  assert.deepStrictEqual(app.post({ name: 'B', score: 2 }), generic);
  assert.strictEqual(app.state.held, false);
  assert.strictEqual(app.state.logged.length, 2);
});

test('at most 20 saves in any minute', () => {
  const app = load();
  const send = score => app.post({ name: 'A', score });
  for (let i = 1; i <= 20; i++) {
    app.state.now += 1000;
    assert.strictEqual(send(i).saved, true);
  }
  assert.deepStrictEqual(send(100), { error: 'Too many scores right now. Try again in a minute.' });
  assert.strictEqual(app.sheet.getLastRow(), 21);
  assert.strictEqual(send(1).saved, false); // a score that would not be saved is not refused
  assert.strictEqual(app.get().scores.length, 10);
  app.state.now += 40_999; // just under a minute after the first save
  assert.ok(send(100).error);
  app.state.now += 1;
  assert.strictEqual(send(100).saved, true);
  assert.ok(send(101).error);
});

test('the throttle keeps only times', () => {
  const app = load();
  app.save('SECRET', 5);
  assert.match(app.state.cache.get('saves').v, /^\[\d+\]$/);
});

test('visitors are counted in their own tab', () => {
  const app = load();
  const views = () => app.ask({ parameter: { views: '1' } });
  assert.deepStrictEqual(views(), { views: 0 });
  assert.deepStrictEqual(app.post({ view: true }), { views: 1 });
  assert.deepStrictEqual(app.post({ view: true }), { views: 2 });
  assert.deepStrictEqual(views(), { views: 2 });
  app.state.sheets.Views.cell(0, 1).v = 500; // the owner changes the number
  assert.deepStrictEqual(app.post({ view: true }), { views: 501 });
  app.state.sheets.Views.cell(0, 1).v = 'oops';
  assert.deepStrictEqual(views(), { views: 0 });
  assert.ok(!app.sheet); // scores are untouched
});

test('a flood of visits is not counted', () => {
  const app = load();
  for (let i = 0; i < 70; i++) app.post({ view: true });
  assert.deepStrictEqual(app.post({ view: true }), { views: 60 });
  app.state.now += 61_000;
  assert.deepStrictEqual(app.post({ view: true }), { views: 61 });
});

console.log(`\n${passed} passed${process.exitCode ? ', with failures' : ''}`);
