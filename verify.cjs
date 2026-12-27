const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {resolve} = require('node:path')
const {readFileSync, existsSync, unlinkSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {execFileSync} = require('node:child_process')
const {chromium} = require('playwright-core')
// The icons sit in public/ and are served from the top of the live site, so an opened file cannot find them.
const published = message => require('node:fs').existsSync(resolve(__dirname, 'public', message.location().url.split('/').pop() || '-'))
const url = pathToFileURL(resolve(__dirname, 'py-splash-v5.html')).href
const html = readFileSync(resolve(__dirname, 'py-splash-v5.html'), 'utf8')
const RESUME = 'Prathamesh-Yewale-Resume.pdf'
assert.equal(html.includes('<a class="resume"'), existsSync(resolve(__dirname, 'public', RESUME)), 'The Resume button must show only with its file: run npm run build')

async function verify(browser, width, reducedMotion) {
  const page = await browser.newPage({viewport:{width,height:810}, reducedMotion})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && !published(msg)) errors.push(`console.error: ${msg.text()}`)
  })
  page.setDefaultTimeout(12000)
  // Keep test scores in the test browser, even when the page has a shared sheet.
  await page.route(url + '*', route => route.fulfill({contentType: 'text/html', body: html.replace(/data-scores="[^"]*"/, 'data-scores=""')}))
  await page.goto(url)
  if (reducedMotion === 'no-preference') {
    await page.waitForFunction(() => document.body.classList.contains('hit'))
    assert(await page.locator('#impact .burst').isVisible())
    assert.equal(await page.locator('nav.bar').isVisible(), false)
  }
  await page.waitForSelector('nav.bar')
  await page.waitForSelector('.pipeline')
  assert(await page.locator('.slogan').getByText('Systems which don’t break', {exact:true}).count())
  const machine = await page.locator('#rig').boundingBox()
  const name = await page.locator('.name').first().boundingBox()
  assert(width < 768 ? machine.y > name.y+name.height : machine.x > name.x+name.width)
  assert(await page.evaluate(() => document.fonts.check('900 100px Orbitron')))
  const lines = await page.locator('.name').evaluateAll(rows => rows.map(row => row.offsetLeft))
  assert.equal(lines[0], lines[1])
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
  assert.equal(await page.locator('.panel:visible').count(), 8)
  const active = id => page.waitForFunction(name =>
    document.querySelector('.links [aria-current]').hash === '#' + name, id)
  await page.hover('.jump')
  if (reducedMotion === 'reduce') {
    assert.equal(await page.locator('.jump svg').evaluate(el => getComputedStyle(el).transform), 'none')
  } else {
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.jump svg')).transform !== 'none')
  }
  await page.click('.jump')
  await active('work')
  await page.waitForFunction(() => Math.abs(document.querySelector('#work').getBoundingClientRect().top)<1)
  // The machine stays in the hero, and the laptop takes the space beside or above the list.
  const parked = await page.locator('#rig').evaluate(el => el.getBoundingClientRect().top + scrollY)
  assert(Math.abs(parked - machine.y) < 1, `#rig moved from ${machine.y} to ${parked}`)
  await page.waitForFunction(() => Journey.state().to === 'laptop' && Journey.state().mix === 1)
  const clear = await page.evaluate(() => {
    const {x, y, width, height} = Journey.state().anchor
    return [...document.querySelectorAll('#work .project, #work h2')].every(el => {
      const r = el.getBoundingClientRect()
      return el.matches('h2') ? r.bottom <= y + 1 || x >= r.x + r.width / 2 : r.right <= x || r.top >= y + height
    })
  })
  assert(clear, 'the laptop covers the project list')
  // Pointing at a project swaps the open note without moving the page.
  const workHeight = () => page.locator('#work').evaluate(el => Math.round(el.getBoundingClientRect().height))
  await page.waitForFunction(() => {
    const open = [...document.querySelectorAll('.notes')].filter(el => el.offsetHeight)
    return open.length === 1 && open[0].getBoundingClientRect().height >= open[0].querySelector('.note').offsetHeight
  })
  const height = await workHeight()
  for (const n of [1, 4, 2]) {
    await page.locator('.project-row').nth(n).hover()
    await page.waitForFunction(k => {
      const notes = [...document.querySelectorAll('.project .notes')].map(el => el.getBoundingClientRect().height)
      return notes.every((h, i) => i === k ? h > 70 : h < 1)
    }, n)
    await page.waitForFunction(was =>
      Math.abs(document.querySelector('#work').getBoundingClientRect().height - was) <= 1, height, {timeout:2000})
  }
  await page.mouse.move(2, 400)
  await page.waitForFunction(was => [...document.querySelectorAll('.project .notes')].every(el => el.offsetHeight < 1) &&
    Math.abs(document.querySelector('#work').getBoundingClientRect().height - was) <= 1, height, {timeout:2000})
  assert.equal(await page.locator('a.project-row[href^="https://"]').count(), 5)
  if (width < 768) await page.click('#menu')
  await page.click('.links [href="#about"]')
  await active('about')
  await page.click('.top-link')
  await page.waitForFunction(() => scrollY === 0)
  await active('home')
  const status = page.locator('.pipeline [role="status"]')
  await page.waitForFunction(() => document.querySelector('.deploy-key').getAttribute('aria-disabled') !== 'true')
  const before = (await status.innerText()).split(' · ').pop()
  await page.locator('.deploy-key').click()
  await page.waitForFunction(() => document.querySelector('.pipeline [role=status]').textContent.startsWith('live'))
  assert(!(await status.innerText()).endsWith(before))
  await page.locator('.pipeline .ik-press').last().click()
  await page.waitForFunction(version => document.querySelector('.pipeline [role=status]').textContent.endsWith(version), before)
  // Without motion there is no intro, so no button to replay it.
  assert.equal(await page.locator('#replay').isVisible(), reducedMotion === 'no-preference')
  if (reducedMotion === 'no-preference') await page.click('#replay')
  else await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}))
  await page.keyboard.press('Escape')
  await page.waitForSelector('nav.bar')
  await page.mouse.wheel(0, 810)
  await active('work')
  // A wheel notch glides, turns round at once, and gives way to a key press.
  if (reducedMotion === 'no-preference') {
    const still = () => page.evaluate(async () => {
      for (let same = 0, y = scrollY; same < 6; y = scrollY) {
        await new Promise(requestAnimationFrame)
        same = y === scrollY ? same + 1 : 0
      }
      return scrollY
    })
    const before = await still()
    await page.mouse.wheel(0, 240)
    await page.waitForFunction(y => scrollY > y + 5 && scrollY < y + 230, before)
    await page.mouse.wheel(0, -120)
    assert(await still() < before + 120, 'the wheel paid off the old direction first')
    await page.mouse.wheel(0, 1200)
    await page.waitForFunction(y => scrollY > y + 5, await page.evaluate(() => scrollY))
    await page.keyboard.press('Shift')
    const stopped = await page.evaluate(() => scrollY)
    assert(Math.abs(await still() - stopped) < 60, 'a key press did not stop the wheel')
  }

  // Archive: the parcel lands, then drawers follow the scroll (or a press when not pinned).
  const drawer = n => page.waitForFunction(i =>
    [...document.querySelectorAll('.ac-list li')].findIndex(li => li.dataset.active === 'true') === i &&
    document.querySelector('.ac-art'), n)
  await page.evaluate(() => scrollTo({top:document.querySelector('#archive').offsetTop,behavior:'instant'}))
  await active('archive')
  await drawer(0)
  assert.equal(await page.locator('.ac-burst').count(), reducedMotion === 'reduce' ? 0 : 1)
  if (reducedMotion === 'no-preference') {
    await page.evaluate(() => {
      const s = document.querySelector('#archive')
      scrollTo({top:s.offsetTop+(s.offsetHeight-innerHeight)*.65,behavior:'instant'})
    })
    await drawer(6)
    assert.equal(await page.locator('.ac-stage').evaluate(el => Math.round(el.getBoundingClientRect().top)), 0)
    const burst = await page.locator('.ac-burst').elementHandle()
    await page.locator('.ac-parcel').press('Enter')
    await page.waitForFunction(old => !old.isConnected && document.querySelector('.ac-burst'), burst)
  } else {
    assert.equal(await page.locator('.ac-parcel').count(), 0)
  }
  await page.locator('.ac-list a').nth(3).focus()
  await drawer(3)
  await page.locator('.ac-drawer[aria-label*="CET"]').press('Enter')
  await drawer(4)
  // Ten projects. The two with private code are no links and say so.
  assert.equal(await page.locator('.ac-list li').count(), 10)
  assert.equal(await page.locator('.ac-list a[href^="https://"]').count(), 8)
  assert.deepEqual(await page.locator('.ac-list a:not([href]) .ac-kind').allTextContents(), ['Private', 'Private'])
  assert.equal(await page.locator('.rec-also a[href^="https://github.com/"][href*="/pull/"]').count(), 3)
  // No project name runs into the text beside it, also on a tablet.
  for (const wide of [768, width]) {
    await page.setViewportSize({width: wide, height: 810})
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.ac-list a')].filter(row => {
      const range = document.createRange()
      range.selectNodeContents(row.querySelector('strong'))
      const name = range.getBoundingClientRect(), text = row.querySelector('.ac-text').getBoundingClientRect()
      return name.right > text.left && name.bottom > text.top + 1 && name.top < text.bottom
    }).map(row => row.textContent)), [], `names run into their text at ${wide}`)
  }
  const shortTargets = await page.locator('#archive a:visible, #archive button:visible').evaluateAll(els =>
    els.filter(el => el.getBoundingClientRect().height < 43.5).map(el => el.textContent))
  assert.deepEqual(shortTargets, [])

  // Custom cursor: mouse only, exact, and never on top of the game.
  if (reducedMotion === 'no-preference') {
    const row = page.locator('.project-row').nth(1)
    await row.scrollIntoViewIfNeeded()
    const box = await row.boundingBox()
    const [x, y] = [box.x + 200, box.y + box.height/2]
    await page.mouse.move(x, y, {steps:3})
    await page.waitForSelector('#cursor[data-on=true][data-over=true]')
    const dot = await page.locator('.cur-dot').evaluate(el => {
      const r = el.parentElement.getBoundingClientRect()
      return [r.x, r.y]
    })
    assert(Math.abs(dot[0]-x) < 1 && Math.abs(dot[1]-y) < 1)
    await page.evaluate(() => scrollTo({top:document.querySelector('#recognition').offsetTop,behavior:'instant'}))
    await page.waitForSelector('#cursor[data-over=false]', {state:'attached'})
    assert.equal(await page.locator('.ik-cursor:visible').count(), 0)
    // Brackets wrap a project title, the replay button and navbar words.
    const wraps = selector => page.waitForFunction(a => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(a))
      const text = range.getBoundingClientRect(), frame = document.querySelector('.cur-line').getBoundingClientRect()
      return Math.abs(frame.width-text.width-14) < 4 && Math.abs(frame.x+frame.width/2-text.x-text.width/2) < 2
    }, selector)
    await page.locator('.project-row').first().hover()
    await wraps('.project-row strong')
    await page.evaluate(() => scrollTo({top:0,behavior:'instant'}))
    await page.locator('#replay').hover()
    await wraps('#replay')
    const word = page.locator('.links a[href="#experience"]')
    await word.hover()
    await page.waitForFunction(() => {
      const a = document.querySelector('.links a[href="#experience"] span').getBoundingClientRect()
      const b = document.querySelector('.cur-line').getBoundingClientRect()
      return Math.abs(b.width-a.width-14) < 4 && Math.abs(b.height-a.height-10) < 4 &&
        Math.abs(b.x+b.width/2-a.x-a.width/2) < 2
    })
    await page.locator('.game').hover()
    await page.waitForSelector('#cursor[data-on=false]', {state:'attached'})
    assert.notEqual(await page.locator('canvas.rex').evaluate(el => getComputedStyle(el).cursor), 'none')
  } else {
    assert.equal(await page.evaluate(() => document.body.classList.contains('has-cursor')), false)
  }

  // The other hackathon names use the wide title face, smaller than the four main entries.
  const [also, main] = await page.evaluate(() => ['.rec-also strong', '#recognition h3'].map(selector => {
    const style = getComputedStyle(document.querySelector(selector))
    return {size: parseFloat(style.fontSize), face: style.fontFamily}
  }))
  assert.match(also.face, /Bungee/)
  assert(also.size >= 18 && also.size < main.size, `"Also took part in" names are ${also.size}px, main entries ${main.size}px`)

  // #py-footer QA checks
  const footer = page.locator('#py-footer')
  await footer.scrollIntoViewIfNeeded()
  await footer.waitFor({state: 'visible'})
  assert.equal(await footer.evaluate(el => getComputedStyle(el).opacity), '1', '#py-footer opacity should be 1')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    `Horizontal overflow at footer (${width}px)`)
  await page.waitForFunction(() => document.querySelector('#py-footer').classList.contains('in'))

  // Ensure #py-footer .game-bar is distinct from top nav .bar and mobile .dir-links stays visible
  assert(await page.locator('#py-footer .game-bar').isVisible(), '.game-bar should be visible')
  assert(await page.locator('#py-footer .dir-links').isVisible(), '.dir-links should be visible')

  // Verify rex.exe canvas has dimensions and painted non-uniform pixels
  const rexCheck = await page.locator('#py-footer canvas.rex').evaluate(cv => {
    const r = cv.getBoundingClientRect()
    const ctx = cv.getContext('2d')
    const data = ctx.getImageData(0, 0, cv.width, cv.height).data
    let minL = 255, maxL = 0
    const uniq = new Set()
    const step = Math.max(4, Math.floor(data.length / 4000) * 4)
    for (let i = 0; i < data.length; i += step) {
      const rr = data[i], gg = data[i + 1], bb = data[i + 2]
      const l = Math.round(0.2126 * rr + 0.7152 * gg + 0.0722 * bb)
      if (l < minL) minL = l
      if (l > maxL) maxL = l
      uniq.add(`${rr},${gg},${bb}`)
    }
    return {w: cv.width, h: cv.height, cssW: r.width, cssH: r.height, minL, maxL, colors: uniq.size}
  })
  assert(rexCheck.w > 0 && rexCheck.h > 0, `rex.exe canvas missing dimensions: ${JSON.stringify(rexCheck)}`)
  assert(rexCheck.maxL - rexCheck.minL > 10 && rexCheck.colors >= 2,
    `rex.exe canvas appears uniform/blank: ${JSON.stringify(rexCheck)}`)
  // An unattended run hits the first floor block, reports the score and can restart.
  await page.evaluate(() => {window.random = Math.random; Math.random = () => .3})
  await page.locator('.game').focus()
  await page.keyboard.press('Space')
  await page.waitForFunction(() => /^Game over\. Score \d+, \d+ cubes\./.test(document.querySelector('#py-footer .sr').textContent))
  await page.evaluate(() => {Math.random = window.random})
  // A top 10 score can be named and saved. Typing W or a space must not restart the game.
  const field = page.locator('#rex-name')
  await field.waitFor({state: 'visible'})
  await page.waitForFunction(() => document.activeElement.id === 'rex-name')
  const fits = selector => page.locator(selector).evaluate(el => {
    const box = el.closest('.game-screen').getBoundingClientRect()
    return [...el.querySelectorAll('li,button,h3,input,.who')].filter(part => !part.closest('[hidden]')).every(part => {
      const r = part.getBoundingClientRect()
      return r.left >= box.left && r.right <= box.right && r.bottom <= box.bottom && (!part.matches('button,input') || r.height >= 43.5)
    })
  })
  assert(await fits('.game-over'), 'the name field does not fit')
  const size = page.viewportSize()
  await page.setViewportSize({width: size.width, height: size.height - 260})   // a phone keyboard opens
  await page.waitForTimeout(250)
  await page.setViewportSize(size)
  await page.keyboard.press('Enter')
  assert(await field.isVisible(), 'an empty name should not be saved')
  await field.fill('')
  await page.keyboard.type('W w<b>')
  await page.keyboard.press('Enter')
  const places = page.locator('#py-footer .board li')
  await places.first().waitFor({state: 'visible'})
  assert.equal(await places.count(), 10)
  const winner = await page.locator('#py-footer .board .new').evaluate(li => [...li.children].map(el => el.textContent))
  assert.deepEqual(winner.slice(0, 2), ['1', 'W w<b>'])
  assert(Number(winner[2]) > 0, 'the saved run has no score')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('py-rex-board')).length), 1)
  assert(await fits('.board'), 'the leaderboard does not fit')
  await page.keyboard.press('Escape')
  assert(await page.locator('.see-board').isVisible() && !await field.isVisible())
  await page.locator('.see-board').click()
  assert(await places.first().isVisible())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Space')
  await page.locator('.see-board').waitFor({state: 'hidden'})

  // Verify DeskGlobe isometric SVG rendered
  const globeSvg = page.locator('#footer-globe .fig-desk-globe svg').first()
  await globeSvg.waitFor({state: 'visible'})
  const globeBox = await globeSvg.boundingBox()
  assert(globeBox && globeBox.width > 100 && globeBox.height > 80,
    `DeskGlobe SVG box too small: ${JSON.stringify(globeBox)}`)

  // Interactive SPIN check on desktop 1280x810
  if (width === 1280) {
    const spinKey = page.locator('#footer-globe .spin-key')
    const globeStatus = page.locator('.fig-desk-globe [role="status"]')
    const beforeStatus = (await globeStatus.innerText()).trim()
    await spinKey.click()
    await page.waitForFunction(prev => {
      const el = document.querySelector('.fig-desk-globe [role="status"]')
      return el && el.textContent.trim() !== prev
    }, beforeStatus)
  }

  // Live Pune IST clock
  const clockText = (await page.locator('#py-footer .ist-clock').innerText()).trim()
  assert.match(clockText, /^Local time · \d{2}:\d{2} IST$/i, `Unexpected IST clock text: ${clockText}`)

  // Copy email button switches to "Copied"
  const copyBtn = page.locator('#py-footer .copy-mail')
  await copyBtn.click()
  await page.waitForFunction(() => {
    const b = document.querySelector('#py-footer .copy-mail')
    return b && b.textContent.trim() === 'Copied' && b.dataset.copied === 'true'
  })

  // Every link & button inside #py-footer has height >= 44px (allow 0.5px subpixel rounding)
  const tapTargets = await page.locator('#py-footer a, #py-footer button').evaluateAll(els =>
    els.filter(el => !el.closest('[hidden]')).map(el => {   // the game's buttons are measured when they show
      const r = el.getBoundingClientRect()
      return {tag: el.tagName, text: el.textContent.trim().slice(0, 40), h: r.height, w: r.width}
    })
  )
  const tooSmall = tapTargets.filter(t => t.h < 43.5)
  assert.deepEqual(tooSmall, [], `Footer controls below 44px height: ${JSON.stringify(tooSmall)}`)

  // Verify font size floor >= 12px for footer text elements (excluding sr-only and SVG)
  const smallText = await page.locator('#py-footer *:not(.sr):not(svg):not(svg *)').evaluateAll(els =>
    els.filter(el => {
      const hasDirectText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
      if (!hasDirectText) return false
      const s = getComputedStyle(el)
      return parseFloat(s.fontSize) < 11.9
    }).map(el => ({tag: el.tagName, cls: el.className, size: getComputedStyle(el).fontSize, text: el.textContent.trim().slice(0, 30)}))
  )
  assert.deepEqual(smallText, [], `Footer text below 12px floor: ${JSON.stringify(smallText)}`)

  // Back to top button scrolls to scrollY === 0
  await page.locator('#py-footer button.top').click()
  await page.waitForFunction(() => scrollY === 0)

  // Roles, their links, and a small impact on every click that cleans up after itself
  assert.equal(await page.locator('#experience .roles li').count(), 4)
  assert.equal(await page.locator('#leadership .roles li').count(), 4)
  assert.deepEqual(await page.locator('.roles a').evaluateAll(links => links.map(a => a.hostname)), ['cozeo.vercel.app', 'www.bitbulb.tech'])
  await page.evaluate(() => { window.hits = 0; new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.matches?.('.hit')) hits++ }))).observe(document.body, {childList:true, subtree:true}) })
  await page.mouse.click(8, 400)
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(() => hits), reducedMotion === 'reduce' ? 0 : 1)
  assert.equal(await page.locator('.hit').count(), 0)

  // The address follows the scroll, and a refresh returns to the same spot.
  const spot = () => page.evaluate(() => ({hash: location.hash, y: Math.round(scrollY)}))
  for (const id of ['experience', 'about']) {
    await page.evaluate(name => scrollTo({top: document.getElementById(name).offsetTop + 120, behavior: 'instant'}), id)
    await page.waitForFunction(name => location.hash === '#' + name, id)
    const before = await spot()
    await page.reload()
    await page.waitForFunction(() => document.body.classList.contains('ready'))
    await page.waitForTimeout(500)
    const after = await spot()
    assert.equal(after.hash, before.hash)
    assert(Math.abs(after.y - before.y) < 4, `refresh moved from ${before.y} to ${after.y}`)
  }
  await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}))
  await page.waitForFunction(() => location.hash === '')

  // The language bars and year columns fill on arrival, empty out of sight and fill again.
  const bars = () => page.locator('.gh-strip, .gh-mix li:first-child b > div').evaluateAll(all => all.map(el => new DOMMatrix(getComputedStyle(el).transform).a))
  const full = () => page.waitForFunction(() => [...document.querySelectorAll('.gh-strip, .gh-mix li:first-child b > div')]
    .every(el => new DOMMatrix(getComputedStyle(el).transform).a > .99))
  const empty = reducedMotion === 'reduce' ? [1, 1] : [0, 0]
  assert.deepEqual(await bars(), empty)
  for (let visit = 0; visit < 2; visit++) {
    await page.evaluate(() => scrollTo({top: document.querySelector('.gh-more').getBoundingClientRect().top + scrollY - 100, behavior: 'instant'}))
    await full()
    await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}))
    await page.waitForTimeout(400)
    assert.deepEqual(await bars(), empty)
  }

  // The Motion button follows the device until it is pressed, and answers for the whole page.
  const asked = () => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  assert.equal(await page.getByRole('button', {name: 'Motion', exact: true, pressed: reducedMotion !== 'reduce'}).count(), 1)
  if (reducedMotion === 'reduce') for (const calm of [false, true]) {
    await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}))
    await page.click('#motion')
    await page.waitForFunction(want => document.documentElement.dataset.motion === want, calm ? 'off' : 'on')
    await page.waitForFunction(() => document.body.classList.contains('ready'))
    assert.equal(await asked(), calm)
    assert.equal(await page.locator('#motion').getAttribute('title'), calm ? 'Turn on motion' : 'Turn off motion')
    // The game's scenery drifts while it waits to be played, but not on a calm page.
    // Chrome may round a colour by one step between equal frames, so only visible changes count.
    const drifted = await page.locator('.game canvas').evaluate(async el => {
      const wait = ms => new Promise(done => setTimeout(done, ms))
      const picture = () => {
        const copy = Object.assign(document.createElement('canvas'), {width: el.width, height: el.height}), pen = copy.getContext('2d')
        pen.drawImage(el, 0, 0)
        return pen.getImageData(0, 0, copy.width, copy.height).data
      }
      el.scrollIntoView({block: 'center', behavior: 'instant'})
      await wait(500)
      const before = picture()
      await wait(400)
      return picture().some((value, i) => Math.abs(value - before[i]) > 16)
    })
    assert.equal(drifted, !calm, 'waiting game, calm ' + calm)
    await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}))
  }

  // The navbar initials are set in Bungee, with the blue square resting on their baseline.
  const brand = await page.locator('.bar .brand').evaluate(el => {
    const word = document.createElement('span'), line = document.createElement('i')
    line.style.display = 'inline-block'
    word.append(el.firstChild, line)
    el.prepend(word)
    const style = getComputedStyle(el), square = getComputedStyle(el, '::after')
    const off = el.getBoundingClientRect().bottom - parseFloat(square.marginBottom) - line.getBoundingClientRect().bottom
    word.replaceWith(word.firstChild)
    return {face: style.fontFamily.split(',')[0], weight: style.fontWeight, off: Math.abs(off)}
  })
  assert.deepEqual([brand.face, brand.weight], ['Bungee', '400'])
  assert(brand.off <= 1, `the logo square is ${brand.off}px off the baseline`)

  // The whole menu stays on the screen at every width between a phone and a desktop.
  for (const size of [768, 1024, 1199, 1200]) {
    await page.setViewportSize({width: size, height: 810})
    const bar = await page.evaluate(() => {
      const seen = el => el.getClientRects().length > 0, edge = document.querySelector('nav.bar').getBoundingClientRect().right
      return {menu: seen(document.querySelector('#menu')), inside: [...document.querySelectorAll('.bar .contact, .links a')].filter(seen)
        .every(el => el.getBoundingClientRect().right <= edge + 1)}
    })
    assert.deepEqual(bar, {menu: size < 1200, inside: true}, 'menu at ' + size)
    if (size !== 768) continue
    await page.click('#menu')
    assert.equal(await page.locator('.links a:visible').count(), 8)
    await page.keyboard.press('Escape')
  }

  assert.deepEqual(errors, [])
  await page.close()
  console.log('Passed', width, reducedMotion)
}

// The Motion button: both ways, remembered, whatever the device asks for, and at the same place, without a refresh or the intro.
async function verifyMotion(browser, width, device) {
  const context = await browser.newContext({viewport: {width, height: 810}, reducedMotion: device})
  const errors = [], site = 'http://portfolio.test/', what = `${width}, device ${device}`
  await context.route('**/*', route => route.request().url() === site
    ? route.fulfill({contentType: 'text/html', body: html.replace(/data-scores="[^"]*"/, 'data-scores=""')}) : route.abort())
  // Notes whether the intro's impact frame ever plays.
  await context.addInitScript(() => addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
    if (document.body.classList.contains('hit')) window.intro = true
  }).observe(document.body, {attributeFilter: ['class']})))
  const open = async () => {
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(site)
    return page
  }
  const ready = page => page.waitForFunction(() => document.body.classList.contains('ready'))
  const state = page => page.evaluate(() => ({motion: document.documentElement.dataset.motion, pressed: document.querySelector('#motion').getAttribute('aria-pressed'),
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches, style: getComputedStyle(document.documentElement).scrollBehavior, intro: !!window.intro}))
  const is = async (page, on, step) => assert.deepEqual(await state(page),
    {motion: on ? 'on' : 'off', pressed: String(on), calm: !on, style: on ? 'smooth' : 'auto', intro: false}, step + ' at ' + what)
  const place = page => page.evaluate(() => Math.round(scrollY - document.getElementById('experience').offsetTop))
  const heights = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.hero, .panel, #certifications, #py-footer')].map(el => [el.id, el.offsetHeight])))
  // The page itself must stay: a new one would need another click before it may make a sound.
  const press = async (page, how) => {
    await page.evaluate(() => { window.before = true })
    await how()
    await page.waitForTimeout(300)
    assert(await page.evaluate(() => window.before), 'the page was refreshed at ' + what)
  }
  const refresh = async page => {
    await page.reload()
    await ready(page)
    await page.waitForTimeout(300)
  }

  let page = await open(), on = device === 'no-preference'
  assert.equal(await page.locator('#motion').isVisible(), !on, 'the button shows during the splash')
  await page.keyboard.press('Escape')
  await ready(page)
  await is(page, on, 'first visit')
  const size = await page.evaluate(() => ['#motion', '#sound'].map(id => { const r = document.querySelector(id).getBoundingClientRect(); return [r.width, r.height, r.top] }))
  assert.deepEqual(size[0], size[1])
  assert(size[0][0] >= 44 && size[0][1] >= 44)
  const covered = () => page.evaluate(() => {
    const boxes = ['#motion', '#sound'].map(id => document.querySelector(id).getBoundingClientRect())
    return [...document.querySelectorAll('.hero-actions > *, .hud .br, #py-footer a, #py-footer button, #sound, #motion')].filter(el => el.checkVisibility() && boxes.some((b, i) => {
      const r = el.getBoundingClientRect()
      return el.id !== ['motion', 'sound'][i] && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
    })).map(el => el.className || el.id)
  })
  for (const top of [0, 1e6]) {
    await page.evaluate(top => scrollTo({top, behavior: 'instant'}), top)
    await page.waitForTimeout(100)
    assert.deepEqual(await covered(), [], 'the pair covers something at ' + what)
  }

  const tall = {[on]: await heights(page)}
  await page.evaluate(() => scrollTo({top: document.getElementById('experience').offsetTop + 90, behavior: 'instant'}))
  await page.waitForTimeout(400)
  // By keyboard; then a refresh; then back by click.
  await page.locator('#motion').focus()
  await press(page, () => page.keyboard.press('Enter'))
  await is(page, !on, 'after the first press')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'motion')
  assert(Math.abs(await place(page) - 90) <= 2, `the page moved to ${await place(page)} at ${what}`)
  tall[!on] = await heights(page)
  // On a wide screen the archive scrolls through its drawers with motion on, and only there is it longer.
  if (width >= 1024) {
    assert(tall[true].archive > tall[false].archive)
    delete tall[true].archive
    delete tall[false].archive
  }
  assert.deepEqual(tall[true], tall[false], 'sections change height at ' + what)
  await refresh(page)
  await is(page, !on, 'after a refresh')
  // The choice holds when the device changes its mind.
  await page.emulateMedia({reducedMotion: on ? 'reduce' : 'no-preference'})
  await page.waitForTimeout(300)
  await is(page, !on, 'after the device changed')
  await page.emulateMedia({reducedMotion: device})
  await press(page, () => page.locator('#motion').evaluate(el => el.click()))
  await is(page, on, 'after the second press')
  await refresh(page)
  await is(page, on, 'after another refresh')
  await page.evaluate(() => localStorage.setItem('py-motion', 'off'))
  await page.close()
  // A later visit with motion off opens on the finished page.
  page = await open()
  await ready(page)
  await is(page, false, 'a new visit with motion off')
  // From deep in the long archive, motion off lands on the archive and not on what follows it.
  if (width >= 1024) {
    await press(page, () => page.locator('#motion').evaluate(el => el.click()))
    await page.keyboard.press('Shift')   // a visitor's own move, so the page stops holding its place
    await page.evaluate(() => { const el = document.getElementById('archive'); scrollTo({top: el.offsetTop + el.offsetHeight / 2, behavior: 'instant'}) })
    await page.waitForTimeout(400)
    await press(page, () => page.locator('#motion').evaluate(el => el.click()))
    assert.equal(await page.locator('.links [aria-current]').getAttribute('href'), '#archive')
  }
  // Without a choice an open page follows the device.
  await page.evaluate(() => localStorage.removeItem('py-motion'))
  await refresh(page)
  await is(page, on, 'no choice')
  for (const now of [!on, on]) {
    await press(page, () => page.emulateMedia({reducedMotion: now ? 'no-preference' : 'reduce'}))
    await is(page, now, 'following the device')
  }
  assert.deepEqual(errors, [])
  await context.close()
  console.log('Passed the motion button', what)
}

// build.cjs shows the Resume button only while its file is in public/. Both bars are built here, whichever one is live.
async function verifyResume(browser, there) {
  const built = resolve(tmpdir(), `py-resume-${there}-${process.pid}.html`)
  execFileSync(process.execPath, ['build.cjs'], {cwd: __dirname, env: {...process.env, RESUME: there ? 'package.json' : 'no-such-file.pdf', OUT: built}})
  const body = readFileSync(built, 'utf8').replace(/data-scores="[^"]*"/, 'data-scores=""')
  unlinkSync(built)
  const page = await browser.newPage({viewport: {width: 1280, height: 810}, reducedMotion: 'reduce'})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const {hostname, pathname} = new URL(route.request().url())
    if (hostname !== 'portfolio.test') return route.abort()
    if (pathname === '/') return route.fulfill({contentType: 'text/html', body})
    return pathname === '/' + RESUME ? route.fulfill({contentType: 'application/pdf', body: '%PDF-1.4 test'}) : route.fulfill({status: 404})
  })
  await page.goto('http://portfolio.test/')
  await page.waitForFunction(() => document.body.classList.contains('ready'))
  await page.waitForSelector('nav.bar')
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('.resume').count(), there ? 2 : 0)
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('.resume:visible')])
    assert.equal(file.suggestedFilename(), RESUME)
    assert.equal(await page.locator('.links [aria-current]').getAttribute('href'), '#home')
  }
  for (const width of [1920, 1440, 1366, 1280, 1200, 1199, 1024, 768, 520, 519, 375, 320]) {
    await page.setViewportSize({width, height: 568})
    const bar = await page.evaluate(() => {
      const edge = document.querySelector('nav.bar').getBoundingClientRect()
      const items = [...document.querySelectorAll('.bar a, .bar button')].filter(el => el.getClientRects().length)
        .map(el => ({name: el.textContent.trim(), box: el.getBoundingClientRect()})).sort((a, b) => a.box.left - b.box.left)
      return {names: items.map(item => item.name).join(' '), low: items.filter(({box}) => box.height < 43.5).length,
        clash: items.filter(({box}, i) => box.right > (items[i + 1]?.box.left ?? edge.right + 1) || box.left < edge.left - 1).map(item => item.name),
        wide: document.documentElement.scrollWidth > document.documentElement.clientWidth}
    })
    const full = width >= 1200, beside = there && width >= 520
    assert.deepEqual(bar, {names: 'PY ' + (full ? 'Home Work Archive Experience Analytics Recognition Leadership About ' : '') +
      (beside ? 'Resume ' : '') + 'Contact' + (full ? '' : ' Menu'), low: 0, clash: [], wide: false}, `bar at ${width}, resume ${there}`)
    if (there && width === 1280) await download()
    if (width >= 520) continue
    await page.click('#menu')
    assert.equal(await page.locator('.links a[href^="#"]:visible').count(), 8)
    assert.equal(await page.locator('.links .resume:visible').count(), there ? 1 : 0)
    if (there) {
      assert(await page.locator('.links .resume').evaluate(el => el.getBoundingClientRect().bottom < innerHeight), 'Resume is below the screen at ' + width)
      await download()
    } else await page.keyboard.press('Escape')
    assert.equal(await page.getAttribute('#menu', 'aria-expanded'), 'false')
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Passed the bar', there ? 'with' : 'without', 'a resume')
}

// The page must cost next to nothing while nobody touches it, and a change in one place must not restyle all of it.
async function verifyRest(browser, reducedMotion) {
  const calm = reducedMotion === 'reduce', page = await browser.newPage({viewport: {width: 1280, height: 810}, reducedMotion})
  await page.route('https://script.google.com/**', route => route.abort())
  await page.addInitScript(() => {
    sessionStorage.setItem('py-splash-seen', '1')
    window.count = {frames: 0, scene: 0, dust: 0}
    const next = requestAnimationFrame, clear = CanvasRenderingContext2D.prototype.clearRect
    window.requestAnimationFrame = run => { count.frames++; return next(run) }
    CanvasRenderingContext2D.prototype.clearRect = function (...box) {
      if (this.canvas.id === 'scene') count.scene++
      if (this.canvas.className === 'dust') count.dust++
      return clear.apply(this, box)
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => document.body.classList.contains('ready'))
  // html:has() and body:has() make the browser restyle everything at every change in the page.
  assert.deepEqual(await page.evaluate(() => {
    const found = [], read = rules => { for (const rule of rules) { if (/(^|[\s,(])(html|body|:root)[^\s,>+~]*:has\(/.test(rule.selectorText || '')) found.push(rule.selectorText); if (rule.cssRules) read(rule.cssRules) } }
    for (const sheet of document.styleSheets) read(sheet.cssRules)
    return found
  }), [], 'a rule looks for something anywhere in the page')
  const rest = async (where, most) => {
    await page.evaluate(top => scrollTo({top: top < 0 ? document.documentElement.scrollHeight : top, behavior: 'instant'}), where)
    await page.waitForTimeout(6000)   // titles decode and the shape locks in
    const got = await page.evaluate(async () => {
      const before = {...count}
      await new Promise(done => setTimeout(done, 1500))
      return Object.fromEntries(Object.entries(count).map(([name, n]) => [name, n - before[name]]))
    })
    assert(got.scene <= most, `the scene was drawn ${got.scene} times in 1.5 s at rest at ${where}, calm: ${calm}`)
    if (where >= 0) assert(got.frames <= most + 3, `${got.frames} frames were asked for in 1.5 s at rest at ${where}, calm: ${calm}`)
    assert.equal(got.dust, 0, 'the hidden footer dust is drawn')
  }
  // With motion the background drifts, redrawn at most every 25 ms by the clock however fast the display is.
  const top = await page.evaluate(() => document.getElementById('experience').offsetTop)
  await rest(top, calm ? 0 : 60)
  await rest(-1, 0)   // the footer covers the scene
  // It wakes again for the visitor, at a place it has not drawn yet.
  const asleep = await page.evaluate(() => count.scene)
  await page.evaluate(top => scrollTo({top, behavior: 'instant'}), top + 200)
  await page.waitForFunction(was => count.scene > was, asleep)
  await page.close()
  console.log('Passed the page at rest', calm ? 'without' : 'with', 'motion')
}

// Escape while the fonts still load must not start the scene before the page is laid out.
async function verifyEarly(browser) {
  const page = await browser.newPage({viewport: {width: 1280, height: 810}}), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('https://script.google.com/**', route => route.abort())
  await page.addInitScript(() => {
    const load = document.fonts.load.bind(document.fonts), timer = setTimeout
    document.fonts.load = (...font) => new Promise(done => { window.fontsReady = done }).then(() => load(...font))
    window.setTimeout = (run, ms, ...rest) => timer(run, ms === 1800 ? 20000 : ms, ...rest)   // the page gives up on fonts after 1.8 s
  })
  await page.goto(url)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Shift')
  await page.waitForTimeout(200)
  await page.evaluate(() => fontsReady())
  await page.waitForFunction(() => document.body.classList.contains('ready'))
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Passed an early Escape')
}

async function run() {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    await Promise.all([verify(browser, 1280, 'no-preference'), verify(browser, 375, 'reduce')])
    await Promise.all([verifyResume(browser, true), verifyResume(browser, false)])
    await verifyEarly(browser)
    await Promise.all([verifyRest(browser, 'no-preference'), verifyRest(browser, 'reduce')])
    for (const device of ['no-preference', 'reduce']) await Promise.all([verifyMotion(browser, 1280, device), verifyMotion(browser, 375, device)])
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })


