import type { Dashboard } from './dashboard.ts'

// A frozen dashboard from one real league, so visitors without a Sleeper league can try
// the app. Built by scripts/sample.ts and served as public/sample.json.
export type Snapshot = Omit<Dashboard, 'loadedAt'> & { takenAt: string }

export const SAMPLE_LEAGUE_ID = 'sample'

// JSON has no Map or Set, and Context is built from both
const replacer = (_key: string, value: unknown) =>
  value instanceof Map ? { $map: [...value] } : value instanceof Set ? { $set: [...value] } : value

const reviver = (_key: string, value: any) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if ('$map' in value) return new Map(value.$map)
    if ('$set' in value) return new Set(value.$set)
  }
  return value
}

export const encodeSnapshot = (snapshot: Snapshot) => JSON.stringify(snapshot, replacer)
export const decodeSnapshot = (text: string) => JSON.parse(text, reviver) as Snapshot

export function toDashboard(snapshot: Snapshot): Dashboard {
  const { takenAt, ...rest } = snapshot
  return { ...rest, loadedAt: new Date(takenAt) }
}

// Real leaguemates didn't sign up to be a demo: every team and the league get made-up
// names, and owner ids are dropped. Rosters and results stay real so the analysis is too.
export function anonymize(dashboard: Dashboard, teamNames: string[], leagueName: string): Snapshot {
  const { ctx, loadedAt, ...rest } = dashboard
  if (teamNames.length < ctx.rosters.length) throw new Error(`Need ${ctx.rosters.length} team names, got ${teamNames.length}`)
  // Your own team takes the first name, so it reads the same in every snapshot
  const order = [ctx.me, ...ctx.rosters.filter((r) => r !== ctx.me)]
  const renamed = new Map(order.map((r, i) => [r.rosterId, { ...r, ownerId: null, teamName: teamNames[i] }]))
  const rosters = ctx.rosters.map((r) => renamed.get(r.rosterId)!)
  const league = { ...ctx.league, id: SAMPLE_LEAGUE_ID, name: leagueName }
  return {
    ...rest,
    ctx: {
      ...ctx,
      league,
      leagues: [{ id: league.id, name: league.name, status: 'in_season' }],
      rosters,
      me: renamed.get(ctx.me.rosterId)!,
      ...trimmed(dashboard),
    },
    takenAt: loadedAt.toISOString(),
  }
}

// Sleeper lists and projects every active player, mostly at zero. A missing projection
// already reads as zero (projectionFor), so free agents projected at zero all season are
// dropped, which cuts the file to a fraction of its size. Rostered players keep every
// entry, since a zero still carries their opponent.
function trimmed({ ctx, trending, usage }: Dashboard): Pick<Dashboard['ctx'], 'players' | 'projections'> {
  const rostered = new Set<string>()
  for (const r of ctx.rosters) for (const id of [...r.players, ...r.starters, ...r.reserve, ...r.taxi]) rostered.add(id)
  for (const { starters } of ctx.live.values()) for (const id of starters) rostered.add(id)
  const projections = new Map(
    [...ctx.projections].map(([week, byPlayer]) => [week, new Map([...byPlayer].filter(([id, p]) => p.mean > 0 || rostered.has(id)))]),
  )
  const used = new Set<string>([...rostered, ...trending.keys(), ...(usage?.keys() ?? [])])
  for (const byPlayer of projections.values()) for (const id of byPlayer.keys()) used.add(id)
  return { players: new Map([...ctx.players].filter(([id]) => used.has(id))), projections }
}
