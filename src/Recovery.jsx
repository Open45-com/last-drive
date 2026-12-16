import React, { useMemo, useState } from 'react'
import { time, slot } from './engine.js'
import { windowsFor } from './windows.js'
import { ArrowRight, X } from 'lucide-react'

export default function Recovery({ Timeline, cars, jobs, save, close, edit }) {
  const chart = React.useRef(null)
  const active = cars.filter((c) => !c.off)
  const [id, pick] = useState(active[0]?.id)
  const [index, select] = useState(0)
  const car = active.find((c) => c.id === id) || active[0]
  const data = useMemo(
    () => car && windowsFor(cars, jobs, car.id),
    [cars, jobs, car],
  )
  React.useEffect(() => {
    const el = chart.current
    const selected = el?.querySelector('[aria-pressed="true"]')
    if (selected)
      el.scrollLeft +=
        selected.getBoundingClientRect().left -
        el.getBoundingClientRect().left -
        (el.clientWidth - selected.clientWidth) / 2
  }, [index, car])
  if (!car)
    return (
      <article>
        <button onClick={close}>Back to schedule</button>Restore a vehicle to
        simulate a withdrawal.
      </article>
    )
  const { results, best, goal, critical, booked } = data
  const view = results[Math.min(index, results.length - 1)]
  const all = results.find((r) => !r.missing.length)
  const lost = results[0].missing
  const label = (r) => (r.minutes ? r.minutes + ' min' : 'Off')
  const keys = (rows) => rows.map((j) => j.id).join(', ')
  const floor = Math.min(...results.map((r) => r.total)) - 1
  const peak = Math.max(...results.map((r) => r.total))
  return (
    <article className="recovery">
      <header>
        <h2>Simulate a withdrawal</h2>
        <button aria-label="Close simulation" onClick={close}>
          <X />
        </button>
      </header>
      <div className="fleetPick">
        {active.map((c) => (
          <button
            key={c.id}
            aria-pressed={car === c}
            onClick={() => {
              pick(c.id)
              select(0)
            }}
          >
            {c.id}
            <small>
              {time(c.start)}–{time(c.end)}
            </small>
          </button>
        ))}
      </div>
      <div className="recHead">
        <div>
          <small>
            {car.region} · {car.hardware} · Software {car.software}
          </small>
          <h2>
            {lost.length
              ? 'Keep ' + car.id + ' until ' + time(best.vehicle.end)
              : 'No current bookings lost'}
          </h2>
          {lost.length ? (
            <p>
              First five-minute window that keeps{' '}
              {critical.length
                ? 'all booked P1 and single-vehicle tests'
                : 'all current bookings'}
              . At risk on withdrawal: {keys(goal)}.
            </p>
          ) : (
            <p>Check moved bookings before releasing this vehicle.</p>
          )}
        </div>
        <button onClick={() => edit(car)}>Edit vehicle</button>
      </div>
      <div className="recLine">
        <strong>Scheduled tests · {booked.length} now</strong>
        <span>Time from {time(car.start)}</span>
      </div>
      <div className="curve" ref={chart}>
        {results.map((r, i) => (
          <button
            key={i}
            aria-label={label(r) + ', ' + r.total + ' scheduled'}
            aria-pressed={view === r}
            className={r === best ? 'best' : ''}
            onClick={() => select(i)}
          >
            <b>{r.total}</b>
            <i style={{ height: (48 * (r.total - floor)) / (peak - floor) }} />
            <small>{i ? r.minutes : 'Off'}</small>
          </button>
        ))}
      </div>
      <div className="recLine">
        {all !== best ? (
          <button onClick={() => select(all.minutes / 5)}>
            Keep every booking · {label(all)}
          </button>
        ) : (
          <span>Each bar shows a new plan</span>
        )}
        <button onClick={() => select(best.minutes / 5)}>
          Suggested window · {label(best)} <ArrowRight size={15} />
        </button>
      </div>
      <section aria-live="polite">
        <h2>
          {view.minutes
            ? time(car.start) + '–' + time(view.vehicle.end)
            : car.id + ' withdrawn'}{' '}
          · {view.total} of {jobs.length} scheduled
        </h2>
        <p>
          {view.missing.length} lost · {view.moved.length} moved ·{' '}
          {view.added.length} newly scheduled
        </p>
        {view.missing.map((j) => (
          <div className="recLost" key={j.id}>
            <strong>
              P{j.priority} · {j.id}
            </strong>{' '}
            {j.title} <small>Was {slot(j.at)}</small>
          </div>
        ))}
        {!!view.added.length && <p>New slots · {keys(view.added)}</p>}
        {!!view.moved.length && (
          <details>
            <summary>
              Review {view.moved.length}{' '}
              {view.moved.length === 1 ? 'move' : 'moves'}
            </summary>
            {view.moved.map((j) => (
              <p key={j.id}>
                {j.id} · {j.from} → {j.to}
              </p>
            ))}
          </details>
        )}
      </section>
      <div className="recLine applyWindow">
        <span>Preview only · Apply to update the draft</span>
        <button
          disabled={view === results.at(-1)}
          onClick={() => save(view.vehicle)}
        >
          Apply {view.minutes ? label(view) : 'withdrawal'}{' '}
          <ArrowRight size={16} />
        </button>
      </div>
      <h2 className="previewTitle">Proposed schedule</h2>
      <Timeline
        cars={cars.map((c) => (c === car ? view.vehicle : c))}
        rows={view.rows}
        edit={edit}
      />
    </article>
  )
}
