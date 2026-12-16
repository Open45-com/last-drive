import React, { useEffect, useState } from 'react'

export function Context({ bridge, job, compact = false }) {
  const [result, set] = useState({
    message: 'Checking Teamwork Graph…',
    items: [],
  })
  useEffect(() => {
    let active = true
    bridge.lookup(job).then((value) => {
      if (active) set(value)
    })
    return () => {
      active = false
    }
  }, [bridge, job])
  if (compact) {
    const linked = result.items.find((x) => x.type === 'Bug') || result.items[0]
    return (
      <small>
        {linked
          ? (result.source === 'graph' ? 'Teamwork Graph' : 'Jira REST') +
            ' · ' +
            linked.key +
            ' · ' +
            linked.owner
          : result.message}
      </small>
    )
  }
  return (
    <aside className="graph">
      <strong>{result.message}</strong>
      {result.items.map((x) => (
        <div key={x.key}>
          <b>
            {x.type} · {x.key}
          </b>{' '}
          {x.summary}
          <small>Owner · {x.owner}</small>
        </div>
      ))}
    </aside>
  )
}

export function AtRisk({ rows, bridge, edit }) {
  return (
    <article className="risk">
      <header>
        <h2>Tests at risk · {rows.length}</h2>
        <small>Compared with VX-01 available until 09:45</small>
      </header>
      {rows.slice(0, 3).map((j) => (
        <button key={j.id} onClick={() => edit(j)}>
          <span>
            <b>{j.id}</b> · {j.title}
          </span>
          <strong className={j.status === 'No slot' ? 'bad' : 'warn'}>
            {j.status === 'No slot' ? 'No eligible slot' : 'Displaced'}
          </strong>
          <Context bridge={bridge} job={j} compact />
        </button>
      ))}
      {rows.length > 3 && (
        <small>
          Showing three requests. Open other unassigned requests for linked
          work.
        </small>
      )}
    </article>
  )
}

export function AskRovo({ bridge, live, car, notify, focus, edit }) {
  const scenario = car.off
    ? 'withdrawn'
    : car.start === 0 && car.end === 20
      ? '20'
      : 'original'
  const project = live ? bridge.id : 'sample'
  const prompt =
    'Use explain-test with projectId ' +
    project +
    ', vehicleId VX-01 and window ' +
    scenario +
    '. Report scheduledBefore and scheduledAfter. Only newlyUnassigned are new losses. Keep alreadyUnassigned separate. List moved and recovered keys. Compare removing VX-01 with a 20-minute return. Report recovery.minutes as the shortest tested window that covers recovery.ids, if present. Use the reference fleet, excluding unsaved edits.'
  return (
    <div className="rovo">
      <div>
        <strong>
          {live ? 'Jira project ' + bridge.id : 'Synthetic sample'} · Reference
          fleet
        </strong>
        <small>
          Rovo uses saved requests · {scenario === '20' ? '20 min' : scenario}{' '}
          window.
        </small>
      </div>
      {live && (
        <button className="openGraph" onClick={() => edit(focus)}>
          Linked work · {focus.id}
          <Context key={focus.id} bridge={bridge} job={focus} compact />
        </button>
      )}
      <button
        onClick={async () => {
          try {
            await bridge.rovo.open({
              type: 'forge',
              agentKey: 'drive-coordinator',
              agentName: 'Last Drive Coordinator',
              prompt,
            })
          } catch {
            notify(
              'Open Rovo Chat → Agents → Last Drive Coordinator. ' + prompt,
            )
          }
        }}
      >
        Ask Rovo ↗
      </button>
    </div>
  )
}
