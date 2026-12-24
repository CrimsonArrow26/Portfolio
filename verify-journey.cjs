const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {resolve} = require('node:path')
const {chromium} = require('playwright-core')
const url = pathToFileURL(resolve(__dirname, 'py-splash-v5.html')).href

// Section id -> shape the Journey should show when that section is centred.
const SECTIONS = [
  ['archive', 'cloud'], ['experience', 'stairs'], ['analytics', 'chart'],
  ['recognition', 'trophy'], ['leadership', 'flag'], ['about', 'bust'], ['closing', 'fall']
]
// Sections whose h2/p text must stay clear of the shape.
const TEXT_SECTIONS = ['experience', 'analytics', 'recognition', 'leadership', 'about']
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

// Waits (up to 4 s) for the shape named `name` at `mix` or more, and returns the state.
async function settle(page, name, mix = 1) {
  await readState(page)
  try {
    await page.waitForFunction(([want, min]) => {
      const s = window.Journey && window.Journey.state()
      return !!s && s.to === want && s.mix >= min
    }, [name, mix], {timeout: 4000})
  } catch (error) {
    const state = await readState(page).catch(e => e.message)
    throw new Error(`expected to='${name}' mix>=${mix}, got ${JSON.stringify(state)}`)
  }
  return readState(page)
}

function cubesInRange(state, low, high) {
  assert.ok(state && state.cubes >= low && state.cubes <= high,
    `cubes ${state && state.cubes} outside ${low}-${high}; state ${JSON.stringify(state)}`)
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

// Text rects (Range client rects) of the section's h2 and p that overlap the anchor box.
async function textUnderAnchor(page, id) {
  return page.evaluate(id => {
    const a = window.Journey.state().anchor
    const hits = []
    for (const el of document.querySelectorAll(`#${id} h2, #${id} p`)) {
      const range = document.createRange()
      range.selectNodeContents(el)
      for (const r of range.getClientRects()) {
        if (r.width <= 0 || r.height <= 0) continue
        const ox = Math.min(r.right, a.x + a.width) - Math.max(r.left, a.x)
        const oy = Math.min(r.bottom, a.y + a.height) - Math.max(r.top, a.y)
        if (ox > 0.5 && oy > 0.5) hits.push(el.textContent.trim().slice(0, 40))
      }
    }
    return hits
  }, id)
}

async function checkNoTextOverlap(page, id) {
  const state = await readState(page)
  assert.ok(state.anchor && state.anchor.width > 0 && state.anchor.height > 0,
    `no anchor box; state ${JSON.stringify(state)}`)
  const hits = await textUnderAnchor(page, id)
  assert.deepEqual(hits, [], `text under the ${state.to} shape (anchor ${JSON.stringify(state.anchor)})`)
}

async function scope(browser, label, options, body) {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(6000)
  await page.addInitScript(() => sessionStorage.setItem('py-splash-seen', '1'))
  const errors = []
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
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

  await check('check 1: top gives name, mix 1', async () => {
    const s = await settle(page, 'name')
    assert.equal(s.mix, 1, `state ${JSON.stringify(s)}`)
  })

  for (const [id, shape] of SECTIONS) {
    await check(`check 2: #${id} gives ${shape}, mix 1`, async () => {
      await centre(page, id)
      await settle(page, shape)
    })
    if (TEXT_SECTIONS.includes(id)) {
      await check(`check 7: ${shape} clears #${id} text`, async () => {
        await centre(page, id)
        await settle(page, shape)
        await checkNoTextOverlap(page, id)
      })
    }
  }

  await check('check 9: cubes between 1500 and 2500 along the journey', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    cubesInRange(await readState(page), 1500, 2500)
    for (const [id, shape] of SECTIONS) {
      await centre(page, id)
      await settle(page, shape)
      cubesInRange(await readState(page), 1500, 2500)
    }
  })

  await check('check 3: scrolling back to the top gives name, mix 1', async () => {
    await centre(page, 'closing')
    await settle(page, 'fall')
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

  await check('cubes at most 1300 at the top', async () => {
    const s = await settle(page, 'name')
    assert.ok(s.cubes <= 1300, `cubes ${s.cubes} above 1300; state ${JSON.stringify(s)}`)
  })

  for (const [id, shape] of SECTIONS) {
    await check(`check 2: #${id} gives ${shape}, mix 1`, async () => {
      await centre(page, id)
      await settle(page, shape)
    })
    if (TEXT_SECTIONS.includes(id)) {
      await check(`check 7: ${shape} clears #${id} text`, async () => {
        await centre(page, id)
        await settle(page, shape)
        await checkNoTextOverlap(page, id)
      })
    }
  }

  await check('cubes at most 1300 along the journey', async () => {
    await goTo(page, 0)
    await settle(page, 'name')
    for (const [id, shape] of SECTIONS) {
      await centre(page, id)
      const s = await settle(page, shape)
      assert.ok(s.cubes <= 1300, `cubes ${s.cubes} above 1300 at #${id}; state ${JSON.stringify(s)}`)
    }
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

async function run() {
  const browser = await chromium.launch({channel: 'chrome'})
  try {
    await Promise.all([
      scope(browser, 'desktop-tour', {viewport: {width: 1280, height: 800}}, desktopTour),
      scope(browser, 'direct-link', {viewport: {width: 1280, height: 800}}, directLink),
      scope(browser, 'hover-impacts', {viewport: {width: 1280, height: 800}}, hoverImpacts),
      scope(browser, 'phone', {viewport: {width: 375, height: 810}, hasTouch: true, isMobile: true}, phone),
      scope(browser, 'reduced', {viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'}, reducedMotion)
    ])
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
