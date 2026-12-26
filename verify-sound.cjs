// Checks the sound effects: off until asked for, played with the impacts and flights, and never loud.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {chromium} = require('playwright-core')
const site = 'http://portfolio.test/'
const html = readFileSync(resolve(__dirname, 'py-splash-v5.html'), 'utf8')
const recordings = readFileSync(resolve(__dirname, 'public/sfx/sfx.mp3'))
const code = require('esbuild').buildSync({entryPoints: [resolve(__dirname, 'sound.js')], bundle: true, write: false, format: 'iife', globalName: 'Sounds'}).outputFiles[0].text

// Counts every audio context and names every recording that starts, by its place in the file.
const listen = cuts => {
  window.audio = {made: 0, heard: [], state: () => audio.last?.state}
  const Real = window.AudioContext
  window.AudioContext = class extends Real { constructor(...args) { super(...args); audio.made++; audio.last = this } }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function(when, from, length) {
    const zero = this.loop ? 0 : audio.zero ??= this.buffer.getChannelData(0).findIndex(v => Math.abs(v) > .05) / this.buffer.sampleRate
    audio.heard.push(this.loop ? 'pour' : Object.keys(cuts).find(kind => cuts[kind].some(([at]) => Math.abs(from - zero - at) < .02)) || 'unknown')
    return start.call(this, when, from, length)
  }
}
let cuts

async function open(browser, options, setup = listen, file = recordings) {
  const context = await browser.newContext(options), page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.errors = []
  page.fetched = 0
  page.on('pageerror', error => page.errors.push(error.message))
  await page.addInitScript(setup, cuts)
  // Nothing outside this page is reached: the visitor count and scores live in the owner's real Sheet.
  await context.route('**/*', route => {
    const url = route.request().url()
    if (url === site) return route.fulfill({contentType: 'text/html', body: html})
    if (url.endsWith('.mp3')) {
      page.fetched++
      return file ? route.fulfill({contentType: 'audio/mpeg', body: file}) : route.fulfill({status: 404})
    }
    return url.includes('views=1') ? route.fulfill({headers: {'access-control-allow-origin': '*'}, json: {views: 1234}}) : route.abort()
  })
  await page.goto(site)
  return page
}
const ready = page => page.waitForFunction(() => document.body.classList.contains('ready'))
const heard = page => page.evaluate(() => {
  const count = (...kinds) => audio.heard.filter(kind => kinds.includes(kind)).length
  // A slam always brings a thud with it, so slams are not counted among the impacts.
  return {made: audio.made, impacts: count('tap', 'thud'), slams: count('slam'), pours: count('pour'), bricks: count('piece'),
    opens: count('open'), shuts: count('shut'), unknown: count('unknown'), state: audio.state()}
})
const impact = (page, more) => page.waitForFunction(n => audio.heard.filter(kind => kind === 'tap' || kind === 'thud').length > n, more)
const silent = {made: 0, impacts: 0, slams: 0, pours: 0, bricks: 0, opens: 0, shuts: 0, unknown: 0, state: undefined}
const jump = (page, id) => page.evaluate(name => scrollTo({top: document.getElementById(name).offsetTop, behavior: 'instant'}), id)
// Two short steps, so the cubes fly instead of appearing in place.
const fly = async (page, id) => {
  await page.evaluate(async name => {
    const goal = document.getElementById(name).offsetTop, from = goal - innerHeight * .8
    scrollTo({top: from, behavior: 'instant'})
    for (let n = 1; n <= 20; n++) {
      await new Promise(requestAnimationFrame)
      scrollTo({top: from + (goal - from) * n / 20, behavior: 'instant'})
    }
  }, id)
}

// Motion off and on again leaves the sound as it was, without another press of the sound button.
async function motion(browser, reducedMotion) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}, reducedMotion})
  await page.keyboard.press('Escape')
  await ready(page)
  await page.click('#sound')
  await impact(page, 0)
  const sounds = async step => {
    // Nothing but the page's own scrolling: no click helps the sound along.
    await jump(page, 'home')
    await page.waitForTimeout(700)
    let now = await heard(page)
    await fly(page, 'recognition')
    await page.waitForFunction(() => Journey.state().to === 'trophy' && Journey.state().mix === 1)
    await page.waitForTimeout(100)
    let next = await heard(page)
    assert(next.pours > now.pours && next.bricks > now.bricks && next.impacts > now.impacts, `no flight or strike ${step}: ${JSON.stringify(next)}`)
    await jump(page, 'home')
    await page.waitForTimeout(700)
    now = await heard(page)
    await jump(page, 'archive')
    await page.waitForFunction(n => audio.heard.filter(kind => kind === 'open').length > n, now.opens)
    await page.waitForTimeout(500)
    now = await heard(page)
    await page.mouse.click(8, 400)
    next = await heard(page)
    assert.equal(next.impacts, now.impacts + 1, 'no click ' + step)
    assert.deepEqual([next.made, next.state, next.unknown, await page.getAttribute('#sound', 'aria-pressed'), page.fetched], [1, 'running', 0, 'true', 1], step)
  }
  let on = reducedMotion === 'no-preference'
  const press = async () => {
    await page.click('#motion')
    on = !on
    assert.equal(await page.getAttribute('#motion', 'aria-pressed'), String(on))
  }
  if (!on) await press()
  await sounds('with motion on')
  for (const times of [2, 4]) {
    for (let n = 0; n < times; n++) await press()
    await sounds(`after ${times} presses`)
  }
  // Off: quiet, but still ready.
  await press()
  await page.waitForTimeout(500)
  const quiet = await heard(page)
  await fly(page, 'leadership')
  await page.mouse.click(8, 400)
  await page.waitForTimeout(500)
  assert.deepEqual(await heard(page), quiet, 'sounds with motion off')
  assert.equal(quiet.state, 'running')
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed motion off and on, device', reducedMotion)
}

async function behaviour(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}})
  const button = page.locator('#sound')
  assert.equal(await button.isVisible(), false, 'the button shows during the splash')
  await page.keyboard.press('Escape')
  await ready(page)
  assert.equal(await page.getByRole('button', {name: 'Sound effects', exact: true, pressed: false}).count(), 1)

  // Off to begin with: clicks and flights make no audio context and download nothing.
  await page.mouse.click(8, 400)
  await fly(page, 'experience')
  await page.waitForFunction(() => Journey.state().to === 'stairs' && Journey.state().mix === 1)
  assert.deepEqual([await heard(page), page.fetched], [silent, 0])

  // On, from the keyboard: one short sound says so.
  await button.focus()
  await page.keyboard.press('Enter')
  await impact(page, 0)
  let now = await heard(page)
  assert.deepEqual([now.made, now.state, await button.getAttribute('aria-pressed'), await button.getAttribute('title')], [1, 'running', 'true', 'Turn off sound effects'])
  await page.waitForTimeout(400)

  // A click strikes once.
  await page.mouse.click(8, 400)
  assert.equal((await heard(page)).impacts, 2)
  await page.waitForTimeout(300)

  // A flight rattles, then the shape lands with one impact, and then it is quiet.
  now = await heard(page)
  const landed = (await page.evaluate(() => Journey.state())).impacts
  await fly(page, 'recognition')
  await page.waitForFunction(() => Journey.state().to === 'trophy' && Journey.state().mix > .4)
  assert.equal((await heard(page)).pours, now.pours + 1, 'the bricks do not pour while the cubes fly')
  await page.waitForFunction(() => Journey.state().to === 'trophy' && Journey.state().mix === 1)
  await page.waitForTimeout(100)
  const after = await heard(page), strikes = (await page.evaluate(() => Journey.state())).impacts - landed
  assert(strikes >= 1 && after.impacts - now.impacts >= 1 && after.impacts - now.impacts <= strikes, `${after.impacts - now.impacts} impacts heard, ${strikes} drawn`)
  assert(after.bricks > now.bricks && after.bricks - now.bricks < 40, `${after.bricks - now.bricks} bricks settled`)
  await page.waitForTimeout(500)
  assert.deepEqual(await heard(page), after, 'the page still makes sound at rest')

  // The parcel landing in the archive strikes too.
  await jump(page, 'home')
  await page.waitForTimeout(700)
  await jump(page, 'archive')
  await impact(page, after.impacts)

  // Drawers: the first opens, the next one opens while it shuts, and racing past them does not pile up.
  const drawer = n => page.evaluate(k => {
    const s = document.querySelector('#archive')
    scrollTo({top: s.offsetTop + (s.offsetHeight - innerHeight) * (k + .5) / 10, behavior: 'instant'})
  }, n)
  await page.waitForFunction(() => audio.heard.includes('open'))
  await page.waitForTimeout(1200)
  let {opens, shuts} = await heard(page)
  for (const n of [3, 2]) {   // down the list and back up
    await drawer(n)
    await page.waitForTimeout(1200)
    const moved = await heard(page)
    assert.deepEqual([moved.opens, moved.shuts], [++opens, ++shuts], 'one drawer should open and one shut')
  }
  for (let n = 0; n < 10; n++) { await drawer(n); await page.waitForTimeout(60) }
  const raced = await heard(page)
  assert(raced.opens > opens && raced.opens - opens <= 6 && raced.shuts - shuts <= 6, `${raced.opens - opens} drawers opened at once`)

  // Many clicks at once stay within the limit.
  await page.waitForTimeout(500)
  now = await heard(page)
  await page.evaluate(() => { for (let n = 0; n < 40; n++) document.body.dispatchEvent(new MouseEvent('click', {bubbles: true, detail: 1, clientX: 9, clientY: 400})) })
  assert((await heard(page)).impacts - now.impacts <= 2, 'clicks pile up')

  // A hidden tab goes quiet and comes back.
  const hide = hidden => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => value})
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await hide(true)
  await page.waitForFunction(() => audio.state() === 'suspended')
  await hide(false)
  await page.waitForFunction(() => audio.state() === 'running')

  // The choice is kept. After a refresh the browser holds sound back, so nothing is heard, downloaded or
  // saved up before the first click, and the button does not claim otherwise.
  const pressed = () => button.getAttribute('aria-pressed'), saved = () => page.evaluate(() => localStorage.getItem('py-sound'))
  const held = {...silent, made: 1, state: 'suspended'}
  await page.reload()
  await ready(page)
  assert.deepEqual([await pressed(), await saved()], ['false', 'on'])
  await fly(page, 'leadership')
  await page.waitForFunction(() => Journey.state().to === 'flag' && Journey.state().mix === 1)
  assert.deepEqual([await heard(page), page.fetched], [held, 1])
  await page.mouse.click(8, 400)
  await page.waitForFunction(() => audio.state() === 'running')
  await page.waitForTimeout(300)
  assert.equal(await pressed(), 'true')
  now = await heard(page)
  assert(now.made === 1 && now.impacts <= 1 && page.fetched === 2 && !now.unknown, `sounds were saved up: ${JSON.stringify(now)}`)

  // If that first click, tap or key is on the button itself, one press is enough to hear sound, and the next mutes it.
  for (const press of [() => button.click(), async () => { await button.focus(); await page.keyboard.press('Enter') }]) {
    await page.reload()
    await ready(page)
    assert.deepEqual([await pressed(), await heard(page)], ['false', held])
    await press()
    await impact(page, 0)
    assert.deepEqual([await pressed(), await saved(), (await heard(page)).state], ['true', 'on', 'running'])
    await press()
    await page.waitForFunction(() => audio.state() === 'suspended')
    assert.deepEqual([await pressed(), await saved()], ['false', 'off'])
    await press()
    await page.waitForFunction(() => audio.state() === 'running')
    assert.deepEqual([await pressed(), await saved()], ['true', 'on'])
  }

  // The splash landing, on a replay.
  await jump(page, 'home')
  await page.locator('#replay').click()
  await page.waitForTimeout(300)
  now = await heard(page)
  await page.waitForFunction(() => document.body.classList.contains('hit'))
  await page.waitForTimeout(300)
  assert.equal((await heard(page)).slams - now.slams, 1, 'the splash landing should strike once')
  await ready(page)

  // Off is silent at once, rests the audio and is kept as well.
  await page.waitForTimeout(400)
  now = await heard(page)
  await button.click()
  await page.mouse.click(8, 400)
  await fly(page, 'experience')
  await page.waitForFunction(() => Journey.state().mix > .5 && audio.state() === 'suspended')
  assert.deepEqual(await heard(page), {...now, state: 'suspended'})
  await page.reload()
  await ready(page)
  assert.equal(await button.getAttribute('aria-pressed'), 'false')
  await page.mouse.click(8, 400)
  assert.equal((await heard(page)).made, 0)
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed behaviour')
}

// Where the browser allows sound without a click, a remembered On is heard from the start.
async function allowed() {
  const browser = await chromium.launch({channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required']})
  try {
    const page = await open(browser, {viewport: {width: 1280, height: 810}})
    await page.evaluate(() => localStorage.setItem('py-sound', 'on'))
    await page.reload()
    await page.waitForFunction(() => audio.heard.includes('slam'))
    await ready(page)
    assert.deepEqual([await page.getAttribute('#sound', 'aria-pressed'), await page.evaluate(() => audio.state())], ['true', 'running'])
    await page.click('#sound')
    assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
    assert.deepEqual(page.errors, [])
    console.log('Passed sound without a click')
  } finally {
    await browser.close()
  }
}

// A calm page draws no impacts and no flights, so it makes no sound for them.
async function calm(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}, reducedMotion: 'reduce'})
  await ready(page)
  await page.locator('#sound').click()
  await impact(page, 0)
  const before = await heard(page)
  await page.mouse.click(8, 400)
  for (const id of ['work', 'archive', 'experience']) { await fly(page, id); await page.waitForTimeout(300) }
  assert.deepEqual(await heard(page), before)
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed calm page')
}

// Without Web Audio there is no button and no error.
async function missing(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}}, () => { delete window.AudioContext; delete window.webkitAudioContext })
  await page.keyboard.press('Escape')
  await ready(page)
  assert.equal(await page.locator('#sound').isVisible(), false)
  await page.mouse.click(8, 400)
  await fly(page, 'experience')
  await page.waitForFunction(() => Journey.state().to === 'stairs' && Journey.state().mix === 1)
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed without Web Audio')
}

// If the recordings cannot be fetched, the page stays silent and works as before.
async function lost(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}}, listen, null)
  await page.keyboard.press('Escape')
  await ready(page)
  await page.locator('#sound').click()
  await page.waitForTimeout(500)
  await page.mouse.click(8, 400)
  await fly(page, 'experience')
  await page.waitForFunction(() => Journey.state().to === 'stairs' && Journey.state().mix === 1)
  assert.deepEqual([await heard(page), page.fetched], [{...silent, made: 1, state: 'running'}, 1])
  await page.locator('#sound').click()
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed without the recordings')
}

// At the top and the bottom of the page, neither corner button covers any text, link, button or the visitor count.
async function place(browser, width) {
  const page = await open(browser, {viewport: {width, height: width === 375 ? 667 : 810}})
  await page.keyboard.press('Escape')
  await ready(page)
  await page.locator('.seen').waitFor({state: 'visible'})
  await page.waitForTimeout(600)
  for (const end of ['top', 'bottom']) for (const corner of ['#sound', '#motion']) {
    await page.evaluate(low => scrollTo({top: low ? document.documentElement.scrollHeight : 0, behavior: 'instant'}), end === 'bottom')
    await page.waitForTimeout(500)
    const covered = await page.evaluate(corner => {
      const button = document.querySelector(corner), {left, top, right, bottom} = button.getBoundingClientRect()
      const crosses = r => r.width > 1 && r.height > 1 && r.right > left && r.left < right + 3 && r.bottom > top && r.top < bottom + 3
      const found = [...document.querySelectorAll('a, button, input, canvas.rex, .seen')].filter(el => el !== button && el.checkVisibility() && crosses(el.getBoundingClientRect())).map(el => el.className || el.textContent)
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (texts.nextNode()) {
        const node = texts.currentNode, range = document.createRange()
        if (!node.textContent.trim() || !node.parentElement.checkVisibility({visibilityProperty: true}) || node.parentElement.closest('.sr')) continue
        range.selectNodeContents(node)
        if ([...range.getClientRects()].some(crosses)) found.push(node.textContent.trim().slice(0, 40))
      }
      return {found, inside: left >= 0 && bottom + 3 <= innerHeight && right + 3 <= document.documentElement.clientWidth, size: [right - left, bottom - top]}
    }, corner)
    assert.deepEqual(covered, {found: [], inside: true, size: [44, 44]}, `${corner} at ${width}px, ${end} of the page`)
  }
  // On a phone all three step aside on the way down the page and come back on the way up.
  const seen = () => page.evaluate(() => ['#sound', '#motion', '.seen'].map(id => getComputedStyle(document.querySelector(id)).visibility === 'visible'))
  for (const [way, there] of [[-900, true], [300, width > 767], [-100, true]]) {
    await page.evaluate(by => scrollBy({top: by, behavior: 'instant'}), way)
    await page.waitForTimeout(350)
    assert.deepEqual(await seen(), [there, there, there], `${width}px, after scrolling ${way}`)
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
  assert.deepEqual(page.errors, [])
  await page.context().close()
  console.log('Passed place', width)
}

// The real effects, rendered without speakers and measured.
async function levels(browser) {
  const page = await browser.newPage()
  await page.addScriptTag({content: code})
  cuts = await page.evaluate(() => Sounds.CUTS)
  const results = await page.evaluate(async base64 => {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
    const flight = (kit, from, ms) => {
      for (let t = 0; t < ms; t += 16) kit.cubes(Math.min(1, t / ms / .45, (1 - t / ms) / .45), 16, from + t / 1000)
    }
    const plays = {
      opens: [1, kit => kit.drawer(true, .05)],
      shuts: [1, kit => kit.drawer(false, .05)],
      click: [1, kit => kit.impact(.25, .05)],
      shape: [1, kit => kit.impact(.7, .05)],
      splash: [1, kit => kit.impact(1, .05)],
      flight: [2.5, kit => flight(kit, .05, 1850)],
      worst: [4.5, kit => {
        flight(kit, .05, 1850)
        flight(kit, 1.9, 1850)
        for (let n = 0; n < 70; n++) {
          kit.impact([.25, .7, 1, .8][n % 4], .05 + n * .05)
          kit.drawer(true, .05 + n * .05)
          kit.drawer(false, .05 + n * .05)
        }
      }],
    }
    const out = {}
    for (const [name, [seconds, play]] of Object.entries(plays)) {
      const rate = 48000, ctx = new OfflineAudioContext(1, seconds * rate, rate)
      play(Sounds.studio(ctx, await ctx.decodeAudioData(bytes.slice().buffer)))
      const data = (await ctx.startRendering()).getChannelData(0)
      const first = data.findIndex(v => Math.abs(v) > .001), last = data.findLastIndex(v => Math.abs(v) > .001)
      const most = (from, to) => data.subarray(Math.max(0, from), to).reduce((top, v) => Math.max(top, Math.abs(v)), 0)
      out[name] = {peak: 20 * Math.log10(most(0)), ms: (last - first) / rate * 1000,
        // A click is a jump: compare the first and last tenth of a millisecond with the loudest moment.
        edge: Math.max(most(first - 5, first + 5), most(last - 5)) / most(0), end: Math.abs(data.at(-1))}
    }
    return out
  }, recordings.toString('base64'))
  for (const [name, {peak, ms, edge, end}] of Object.entries(results)) {
    const [short, long] = {click: [30, 260], shape: [40, 420], splash: [250, 700], flight: [1200, 2100], worst: [3000, 4500], opens: [400, 850], shuts: [400, 850]}[name]
    assert(peak < -6 && peak > -30, `${name} peaks at ${peak.toFixed(1)} dBFS`)
    assert(ms > short && ms < long, `${name} lasts ${ms.toFixed(0)} ms`)
    assert(edge < .15 && end < .0001, `${name} starts or ends with a jump: ${edge.toFixed(3)}, ${end}`)
    console.log('Passed level', name, peak.toFixed(1) + ' dBFS', ms.toFixed(0) + ' ms')
  }
  assert(results.click.peak < results.shape.peak && results.shape.peak <= results.splash.peak + 1.5, 'a bigger impact should be louder')
  await page.close()
}

async function run() {
  const browser = await chromium.launch({channel: 'chrome'})
  try {
    await levels(browser)
    await behaviour(browser)
    await allowed()
    await Promise.all(['no-preference', 'reduce'].map(device => motion(browser, device)))
    await Promise.all([calm(browser), missing(browser), lost(browser)])
    for (const width of [1280, 1024, 768, 375]) await place(browser, width)
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
