// Saves public GitHub activity for the Analytics section. Run `npm run github`, then build.
const fs = require('fs')
const USER = 'CrimsonArrow26'
const token = process.env.GITHUB_TOKEN   // set only by the daily job, whose shared address hits the public limit
const get = async (url, headers) => {
  const response = await fetch(url, {headers: {'User-Agent': 'portfolio-build', ...headers}})
  if (!response.ok) throw Error(`${url} answered ${response.status}`)
  return response
}
async function main() {
  const [page, repos] = await Promise.all([
    get(`https://github.com/users/${USER}/contributions`).then(r => r.text()),
    get(`https://api.github.com/users/${USER}/repos?per_page=100`, token && {Authorization: `Bearer ${token}`}).then(r => r.json()),
  ])
  const counts = {}
  for (const [, id, count] of page.matchAll(/<tool-tip[^>]*for="(contribution-day[^"]*)"[^>]*>(No|[\d,]+) contribution/g))
    counts[id] = count === 'No' ? 0 : Number(count.replace(',', ''))
  // One entry per day, oldest first, starting on a Sunday: [date, contributions, GitHub's level 0-4]
  const days = [...page.matchAll(/data-date="([^"]*)" id="([^"]*)" data-level="(\d)"/g)]
    .map(([, date, id, level]) => [date, counts[id], Number(level)]).sort((a, b) => a[0] < b[0] ? -1 : 1)
  if (days.length < 360 || days.some(day => day[1] === undefined)) throw Error('GitHub changed its calendar page')
  // Main language per repository. Byte totals would count committed libraries.
  const main = {}
  for (const repo of repos) if (!repo.fork && repo.language) main[repo.language] = (main[repo.language] || 0) + 1
  const languages = Object.entries(main).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const own = repos.filter(repo => !repo.fork)
  const repositories = {total: repos.length, own: own.length, live: own.filter(repo => repo.homepage).length}
  fs.writeFileSync('github-activity.json', JSON.stringify({user: USER, total: days.reduce((sum, day) => sum + day[1], 0), repositories, languages, days}) + '\n')
  console.log(`Saved ${days.length} days and ${languages.length} languages`)
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
