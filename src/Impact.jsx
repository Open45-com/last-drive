import React from 'react'
import { compareFleets, count } from './analysis.js'

export function FleetChecks({ cars, jobs }) {
  const scenarios = compareFleets(cars, jobs)
  return (
    <section className="stress">
      <h2>What if another car leaves?</h2>
      <p>
        Each row reruns both strategies on the same requests. Values show Last
        Drive / priority-first. Single-vehicle eligibility changes with the
        fleet.
      </p>
      <table>
        <thead>
          <tr>
            <th>Scenario</th>
            <th>Single vehicle</th>
            <th>P1</th>
            <th>Scheduled</th>
            <th>Net tests</th>
          </tr>
        </thead>
        <tbody>
          {scenarios.map(({ name, protect, first, useFirst }) => {
            const diff = protect.total - first.total
            return (
              <tr key={name}>
                <th>
                  {name}
                  {useFirst && <small>Priority-first selected</small>}
                </th>
                {['exclusive', 'p1', 'total'].map((key) => (
                  <td key={key}>
                    <strong>{protect[key]}</strong> / {first[key]}
                  </td>
                ))}
                <td className={diff > 0 ? 'good' : diff < 0 ? 'bad' : ''}>
                  {diff > 0 ? '+' : ''}
                  {diff}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
export function Outcome({ car, rows, base, forecast, save }) {
  const actual = rows.filter((j) => j.only && j.choicesCar === car.id)
  const ref = forecast.ids
  const protectedIds = rows.filter((j) => ref.includes(j.id) && j.at)
  const missing = ref.filter((id) => !protectedIds.some((j) => j.id === id))
  const standard = car.off || (car.start === 0 && car.end <= 45)
  const full = !car.off && car.start === 0 && car.end === 45
  const label = car.off
    ? 'Unavailable'
    : full
      ? 'Single-vehicle tests'
      : 'Return window'
  const fmt = (ids) =>
    ids.length > 3
      ? ids.slice(0, 3).join(', ') + ' +' + (ids.length - 3)
      : ids.join(', ')
  if (!standard || !ref.length)
    return (
      <div className="forecast">
        {count(actual)} of {actual.length} exclusive tests scheduled on {car.id}
        .<br />
        Priority-first schedules {count(base)} of {rows.length} tests overall.
      </div>
    )
  return (
    <div className="forecast" aria-live="polite">
      <strong>
        {label} · {protectedIds.length}/{ref.length} protected
      </strong>
      {full ? (
        <span>
          {fmt(ref)} can only run here. Priority-first covers{' '}
          {count(base.filter((j) => ref.includes(j.id)))}/{ref.length}.
        </span>
      ) : (
        <span>
          {missing.length
            ? 'Still at risk: ' + fmt(missing)
            : 'All original exclusive tests recovered.'}
        </span>
      )}
      {car.off && (
        <span>
          20 min recovers {forecast.short.length}/{ref.length} ·{' '}
          {forecast.twenty} tests overall.
        </span>
      )}
      {!full && missing.length > 0 && forecast.minutes && (
        <button
          className="recover"
          onClick={() =>
            save({ ...car, off: false, start: 0, end: forecast.minutes })
          }
        >
          {ref.length === 2
            ? 'Save both tests'
            : ref.length === 1
              ? 'Save this test'
              : 'Save all ' + ref.length + ' tests'}{' '}
          · {forecast.minutes} min →
        </button>
      )}
    </div>
  )
}
