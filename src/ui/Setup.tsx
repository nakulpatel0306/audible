import type { Context } from '../core/context.ts'
import type { LoadStep } from '../core/dashboard.ts'
import { Brand, pct, pts } from './format.tsx'
import { Icon } from './icons.tsx'
import { useCurrentGame } from './Scorebug.tsx'
import { TAB_BLURBS, TABS } from './tabs.ts'

const YARDS = [10, 20, 30, 40, 50, 40, 30, 20, 10]

// ESPN's team codes, which name the logo files in public/teams
const NFL = ['ari', 'atl', 'bal', 'buf', 'car', 'chi', 'cin', 'cle', 'dal', 'den', 'det', 'gb', 'hou', 'ind', 'jax', 'kc', 'lv', 'lac', 'lar', 'mia', 'min', 'ne', 'no', 'nyg', 'nyj', 'phi', 'pit', 'sf', 'sea', 'tb', 'ten', 'wsh']

// Every team's logo on a slow belt. The list runs twice so the loop has no seam.
function Belt() {
  return (
    <section className="belt-wrap" aria-label="All 32 NFL teams">
      <p className="belt-caption">All 32 teams, read every week: projections, matchups and Vegas lines.</p>
      <div className="belt" aria-hidden="true">
        <div className="belt-track">
          {[...NFL, ...NFL].map((t, i) => (
            <img key={i} src={`${import.meta.env.BASE_URL}teams/${t}.png`} alt="" width={44} height={44} loading="lazy" draggable={false} />
          ))}
        </div>
      </div>
    </section>
  )
}

// The field at night behind the setup and loading screens: yard lines, hash marks and numbers
function Field({ sweep = false }: { sweep?: boolean }) {
  return (
    <div className={`field${sweep ? ' sweeping' : ''}`} aria-hidden="true">
      <div className="field-numbers">
        {YARDS.map((y, i) => (
          <span key={i}>{y}</span>
        ))}
      </div>
      {sweep && <div className="scrimmage" />}
    </div>
  )
}

// This week's matchup from the sample league, so the first screen shows what you get
function Preview({ ctx }: { ctx: Context }) {
  const { game, opponent } = useCurrentGame(ctx)
  if (!game || !opponent) return null
  return (
    <aside className="preview" aria-label="Preview from the sample league">
      <div className="preview-head">
        <span className="pill">Sample league</span>
        <span>Week {game.week}, projected</span>
      </div>
      <div className="preview-team you">
        <span>{ctx.me.teamName}</span>
        <b>{pts(game.myMean)}</b>
      </div>
      <div className="preview-team them">
        <span>{opponent.teamName}</span>
        <b>{pts(game.theirMean)}</b>
      </div>
      <div className="winbar" role="img" aria-label={`${pct(game.winPct)} chance to win`}>
        <div className="you" style={{ width: `${game.winPct * 100}%` }} />
        <div className="them" style={{ width: `${(1 - game.winPct) * 100}%` }} />
      </div>
      <div className="winbar-labels">
        <span style={{ color: 'var(--you)' }}>{pct(game.winPct)} to win</span>
        <span style={{ color: 'var(--them)' }}>{pct(1 - game.winPct)}</span>
      </div>
      <p className="preview-note">A real league with made-up team names. Yours looks like this, with your players.</p>
    </aside>
  )
}

export function Setup({
  draft,
  onDraft,
  onSubmit,
  onSample,
  error,
  preview,
}: {
  draft: string
  onDraft: (value: string) => void
  onSubmit: () => void
  onSample: () => void
  error: string | null
  preview: Context | null
}) {
  return (
    <div className="pregame">
      <Field />
      <main className="setup">
        <div className="setup-hero">
          <div className="setup-intro">
            <Brand />
            <h1>Call the play.</h1>
            <p className="setup-lede">
              Your Sleeper league, read like a coordinator: lineup calls, pickups, trades, and where you stand. Read-only, so it can't touch your team.
            </p>
            <form
              className="nameplate"
              onSubmit={(e) => {
                e.preventDefault()
                onSubmit()
              }}
            >
              <label htmlFor="username">Sleeper username</label>
              <div className="nameplate-row">
                <span className="at" aria-hidden="true">
                  @
                </span>
                <input id="username" value={draft} onChange={(e) => onDraft(e.target.value)} placeholder="yourname" autoComplete="username" autoCapitalize="off" spellCheck={false} autoFocus />
                <button className="btn" type="submit" disabled={!draft.trim()}>
                  Read my league
                  <Icon name="Arrow" size={16} />
                </button>
              </div>
            </form>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="sample-link" type="button" onClick={onSample}>
              No Sleeper league? See a sample one
              <Icon name="Arrow" size={16} />
            </button>
          </div>
          {preview && <Preview ctx={preview} />}
        </div>
        <Belt />
        <section className="playbook" aria-labelledby="playbook-title">
          <div className="playbook-head">
            <h2 id="playbook-title">The playbook</h2>
            <span>Press 1 to 5 to jump between them</span>
          </div>
          <ol>
            {TABS.map((t, i) => (
              <li key={t}>
                <span className="key">{i + 1}</span>
                <strong>
                  <Icon name={t} />
                  {t}
                </strong>
                <span>{TAB_BLURBS[t]}</span>
              </li>
            ))}
          </ol>
        </section>
        <p className="setup-foot">Team logos are trademarks of the NFL and its teams. Audible isn't affiliated with the NFL, Sleeper or ESPN.</p>
      </main>
    </div>
  )
}

const STEPS: { step: LoadStep; name: string; detail: string }[] = [
  { step: 'league', name: 'Your league', detail: 'Rosters, Sleeper and ESPN projections, Vegas lines' },
  { step: 'waivers', name: 'Waiver wire', detail: 'Who Sleeper players are adding right now' },
  { step: 'news', name: 'News', detail: 'ESPN headlines on your players' },
  { step: 'usage', name: 'Usage', detail: 'Snap and target shares from nflverse' },
]

// Each row turns over when its fetch actually lands; extras that come back empty say so
export function Loading({ username, sample, steps }: { username: string; sample: boolean; steps: Partial<Record<LoadStep, boolean>> }) {
  const rows = sample ? [{ step: 'league' as LoadStep, name: 'Sample league', detail: 'A real 10-team league, frozen mid-season' }] : STEPS
  return (
    <div className="pregame">
      <Field sweep />
      <main className="loading" aria-busy="true">
        <Brand />
        <h1>{sample ? 'Opening the sample league' : <>Reading @{username}'s league</>}</h1>
        <ul className="stat-crew" aria-live="polite">
          {rows.map(({ step, name, detail }) => {
            const state = steps[step] === undefined ? 'pending' : steps[step] ? 'done' : 'skipped'
            return (
              <li key={step} className={state}>
                <span className="crew-mark" aria-hidden="true">
                  {state === 'done' && <Icon name="Check" size={14} />}
                </span>
                <strong>{name}</strong>
                <span className="crew-detail">{detail}</span>
                <span className="crew-state">{state === 'pending' ? 'Reading' : state === 'done' ? 'Ready' : 'Skipped'}</span>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}
