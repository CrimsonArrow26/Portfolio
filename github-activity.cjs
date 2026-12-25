// Saves public GitHub activity for the Analytics section. Run `npm run github`, then build.
const fs = require('fs')
const USER = 'CrimsonArrow26'
const token = process.env.GITHUB_TOKEN   // set only by the daily job, whose shared address hits the public limit
const get = async (url, headers) => {
  const response = await fetch(url, {headers: {'User-Agent': 'portfolio-build', ...headers}})
  if (!response.ok) throw Error(`${url} answered ${response.status}`)
  return response
}
const json = url => get(url, token && {Authorization: `Bearer ${token}`}).then(r => r.json())
const api = path => json(`https://api.github.com/users/${USER}${path}`)
const calendar = async (query = '') => (await get(`https://github.com/users/${USER}/contributions${query}`)).text()
// One entry per day of a calendar page: [date, contributions, GitHub's level 0-4]
const read = page => {
  const counts = {}
  for (const [, id, count] of page.matchAll(/<tool-tip[^>]*for="(contribution-day[^"]*)"[^>]*>(No|[\d,]+) contribution/g))
    counts[id] = count === 'No' ? 0 : Number(count.replace(',', ''))
  return [...page.matchAll(/data-date="([^"]*)" id="([^"]*)" data-level="(\d)"/g)]
    .map(([, date, id, level]) => [date, counts[id], Number(level)])
}
// Contributions in one calendar year. Anything missing throws, so the last good data stays.
const inYear = async year => {
  const page = await calendar(`?from=${year}-01-01&to=${year}-12-31`)
  const days = read(page).filter(day => day[0].startsWith(`${year}-`))
  const count = days.reduce((sum, day) => sum + day[1], 0)
  const heading = page.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contribution/)
  const length = (Date.UTC(year + 1, 0) - Date.UTC(year, 0)) / 864e5
  if (days.length !== length || Number.isNaN(count) || heading && Number(heading[1].replace(/,/g, '')) !== count)
    throw Error(`GitHub changed its calendar page for ${year}`)
  return count
}
// Each language's share of a repository's code, averaged over the repositories that have any.
// Every repository counts once, so libraries committed into one of them cannot decide the mix.
const languageMix = async repos => {
  const sum = {}
  let counted = 0
  for (let i = 0; i < repos.length; i += 5) {   // five requests at a time
    for (const bytes of await Promise.all(repos.slice(i, i + 5).map(repo => json(repo.languages_url)))) {
      const all = Object.values(bytes).reduce((a, b) => a + b, 0)
      if (!all) continue
      counted++
      for (const [name, size] of Object.entries(bytes)) sum[name] = (sum[name] || 0) + size / all
    }
  }
  if (!counted) throw Error('GitHub gave no languages')
  const languages = Object.entries(sum).map(([name, share]) => [name, Math.round(share / counted * 1000) / 10])
  return {languages: languages.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), counted}
}
async function main() {
  // The daily job runs on UTC machines; the year turns over in India.
  const year = Number(new Intl.DateTimeFormat('en', {timeZone: 'Asia/Kolkata', year: 'numeric'}).format())
  const [page, repos, years] = await Promise.all([
    calendar(),
    api('/repos?per_page=100'),
    api('').then(async user => {
      const since = new Date(user.created_at).getUTCFullYear()
      if (!(since <= year)) throw Error('GitHub gave no account creation date')
      return {since, counts: await Promise.all(Array.from({length: year - since + 1}, (_, i) => inYear(since + i)))}
    }),
  ])
  // Oldest first, starting on a Sunday.
  const days = read(page).sort((a, b) => a[0] < b[0] ? -1 : 1)
  if (days.length < 360 || days.some(day => day[1] === undefined)) throw Error('GitHub changed its calendar page')
  const own = repos.filter(repo => !repo.fork)
  const {languages, counted} = await languageMix(own)
  const repositories = {total: repos.length, own: own.length, live: own.filter(repo => repo.homepage).length}
  fs.writeFileSync('github-activity.json', JSON.stringify({user: USER, year: {name: year, count: years.counts.at(-1)}, since: years.since, allTime: years.counts.reduce((sum, count) => sum + count, 0), years: years.counts.map((count, i) => [years.since + i, count]), repositories, languageRepositories: counted, languages, days}) + '\n')
  console.log(`Saved ${days.length} days and ${languages.length} languages; per year from ${years.since}: ${years.counts.join(', ')}`)
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
