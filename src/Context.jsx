import { rovoScenario, rovoPrompt } from './scenario.js'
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
          ? (linked.verified
              ? 'Jira link · Teamwork Graph verified title'
              : result.source === 'graph'
                ? 'Teamwork Graph'
                : 'Jira REST') +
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
          {x.verified && <small>Title verified by Teamwork Graph</small>}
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

export function AskRovo({ bridge, live, cars, jobs, notify, focus, edit }) {
  const scenario = rovoScenario(cars, jobs, live ? bridge.saved : undefined)
  const prompt = scenario.blocked
    ? null
    : rovoPrompt(live ? bridge.id : 'sample', scenario)
  return (
    <div className="rovo">
      <div>
        <strong>
          {live ? 'Jira project ' + bridge.id : 'Synthetic sample'} ·{' '}
          {scenario.blocked ? 'Draft only' : 'Reference fleet'}
        </strong>
        <small>
          {scenario.blocked || scenario.label}
          {!scenario.blocked && (
            <small>Saved requests · Draft edits excluded</small>
          )}
        </small>
      </div>
      {live && (
        <button className="openGraph" onClick={() => edit(focus)}>
          Linked work · {focus.id}
          <Context key={focus.id} bridge={bridge} job={focus} compact />
        </button>
      )}
      <button
        disabled={!!scenario.blocked}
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
