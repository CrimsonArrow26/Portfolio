// Checks the sound effects: off until asked for, played with the impacts and flights, and never loud.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {chromium} = require('playwright-core')
const site = 'http://portfolio.test/'
const html = readFileSync(resolve(__dirname, 'py-splash-v5.html'), 'utf8')
const code = require('esbuild').buildSync({entryPoints: [resolve(__dirname, 'sound.js')], bundle: true, write: false, format: 'iife', globalName: 'Sounds'}).outputFiles[0].text

// Counts every audio context and every sound that starts. A thump is an oscillator, so thumps count impacts.
const listen = () => {
  window.audio = {made: 0, impacts: 0, others: 0, state: () => audio.last?.state}
  const Real = window.AudioContext
  window.AudioContext = class extends Real { constructor(...args) { super(...args); audio.made++; audio.last = this } }
  for (const [type, name] of [[OscillatorNode, 'impacts'], [AudioBufferSourceNode, 'others']]) {
    const start = type.prototype.start
    type.prototype.start = function(...args) { audio[name]++; return start.apply(this, args) }
  }
}

async function open(browser, options, setup = listen) {
  const context = await browser.newContext(options), page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.errors = []
  page.on('pageerror', error => page.errors.push(error.message))
  await page.addInitScript(setup)
  // Nothing outside this page is reached: the visitor count and scores live in the owner's real Sheet.
  await context.route('**/*', route => {
    const url = route.request().url()
    if (url === site) return route.fulfill({contentType: 'text/html', body: html})
    return url.includes('views=1') ? route.fulfill({headers: {'access-control-allow-origin': '*'}, json: {views: 1234}}) : route.abort()
  })
  await page.goto(site)
  return page
}
const ready = page => page.waitForFunction(() => document.body.classList.contains('ready'))
const heard = page => page.evaluate(() => ({made: audio.made, impacts: audio.impacts, others: audio.others, state: audio.state()}))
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

async function behaviour(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}})
  const button = page.locator('#sound')
  assert.equal(await button.isVisible(), false, 'the button shows during the splash')
  await page.keyboard.press('Escape')
  await ready(page)
  assert.equal(await page.getByRole('button', {name: 'Sound effects', exact: true, pressed: false}).count(), 1)

  // Off to begin with: clicks and flights make no audio context at all.
  await page.mouse.click(8, 400)
  await fly(page, 'experience')
  await page.waitForFunction(() => Journey.state().to === 'stairs' && Journey.state().mix === 1)
  assert.deepEqual(await heard(page), {made: 0, impacts: 0, others: 0, state: undefined})

  // On, from the keyboard: one short sound says so.
  await button.focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => audio.impacts === 1)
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
  const ticks = (await heard(page)).others - now.others
  assert(ticks > 3, `only ${ticks} ticks in the first half of a flight`)
  await page.waitForFunction(() => Journey.state().to === 'trophy' && Journey.state().mix === 1)
  await page.waitForTimeout(100)
  const after = await heard(page), strikes = (await page.evaluate(() => Journey.state())).impacts - landed
  assert(strikes >= 1 && after.impacts - now.impacts >= 1 && after.impacts - now.impacts <= strikes, `${after.impacts - now.impacts} impacts heard, ${strikes} drawn`)
  assert(after.others - now.others < 260, `${after.others - now.others} ticks in one flight`)
  await page.waitForTimeout(500)
  assert.deepEqual(await heard(page), after, 'the page still makes sound at rest')

  // The parcel landing in the archive strikes too.
  await jump(page, 'home')
  await page.waitForTimeout(700)
  await jump(page, 'archive')
  await page.waitForFunction(n => audio.impacts > n, after.impacts)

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

  // The choice is kept. After a refresh nothing is made or saved up before the first click.
  await page.reload()
  await ready(page)
  assert.equal(await button.getAttribute('aria-pressed'), 'true')
  await fly(page, 'leadership')
  await page.waitForFunction(() => Journey.state().to === 'flag' && Journey.state().mix === 1)
  assert.deepEqual(await heard(page), {made: 0, impacts: 0, others: 0, state: undefined})
  await page.mouse.click(8, 400)
  await page.waitForFunction(() => audio.state() === 'running')
  await page.waitForTimeout(300)
  now = await heard(page)
  assert(now.made === 1 && now.impacts <= 1, `sounds were saved up: ${JSON.stringify(now)}`)

  // The splash landing, on a replay.
  await jump(page, 'home')
  await page.locator('#replay').click()
  await page.waitForTimeout(300)
  now = await heard(page)
  await page.waitForFunction(() => document.body.classList.contains('hit'))
  await page.waitForTimeout(300)
  assert.equal((await heard(page)).impacts - now.impacts, 1, 'the splash landing should strike once')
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

// A calm page draws no impacts and no flights, so it makes no sound for them.
async function calm(browser) {
  const page = await open(browser, {viewport: {width: 1280, height: 810}, reducedMotion: 'reduce'})
  await ready(page)
  await page.locator('#sound').click()
  await page.waitForFunction(() => audio.impacts === 1)
  const {others} = await heard(page)
  await page.mouse.click(8, 400)
  for (const id of ['work', 'archive', 'experience']) { await fly(page, id); await page.waitForTimeout(300) }
  const now = await heard(page)
  assert.deepEqual([now.impacts, now.others], [1, others])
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

// At the top and the bottom of the page, the button covers no text, link, button or the visitor count.
async function place(browser, width) {
  const page = await open(browser, {viewport: {width, height: width === 375 ? 667 : 810}})
  await page.keyboard.press('Escape')
  await ready(page)
  await page.locator('.seen').waitFor({state: 'visible'})
  await page.waitForTimeout(600)
  for (const end of ['top', 'bottom']) {
    await page.evaluate(low => scrollTo({top: low ? document.documentElement.scrollHeight : 0, behavior: 'instant'}), end === 'bottom')
    await page.waitForTimeout(500)
    const covered = await page.evaluate(() => {
      const button = document.querySelector('#sound'), {left, top, right, bottom} = button.getBoundingClientRect()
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
    })
    assert.deepEqual(covered, {found: [], inside: true, size: [44, 44]}, `${width}px, ${end} of the page`)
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
  const results = await page.evaluate(async () => {
    const flight = (kit, from, ms) => {
      for (let t = 0; t < ms; t += 16) kit.cubes(Math.min(1, t / ms / .45, (1 - t / ms) / .45), 16, from + t / 1000)
    }
    const plays = {
      click: [1, kit => kit.impact(.25, .05)],
      shape: [1, kit => kit.impact(.7, .05)],
      splash: [1, kit => kit.impact(1, .05)],
      flight: [2.5, kit => flight(kit, .05, 1850)],
      worst: [4.5, kit => {
        flight(kit, .05, 1850)
        flight(kit, 1.9, 1850)
        for (let n = 0; n < 70; n++) kit.impact([.25, .7, 1, .8][n % 4], .05 + n * .05)
      }],
    }
    const out = {}
    for (const [name, [seconds, play]] of Object.entries(plays)) {
      const rate = 48000, ctx = new OfflineAudioContext(1, seconds * rate, rate)
      play(Sounds.studio(ctx))
      const data = (await ctx.startRendering()).getChannelData(0)
      const first = data.findIndex(v => Math.abs(v) > .001), last = data.findLastIndex(v => Math.abs(v) > .001)
      const most = (from, to) => data.subarray(Math.max(0, from), to).reduce((top, v) => Math.max(top, Math.abs(v)), 0)
      out[name] = {peak: 20 * Math.log10(most(0)), ms: (last - first) / rate * 1000,
        // A click is a jump: compare the first and last tenth of a millisecond with the loudest moment.
        edge: Math.max(most(first - 5, first + 5), most(last - 5)) / most(0), end: Math.abs(data.at(-1))}
    }
    return out
  })
  for (const [name, {peak, ms, edge, end}] of Object.entries(results)) {
    const [short, long] = {click: [40, 200], shape: [100, 350], splash: [150, 400], flight: [1000, 2000], worst: [3000, 4300]}[name]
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
    await Promise.all([calm(browser), missing(browser)])
    for (const width of [1280, 1024, 768, 375]) await place(browser, width)
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
