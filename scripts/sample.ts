// Freezes one real league into public/sample.json for the sample league on the setup screen.
// Usage: bun scripts/sample.ts <sleeper-username> [league-id]
// Team and league names are replaced (see anonymize), so rerun it whenever the sample
// should show a later week.
import { loadDashboard } from '../src/core/dashboard.ts'
import { anonymize, encodeSnapshot } from '../src/core/snapshot.ts'

const TEAM_NAMES = [
  'Sunday Scaries',
  'Hurts So Good',
  'Bijan Mustard',
  'Nacua Matata',
  "Ja'Marr the Merrier",
  'Kelce Grammer',
  'Waiver Wire Act',
  'Show Me Your TDs',
  'Run CMC',
  'Puka Shells',
  'Flex Appeal',
  'Tua Legit',
  'Loud Noises',
  'Achane Reaction',
]

const [username, leagueId = ''] = process.argv.slice(2)
if (!username) throw new Error('Usage: bun scripts/sample.ts <sleeper-username> [league-id]')

const dashboard = await loadDashboard(username, leagueId)
const snapshot = anonymize(dashboard, TEAM_NAMES, 'Sample League')
const target = 'public/sample.json'
await Bun.write(target, encodeSnapshot(snapshot))
console.log(`Saved week ${snapshot.ctx.week} of a ${snapshot.ctx.rosters.length}-team league to ${target} (${Math.round(Bun.file(target).size / 1024)} KB)`)
