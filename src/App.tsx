import { useEffect, useState } from 'react'
import { sleeperLeagueUrl } from './core/context.ts'
import { loadDashboard, type Dashboard, type LoadStep } from './core/dashboard.ts'
import { decodeSnapshot, toDashboard } from './core/snapshot.ts'
import { Brand } from './ui/format.tsx'
import { Gameday } from './ui/Gameday.tsx'
import { Help } from './ui/Help.tsx'
import { Icon } from './ui/icons.tsx'
import { League } from './ui/League.tsx'
import { Moves } from './ui/Moves.tsx'
import { Plan } from './ui/Plan.tsx'
import { Scorebug } from './ui/Scorebug.tsx'
import { Loading, Setup } from './ui/Setup.tsx'
import { TABS, type Tab } from './ui/tabs.ts'
import { Trades } from './ui/Trades.tsx'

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

const load = (username: string, leagueId: string, onStep: (step: LoadStep, ok: boolean) => void) =>
  loadDashboard(username, leagueId, `${import.meta.env.BASE_URL}nflverse`, onStep)

// Fetched once: the setup screen previews it, and "See a sample one" then opens instantly
let sampleRequest: Promise<Dashboard> | null = null
function loadSample(): Promise<Dashboard> {
  sampleRequest ??= fetch(`${import.meta.env.BASE_URL}sample.json`).then(async (res) => {
    if (!res.ok) throw new Error(`Couldn't load the sample league (${res.status})`)
    return toDashboard(decodeSnapshot(await res.text()))
  })
  // A failed request is forgotten so the next try starts fresh
  sampleRequest.catch(() => {
    sampleRequest = null
  })
  return sampleRequest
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
  // Which of the first load's fetches have landed, for the loading screen
  const [steps, setSteps] = useState<Partial<Record<LoadStep, boolean>>>({})
  const [preview, setPreview] = useState<Dashboard | null>(null)
  const onSetup = (!username && !sample) || (!!error && !data)

  useEffect(() => {
    if (!onSetup || preview) return
    let cancelled = false
    // The preview is a nice-to-have; the setup screen stands on its own without it
    loadSample()
      .then((d) => !cancelled && setPreview(d))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [onSetup, preview])

  useEffect(() => {
    if (!username && !sample) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setSteps({})
    const onStep = (step: LoadStep, ok: boolean) => !cancelled && setSteps((s) => ({ ...s, [step]: ok }))
    ;(sample ? loadSample().then((d) => (onStep('league', true), d)) : load(username, leagueId, onStep))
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
  if (onSetup) {
    return (
      <Setup
        draft={draft}
        onDraft={setDraft}
        error={error}
        preview={preview?.ctx ?? null}
        onSubmit={() => {
          const next = draft.trim()
          setData(null)
          setSample(false)
          setUsername(next)
          setLeagueId(recall(leagueKey(next)))
          setAttempt((n) => n + 1)
        }}
        onSample={() => {
          setData(null)
          setSample(true)
          setAttempt((n) => n + 1)
        }}
      />
    )
  }

  if (!data) return <Loading username={username} sample={sample} steps={steps} />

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
