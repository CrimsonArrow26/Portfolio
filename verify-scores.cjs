// Checks the shared leaderboard against a pretend Google Sheet. The real one is never called.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {chromium} = require('playwright-core')
const site = 'http://portfolio.test/', sheet = 'https://sheet.test/exec'
const html = readFileSync(resolve(__dirname, 'py-splash-v5.html'), 'utf8').replace(/data-scores="[^"]*"/, `data-scores="${sheet}"`)
const crowd = Array.from({length: 10}, (_, i) => ({name: 'P' + i, score: 20000 - i * 100}))

async function verify(browser, width) {
  const page = await browser.newPage({viewport: {width, height: 760}, reducedMotion: 'reduce'})
  page.setDefaultTimeout(20000)
  const errors = [], posts = []
  page.on('pageerror', error => errors.push(error.message))
  let answer = () => ({scores: []})
  await page.route(site, route => route.fulfill({contentType: 'text/html', body: html}))
  await page.route(sheet + '?views=1', route => route.fulfill({headers: {'access-control-allow-origin': '*'}, json: {views: 1234}}))
  await page.route(sheet, async route => {
    const body = route.request().postData()
    if (body) posts.push({body: JSON.parse(body), type: route.request().headers()['content-type']})
    const reply = await answer(body && JSON.parse(body))
    return reply ? route.fulfill({headers: {'access-control-allow-origin': '*'}, json: reply}) : route.abort()
  })
  const note = page.locator('.board p'), field = page.locator('#rex-name')
  const says = text => page.waitForFunction(t => document.querySelector('.board p').textContent.startsWith(t), text)
  const open = async () => {
    await page.goto(site)
    await page.waitForFunction(() => document.body.classList.contains('ready'))
  }
  const crash = async () => {
    await page.evaluate(() => {window.random ||= Math.random; Math.random = () => .3})
    await page.locator('.game').focus()
    await page.keyboard.press('Space')
    await page.locator('.see-board').waitFor()
    await page.evaluate(() => {Math.random = window.random})
  }

  // Saving: the sheet may tidy the name, and the new row is the last of equal scores.
  answer = body => ({saved: !!body, scores: body ? [crowd[0], {name: 'OLD', score: body.score}, {name: 'ANA', score: body.score}] : [crowd[0]]})
  await open()
  await crash()
  await field.fill('ANA<')
  await page.keyboard.press('Enter')
  await says('Saved. You are number 3.')
  assert.equal(await page.locator('.board .new .who').textContent(), 'ANA')
  assert.equal(posts.length, 1)   // an automated visit is shown the count without adding to it
  assert.equal(await page.locator('.seen').textContent(), '1,234 visitors')
  for (const top of [0, 1e6]) {
    await page.evaluate(y => scrollTo({top: y, behavior: 'instant'}), top)
    assert.deepEqual(await page.evaluate(() => {
      const c = document.querySelector('.seen').getBoundingClientRect()
      return [...document.querySelectorAll('.hero-actions > *, .hud .br, #py-footer .base > *')].filter(el => {
        const r = el.getBoundingClientRect()
        return r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom
      }).map(el => el.textContent.trim())
    }), [], 'the visitor count covers something')
  }
  assert.equal(posts[0].body.name, 'ANA<')
  assert.match(posts[0].type, /^text\/plain/)
  await page.keyboard.press('Escape')
  assert(!await field.isVisible())

  // Someone else filled the board after this page loaded its scores.
  answer = body => ({saved: false, scores: body ? crowd : [crowd[0]]})
  await open()
  await crash()
  await field.fill('ANA')
  await page.keyboard.press('Enter')
  await says('Not saved: other players')
  assert.equal(await page.locator('.board .new').count(), 0)

  // No connection: the name stays, and a second try works.
  answer = body => body ? null : {scores: [crowd[0]]}
  await open()
  await crash()
  await field.fill('ANA')
  await page.keyboard.press('Enter')
  await says('Your score is not saved.')
  await page.keyboard.press('Escape')
  assert.equal(await field.inputValue(), 'ANA')
  answer = body => ({saved: true, scores: [crowd[0], {name: 'ANA', score: body ? body.score : 1}]})
  await page.keyboard.press('Enter')
  await says('Saved. You are number 2.')

  // A sheet that cannot be read leaves the last known scores, with a warning.
  answer = () => ({error: 'busy'})
  await open()
  await crash()
  await page.locator('.see-board').click()
  await says('Could not load new scores.')
  assert.equal(await page.locator('.board .who').first().textContent(), 'P0')

  // With a full board and a low score there is no name field.
  answer = () => ({scores: crowd})
  await open()
  await crash()
  assert(!await field.isVisible())
  await page.locator('.see-board').click()
  await says('Top 10 runs by all players')
  assert(await note.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  assert.deepEqual(errors, [])
  await page.close()

  // A real visitor on the live site is counted once, not on every visit.
  const guest = await browser.newPage({viewport: {width, height: 760}, reducedMotion: 'reduce'})
  await guest.addInitScript(() => Object.defineProperty(navigator, 'webdriver', {get: () => false}))
  const live = site.replace('http', 'https'), asked = []
  await guest.route(live, route => route.fulfill({contentType: 'text/html', body: html}))
  await guest.route(sheet + '**', route => {
    asked.push(route.request().postData() || 'read')
    return route.fulfill({headers: {'access-control-allow-origin': '*'}, json: {views: 1}})
  })
  for (let i = 0; i < 2; i++) {
    await guest.goto(live)
    await guest.waitForFunction(() => localStorage.getItem('py-counted') && !document.querySelector('.seen').hidden)
    assert.equal(await guest.locator('.seen').textContent(), '1 visitor')
    await guest.waitForTimeout(300)
  }
  // The contact form also reads once per visit to see whether the sheet takes messages.
  assert.deepEqual(asked.filter(a => a !== 'read'), ['{"view":true}'])
  await guest.close()
  console.log('Passed shared leaderboard', width)
}

async function run() {
  const browser = await chromium.launch({channel: 'chrome'})
  try { await Promise.all([1280, 375].map(width => verify(browser, width))) } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
