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

// usageSource differs by caller: the browser reads nflverse through the dev proxy or the
// Pages snapshot, while Bun can fetch the release assets directly
export async function loadDashboard(username: string, leagueId: string, usageSource?: string): Promise<Dashboard> {
  const state = await sleeper.nflState()
  const [ctx, trending, news, usageRows] = await Promise.all([
    loadContext(username, leagueId || undefined, state),
    sleeper.trending('add', 48, 100).then((rows) => new Map(rows.map((r) => [r.player_id, r.count]))),
    nflNews(100).catch(() => null),
    fetchUsageRows(state.season, usageSource).catch(() => null),
  ])
  return { ctx, trending, news, usage: usageRows && usageTrends(usageRows, ctx.players), loadedAt: new Date() }
}
