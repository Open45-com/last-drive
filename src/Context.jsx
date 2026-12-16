import React, { useEffect, useState } from 'react'
import { contextFor } from './graph.js'

export function Context({ bridge, job }) {
  const [result, set] = useState({
    message: 'Checking Teamwork Graph…',
    items: [],
  })
  useEffect(() => {
    let active = true
    contextFor(bridge.graph, bridge.cloudId, job).then((value) => {
      if (active) set(value)
    })
    return () => {
      active = false
    }
  }, [bridge, job])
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

export function AskRovo({ bridge, live, car, notify }) {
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
    '. Explain unassigned tests and verified alternatives. Compare removing VX-01 with a 20-minute return. Use the reference fleet, excluding unsaved edits.'
  return (
    <div className="rovo">
      <div>
        <strong>Last Drive Coordinator</strong>
        <small>
          {live ? 'Jira project ' + bridge.id : 'Synthetic sample'} · Reference
          fleet only. Draft edits excluded.
        </small>
      </div>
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
