import { useEffect, useState } from 'react'
import { sleeperLeagueUrl } from './core/context.ts'
import { loadDashboard, type Dashboard } from './core/dashboard.ts'
import { decodeSnapshot, toDashboard } from './core/snapshot.ts'
import { Brand } from './ui/format.tsx'
import { Gameday } from './ui/Gameday.tsx'
import { Help } from './ui/Help.tsx'
import { Icon } from './ui/icons.tsx'
import { League } from './ui/League.tsx'
import { Moves } from './ui/Moves.tsx'
import { Plan } from './ui/Plan.tsx'
import { Scorebug } from './ui/Scorebug.tsx'
import { Trades } from './ui/Trades.tsx'

const TABS = ['Gameday', 'Plan', 'Moves', 'Trades', 'League'] as const
type Tab = (typeof TABS)[number]

const TAB_BLURBS: Record<Tab, string> = {
  Gameday: 'Win odds, your best lineup and points left on the bench',
  Plan: 'Every remaining week planned around byes',
  Moves: 'The free agents worth a claim, and defenses to stream',
  Trades: 'Who to trade with, and a verdict on any offer',
  League: 'Power rankings by lineup strength, luck and playoff odds',
}

const USER_KEY = 'audible:username'
const leagueKey = (username: string) => `audible:league:${username.toLowerCase()}`

// Coming back to a tab older than this reloads it, so a dashboard left open all week
// doesn't show last Sunday's rosters
const STALE_AFTER_MS = 10 * 60 * 1000

// Storage can be blocked (private windows); the app works without remembering anything
function recall(key: string): string {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function store(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    // Not remembering is fine
  }
}

const load = (username: string, leagueId: string) => loadDashboard(username, leagueId, `${import.meta.env.BASE_URL}nflverse`)

async function loadSample(): Promise<Dashboard> {
  const res = await fetch(`${import.meta.env.BASE_URL}sample.json`)
  if (!res.ok) throw new Error(`Couldn't load the sample league (${res.status})`)
  return toDashboard(decodeSnapshot(await res.text()))
}

// fetch() rejects with a bare "Failed to fetch" when a request never gets an answer
function describe(err: unknown): string {
  if (err instanceof TypeError) return "Couldn't reach Sleeper or ESPN. Check your connection and try again."
  return err instanceof Error ? err.message : String(err)
}

const LEAGUE_STATUS: Record<string, string> = { pre_draft: 'pre-draft', drafting: 'drafting', complete: 'finished' }

export default function App() {
  const [username, setUsername] = useState(() => recall(USER_KEY))
  const [leagueId, setLeagueId] = useState(() => recall(leagueKey(recall(USER_KEY))))
  const [draft, setDraft] = useState(username)
  const [data, setData] = useState<Dashboard | null>(null)
  // A frozen league for visitors without one; never remembered between visits
  const [sample, setSample] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('Gameday')
  const [helpOpen, setHelpOpen] = useState(false)
  // Bumped to refetch with the same username and league
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!username && !sample) return
    let cancelled = false
    setLoading(true)
    setError(null)
    ;(sample ? loadSample() : load(username, leagueId))
      .then((d) => {
        if (cancelled) return
        setData(d)
        if (sample) return
        store(USER_KEY, username)
        store(leagueKey(username), d.ctx.league.id)
      })
      .catch((err) => !cancelled && setError(describe(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [username, leagueId, sample, attempt])

  useEffect(() => {
    const onVisible = () => {
      if (sample) return
      if (document.visibilityState === 'visible' && data && Date.now() - data.loadedAt.getTime() > STALE_AFTER_MS) setAttempt((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [data, sample])

  useEffect(() => {
    if (!data) return
    const onKey = (e: KeyboardEvent) => {
      // Leave typing, browser shortcuts and the open help panel alone
      if (e.metaKey || e.ctrlKey || e.altKey || helpOpen) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      const index = Number(e.key) - 1
      if (TABS[index]) setTab(TABS[index])
      else if (e.key === 'r' && !loading && !sample) setAttempt((n) => n + 1)
      else if (e.key === '?') setHelpOpen(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [data, helpOpen, loading, sample])

  // A failed refresh keeps the dashboard up; only a failed first load sends you back here
  if ((!username && !sample) || (error && !data)) {
    return (
      <main className="setup">
        <Brand />
        <h1>Call the play.</h1>
        <p>Your Sleeper league, read like a coordinator: lineup calls, pickups, trades, and where you stand. Read-only, so it can't touch your team.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const next = draft.trim()
            setData(null)
            setSample(false)
            setUsername(next)
            setLeagueId(recall(leagueKey(next)))
            setAttempt((n) => n + 1)
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Sleeper username" aria-label="Sleeper username" autoFocus />
          <button className="btn" type="submit" disabled={!draft.trim()}>
            Read my league
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        <button
          className="sample-link"
          type="button"
          onClick={() => {
            setData(null)
            setSample(true)
            setAttempt((n) => n + 1)
          }}
        >
          No Sleeper league? See a sample one
          <Icon name="Arrow" size={16} />
        </button>
        <ul className="setup-tabs" aria-label="What you get">
          {TABS.map((t) => (
            <li key={t}>
              <Icon name={t} />
              <strong>{t}</strong>
              <span>{TAB_BLURBS[t]}</span>
            </li>
          ))}
        </ul>
      </main>
    )
  }

  if (!data) {
    return (
      <main className="loading">
        <Brand />
        <p>{sample ? 'Opening the sample league…' : 'Reading your league: rosters, Sleeper and ESPN projections, Vegas lines, usage and news…'}</p>
      </main>
    )
  }

  const { ctx } = data
  const refresh = () => setAttempt((n) => n + 1)
  const switchUser = () => {
    store(USER_KEY, '')
    setData(null)
    setSample(false)
    setUsername('')
  }
  const snapshotDate = data.loadedAt.toLocaleDateString([], { month: 'short', day: 'numeric' })
  const account = sample ? (
    <>
      <span className="league-name">{ctx.league.name}</span>
      <span>Week {ctx.week}, frozen {snapshotDate}</span>
      <span className="links">
        <button className="link-button" onClick={switchUser}>
          Use my league
        </button>
      </span>
    </>
  ) : (
    <>
      {ctx.leagues.length > 1 ? (
        <select className="league-select" value={ctx.league.id} onChange={(e) => setLeagueId(e.target.value)} aria-label="League" disabled={loading}>
          {ctx.leagues.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
              {LEAGUE_STATUS[l.status] ? ` (${LEAGUE_STATUS[l.status]})` : ''}
            </option>
          ))}
        </select>
      ) : (
        <span className="league-name">{ctx.league.name}</span>
      )}
      <span>Updated {data.loadedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
      <span className="links">
        <a href={sleeperLeagueUrl(ctx.league)} target="_blank" rel="noreferrer">
          Open Sleeper
        </a>
        <button className="link-button" onClick={switchUser}>
          Switch user
        </button>
      </span>
    </>
  )
  return (
    <div className="shell">
      <aside className="rail">
        <Brand />
        <nav className="nav" aria-label="Sections">
          {TABS.map((t, i) => (
            <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
              <Icon name={t} />
              {t}
              <kbd>{i + 1}</kbd>
            </button>
          ))}
        </nav>
        <div className="account">{account}</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="topbar-inner">
            <Brand />
            <Scorebug ctx={ctx} />
            <div className="topbar-actions">
              {!sample && (
                <button
                  className={`icon-button${loading ? ' spinning' : ''}`}
                  onClick={refresh}
                  disabled={loading}
                  aria-label={loading ? 'Updating' : 'Refresh from Sleeper (R)'}
                  title={`Updated ${data.loadedAt.toLocaleString()}`}
                >
                  <Icon name="Refresh" size={18} />
                </button>
              )}
              <button className="icon-button" onClick={() => setHelpOpen(true)} aria-label="Help and shortcuts (?)" title="Help and shortcuts (?)">
                <Icon name="Help" size={18} />
              </button>
            </div>
          </div>
          {sample && (
            <div className="sample-banner">
              <span>
                Sample league: a real {ctx.league.numTeams}-team league from week {ctx.week}, with made-up team names. You're <strong>{ctx.me.teamName}</strong>.
              </span>
              <button className="btn-ghost" onClick={switchUser}>
                Use my league
              </button>
            </div>
          )}
          {error && <div className="refresh-error">Couldn't update: {error}. Showing data from {data.loadedAt.toLocaleTimeString()}.</div>}
        </header>
        <main className="app">
          {tab === 'Gameday' && <Gameday ctx={ctx} news={data.news} usage={data.usage} />}
          {tab === 'Plan' && <Plan ctx={ctx} />}
          {tab === 'Moves' && <Moves ctx={ctx} trending={data.trending} usage={data.usage} />}
          {tab === 'Trades' && <Trades ctx={ctx} usage={data.usage} />}
          {tab === 'League' && <League ctx={ctx} />}
        </main>
        <div className="account account-mobile">{account}</div>
      </div>
      <Help league={ctx.league} open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
