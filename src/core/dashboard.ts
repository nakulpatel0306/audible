import { loadContext, type Context } from './context.ts'
import { nflNews, type NewsItem } from './espn.ts'
import * as sleeper from './sleeper.ts'
import { fetchUsageRows, usageTrends, type UsageTrend } from './usage.ts'

// Everything the dashboard shows, fetched once per load
export type Dashboard = {
  ctx: Context
  trending: Map<string, number>
  // Extras degrade to null rather than blocking the dashboard
  news: NewsItem[] | null
  usage: Map<string, UsageTrend> | null
  loadedAt: Date
}

// The four fetches that run side by side, reported as each one lands
export type LoadStep = 'league' | 'waivers' | 'news' | 'usage'

// usageSource differs by caller: the browser reads nflverse through the dev proxy or the
// Pages snapshot, while Bun can fetch the release assets directly. onStep hears each fetch
// finish; ok is false when an optional extra came back empty.
export async function loadDashboard(
  username: string,
  leagueId: string,
  usageSource?: string,
  onStep?: (step: LoadStep, ok: boolean) => void,
): Promise<Dashboard> {
  const report = <T>(step: LoadStep, p: Promise<T>) =>
    p.then((value) => {
      onStep?.(step, value !== null)
      return value
    })
  const state = await sleeper.nflState()
  const [ctx, trending, news, usageRows] = await Promise.all([
    report('league', loadContext(username, leagueId || undefined, state)),
    report('waivers', sleeper.trending('add', 48, 100).then((rows) => new Map(rows.map((r) => [r.player_id, r.count])))),
    report('news', nflNews(100).catch(() => null)),
    report('usage', fetchUsageRows(state.season, usageSource).catch(() => null)),
  ])
  return { ctx, trending, news, usage: usageRows && usageTrends(usageRows, ctx.players), loadedAt: new Date() }
}
