// Checks the contact form and endorsements against a pretend Google Sheet. The real one is never called.
// node verify-contact.cjs [page.html]   (SHOTS=<folder> also saves screenshots)
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve, join} = require('node:path')
const {chromium} = require('playwright-core')
const site = 'http://portfolio.test/', sheet = 'https://sheet.test/exec', shots = process.env.SHOTS
const html = readFileSync(resolve(__dirname, process.argv[2] || 'py-splash-v5.html'), 'utf8').replace(/data-scores="[^"]*"/, `data-scores="${sheet}"`)
const cors = {'access-control-allow-origin': '*'}

async function start(browser, width, {height = 760, motion = 'reduce', forms = true, views} = {}) {
  const page = await browser.newPage({viewport: {width, height}, reducedMotion: motion})
  page.setDefaultTimeout(20000)
  const state = {page, posts: [], errors: [], answer: () => ({sent: true}), reads: 0}
  page.on('pageerror', error => state.errors.push(error.message))
  await page.route('https://script.google.com/**', route => route.abort())
  await page.route(site, route => route.fulfill({contentType: 'text/html', body: html}))
  await page.route(sheet + '**', async route => {
    const request = route.request(), body = request.postData()
    if (!body) {
      state.reads++
      const url = request.url()
      if (views && url.includes('views')) return views(route)
      return route.fulfill({headers: cors, json: url.includes('views') ? {views: 5, ...(forms && {forms: true})} : url.includes('endorsements') ? {endorsements: []} : {scores: []}})
    }
    state.posts.push({body: JSON.parse(body), type: request.headers()['content-type']})
    const reply = await state.answer()
    return reply ? route.fulfill({headers: cors, json: reply}) : route.abort()
  })
  await page.goto(site)
  await page.waitForFunction(() => document.body.classList.contains('ready'))
  await page.waitForTimeout(1200)   // the form asks the sheet once the page is idle
  // Records whether a mail link was taken over, and keeps the browser from opening a mail app.
  await page.evaluate(() => addEventListener('click', e => {
    if (!e.target.closest('a[href^="mailto:"]')) return
    window.taken = e.defaultPrevented
    e.preventDefault()
  }))
  return state
}
const box = page => page.locator('dialog.cf')
const isOpen = page => box(page).evaluate(el => el.open)
const shot = async (page, name) => { if (shots) await page.screenshot({path: join(shots, name + '.png')}) }
// How many quotes QUOTES in endorsements.tsx holds. Raise it only for words a client really sent.
const PASSED_ON = 0
// Two clients, as facts: whatever the Sheet does, and never as a quotation.
const clients = async (page, what) => {
  assert.deepEqual(await page.locator('.en-clients li').evaluateAll(all => all.map(li => [...li.children].map(el => el.textContent.trim()).concat(li.querySelector('a').href))), [
    ['Ronit Gadiya', 'RenewEnergy Solutions', 'Website for a solar installation company in Maharashtra.', 'Visit site', 'https://www.renewsolar.co.in/'],
    ['Chirag Gadiya', 'Owner, CoZeo', 'Online streetwear store.', 'Visit site', 'https://cozeo.vercel.app/'],
  ], what)
  assert.equal(await page.locator('.en-clients :is(blockquote, q, figure)').count(), 0)
  assert(await page.locator('.en-clients').evaluate(list => [...list.querySelectorAll('h4, strong, p, a')].every(el =>
    parseFloat(getComputedStyle(el).fontSize) >= 15 && el.scrollWidth <= el.clientWidth + 1 && (el.tagName !== 'A' || el.offsetHeight >= 44))), what + ': client text or links too small')
  const tops = await page.locator('.en-clients li').evaluateAll(all => all.map(li => li.offsetTop))
  assert.equal(tops[0] === tops[1], page.viewportSize().width >= 768, what + ': wrong number of columns')
}
const fits = async (page, what) => assert.deepEqual(await box(page).evaluate(el => {
  const r = el.getBoundingClientRect(), body = el.querySelector('.cf-body')
  return [r.left >= 0, r.right <= innerWidth, r.top >= 0, r.bottom <= innerHeight, body.scrollWidth <= body.clientWidth,
    document.documentElement.scrollWidth <= innerWidth]
}), Array(6).fill(true), what + ' does not fit')

async function verify(browser, width) {
  const s = await start(browser, width), {page} = s
  const send = page.locator('.cf-send'), name = page.locator('#cf-name'), email = page.locator('#cf-email'), role = page.locator('#cf-role'), text = page.locator('#cf-text')

  // Every mail link opens the form; closing it returns focus to that link.
  const links = page.locator('a[href^="mailto:"]')
  const total = await links.count()
  let opened = 0
  for (let i = 0; i < total; i++) {
    const link = links.nth(i)
    if (!await link.isVisible()) continue
    await link.click()
    assert(await isOpen(page), 'link ' + i + ' did not open the form')
    assert.equal(await page.evaluate(() => window.taken), true)
    if (i % 2) await page.keyboard.press('Escape')
    else await page.getByRole('button', {name: 'Close'}).click()
    assert(!await isOpen(page))
    assert(await link.evaluate(el => el === document.activeElement), 'focus did not return to link ' + i)
    opened++
  }
  assert(opened >= 3, 'only ' + opened + ' visible mail links')
  const link = page.locator('a.mail')
  // A modified click is left to the browser.
  await link.click({modifiers: ['Control']})
  assert.equal(await page.evaluate(() => window.taken), false)
  assert(!await isOpen(page))
  for (const other of page.context().pages()) if (other !== page) await other.close()

  // Keyboard only: open, choose a kind with the arrows, and get told what is missing.
  await link.focus()
  await page.keyboard.press('Enter')
  assert(await isOpen(page))
  await fits(page, 'the form')
  await shot(page, 'form-' + width)
  const scrolled = await page.evaluate(() => scrollY)
  await send.focus()
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('.cf-error').count(), 3)
  assert(await name.evaluate(el => el === document.activeElement), 'first wrong field is not focused')
  assert.equal(s.posts.length, 0)
  await shot(page, 'errors-' + width)
  await page.keyboard.type('Ana')
  assert.equal(await page.locator('#cf-name-error').count(), 0)
  await page.keyboard.press('Tab')
  await page.keyboard.type('ana@')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('#cf-email-error').textContent(), 'Use an address like name@example.com.')
  await email.fill('ana@example.com')
  assert.equal(await page.locator('#cf-email-error').count(), 0)
  await text.fill('A message that is long enough.')
  // Focus stays inside the dialog.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    assert(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog.cf')), 'focus left the dialog')
    assert.notEqual(await page.evaluate(() => document.activeElement.name), 'website')
  }

  // The draft survives closing.
  await page.keyboard.press('Escape')
  await link.click()
  assert.equal(await text.inputValue(), 'A message that is long enough.')
  assert.match(await page.evaluate(() => sessionStorage.getItem('py-contact')), /ana@example\.com/)

  // A refusal and a dead connection both keep the words.
  s.answer = () => ({error: 'Too many messages right now. Try again in a minute.'})
  await send.click()
  await page.locator('.cf-failed').waitFor()
  assert.match(await page.locator('.cf-failed').textContent(), /was not sent\. Too many messages right now/)
  assert.equal(await send.textContent(), 'Try again')
  s.answer = () => null
  await send.click()
  await page.waitForFunction(() => document.querySelector('.cf-failed')?.textContent.includes('Your words are still here.'))
  assert.equal(await text.inputValue(), 'A message that is long enough.')
  assert.equal(await page.locator('.cf-address').textContent(), await link.evaluate(el => el.href.slice(7)))
  await page.getByRole('button', {name: 'Copy address'}).click()
  await page.waitForFunction(() => /Copied|Select the address/.test(document.querySelector(".cf-failed").textContent))
  await send.scrollIntoViewIfNeeded()
  await shot(page, 'failed-' + width)

  // Sending shows its state and cannot be sent twice.
  let release
  s.answer = () => new Promise(done => { release = done })
  const before = s.posts.length
  await send.click()
  assert.equal(await send.textContent(), 'Sending message…')
  await send.click({force: true})
  await text.press('Control+Enter')
  await send.press('Enter')
  await page.waitForTimeout(200)
  assert.equal(s.posts.length, before + 1)
  release({sent: true})
  await page.locator('.cf-done').waitFor()
  assert.deepEqual(s.posts.at(-1).body, {message: {kind: 'message', name: 'Ana', email: 'ana@example.com', role: '', text: 'A message that is long enough.', website: ''}})
  assert.match(s.posts.at(-1).type, /^text\/plain/)
  assert.equal(await page.evaluate(() => sessionStorage.getItem('py-contact')), null)
  await shot(page, 'sent-' + width)
  await page.keyboard.press('Enter')   // the Close button has focus
  assert(!await isOpen(page))
  assert(await link.evaluate(el => el === document.activeElement))

  // Endorsement: role is required, email is not. The hidden field goes along for the server to check.
  await link.click()
  assert.equal(await text.inputValue(), '')
  await page.locator('.cf-kinds input:checked').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await send.textContent(), 'Send endorsement')
  await name.fill('Ben')
  await text.fill('Good to build with at a hackathon.')
  await send.click()
  assert(await role.evaluate(el => el === document.activeElement))
  assert.equal(await page.locator('.cf-error').count(), 1)
  await role.fill('Teammate')
  const trap = await page.locator('[name=website]').evaluate(el => ({x: el.getBoundingClientRect().right, tab: el.tabIndex, hidden: el.getAttribute('aria-hidden'), display: getComputedStyle(el).display}))
  assert(trap.x < 0 && trap.tab === -1 && trap.hidden === 'true' && trap.display !== 'none')
  await shot(page, 'endorsement-' + width)
  await page.locator('[name=website]').evaluate(el => { el.value = 'http://bot.test' })
  s.answer = () => ({sent: true})
  await send.click()
  await page.locator('.cf-done').waitFor()
  assert.equal(s.posts.at(-1).body.message.kind, 'endorsement')
  assert.equal(s.posts.at(-1).body.message.website, 'http://bot.test')
  assert.match(await page.locator('.cf-done').textContent(), /once I've approved it/)

  // Backdrop closes, and the page has not moved.
  await page.mouse.click(2, 2)
  assert(!await isOpen(page))

  // The invitation in Analytics opens the form ready for an endorsement; other links ask for a message.
  await page.evaluate(() => document.querySelector('.en').scrollIntoView())
  const invite = page.locator('#analytics [data-endorse]')
  await invite.waitFor()
  // One quiet line: no box around it, readable, and easy to tap.
  const line = await page.locator('.en-ask').evaluate(el => {
    const a = el.querySelector('a'), look = getComputedStyle(el), link = getComputedStyle(a)
    return {text: el.textContent, high: el.offsetHeight, tap: a.getBoundingClientRect().height, sizes: [look, link].map(l => parseFloat(l.fontSize)),
      plain: [look, link].every(l => l.backgroundColor === 'rgba(0, 0, 0, 0)' && l.borderTopWidth === '0px' && l.boxShadow === 'none')}
  })
  assert.equal(line.text, 'Worked with me? Write an endorsement')
  assert(line.high <= 48 && line.tap >= 44 && line.plain && line.sizes.every(size => size >= 15 && size <= 17), JSON.stringify(line))
  assert.equal(await page.locator('.en blockquote').count(), PASSED_ON)
  if (!PASSED_ON) {
    await clients(page, 'page ' + width)
    // Neither client has sent any words: each is in the page once, on their card.
    for (const who of ['Ronit Gadiya', 'Chirag Gadiya']) assert.equal(html.split(who).length, 2, who + ' is in the page more than once')
  }
  await shot(page, 'clients-' + width)
  await invite.click()
  assert.equal(await send.textContent(), 'Send endorsement')
  assert.equal(await page.locator('#cf-title').textContent(), 'Write an endorsement')
  await page.keyboard.press('Escape')
  await page.evaluate(y => scrollTo(0, y), scrolled)
  await link.click()
  assert(Math.abs(await page.evaluate(() => scrollY) - scrolled) < 2, 'the page moved')
  await page.keyboard.press('Escape')

  // A short screen, as with a phone keyboard open: the form scrolls inside itself.
  await link.click()
  await page.setViewportSize({width, height: 380})
  await page.waitForTimeout(300)
  await fits(page, 'the form on a short screen')
  await send.scrollIntoViewIfNeeded()
  assert(await send.isVisible())
  await shot(page, 'short-' + width)
  for (const input of await page.locator('.cf input:not([type=radio],.cf-web), .cf textarea').all())
    assert(await input.evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
  assert.deepEqual(s.errors, [])
  await page.close()
  console.log('Passed contact form', width, `(${opened} of ${total} mail links visible)`)
}

// With motion on: the wheel scrolls the dialog only, and the ordinary pointer shows inside it.
async function pointer(browser) {
  const s = await start(browser, 1280, {height: 420, motion: 'no-preference'}), {page} = s
  await page.locator('a.mail').click()
  await page.waitForTimeout(600)
  const y = await page.evaluate(() => scrollY)
  const locked = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden')
  assert(await locked(), 'the page behind the dialog can scroll')
  await page.locator('.cf-body').hover()
  assert.equal(await page.locator('#cursor').evaluate(el => getComputedStyle(el).visibility), 'hidden')
  assert.equal(await page.locator('.cf-body').evaluate(el => getComputedStyle(el).cursor), 'auto')
  assert.equal(await page.locator('#cf-name').evaluate(el => getComputedStyle(el).cursor), 'text')
  await page.mouse.wheel(0, 240)
  await page.waitForTimeout(500)
  assert(await page.locator('.cf-body').evaluate(el => el.scrollTop > 0), 'the wheel did not scroll the form')
  for (const [x, dy] of [[640, 1200], [20, 240], [20, -240]]) {
    await page.mouse.move(x, 200)
    await page.mouse.wheel(0, dy)
    await page.waitForTimeout(500)
  }
  assert.equal(await page.evaluate(() => scrollY), y, 'the wheel moved the page')
  await page.keyboard.press('Escape')
  await page.mouse.move(600, 210)
  assert(!await locked(), 'the page stays locked after the dialog')
  assert.notEqual(await page.locator('#cursor').evaluate(el => getComputedStyle(el).visibility), 'hidden')
  assert.deepEqual(s.errors, [])
  await page.close()
  console.log('Passed wheel and pointer')
}

// Without a script that takes messages, every mail link shows the ways to write that work without it.
async function ways(browser, width, label, options) {
  const s = await start(browser, width, options), {page} = s
  assert(s.reads > 0)
  const links = page.locator('a[href^="mailto:"]'), total = await links.count()
  let opened = 0
  for (let i = 0; i < total; i++) {
    const link = links.nth(i)
    if (!await link.isVisible()) continue
    if (i % 2) await link.click()
    else { await link.focus(); await page.keyboard.press('Enter') }
    assert(await isOpen(page), label + ': link ' + i + ' did nothing')
    assert.equal(await page.evaluate(() => window.taken), true)
    assert.equal(await page.locator('.cf form').count(), 0)
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Copy address')
    await page.keyboard.press('Escape')
    assert(await link.evaluate(el => el === document.activeElement), 'focus did not return to link ' + i)
    opened++
  }
  assert(opened >= 3, 'only ' + opened + ' visible mail links')
  const link = page.locator('a.mail'), address = await link.evaluate(el => el.href.slice(7))
  await link.click({modifiers: ['Control']})
  assert.equal(await page.evaluate(() => window.taken), false)
  assert(!await isOpen(page))
  for (const other of page.context().pages()) if (other !== page) await other.close()

  await link.click()
  await fits(page, 'the ways to write')
  assert.equal(await page.locator('#cf-title').textContent(), 'Email me')
  assert.equal(await page.locator('.cf-address').textContent(), address)
  await shot(page, label + '-' + width)
  const gmail = page.getByRole('link', {name: 'Open in Gmail (new tab)'}), app = page.getByRole('link', {name: 'Open mail app'})
  const to = new URL(await gmail.getAttribute('href'))
  assert.equal(to.origin + to.pathname, 'https://mail.google.com/mail/')
  assert.deepEqual([to.searchParams.get('view'), to.searchParams.get('to')], ['cm', address])
  assert.deepEqual(await gmail.evaluate(el => [el.target, el.rel]), ['_blank', 'noopener'])
  // The dialog's own mail link is the browser's to open.
  assert.equal(await app.getAttribute('href'), 'mailto:' + address)
  await app.click()
  assert.equal(await page.evaluate(() => window.taken), false)
  assert(await isOpen(page))
  // Tab goes from copying to Gmail to the mail app and stays in the dialog.
  await page.locator('.cf-ways button').focus()
  await page.keyboard.press('Tab')
  assert(await gmail.evaluate(el => el === document.activeElement))
  await page.keyboard.press('Tab')
  assert(await app.evaluate(el => el === document.activeElement))
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    assert(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog.cf')), 'focus left the dialog')
  }
  // Copying says so, and says what to do when the browser refuses.
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => { window.wrote = text }}}) })
  await page.getByRole('button', {name: 'Copy address'}).click()
  await page.getByRole('button', {name: 'Copied'}).waitFor()
  assert.equal(await page.evaluate(() => window.wrote), address)
  assert.equal(await page.locator('.cf-ways [role=status]').textContent(), 'Copied')
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('refused') } })
  await page.getByRole('button', {name: 'Copied'}).click()
  await page.getByText('Select the address to copy it').waitFor()
  await fits(page, 'the ways to write after copying')
  await page.setViewportSize({width, height: 300})
  await page.waitForTimeout(300)
  await fits(page, 'the ways to write on a short screen')
  await page.keyboard.press('Escape')
  assert.equal(s.posts.length, 0)
  assert.deepEqual(s.errors, [])
  await page.close()
  console.log('Passed ways to write,', label, width, `(${opened} of ${total} mail links visible)`)
}

// A slow answer never swaps what a visitor is looking at; the form shows at the next opening.
async function late(browser) {
  let answer
  const s = await start(browser, 1280, {views: route => { answer = () => route.fulfill({headers: cors, json: {views: 5, forms: true}}) }}), {page} = s
  await page.locator('a.mail').click()
  assert.equal(await page.locator('.cf-ways').count(), 1)
  await answer()
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.cf-ways').count(), 1, 'the dialog changed while open')
  await page.keyboard.press('Escape')
  await page.locator('a.mail').click()
  assert.equal(await page.locator('.cf form').count(), 1)
  assert(await page.locator('#cf-name').evaluate(el => el === document.activeElement))
  assert.deepEqual(s.errors, [])
  await page.close()
  console.log('Passed late answer')
}

// The browser reports a closed dialog a moment later. That must not take focus from where the visitor went next.
async function moved(browser) {
  const {page, errors} = await start(browser, 1280)
  await page.evaluate(() => addEventListener('close', e => {
    if (!e.isTrusted || !e.target.matches('dialog.cf')) return
    e.stopImmediatePropagation()
    window.held = () => e.target.dispatchEvent(new Event('close'))
  }, true))
  const first = page.locator('.contact').first(), next = page.locator('a.mail'), has = link => link.evaluate(el => el === document.activeElement)
  for (const close of [() => page.keyboard.press('Escape'), () => page.getByRole('button', {name: 'Close'}).click(), () => page.mouse.click(2, 2)]) {
    await page.evaluate(() => { window.held = null; document.activeElement.blur() })
    await first.click()
    assert(await isOpen(page))
    await close()
    assert(!await isOpen(page))
    assert(await has(first), 'focus did not return at once')
    await page.waitForFunction(() => window.held)
    await next.focus()
    await page.evaluate(() => held())
    assert(await has(next), 'closing took the focus back')
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Passed focus after closing')
}

// Without JavaScript every mail link is still an ordinary mail link.
async function plain(browser) {
  const context = await browser.newContext({javaScriptEnabled: false}), page = await context.newPage()
  await page.route('**/*', route => route.request().url() === site ? route.fulfill({contentType: 'text/html', body: html}) : route.abort())
  await page.goto(site)
  const links = await page.locator('a[href^="mailto:"]').evaluateAll(all => all.map(el => el.getAttribute('href')))
  assert(links.length >= 3 && links.every(href => /^mailto:[^@\s]+@[^@\s]+$/.test(href)))
  await context.close()
  console.log('Passed mail links without JavaScript')
}

// Endorsements on a page of their own, at the end of a two column grid like #analytics. The quotes and people are made up here.
async function part(own) {
  const out = (await require('esbuild').build({
    stdin: {resolveDir: __dirname, loader: 'jsx', contents: `import {createRoot} from 'react-dom/client'
      import Endorsements from './components/ui/endorsements'
      createRoot(document.getElementById('here')).render(<Endorsements/>)`},
    outfile: 'x.js', bundle: true, jsx: 'automatic', write: false, define: {'process.env.NODE_ENV': '"production"'},
    // Stands in for words the owner typed into the code.
    plugins: [{name: 'own', setup: build => build.onLoad({filter: /endorsements\.tsx$/}, ({path}) => {
      const code = readFileSync(path, 'utf8'), contents = code.replace(/const QUOTES:Quote\[\]=\[[\s\S]*?\]\r?\n/, () => `const QUOTES:Quote[]=${JSON.stringify(own)}\n`)
      assert(contents.includes('const QUOTES:Quote[]=' + JSON.stringify(own) + '\n'), 'QUOTES was not found')
      return {contents, loader: 'tsx'}
    })}],
  })).outputFiles
  const file = ext => out.find(one => one.path.endsWith(ext)).text
  const template = readFileSync(resolve(__dirname, 'splash.template.html'), 'utf8')
  // The page's colours and its rules for small links and their arrow.
  const theme = template.match(/:root\{[\s\S]*?\}/)[0] + template.match(/^ {2}\S*[^\n]*\.out(?: svg)?\{[^\n]*\}/gm).join('')
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${theme}
    *{box-sizing:border-box}body{margin:0;padding:16px;background:var(--concrete)}.panel p:not(.meta){font:400 18px/1.55 Arial,sans-serif;max-width:56ch;margin:16px 0}${file('.css')}</style>
    <div class="board" data-scores="${sheet}"></div><div style="height:2000px"></div>
    <div id="here" class="panel" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);column-gap:5vw"></div>
    <script>${file('.js')}</script>`
}

async function quotes(browser, width) {
  const list = [
    {name: 'Test Person', role: 'Made up role', text: '"Pretend words used only by this check."'},
    {name: '<img src=x onerror=alert(1)>', role: '', text: '<b>not bold</b> ' + 'w'.repeat(200), href: 'javascript:alert(1)'},
    {name: 'Third Middle Sample', role: 'Another made up role', text: 'Line one\n\nLine two'},
    {name: 'Long Test', role: 'The longest text the form takes', text: 'Pretend words. '.repeat(134).slice(0, 1999) + '.'},
  ]
  const own = {name: 'Test Person', role: 'Made up project', text: 'Pretend  words used only by this check.', href: 'https://example.com/'}
  const empty = await part([]), typed = await part([own])
  for (const [label, body, reply, count] of [
    ['some', empty, {endorsements: list}, 4], ['one', empty, {endorsements: [list[0]]}, 1], ['none', empty, {endorsements: []}, 0],
    ['old', empty, {scores: []}, 0], ['down', empty, null, 0],
    ['typed, script down', typed, null, 1], ['typed, same again', typed, {endorsements: list}, 4],
  ]) {
    const page = await browser.newPage({viewport: {width, height: 760}, hasTouch: true, reducedMotion: label === 'some' ? 'reduce' : 'no-preference'})
    const errors = []
    let asked = 0
    page.on('pageerror', error => errors.push(error.message))
    page.on('dialog', d => { errors.push('script ran'); d.dismiss() })
    await page.route(site, route => route.fulfill({contentType: 'text/html', body}))
    await page.route(sheet + '**', route => { asked++; return reply ? route.fulfill({headers: cors, json: reply}) : route.abort() })
    await page.goto(site)
    await page.waitForTimeout(300)
    assert.equal(asked, 0, 'asked before its place was near')
    if (body === empty) await clients(page, label + ' before the answer')
    const high = () => page.locator('.en').evaluate(el => el.offsetHeight), before = await high()
    await page.evaluate(() => scrollTo(0, 1e6))
    await page.waitForTimeout(500)
    assert.equal(asked, 1)
    // The invitation shows only with a script that keeps endorsements.
    assert.equal(await page.locator('.en-ask').count(), Number(!!reply?.endorsements), label)
    assert.equal(await page.locator('.en blockquote').count(), count, label)
    assert.equal(await page.locator('.en h3').textContent(), count ? 'Endorsements' : 'Clients')
    assert.equal(await page.locator('.en-steps, .en-line').count(), count > 1 ? 2 : 0, label)
    if (count) assert.equal(await page.locator('.en-clients').count(), 0)
    else {
      await clients(page, label)
      assert.equal(await high(), before, label + ': the answer moved the page')
    }
    const on = page.locator('.en-slides figure[data-on]')
    const shows = async i => {
      assert.equal(await on.count(), 1)
      assert.equal(await page.locator('.en-slides figure').evaluateAll(all => all.findIndex(el => 'on' in el.dataset)), i, label)
      assert.deepEqual(await page.locator('.en-slides figure').evaluateAll(all => all.map(el => getComputedStyle(el).visibility)),
        Array.from({length: count}, (_, k) => k === i ? 'visible' : 'hidden'))
      if (count > 1) assert.equal(await page.locator('.en-steps span').textContent(), `0${i + 1} / 0${count}`)
    }
    if (count) {
      await shows(0)
      assert.equal(await on.locator('blockquote').textContent(), body === typed ? '“' + own.text + '”' : '“Pretend words used only by this check.”')
      assert.equal(await on.locator('b').textContent(), 'TP')
      // Only a link typed into the code is ever followed.
      assert.deepEqual(await page.locator('.en-slides a').evaluateAll(all => all.map(a => a.href)), body === typed ? [own.href] : [])
      if (body === typed) assert.equal(await on.locator('span').textContent(), own.role)
    }
    if (count > 1) {
      assert.equal(await page.locator('.en-slides :is(img, blockquote b)').count(), 0)
      assert.equal(await page.locator('.en-slides').getAttribute('aria-live'), 'off')
      const next = page.getByRole('button', {name: 'Next endorsement'}), back = page.getByRole('button', {name: 'Previous endorsement'})
      for (const button of [next, back]) assert(await button.evaluate(el => el.offsetWidth >= 44 && el.offsetHeight >= 44))
      await next.scrollIntoViewIfNeeded()   // a click would scroll there itself
      const height = await high(), top = await page.evaluate(() => scrollY), filled = () => page.locator('.en-line i').evaluate(el => el.style.transform)
      const same = async i => {
        await shows(i)
        assert.equal(await high(), height, 'quote ' + (i + 1) + ' changed the height')
        assert.equal(await page.evaluate(() => scrollY), top, 'the page moved')
        assert.equal(await filled(), `scaleX(${(i + 1) / count})`)
        // Every word is inside the panel, and nothing lies over the steps.
        assert(await page.evaluate(() => {
          const box = el => el.getBoundingClientRect(), panel = box(document.querySelector('.en-slider')), steps = box(document.querySelector('.en-steps'))
          return document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-on] :is(p, b, strong, span)')].every(el => {
            const range = document.createRange()
            range.selectNodeContents(el)
            const r = range.getBoundingClientRect()
            return r.left >= panel.left && r.right <= panel.right && r.top >= panel.top && r.bottom <= panel.bottom && parseFloat(getComputedStyle(el).fontSize) >= 15 &&
              (r.right <= steps.left || r.bottom <= steps.top || r.left >= steps.right)
          })
        }), 'quote ' + (i + 1) + ' does not fit at ' + width)
      }
      await same(0)
      for (const i of [1, 2, 3, 0]) { await next.click(); await same(i) }
      assert.equal(await page.locator('.en-slides').getAttribute('aria-live'), 'polite')
      await back.click(); await same(3)
      await page.keyboard.press('ArrowRight'); await same(0)
      await page.keyboard.press('ArrowLeft'); await same(3)
      await page.keyboard.press('Shift+ArrowLeft'); await same(3)
      // The keys belong to the slider only while it has focus.
      await page.evaluate(() => document.activeElement.blur())
      await page.keyboard.press('ArrowLeft'); await same(3)
      const swipe = (x, y) => page.locator('.en-slides').evaluate((el, [x, y]) => {
        const at = (x, y) => new Touch({identifier: 1, target: el, clientX: x, clientY: y})
        el.dispatchEvent(new TouchEvent('touchstart', {bubbles: true, touches: [at(200, 200)], changedTouches: [at(200, 200)]}))
        el.dispatchEvent(new TouchEvent('touchend', {bubbles: true, changedTouches: [at(200 + x, 200 + y)]}))
      }, [x, y])
      await swipe(-90, 10); await same(0)
      await swipe(-90, 120); await same(0)
      await swipe(90, 0); await same(3)
      const time = await on.evaluate(el => getComputedStyle(el).transitionDuration)
      assert.equal(time, label === 'some' ? '0s' : '0.24s')
      await page.locator('.en').scrollIntoViewIfNeeded()
      await shot(page, 'quotes-' + width)
    }
    assert(await page.evaluate(() => Math.abs(document.querySelector('.en').offsetWidth - document.querySelector('#here').offsetWidth) < 2 &&
      document.documentElement.scrollWidth <= innerWidth), label + ': endorsements are not full width or overflow ' + await page.evaluate(() => [document.querySelector('.en').offsetWidth, document.querySelector('#here').offsetWidth, document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('.en *')].filter(el => el.getBoundingClientRect().right > innerWidth).map(el => el.tagName + el.className)].join()))
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Passed endorsements', width)
}

async function run() {
  const browser = await chromium.launch({channel: 'chrome'})
  try {
    await Promise.all([1280, 375].map(width => verify(browser, width)))
    await Promise.all([1280, 375].map(width => ways(browser, width, 'old script', {forms: false})))
    await ways(browser, 1280, 'dead network', {views: route => route.abort()})
    await late(browser)
    await moved(browser)
    await plain(browser)
    await pointer(browser)
    for (const width of [1280, 375]) await quotes(browser, width)
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
