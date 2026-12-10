import { describe, expect, test } from 'bun:test'
import type { Dashboard } from '../src/core/dashboard.ts'
import { anonymize, decodeSnapshot, encodeSnapshot, SAMPLE_LEAGUE_ID, toDashboard } from '../src/core/snapshot.ts'
import { makeContext, player, roster } from './fixtures.ts'

function dashboard(): Dashboard {
  const ctx = makeContext({
    players: [player('qb1', 'QB'), player('rb1', 'RB'), player('wr1', 'WR'), player('fa-zero', 'WR'), player('fa-good', 'RB')],
    rosters: [roster(1, ['qb1', 'rb1']), roster(2, ['wr1'])],
    means: { qb1: 20, rb1: 0, wr1: 12, 'fa-zero': 0, 'fa-good': 9 },
  })
  ctx.me = ctx.rosters[1]
  ctx.started = new Set(['KC'])
  return { ctx, trending: new Map([['wr1', 40]]), news: null, usage: null, loadedAt: new Date('2026-12-10T05:00:00Z') }
}

describe('anonymize', () => {
  const snapshot = anonymize(dashboard(), ['Mine', 'Theirs'], 'Sample League')

  test('replaces every team and league name and drops owner ids', () => {
    expect(snapshot.ctx.me.teamName).toBe('Mine')
    expect(snapshot.ctx.rosters.map((r) => r.teamName)).toEqual(['Theirs', 'Mine'])
    expect(snapshot.ctx.rosters.every((r) => r.ownerId === null)).toBe(true)
    expect(snapshot.ctx.league.id).toBe(SAMPLE_LEAGUE_ID)
    expect(snapshot.ctx.leagues).toEqual([{ id: SAMPLE_LEAGUE_ID, name: 'Sample League', status: 'in_season' }])
  })

  test('drops free agents projected at zero but keeps zeros for rostered players', () => {
    const week = snapshot.ctx.projections.get(10)!
    expect(week.has('fa-zero')).toBe(false)
    expect(week.has('rb1')).toBe(true)
    expect(snapshot.ctx.players.has('fa-zero')).toBe(false)
    expect(snapshot.ctx.players.has('fa-good')).toBe(true)
  })

  test('refuses to reuse real names when there are too few made-up ones', () => {
    expect(() => anonymize(dashboard(), ['Only one'], 'Sample League')).toThrow()
  })
})

describe('snapshot encoding', () => {
  test('round-trips the Maps and Sets the dashboard is built from', () => {
    const back = toDashboard(decodeSnapshot(encodeSnapshot(anonymize(dashboard(), ['Mine', 'Theirs'], 'Sample League'))))
    expect(back.ctx.started).toEqual(new Set(['KC']))
    expect(back.ctx.projections.get(12)!.get('qb1')!.mean).toBe(20)
    expect(back.trending.get('wr1')).toBe(40)
    expect(back.loadedAt.toISOString()).toBe('2026-12-10T05:00:00.000Z')
  })
})
