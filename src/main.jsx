import Recovery from './Recovery.jsx'
import Practice from './Practice.jsx'
import { linkedLookup } from './contextData.js'
import { FleetChecks, Outcome } from './Impact.jsx'
import { returnPlan } from './analysis.js'
import { AskRovo, Context, AtRisk } from './Context.jsx'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowLeftRight,
  RotateCcw,
  Clock3,
  FlaskConical,
  CalendarRange,
  ListChecks,
  ChevronRight,
  SlidersHorizontal,
  X,
  Search,
  Diamond,
  Send,
  CarFront,
  Unplug,
  Undo2,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { fleet, requests } from './sample'
import { schedule, comparePlans, time, changes, slot, validate } from './engine'
import { localDate, validDate, publish } from './delivery.js'
import { EmptyProject, loadProject, proposal } from './jira'
import Vehicle from './Vehicle'
import './style.css'

const tabs = ['Schedule', 'Requests', 'Compare']
const icons = [CalendarRange, ListChecks, ArrowLeftRight]
const ticks = Array.from({ length: 25 }, (_, i) => i * 5)
const sample = { cars: fleet, jobs: requests }
const storage = 'last-drive.sample.v1'
function read() {
  try {
    const s = JSON.parse(localStorage.getItem(storage))
    validate(s.cars, s.jobs)
    if (s.cars.length >= 5 && s.cars.length <= 12 && s.jobs.length === 30)
      return s
  } catch {}
  return sample
}
function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}
function Editor({ item, save, close, bridge, discard }) {
  const [v, set] = useState(item),
    job = !!v.title,
    [error, fail] = useState('')
  function field(name, label, options, format = (x) => x) {
    return (
      <label>
        {label}
        <select
          value={v[name]}
          onChange={(e) =>
            set({
              ...v,
              [name]:
                typeof v[name] === 'number' ? +e.target.value : e.target.value,
            })
          }
        >
          {options.map((x) => (
            <option key={x} value={x}>
              {format(x)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const spec = (key, label, opts) =>
    field(key, label, job ? ['*', ...opts] : opts, (x) =>
      x === '*' ? 'Any' : x,
    )
  return (
    <Modal
      title={item.creating ? 'Add a prototype' : 'Edit ' + v.id}
      close={close}
    >
      {bridge && job && <Context bridge={bridge} job={item} />}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          try {
            validate(job ? [] : [v], job ? [v] : [])
            save(v)
          } catch (err) {
            fail(err.message)
          }
        }}
      >
        {item.creating && (
          <label>
            Vehicle ID
            <input
              required
              maxLength={14}
              pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,13}"
              placeholder="LAB-06"
              value={v.id}
              onChange={(e) => set({ ...v, id: e.target.value.toUpperCase() })}
            />
          </label>
        )}
        {job && (
          <>
            <label>
              Test request
              <input
                required
                maxLength="140"
                value={v.title}
                onChange={(e) => set({ ...v, title: e.target.value })}
              />
            </label>
            <section>
              {field('priority', 'Priority', [1, 2, 3], (x) => 'P' + x)}
              {field('duration', 'Duration', ticks.slice(1), (x) => x + ' min')}
            </section>
          </>
        )}
        <section>
          {spec('region', 'Region', ['EU', 'US'])}
          {spec('software', 'Software', ['4.1', '4.2'])}
          {spec('hardware', 'Hardware', ['H2', 'H3'])}
        </section>
        <section>
          {field('start', 'Available from', ticks.slice(0, -1), time)}
          {field('end', 'Until', ticks.slice(1), time)}
        </section>
        {!job && !item.creating && (
          <label className="inline">
            <input
              type="checkbox"
              checked={!!v.off}
              onChange={(e) => set({ ...v, off: e.target.checked })}
            />
            Remove from fleet
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {discard && (
            <button type="button" onClick={discard}>
              Delete prototype
            </button>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">Save & replan</button>
        </footer>
      </form>
    </Modal>
  )
}

function Timeline({ cars, rows, edit }) {
  const pct = (n) => (100 * n) / 120 + '%'
  return (
    <div className="scroll">
      <div className="timeline">
        <div className="lane axis">
          <span>PROTOTYPE</span>
          <div>
            {ticks
              .filter((n) => n % 15 === 0)
              .map((n) => (
                <span key={n} style={{ left: pct(n) }}>
                  {time(n)}
                </span>
              ))}
          </div>
        </div>
        {cars.map((c) => (
          <div key={c.id} className="lane">
            <button className="car" onClick={() => edit(c)}>
              <CarFront />
              <span>
                <b>{c.id}</b>
                <small>
                  {c.region} · SW {c.software} · {c.hardware}
                </small>
              </span>
              <SlidersHorizontal size={14} />
            </button>
            <div className="track">
              <div
                className="range"
                style={{
                  left: pct(c.start),
                  width: c.off ? 0 : pct(c.end - c.start),
                }}
              />
              {c.off ? (
                <span className="out">Removed</span>
              ) : (
                c.end < 100 && (
                  <span className="out" style={{ left: pct(c.end) }}>
                    Leaves {time(c.end)}
                  </span>
                )
              )}
              {rows
                .filter((j) => j.at?.car === c.id)
                .map((j) => (
                  <button
                    key={j.id}
                    title={j.id + ' · ' + j.title + ' · ' + slot(j.at)}
                    onClick={() => edit(j)}
                    aria-label={j.id + ' · ' + j.title + ' · ' + slot(j.at)}
                    className={
                      'block p' +
                      j.priority +
                      (j.duration <= 10 ? ' brief' : '')
                    }
                    style={{
                      left: pct(j.at.start),
                      width: 'calc(' + pct(j.duration) + ' - 3px)',
                    }}
                  >
                    <b>
                      {j.only && <Diamond size={10} fill="currentColor" />}
                      {j.id}
                    </b>
                    <span>{j.title}</span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
function Queue({ rows, edit }) {
  return (
    <div className="queue">
      {rows.map((j) => (
        <button key={j.id} onClick={() => edit(j)}>
          <b className={'badge p' + j.priority}>P{j.priority}</b>
          <code>{j.id}</code>
          <span>
            <strong>{j.title}</strong>
            <small>
              {j.duration} min ·{' '}
              {[j.region, j.software, j.hardware]
                .map((v) => (v === '*' ? 'Any' : v))
                .join(' / ')}{' '}
              · {time(j.start)}–{time(j.end)}
            </small>
          </span>
          <span>
            <strong
              className={
                j.at ? 'good' : j.status === 'No slot' ? 'bad' : 'warn'
              }
            >
              {j.status}
            </strong>
            <small>{j.reason}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {!rows.length && <p>No matching requests.</p>}
    </div>
  )
}
function Diff({ delta }) {
  return (
    <div className="diff">
      {delta.map((d) => (
        <div key={d.id}>
          <code>{d.id}</code>
          <strong data-kind={d.kind}>{d.kind}</strong>
          <span>{d.from}</span>
          <ArrowRight size={15} />
          <span>{d.to}</span>
        </div>
      ))}
      {!delta.length && <p>No assignment changes.</p>}
    </div>
  )
}
const count = (rows) => rows.filter((j) => j.at).length
function Compare({ rows, base, cars, jobs, useFirst }) {
  const protectedJobs = rows.filter(
    (j) =>
      j.at &&
      j.only &&
      j.choicesCar === 'VX-01' &&
      !base.find((b) => b.id === j.id).at,
  )
  return (
    <article>
      <header>
        <h2>Same fleet, same requests</h2>
      </header>
      {useFirst && (
        <p className="insight">
          Priority-first was selected. It improves at least one of P1,
          single-vehicle or total coverage without reducing the others.
        </p>
      )}
      {protectedJobs.length > 0 && (
        <p className="insight">
          Only VX-01 can run{' '}
          <strong>
            {protectedJobs.map((j) => j.id + ' · ' + j.title).join(', ')}
          </strong>
          . Priority-first leaves this work unassigned.
        </p>
      )}
      <p>
        Both plans run P1 first, then P2 and P3. Priority-first breaks ties by
        issue key. Last Drive puts single-vehicle tests first within each
        priority, then tests with fewer start options. Both take the earliest
        free slot. Last Drive then tries moving one booking to fit a
        single-vehicle test without dropping another test. Priority-first wins
        if it improves any of the three coverage counts without reducing
        another.
      </p>
      {[
        ['All requests', () => true],
        ['P1 requests', (j) => j.priority === 1],
        ['Single-vehicle requests', (j) => j.only],
        ['VX-01 exclusive', (j) => j.only && j.choicesCar === 'VX-01'],
      ].map(([name, select]) => (
        <div className="metric" key={name}>
          <strong>{name}</strong>
          {[rows, base].map((rs, i) => {
            const all = rs.filter(select),
              n = count(all)
            return (
              <div key={i}>
                <span>{i ? 'Priority-first' : 'Last Drive'}</span>
                <div>
                  <i style={{ width: (100 * n) / (all.length || 1) + '%' }} />
                </div>
                <b>
                  {n}/{all.length}
                </b>
              </div>
            )
          })}
        </div>
      ))}
      <FleetChecks cars={cars} jobs={jobs} />
      <header>
        <h2>Priority-first → Last Drive</h2>
      </header>
      <Diff delta={changes(base, rows)} />
    </article>
  )
}

function App() {
  const [simulation, simulate] = useState(false)
  const [undo, remember] = useState(null)
  const [state, set] = useState(read),
    { cars, jobs } = state
  const [tab, go] = useState(0),
    [modal, open] = useState(null),
    [delta, update] = useState(null)
  const [q, search] = useState(''),
    [filter, choose] = useState('All')
  const [enter, entry] = useState(
    window.parent !== window ? 'loading' : 'ready',
  )
  const [bridge, connect] = useState(null),
    [live, source] = useState(null),
    [notice, say] = useState(''),
    [busy, lock] = useState(false)
  const sending = useRef(false)
  const [receipt, setReceipt] = useState(null)
  const [target, select] = useState(''),
    [date, day] = useState('')
  useEffect(() => {
    if (window.parent !== window)
      import('@forge/bridge')
        .then(async (b) => {
          const context = await b.view.getContext()
          if (!context.extension?.project?.id) throw Error('Missing project')
          const client = {
            request: b.requestJira,
            router: b.router,
            cloudId: context.cloudId,
            invoke: b.invoke,
            rovo: b.rovo,
            id: context.extension.project.id,
            key: context.extension.project.key,
          }
          connect(client)
          await load(client)
        })
        .catch(() => {
          say(
            'Jira project context unavailable. Open Last Drive from the project navigation.',
          )
          entry('failed')
        })
  }, [])
  const {
    selected: rows,
    first: base,
    useFirst,
  } = React.useMemo(() => comparePlans(cars, jobs), [cars, jobs])
  const car = cars[0],
    lost = rows.filter((j) => !j.at)
  const close = () => {
    if (!busy) open(null)
  }
  function apply(next) {
    remember(null)
    update(changes(rows, schedule(next.cars, next.jobs)))
    set(next)
    say('')
    setReceipt(null)
    close()
    if (!live)
      try {
        localStorage.setItem(storage, JSON.stringify(next))
      } catch {
        say('Sample changes are in memory only.')
      }
  }
  function save(v) {
    if (v.creating) {
      const { creating, ...added } = v
      const next = [...cars, added]
      validate(next, jobs)
      apply({ ...state, cars: next })
      return
    }
    const key = v.title ? 'jobs' : 'cars'
    apply({ ...state, [key]: state[key].map((x) => (x.id === v.id ? v : x)) })
  }
  function reset() {
    simulate(false)
    remember(null)
    setReceipt(null)
    if (!live)
      try {
        localStorage.removeItem(storage)
      } catch {}
    if (live) connect({ ...bridge, saved: undefined, lookup: undefined })
    set(live ? read() : sample)
    source(null)
    go(0)
    update(null)
    choose('All')
    search('')
    say('')
    close()
  }
  async function load(client = bridge) {
    setReceipt(null)
    entry('loading')
    lock(true)
    try {
      const jobs = await loadProject(client.request, client.id)
      connect({ ...client, saved: jobs, lookup: linkedLookup(client.invoke) })
      simulate(false)
      remember(null)
      set({ cars: fleet, jobs })
      source(jobs.map((j) => j.id))
      select(jobs[0].id)
      day('')
      update(null)
      go(0)
      choose('All')
      search('')
      say('')
      entry('ready')
    } catch (e) {
      say(e.message)
      entry(e instanceof EmptyProject ? 'empty' : 'failed')
    } finally {
      lock(false)
    }
  }
  async function send() {
    if (sending.current) return
    sending.current = true
    lock(true)
    say('')
    setReceipt(null)
    try {
      const result = await publish({
        projectId: bridge.id,
        cloudId: bridge.cloudId,
        saved: bridge.saved,
        request: bridge.request,
        confirmed: true,
        target,
        imported: live,
        cars,
        rows,
        date,
      })
      setReceipt(result)
      open(null)
    } catch (e) {
      say(e.message)
      open(null)
    } finally {
      sending.current = false
      lock(false)
    }
  }
  const result = rows.filter(
    (j) =>
      (filter === 'All' || j.status === filter) &&
      (j.id + ' ' + j.title).toLowerCase().includes(q.toLowerCase()),
  )
  const remaining = car.end - car.start
  const forecast = React.useMemo(
    () => returnPlan(cars, jobs, 'VX-01', true),
    [cars, jobs],
  )
  const risks =
    live && (car.off || car.end < 45)
      ? rows
          .filter((j) => !j.at && forecast.baseline.includes(j.id))
          .sort(
            (a, b) =>
              Number(b.status === 'No slot') - Number(a.status === 'No slot') ||
              a.priority - b.priority,
          )
      : []
  const focus =
    jobs.find((j) => forecast.ids.includes(j.id) && j.links?.length) ||
    jobs.find((j) => j.links?.length) ||
    jobs[0]
  if (enter !== 'ready')
    return (
      <main className="wrap">
        <article className="entry">
          <div className="brand">
            <i />
            Last Drive
          </div>
          {enter === 'empty' ? (
            <Practice
              client={bridge}
              reload={() => load()}
              explore={() => {
                if (live) reset()
                say('')
                set(sample)
                entry('ready')
              }}
            />
          ) : enter === 'loading' ? (
            <p role="status">Loading visible Jira test requests…</p>
          ) : (
            <>
              <h2>Connect this project</h2>
              <p role="alert">{notice}</p>
              <p>
                Tag a Jira request with <code>last-drive</code> and{' '}
                <code>ld-20-eu-42-h3-0-45</code> for a 20-minute EU test on
                software 4.2 and hardware H3 between 09:00 and 09:45. Use a
                standard priority. Link a Bug to show its owner.
              </p>
              <footer>
                <button
                  className="primary"
                  onClick={() => {
                    if (live) reset()
                    say('')
                    entry('ready')
                  }}
                >
                  Explore sample data
                </button>
                {bridge && (
                  <button className="jiraLoad" onClick={() => load()}>
                    Load Jira
                  </button>
                )}
              </footer>
            </>
          )}
        </article>
      </main>
    )
  return (
    <>
      <nav>
        <div className="wrap">
          <div className="brand">
            <i />
            Last Drive
          </div>
          <div className="tabs">
            {tabs.map((t, i) => {
              const Icon = icons[i]
              return (
                <button
                  key={t}
                  className={tab === i ? 'active' : ''}
                  onClick={() => {
                    simulate(false)
                    go(i)
                  }}
                >
                  <Icon />
                  {t}
                </button>
              )
            })}
          </div>
          <span className="mode">
            {!live && <FlaskConical />}
            {live
              ? (bridge.key || live[0].split('-')[0]) +
                ' · ' +
                jobs.length +
                ' Jira requests'
              : 'Sample data'}
          </span>
          <button
            className="reset"
            disabled={busy}
            onClick={() => open('reset')}
          >
            <RotateCcw />
            {live ? 'Exit draft' : 'Reset'}
          </button>
        </div>
      </nav>
      <main className="wrap" inert={busy ? '' : undefined}>
        <header className="title">
          <div>
            <div className="eyebrow">
              INFOTAINMENT VALIDATION <span>/</span> MORNING SHIFT
            </div>
            <h1>
              {['Fleet schedule', 'Test requests', 'Plan comparison'][tab]}
            </h1>
          </div>
          <div className="commands">
            {bridge && (
              <button
                className="jiraLoad"
                disabled={busy}
                onClick={() => (live ? open('refresh') : load())}
              >
                Load Jira
              </button>
            )}
            <button
              className="primary"
              disabled={busy || simulation}
              title={
                simulation ? 'Apply or close the simulation first' : undefined
              }
              onClick={() => open('review')}
            >
              Review plan <ArrowRight />
            </button>
          </div>
        </header>
        {bridge && !simulation && (
          <AskRovo
            bridge={bridge}
            live={live}
            cars={cars}
            jobs={jobs}
            notify={say}
            focus={focus}
            edit={open}
          />
        )}
        {receipt && (
          <div className={'notice delivery ' + receipt.state} role="status">
            <span>{receipt.text}</span>
            <button
              onClick={() =>
                bridge.router
                  .open(
                    '/browse/' +
                      receipt.target +
                      (receipt.id ? '?focusedCommentId=' + receipt.id : ''),
                  )
                  .catch(() =>
                    say(
                      'Open ' + receipt.target + ' in Jira to check delivery.',
                    ),
                  )
              }
            >
              {receipt.id
                ? 'Open comment ' + receipt.id
                : 'Check ' + receipt.target}
            </button>
          </div>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {tab === 0 && (
          <>
            {simulation ? (
              <Recovery
                Timeline={Timeline}
                cars={cars}
                jobs={jobs}
                close={() => simulate(false)}
                edit={(item) =>
                  open(cars.find((c) => c.id === item.id) || item)
                }
                save={(v) => {
                  save(v)
                  remember(state)
                  simulate(false)
                }}
              />
            ) : (
              <>
                <div className="hero">
                  <Vehicle />
                  <div className="heroText">
                    <div className="eyebrow">
                      <Clock3 /> {car.id} &nbsp; / &nbsp;{' '}
                      {car.off
                        ? 'WITHDRAWN'
                        : time(car.start) + ' – ' + time(car.end)}
                    </div>
                    <h2>
                      {car.off
                        ? 'VX-01 is off the schedule'
                        : car.start
                          ? 'VX-01 available for ' + remaining + ' min'
                          : 'VX-01 leaves in ' + remaining + ' min'}
                    </h2>
                    <Outcome
                      car={car}
                      rows={rows}
                      base={base}
                      forecast={forecast}
                      save={save}
                    />
                    <div className="actions">
                      {car.off ? (
                        <button
                          onClick={() =>
                            save({ ...car, off: false, start: 0, end: 20 })
                          }
                        >
                          <Undo2 />
                          Restore for 20 min
                        </button>
                      ) : (
                        <button onClick={() => save({ ...car, off: true })}>
                          <Unplug />
                          Remove VX-01
                        </button>
                      )}
                      {(car.off || car.end !== 45 || car.start !== 0) && (
                        <button
                          className="quiet"
                          onClick={() =>
                            save({ ...car, off: false, start: 0, end: 45 })
                          }
                        >
                          Use original 45 min
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="launchSim">
                  <button
                    disabled={cars.length >= 12}
                    onClick={() =>
                      open({
                        creating: true,
                        id: '',
                        region: 'EU',
                        software: '4.2',
                        hardware: 'H3',
                        start: 0,
                        end: 120,
                      })
                    }
                  >
                    <CarFront size={16} />
                    Add prototype
                  </button>
                  <button
                    onClick={() => simulate(true)}
                    disabled={!cars.some((c) => !c.off)}
                  >
                    <SlidersHorizontal size={16} />
                    Simulate a withdrawal
                  </button>
                  {undo ? (
                    <button onClick={() => apply(undo)}>
                      <Undo2 size={15} />
                      Undo simulation
                    </button>
                  ) : (
                    <span>Compare return times for any available vehicle</span>
                  )}
                </div>
              </>
            )}
            {!simulation && risks.length > 0 && (
              <AtRisk rows={risks} bridge={bridge} edit={open} />
            )}
            {!simulation && delta && (
              <article className="changes" aria-live="polite">
                <header>
                  <h2>Last change · {delta.length} affected</h2>
                  <button
                    onClick={() => update(null)}
                    aria-label="Dismiss changes"
                  >
                    <X />
                  </button>
                </header>
                <Diff delta={delta} />
              </article>
            )}
            {!simulation && (
              <>
                <article>
                  <header className="summary">
                    <h2>
                      {count(rows)}
                      <em> / {jobs.length}</em> scheduled
                    </h2>
                    <button className="link" onClick={() => go(2)}>
                      Priority-first: {count(base)} <ArrowRight />
                    </button>
                    <div className="legend">
                      {[1, 2, 3].map((n) => (
                        <span key={n}>
                          <i className={'p' + n} />P{n}
                        </span>
                      ))}
                      <span>
                        <Diamond size={11} fill="currentColor" />
                        Only vehicle
                      </span>
                    </div>
                  </header>
                  <Timeline cars={cars} rows={rows} edit={open} />
                </article>
                <article>
                  <header>
                    <h2>Unassigned · {lost.length}</h2>
                    <button
                      className="link"
                      onClick={() => {
                        choose('All')
                        search('')
                        go(1)
                      }}
                    >
                      All requests <ArrowRight />
                    </button>
                  </header>
                  <Queue rows={lost} edit={open} />
                </article>
              </>
            )}
          </>
        )}
        {tab === 1 && (
          <article>
            <header className="tools">
              <label>
                <Search />
                <input
                  placeholder="Search ID or summary"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter status"
                value={filter}
                onChange={(e) => choose(e.target.value)}
              >
                {['All', 'Assigned', 'Tradeoff', 'No slot'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <b>{result.length} requests</b>
            </header>
            <Queue rows={result} edit={open} />
          </article>
        )}
        {tab === 2 && (
          <Compare
            useFirst={useFirst}
            rows={rows}
            base={base}
            cars={cars}
            jobs={jobs}
          />
        )}
      </main>
      {modal === 'refresh' ? (
        <Modal title="Reload Jira requests?" close={close}>
          <p>
            Reload the visible project requests and reference fleet. This
            discards unsaved draft changes.
          </p>
          <footer>
            <button onClick={close}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                close()
                load()
              }}
            >
              Reload project
            </button>
          </footer>
        </Modal>
      ) : modal === 'reset' ? (
        <Modal
          title={live ? 'Leave Jira draft?' : 'Reset sample data?'}
          close={close}
        >
          <p>
            {live
              ? 'Discard local draft changes and return to your saved sample. Posted comments remain in Jira.'
              : 'Restore the original five vehicles and thirty requests. This clears local edits.'}
          </p>
          <footer>
            <button onClick={close}>Cancel</button>
            <button className="primary" onClick={reset}>
              {live ? 'Exit draft' : 'Reset sample'}
            </button>
          </footer>
        </Modal>
      ) : modal === 'review' ? (
        <Modal title="Review proposed plan" close={close}>
          {live ? (
            <>
              <p>
                Post one comment to the selected issue. Anyone who can read it
                may see the entire plan. Confirm the draft fleet, site date and
                times first.
              </p>
              <section>
                <label>
                  Destination
                  <select
                    disabled={busy}
                    value={target}
                    onChange={(e) => select(e.target.value)}
                  >
                    {live.map((id) => (
                      <option key={id}>{id}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Shift date
                  <input
                    type="date"
                    disabled={busy}
                    min="0001-01-01"
                    max="9999-12-31"
                    value={date}
                    onChange={(e) => day(e.target.value)}
                  />
                </label>
              </section>
              <div className="dateChoices">
                <small>Use your local date</small>
                {[0, 1].map((offset) => (
                  <button
                    key={offset}
                    disabled={busy}
                    aria-pressed={date === localDate(offset)}
                    onClick={() => day(localDate(offset))}
                  >
                    {offset ? 'Tomorrow' : 'Today'}
                  </button>
                ))}
              </div>
              {date && !validDate(date) && (
                <p role="alert">Select a valid calendar date.</p>
              )}
            </>
          ) : (
            <p className="notice">
              Sample preview only. Jira publishing is disabled.
            </p>
          )}
          <pre>
            {proposal(rows, date || (live ? 'Choose a date' : 'Sample shift'))}
          </pre>
          <footer>
            <button disabled={busy} onClick={close}>
              Close
            </button>
            {live && (
              <button
                className="primary"
                disabled={busy || !validDate(date)}
                onClick={send}
              >
                <Send />
                {busy ? 'Checking delivery…' : 'Confirm & post to ' + target}
              </button>
            )}
          </footer>
        </Modal>
      ) : (
        modal && (
          <Editor
            bridge={live ? bridge : null}
            item={modal}
            discard={
              !modal.title &&
              !modal.creating &&
              !fleet.some((c) => c.id === modal.id)
                ? () =>
                    apply({
                      ...state,
                      cars: cars.filter((c) => c.id !== modal.id),
                    })
                : null
            }
            save={save}
            close={close}
          />
        )
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
