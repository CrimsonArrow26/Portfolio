const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {resolve} = require('node:path')
const {chromium} = require('playwright-core')
// The icons sit in public/ and are served from the top of the live site, so an opened file cannot find them.
const published = message => require('node:fs').existsSync(resolve(__dirname, 'public', message.location().url.split('/').pop() || '-'))
const url = pathToFileURL(resolve(__dirname, 'py-splash-v5.html')).href
const zlib = require('node:zlib')

// Section id -> shape the Journey should show when that section is centred.
const SECTIONS = [
  ['work', 'laptop'], ['archive', 'cloud'], ['experience', 'stairs'], ['analytics', 'activity'],
  ['recognition', 'trophy'], ['leadership', 'flag'], ['about', 'bust'], ['closing', 'city']
]
// Sections whose text must stay clear of the shape.
const TEXT_SECTIONS = ['work', 'experience', 'analytics', 'recognition', 'leadership', 'about']
// Sections checked against every visible text node, not only h2 and p.
const FULL_TEXT_SECTIONS = ['work', 'analytics']
// Builds take about 1.6 to 2.2 s, so allow about 5 s for a shape to finish.
const SETTLE_MS = 5000
const failures = []

function makeCheck(scope) {
  return async (name, fn) => {
    try {
      await fn()
      console.log(`PASS [${scope}] ${name}`)
    } catch (error) {
      const message = `[${scope}] ${name}: ${error.message.split('\n')[0]}`
      failures.push(message)
      console.log(`FAIL ${message}`)
    }
  }
}

async function readState(page) {
  const state = await page.evaluate(() => window.Journey ? window.Journey.state() : null)
  if (!state) throw new Error('window.Journey.state() is not available')
  return state
}

async function ready(page) {
  await page.waitForFunction(() => !!(window.Journey && window.Journey.state()), null, {timeout: 4000})
}

// Waits for the shape named `name` at `mix` or more, and returns the state.
async function settle(page, name, mix = 1) {
  await readState(page)
  try {
    await page.waitForFunction(([want, min]) => {
      const s = window.Journey && window.Journey.state()
      return !!s && s.to === want && s.mix >= min
    }, [name, mix], {timeout: SETTLE_MS})
  } catch (error) {
    const state = await readState(page).catch(e => e.message)
    throw new Error(`expected to='${name}' mix>=${mix}, got ${JSON.stringify(state)}`)
  }
  return readState(page)
}

// Cubes: at quality 0 desktop 1500-2500, phone at most 1300; at any other quality at least 300.
function cubesOk(state, device) {
  assert.ok(state && typeof state.quality === 'number', `quality missing; state ${JSON.stringify(state)}`)
  if (state.quality === 0 && device === 'phone') {
    assert.ok(state.cubes <= 1300, `cubes ${state.cubes} above 1300 at quality 0; state ${JSON.stringify(state)}`)
  } else if (state.quality === 0) {
    assert.ok(state.cubes >= 1500 && state.cubes <= 2500,
      `cubes ${state.cubes} outside 1500-2500 at quality 0; state ${JSON.stringify(state)}`)
  } else {
    assert.ok(state.cubes >= 300, `cubes ${state.cubes} below 300 at quality ${state.quality}; state ${JSON.stringify(state)}`)
  }
}

async function frames(page, count = 2) {
  await page.evaluate(async count => {
    for (let i = 0; i < count; i++) await new Promise(r => requestAnimationFrame(() => r()))
  }, count)
}

async function centreY(page, id) {
  return page.evaluate(id => {
    const el = document.getElementById(id)
    const top = el.getBoundingClientRect().top + scrollY
    const max = document.documentElement.scrollHeight - innerHeight
    return Math.round(Math.max(0, Math.min(max, top + el.offsetHeight / 2 - innerHeight / 2)))
  }, id)
}

async function goTo(page, y) {
  await page.evaluate(y => scrollTo({top: y, behavior: 'instant'}), y)
}

async function centre(page, id) {
  await goTo(page, await centreY(page, id))
}

// Scrolls in small steps, one frame each, so the scroll looks like a real scroll.
async function stepScroll(page, from, to, step = 40) {
  await page.evaluate(async ([from, to, step]) => {
    const frame = () => new Promise(r => requestAnimationFrame(() => r()))
    const dir = to >= from ? 1 : -1
    scrollTo({top: from, behavior: 'instant'})
    await frame()
    for (let y = from; dir > 0 ? y < to : y > to; y += dir * step) {
      scrollTo({top: y, behavior: 'instant'})
      await frame()
    }
    scrollTo({top: to, behavior: 'instant'})
    await frame()
  }, [from, to, step])
}

// Sends `dy` pixels of wheel in `steps` equal parts, `gap` ms apart, with the pointer off the content.
async function wheel(page, dy, steps, gap) {
  await page.mouse.move(2, 400)
  const n = Math.max(1, steps)
  let sent = 0
  for (let i = 0; i < n; i++) {
    const part = Math.round(dy * (i + 1) / n) - sent
    sent += part
    await page.mouse.wheel(0, part)
    if (gap) await page.waitForTimeout(gap)
  }
}

// Text under the anchor box. Phrase sections use h2 and p; full sections use every visible text node.
// Text inside collapsed notes (a zero-height ancestor or hidden) does not count.
async function textUnderAnchor(page, id, full) {
  return page.evaluate(([id, full]) => {
    const a = window.Journey.state().anchor
    const root = document.getElementById(id)
    const hits = []
    const hit = (node, label) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width <= 0 || r.height <= 0) continue
        const ox = Math.min(r.right, a.x + a.width) - Math.max(r.left, a.x)
        const oy = Math.min(r.bottom, a.y + a.height) - Math.max(r.top, a.y)
        if (ox > 0.5 && oy > 0.5) { hits.push(label); return }
      }
    }
    if (!full) {
      for (const el of root.querySelectorAll('h2, p')) hit(el, el.textContent.trim().slice(0, 40))
      return hits
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue
      if (node.parentElement.closest('script, style, noscript, template, .gh-plot')) continue
      if (getComputedStyle(node.parentElement).visibility === 'hidden') continue
      let collapsed = false
      for (let el = node.parentElement; el && root.contains(el); el = el.parentElement) {
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.clip === 'rect(0px, 0px, 0px, 0px)') { collapsed = true; break }   // clip: the copy for screen readers in a rolling number
        if (cs.display !== 'contents' && el.getBoundingClientRect().height < 1) { collapsed = true; break }
      }
      if (collapsed) continue
      hit(node, node.textContent.trim().slice(0, 40))
    }
    return hits
  }, [id, full])
}

async function checkNoTextOverlap(page, id, full = false) {
  const state = await readState(page)
  assert.ok(state.anchor && state.anchor.width > 0 && state.anchor.height > 0,
    `no anchor box; state ${JSON.stringify(state)}`)
  const hits = await textUnderAnchor(page, id, full)
  assert.deepEqual(hits, [], `text under the ${state.to} shape: ${hits.join(" | ")} (anchor ${JSON.stringify(state.anchor)})`)
}

async function scope(browser, label, options, body) {
  const page = await browser.newPage(options)
  await page.route('https://script.google.com/**', route => route.fulfill({headers: {'access-control-allow-origin': '*'}, json: {}}))   // the owner's real Sheet
  page.setDefaultTimeout(6000)
  await page.addInitScript(() => sessionStorage.setItem('py-splash-seen', '1'))
  const errors = []
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error' && !published(msg)) errors.push(`console.error: ${msg.text()}`)
  })
  try {
    await body(page, label)
  } catch (error) {
    failures.push(`[${label}] page run aborted: ${error.message.split('\n')[0]}`)
    console.log(`FAIL [${label}] page run aborted: ${error.message.split('\n')[0]}`)
  } finally {
    const check = makeCheck(label)
    await check('no page errors or console errors', async () => {
      assert.deepEqual(errors, [])
    })
    await page.close().catch(() => {})
  }
}

// Desktop 1280x800, normal motion: checks 1, 2, 3, 7, 9 and the Replay part of 8 are split across pages.
async function desktopTour(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))
  const seen = []

  await check('check 1: top gives name, mix 1', async () => {
    const s = await settle(page, 'name')
    assert.equal(s.mix, 1, `state ${JSON.stringify(s)}`)
    seen.push(s)
  })

  for (const [id, shape] of SECTIONS) {
    await check(`check 2: #${id} gives ${shape}, mix 1`, async () => {
      await centre(page, id)
      seen.push(await settle(page, shape))
    })
    if (TEXT_SECTIONS.includes(id)) {
      await check(`check 7: ${shape} clears #${id} text`, async () => {
        await centre(page, id)
        await settle(page, shape)
        await checkNoTextOverlap(page, id, FULL_TEXT_SECTIONS.includes(id))
      })
    }
  }

  await check('check 9: cubes along the journey (quality 0: 1500-2500; other quality: at least 300)', async () => {
    assert.equal(seen.length, SECTIONS.length + 1, `only ${seen.length} states recorded`)
    for (const s of seen) cubesOk(s, 'desktop')
  })

  await check('check 3: scrolling back to the top gives name, mix 1', async () => {
    await centre(page, 'closing')
    await settle(page, 'city')
    await goTo(page, 0)
    await settle(page, 'name')
  })
}

// Direct link (check 4).
async function directLink(page, label) {
  const check = makeCheck(label)
  await page.goto(url + '#recognition')
  await check('window.Journey is available', () => ready(page))
  await check('check 4: page opened at #recognition shows trophy, mix 1', async () => {
    await settle(page, 'trophy')
  })
}

// Hover, impacts, Replay (checks 5, 6, 8).
async function hoverImpacts(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))
  await settle(page, 'name')

  await check('check 5: hovering a project row keeps stairs, anchor inside #experience', async () => {
    await page.locator('#work .project-row').nth(1).hover()
    await centre(page, 'experience')
    await settle(page, 'stairs')
    const {state, box} = await page.evaluate(() => ({
      state: window.Journey.state(),
      box: (({left, top, width, height}) => ({left, top, right: left + width, bottom: top + height}))
        (document.getElementById('experience').getBoundingClientRect())
    }))
    const a = state.anchor
    assert.ok(a && a.width > 0 && a.height > 0, `no anchor; state ${JSON.stringify(state)}`)
    const inside = a.x >= box.left - 0.5 && a.y >= box.top - 0.5 &&
      a.x + a.width <= box.right + 0.5 && a.y + a.height <= box.bottom + 0.5
    assert.ok(inside, `anchor ${JSON.stringify(a)} outside #experience box ${JSON.stringify(box)}`)
  })

  await check('check 6: impacts rise by 1 on entering #experience, not on jitter, +1 again on return', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    const target = await centreY(page, 'experience')
    const from = target - 900
    await stepScroll(page, 0, from, 60)
    await frames(page)
    const before = (await readState(page)).impacts
    await stepScroll(page, from, target, 40)
    await settle(page, 'stairs')
    const entered = (await readState(page)).impacts
    assert.equal(entered, before + 1, `impacts after entering: ${entered}, before: ${before}`)

    for (let i = 0; i < 3; i++) {
      await goTo(page, target - 20)
      await frames(page)
      await goTo(page, target)
      await frames(page)
    }
    const jittered = (await readState(page)).impacts
    assert.equal(jittered, entered, `impacts changed on 20px jitter: ${entered} -> ${jittered}`)

    await goTo(page, 0)
    await settle(page, 'name')
    await stepScroll(page, 0, target, 40)
    await settle(page, 'stairs')
    const back = (await readState(page)).impacts
    assert.equal(back, entered + 1, `impacts after leaving and returning: ${back}, expected ${entered + 1}`)
  })

  await check('check 8: Replay after scrolling, then Escape, gives name, mix 1', async () => {
    await centre(page, 'recognition')
    await settle(page, 'trophy')
    await page.click('#replay')
    await page.keyboard.press('Escape')
    await page.waitForSelector('nav.bar')
    await settle(page, 'name')
  })
}

// Phone 375x810, touch (checks 2 and 7 on phone, cubes, overflow, height-only resize).
async function phone(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))
  const seen = []

  await check('cubes at the top (phone): at most 1300 at quality 0', async () => {
    const s = await settle(page, 'name')
    cubesOk(s, 'phone')
    seen.push(s)
  })

  for (const [id, shape] of SECTIONS) {
    await check(`check 2: #${id} gives ${shape}, mix 1`, async () => {
      await centre(page, id)
      seen.push(await settle(page, shape))
    })
    if (TEXT_SECTIONS.includes(id)) {
      await check(`check 7: ${shape} clears #${id} text`, async () => {
        await centre(page, id)
        await settle(page, shape)
        await checkNoTextOverlap(page, id, FULL_TEXT_SECTIONS.includes(id))
      })
    }
  }

  await check('cubes along the journey (phone): at most 1300 at quality 0; other quality at least 300', async () => {
    assert.equal(seen.length, SECTIONS.length + 1, `only ${seen.length} states recorded`)
    for (const s of seen) cubesOk(s, 'phone')
  })

  await check('no horizontal overflow', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(overflow <= 0, `page is ${overflow}px wider than the viewport`)
  })

  await check('height-only resize (810 to 750) leaves cubes unchanged, no error', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    const before = (await readState(page)).cubes
    await page.setViewportSize({width: 375, height: 750})
    await frames(page)
    const after = (await readState(page)).cubes
    assert.equal(after, before, `cubes changed on height-only resize: ${before} -> ${after}`)
  })
}

// Desktop 1280x800, reduced motion (name stays whole, no impacts).
async function reducedMotion(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))

  await check('mid #home scroll-out keeps name, mix 1', async () => {
    const mid = await page.evaluate(() => {
      const el = document.getElementById('home')
      return Math.round(el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2)
    })
    await goTo(page, mid)
    await frames(page)
    const s = await readState(page)
    assert.ok(s.to === 'name' && s.mix === 1, `state ${JSON.stringify(s)}`)
  })

  await check('check 2 (reduced): #recognition gives trophy, mix 1', async () => {
    await centre(page, 'recognition')
    await settle(page, 'trophy')
  })

  await check('reduced motion: impacts stay 0 through the journey', async () => {
    for (const [id, shape] of SECTIONS) {
      await centre(page, id)
      await settle(page, shape)
      const s = await readState(page)
      assert.equal(s.impacts, 0, `impacts ${s.impacts} after #${id}; state ${JSON.stringify(s)}`)
    }
  })
}

// Motion turned off with the button, in the middle of a flight: every shape stands finished and nothing moves.
async function motionOff(page, label) {
  const check = makeCheck(label)
  // Ink of the finished shapes: pixels in the shape's box that are clearly not the page's paper colour.
  const ink = () => page.evaluate(() => {
    const {anchor} = Journey.state(), cv = document.querySelector('#scene'), k = cv.width / cv.clientWidth
    const x = Math.max(0, anchor.x), y = Math.max(0, anchor.y)
    const wide = Math.min(innerWidth, anchor.x + anchor.width) - x, tall = Math.min(innerHeight, anchor.y + anchor.height) - y
    const {data} = cv.getContext('2d').getImageData(x * k, y * k, wide * k, tall * k)
    let n = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 200) n++
    return n / (data.length / 4)
  })
  const ink0 = {}
  let strikes
  await page.goto(url)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.body.classList.contains('ready'))
  await check('window.Journey is available', () => ready(page))
  for (const [id, shape] of SECTIONS) if (id !== 'archive') {
    await centre(page, id)
    await settle(page, shape)
    await page.waitForTimeout(450)   // the strike has gone
    ink0[id] = await ink()
  }
  await check('pressing off in the middle of a flight settles at once', async () => {
    const goal = await centreY(page, 'recognition')
    await stepScroll(page, goal - 700, goal, 60)
    await page.waitForFunction(() => { const s = Journey.state(); return s.mix > .15 && s.mix < .8 })
    await page.evaluate(() => document.querySelector('#motion').click())
    await frames(page, 2)
    const s = await readState(page)
    assert.ok(s.to === 'trophy' && s.mix === 1, `state ${JSON.stringify(s)}`)
    strikes = s.impacts
  })
  for (const [id, shape] of SECTIONS) await check(`motion off: #${id} is finished and still`, async () => {
    await centre(page, id)
    await frames(page, 3)
    const s = await readState(page)
    assert.ok(s.to === shape && s.mix === 1 && s.impacts === strikes, `state ${JSON.stringify(s)}`)
    if (ink0[id]) {
      const now = await ink()
      assert.ok(Math.abs(now - ink0[id]) < .02, `${shape} covers ${now.toFixed(3)} of its box, with motion on ${ink0[id].toFixed(3)}`)
    }
    await page.waitForTimeout(250)   // colour fades of the text and buttons
    // The reading line at the top follows the scroll and not the clock, so it is left out of 'running'.
    const moving = await page.evaluate(async id => {
      const picture = el => { const c = Object.assign(document.createElement('canvas'), {width: el.width, height: el.height}), pen = c.getContext('2d'); if (!el.width) return []; pen.drawImage(el, 0, 0); return pen.getImageData(0, 0, c.width, c.height).data }
      const all = [...document.querySelectorAll('canvas')], before = all.map(picture)
      const boxes = () => [...document.querySelectorAll('#' + id + ' *')].map(el => { const r = el.getBoundingClientRect(); return [el.className.baseVal ?? el.className, r.x, r.y, r.width, r.height, getComputedStyle(el).opacity].join() })
      const placed = boxes()
      await new Promise(done => setTimeout(done, 400))
      return {canvas: all.filter((el, i) => picture(el).some((v, n) => Math.abs(v - before[i][n]) > 16)).length, page: boxes().filter((box, i) => box !== placed[i]).slice(0, 3),
        running: document.getAnimations().filter(a => a.playState === 'running' && a.timeline === document.timeline).map(a => (a.transitionProperty || a.animationName || 'script') + ' on ' + (a.effect.target.id || a.effect.target.className || a.effect.target.tagName))}
    }, id)
    assert.ok(!moving.canvas && !moving.page.length && !moving.running.length, 'still moving: ' + JSON.stringify(moving))
    // Bars are full length and titles are plain words.
    const half = await page.evaluate(id => ({bars: [...document.querySelectorAll('#' + id + ' .gh-strip, #' + id + ' .gh-columns [aria-hidden]')].filter(el => !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(el).transform)).length,
      coded: document.querySelectorAll('.decoding').length}), id)
    assert.deepEqual(half, {bars: 0, coded: 0})
  })
  await check('motion on again: the cubes fly and the shapes strike', async () => {
    await page.evaluate(() => document.querySelector('#motion').click())
    const goal = await centreY(page, 'recognition')
    await stepScroll(page, goal - 700, goal, 60)
    await page.waitForFunction(() => { const s = Journey.state(); return s.mix > .15 && s.mix < .8 })
    await settle(page, 'trophy')
    assert.ok((await readState(page)).impacts > strikes, 'no strike')
  })
}

// The deploy machine (#rig) stays at the same page position in the hero.
async function rigPlacement(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))

  await check('#rig keeps the same page position at scroll 0 and at #work', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    const at = () => page.evaluate(() => {
      const el = document.getElementById('rig')
      if (!el) return null
      const r = el.getBoundingClientRect()
      return {x: r.left + scrollX, y: r.top + scrollY}
    })
    const top = await at()
    assert.ok(top, '#rig not found')
    await centre(page, 'work')
    await settle(page, 'laptop')
    const sy = await page.evaluate(() => scrollY)
    assert.ok(sy > 0, `scrollY is ${sy} after centring #work`)
    const work = await at()
    assert.ok(Math.abs(top.x - work.x) <= 1 && Math.abs(top.y - work.y) <= 1,
      `#rig moved from ${JSON.stringify(top)} to ${JSON.stringify(work)}`)
  })
}

// Commit chart geometry comes from activity-chart.ts (bundled with the esbuild already in the project).
function loadChart() {
  const built = require('esbuild').buildSync({
    entryPoints: [resolve(__dirname, 'activity-chart.ts')], bundle: true, write: false,
    format: 'cjs', platform: 'node'
  })
  const mod = {exports: {}}
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
  return mod.exports
}
const ACTIVITY = loadChart()
const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
const CHART_COLOURS = {blue: rgb(ACTIVITY.SHADES[4]), paper: rgb(ACTIVITY.SHADES[0])}

async function plotBox(page) {
  return page.evaluate(() => {
    const r = document.querySelector('.gh-plot').getBoundingClientRect()
    return {x: r.left, y: r.top, width: r.width, height: r.height}
  })
}

// Screen pixel for a point in chart units. u = .gh-plot width / chart width.
function toScreen(box, chart, ux, uy) {
  const u = box.width / chart.width
  return {x: box.x + ux * u, y: box.y + uy * u, u}
}

// Centre of day i's square.
function centreOf(chart, i) {
  const [cx, cy] = chart.corner(i)
  return {ux: cx + .5, uy: cy + .5}
}

// Waits for a visible .gh-tip whose <strong> is `want`.
async function expectTip(page, want, what) {
  try {
    await page.waitForFunction(want => {
      const tip = document.querySelector('.gh-tip')
      if (!tip) return false
      const strong = tip.querySelector('strong')
      return !!strong && strong.textContent.trim() === String(want)
    }, want, {timeout: 2000})
  } catch (error) {
    const shown = await page.evaluate(() => {
      const strong = document.querySelector('.gh-tip strong')
      return strong ? strong.textContent.trim() : null
    })
    throw new Error(`${what}: no .gh-tip showing ${want}; .gh-tip strong reads ${JSON.stringify(shown)}`)
  }
}

// Minimal PNG decoder (8-bit RGB or RGBA, non-interlaced) using Node's zlib.
function decodePng(buf) {
  let pos = 8, width = 0, height = 0, channels = 0, idat = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4)
      assert.equal(data[8], 8, 'PNG bit depth must be 8')
      channels = {2: 3, 6: 4}[data[9]]
      assert.ok(channels, `unsupported PNG colour type ${data[9]}`)
    } else if (type === 'IDAT') idat.push(data)
    pos += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= channels ? out[y * stride + x - channels] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0
      let p = 0
      if (filter === 1) p = a
      else if (filter === 2) p = b
      else if (filter === 3) p = (a + b) >> 1
      else if (filter === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c)
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = (v + p) & 255
    }
  }
  return {width, height, channels, data: out}
}

// True when a pixel within `radius` (3x3 neighbourhood) of (x, y) is close to `colour`.
function nearColour(png, x, y, colour, radius) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const px = Math.round(x) + dx, py = Math.round(y) + dy
    if (px < 0 || py < 0 || px >= png.width || py >= png.height) continue
    const o = (py * png.width + px) * png.channels
    const d = Math.hypot(png.data[o] - colour[0], png.data[o + 1] - colour[1], png.data[o + 2] - colour[2])
    if (d <= radius) return true
  }
  return false
}

// Brings the whole .gh-plot into the viewport so its squares can be pointed at.
async function revealPlot(page) {
  await page.locator('.gh-plot').evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}))
  await frames(page, 2)
}

// Screenshot with the pointer and focus away, so no hover mark sits over the canvas.
async function canvasPixels(page) {
  await page.mouse.move(2, 400)
  await page.evaluate(() => document.activeElement && document.activeElement.blur())
  await page.waitForFunction(() => !document.querySelector('.gh-tip'), null, {timeout: 2000})
  await frames(page, 2)
  return decodePng(await page.screenshot({type: 'png'}))
}

// #analytics plot: the activity shape fits .gh-plot, tips show each day's count, keys move, pixels land.
// One square per day: the whole year on desktop, the latest 26 weeks on phone.
async function plotCheck(page, label, weeks) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))
  const chart = ACTIVITY.chart(weeks)
  const days = chart.shown
  const counts = days.map(day => day[1])
  const busiest = counts.indexOf(Math.max(...counts))
  const empty = counts.indexOf(0)
  const last = days.length - 1

  await check('check 10: activity stands inside .gh-plot (every side within 6px)', async () => {
    await centre(page, 'analytics')
    await settle(page, 'activity')
    const a = (await readState(page)).anchor
    const b = await plotBox(page)
    assert.ok(a && a.width > 0 && a.height > 0, `no anchor box; anchor ${JSON.stringify(a)}`)
    const sides = {
      left: Math.abs(a.x - b.x), top: Math.abs(a.y - b.y),
      right: Math.abs(a.x + a.width - (b.x + b.width)), bottom: Math.abs(a.y + a.height - (b.y + b.height))
    }
    const bad = Object.entries(sides).filter(([, d]) => d > 6)
    assert.ok(bad.length === 0, `anchor ${JSON.stringify(a)} vs .gh-plot ${JSON.stringify(b)}; off by ${JSON.stringify(sides)}`)
  })

  await check(`check 11: pointer on the busiest, first, an empty and the last day shows its count (${weeks} weeks)`, async () => {
    await centre(page, 'analytics')
    await settle(page, 'activity')
    await revealPlot(page)
    assert.ok(empty >= 0, 'no empty day in the visible range')
    for (const i of [busiest, 0, empty, last]) {
      const box = await plotBox(page)
      const {ux, uy} = centreOf(chart, i)
      const p = toScreen(box, chart, ux, uy)
      await page.mouse.move(p.x, p.y)
      await expectTip(page, counts[i], `day ${i}`)
    }
  })

  await check('moving the pointer off .gh-plot removes .gh-tip', async () => {
    await page.mouse.move(2, 400)
    await page.waitForFunction(() => !document.querySelector('.gh-tip'), null, {timeout: 2000})
  })

  await check('keyboard: Home selects the first day, End the last, ArrowRight moves 7 days, ArrowDown 1 day', async () => {
    await page.locator('.gh-plot').focus()
    const valueNow = () => page.locator('.gh-plot').getAttribute('aria-valuenow').then(Number)
    const valueText = () => page.locator('.gh-plot').getAttribute('aria-valuetext')
    const step = async (key, index, what) => {
      await page.keyboard.press(key)
      const now = await valueNow()
      assert.equal(now, index + 1, `${what}: aria-valuenow ${now}, expected ${index + 1}`)
      const text = await valueText()
      assert.ok(text && text.startsWith(`${counts[index]} `), `${what}: aria-valuetext ${JSON.stringify(text)} should start with ${counts[index]}`)
      await expectTip(page, counts[index], what)
    }
    await step('Home', 0, 'Home')
    await step('ArrowRight', 7, 'ArrowRight')
    await step('ArrowDown', 8, 'ArrowDown')
    await step('End', last, 'End')
  })

  await check('canvas pixels: the busiest day is the strongest blue, an empty day is paper', async () => {
    await centre(page, 'analytics')
    await settle(page, 'activity')
    await revealPlot(page)
    const png = await canvasPixels(page)
    const box = await plotBox(page)
    for (const [day, name] of [[busiest, 'blue'], [empty, 'paper']]) {
      const {ux, uy} = centreOf(chart, day), p = toScreen(box, chart, ux, uy)
      assert.ok(nearColour(png, p.x, p.y, CHART_COLOURS[name], 30), `day ${day} is not ${name} at (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`)
    }
  })

  await check('View in 3D: the chart stands up in the same place, towers answer the pointer, and it folds back', async () => {
    const before = await plotBox(page), towers = ACTIVITY.chart(weeks, true), top = await page.evaluate(() => scrollY)
    const press = name => page.getByRole('button', {name}).evaluate(button => button.click())
    await press('View in 3D')
    await page.waitForFunction(() => Journey.state().mix < .9, null, {timeout: 2000})
    await settle(page, 'activity')
    assert.equal(await page.evaluate(() => scrollY), top, 'the page scrolled')
    assert.deepEqual(await plotBox(page), before, '.gh-plot moved')
    const {x, y, up} = towers.tile(busiest), size = ACTIVITY.TILE
    const p = toScreen(before, towers, x + size / 2 + ACTIVITY.TOWER.y[0] * size / 2, y - up + ACTIVITY.TOWER.y[1] * size / 2)
    assert.ok(nearColour(await canvasPixels(page), p.x, p.y, CHART_COLOURS.blue, 30), 'no blue on top of the busiest tower')
    await page.mouse.move(p.x, p.y)
    await expectTip(page, counts[busiest], 'busiest tower')
    await press('View in 2D')
    await page.waitForFunction(() => Journey.state().mix < .9, null, {timeout: 2000})
    await settle(page, 'activity')
  })
}

// Slow build: one quick wheel jump from #work to #archive; the cloud build must take 1.0 to 3.5 s.
async function slowBuild(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))

  await check('slow build: #work to #archive by wheel, cloud at mix 1 within 1.0-3.5 s, mix steps <= 0.15', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    await centre(page, 'work')
    await settle(page, 'laptop')
    const dy = (await centreY(page, 'archive')) - (await centreY(page, 'work'))
    assert.ok(dy > 0, `#archive is not below #work (dy ${dy})`)
    await page.evaluate(() => {
      window.__samples = []
      window.__stop = false
      const sample = () => {
        if (window.__stop) return
        const s = window.Journey.state()
        window.__samples.push({t: performance.now(), to: s.to, mix: s.mix, quality: s.quality, cubes: s.cubes})
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await wheel(page, dy, 6, 50)
    await page.waitForFunction(() => window.__samples.some(s => s.to === 'cloud' && s.mix >= 1), null, {timeout: 8000})
    await page.evaluate(() => { window.__stop = true })
    const samples = await page.evaluate(() => window.__samples)
    const i0 = samples.findIndex(s => s.to === 'cloud')
    const i1 = samples.findIndex((s, i) => i >= i0 && s.to === 'cloud' && s.mix >= 1)
    assert.ok(i0 > 0 && i1 > i0, `no cloud build recorded (${samples.length} samples)`)
    const build = samples[i1].t - samples[i0].t
    assert.ok(build >= 1000 && build <= 3500, `cloud reached mix 1 ${build.toFixed(0)} ms after the target changed`)
    const inBuild = samples.slice(i0, i1 + 1)
    assert.ok(inBuild.every(s => s.to === 'cloud'), 'target changed again during the build')
    for (let i = i0 + 1; i <= i1; i++) {
      const dt = samples[i].t - samples[i - 1].t
      const step = Math.abs(samples[i].mix - samples[i - 1].mix)
      if (dt < 40) assert.ok(step <= 0.15, `mix jumped ${step.toFixed(3)} in ${dt.toFixed(1)} ms at sample ${i}`)
    }
    cubesOk(samples[i1], 'desktop')
  })
}

// Fast pass: quick wheel from the top to #leadership; flag at mix 1 within 2.4 s of the last wheel step.
// Timed from there because the wheel itself takes longer the longer the page is.
async function fastPass(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))

  await check('fast pass: wheel from top to #leadership ends on flag at mix 1 within 2.4 s', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    const dy = await centreY(page, 'leadership')
    await wheel(page, dy, Math.max(1, Math.ceil(dy / 120)), 16)
    const t0 = Date.now()
    try {
      await page.waitForFunction(() => {
        const s = window.Journey.state()
        return s.to === 'flag' && s.mix >= 1
      }, null, {timeout: 2400})
    } catch (error) {
      throw new Error(`no flag at mix 1 within 2.4 s; got ${JSON.stringify(await readState(page))}`)
    }
    const elapsed = Date.now() - t0
    assert.ok(elapsed <= 2600, `flag at mix 1 after ${elapsed} ms`)
  })
}

// One 300px wheel step: scrollY moves over 5+ frames, settles, and ends 200-400px further.
// Reduced motion: the same landing, and the page adds no scroll easing (scroll-behavior stays auto).
async function smoothWheel(page, label, reduced) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))

  await check(`one 300px wheel step${reduced ? ' (reduced motion)' : ''}: moves, settles, ends 200-400px further`, async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    await frames(page, 3)
    await page.evaluate(() => {
      window.__ys = []
      const start = performance.now()
      const sample = () => {
        __ys.push(scrollY)
        if (performance.now() - start < 2200) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await page.mouse.move(2, 400)
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(2300)
    const ys = await page.evaluate(() => window.__ys)
    const changed = ys.slice(1).filter((y, i) => Math.abs(y - ys[i]) > 0.5).length
    const end = ys[ys.length - 1]
    if (!reduced) assert.ok(changed >= 5, `scrollY changed in ${changed} frames; first samples ${JSON.stringify(ys.slice(0, 12))}`)
    else console.log(`INFO [${label}] scrollY changed in ${changed} frames under reduced motion (not a pass/fail value)`)
    assert.ok(ys.slice(-10).every(y => y === end), 'scrollY still moving at the end of the window')
    assert.ok(end >= 200 && end <= 400, `scrolled ${end}px, expected 200 to 400`)
    if (reduced) {
      const behavior = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)
      assert.equal(behavior, 'auto', `scroll-behavior is ${behavior} under reduced motion`)
    }
  })
}

async function startFrameTimes(page) {
  await page.evaluate(() => {
    window.__frameTimes = []
    let last = null
    const sample = t => {
      if (last !== null) __frameTimes.push(t - last)
      last = t
      if (__frameTimes.length < 1200) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
}

// Slow device: CPU throttled 6x; experience to recognition must still finish. Frame time is reported only.
async function slowDevice(page, label) {
  const check = makeCheck(label)
  await page.goto(url)
  await check('window.Journey is available', () => ready(page))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 6})
  try {
    await check('slow device (6x CPU): #experience to #recognition ends on trophy at mix 1, cubes ok', async () => {
      await goTo(page, 0)
      await settle(page, 'name')
      await centre(page, 'experience')
      await settle(page, 'stairs')
      await startFrameTimes(page)
      await stepScroll(page, await centreY(page, 'experience'), await centreY(page, 'recognition'), 40)
      const s = await settle(page, 'trophy')
      cubesOk(s, 'desktop')
    })
    const times = (await page.evaluate(() => window.__frameTimes)).sort((a, b) => a - b)
    if (times.length) {
      const median = times[Math.floor(times.length / 2)]
      console.log(`INFO [${label}] median frame time ${median.toFixed(1)} ms over ${times.length} frames (reported, not a pass/fail check)`)
    } else {
      console.log(`INFO [${label}] no frame times recorded`)
    }
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1}).catch(() => {})
  }
}

async function run() {
  const browser = await chromium.launch({channel: 'chrome'})
  const desktop = {viewport: {width: 1280, height: 800}}
  const reducedDesktop = {viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'}
  const phoneOpts = {viewport: {width: 375, height: 810}, hasTouch: true, isMobile: true}
  try {
    // Parallel group: not timing-sensitive.
    await Promise.all([
      scope(browser, 'desktop-tour', desktop, desktopTour),
      scope(browser, 'direct-link', desktop, directLink),
      scope(browser, 'hover-impacts', desktop, hoverImpacts),
      scope(browser, 'phone', phoneOpts, phone),
      scope(browser, 'reduced', reducedDesktop, reducedMotion),
      scope(browser, 'motion-off', desktop, motionOff),
      scope(browser, 'motion-off-phone', phoneOpts, motionOff),
      scope(browser, 'rig', desktop, rigPlacement),
      scope(browser, 'plot-desktop', desktop, (page, label) => plotCheck(page, label, 54)),
      scope(browser, 'plot-phone', phoneOpts, (page, label) => plotCheck(page, label, 26))
    ])
    // Timing-sensitive group: each page runs alone, after the parallel group.
    await scope(browser, 'slow-build', desktop, slowBuild)
    await scope(browser, 'fast-pass', desktop, fastPass)
    await scope(browser, 'smooth-wheel', desktop, (page, label) => smoothWheel(page, label, false))
    await scope(browser, 'smooth-reduced', reducedDesktop, (page, label) => smoothWheel(page, label, true))
    await scope(browser, 'slow-device', desktop, slowDevice)
  } finally {
    await browser.close()
  }
  if (failures.length) {
    console.log(`\n${failures.length} check(s) failed:`)
    for (const failure of failures) console.log(` - ${failure}`)
    process.exitCode = 1
  } else {
    console.log('\nAll journey checks passed')
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
