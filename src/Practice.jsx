import React, { useRef, useState } from 'react'
import { ArrowRight, FlaskConical, Copy, Check } from 'lucide-react'
import {
  browserGuard,
  createPractice,
  inspectPractice,
  practice,
  instructions,
} from './practice.js'
import Vehicle from './Vehicle.jsx'

function Manual() {
  const text = useRef(null)
  const [status, set] = useState('')
  return (
    <details className="manual">
      <summary>Copy setup fields for manual creation</summary>
      <p>
        Use Jira’s Create form in a private test project. Enter each label
        separately. Check for existing practice issues first.
      </p>
      <textarea
        aria-label="Practice issue fields"
        readOnly
        ref={text}
        value={instructions}
        onFocus={(e) => e.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(instructions)
            set('Copied setup fields.')
          } catch {
            text.current.focus()
            text.current.select()
            set('Fields selected. Press Ctrl+C or ⌘C.')
          }
        }}
      >
        <Copy />
        Copy fields
      </button>
      <small role="status">{status}</small>
    </details>
  )
}

export default function Practice({ client, explore, reload }) {
  const [phase, set] = useState('start')
  const [preview, show] = useState(null)
  const [checked, confirm] = useState(false)
  const [message, say] = useState('')
  const [keys, record] = useState([])
  const running = useRef(false)
  const active = phase === 'creating' || phase === 'checking'
  async function review() {
    if (running.current) return
    running.current = true
    set('checking')
    say('')
    confirm(false)
    try {
      browserGuard(client).check()
      show(await inspectPractice(client))
      set('review')
    } catch (e) {
      say(e.message)
      set('blocked')
    } finally {
      running.current = false
    }
  }
  async function submit() {
    if (!checked || phase !== 'review' || running.current) return
    running.current = true
    set('creating')
    try {
      const result = await createPractice({
        client,
        preview,
        confirmed: checked,
        guard: browserGuard(client),
        onProgress: record,
      })
      record(result.created)
      say(result.message || '')
      set(result.linked ? 'done' : 'partial')
    } catch (e) {
      say(e.message)
      set('blocked')
    } finally {
      running.current = false
    }
  }
  return (
    <div className="onboard">
      {!['review', 'creating'].includes(phase) && (
        <div className="hero">
          <Vehicle />
          <div className="heroText">
            <div className="eyebrow">
              <FlaskConical /> SAMPLE SHIFT
            </div>
            <h2>One prototype. 45 minutes.</h2>
            <span>
              Try five vehicles and 30 test requests. Nothing is created in
              Jira.
            </span>
            <div className="actions">
              <button disabled={active} onClick={explore}>
                Explore sample data <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      )}
      <h2>Practice in {client.key || 'this project'}</h2>
      {phase === 'start' && (
        <>
          <p>
            No visible last-drive requests. Preview four Tasks, one Bug and a
            link in this project. Setup checks are read-only.
          </p>
          <button className="primary" onClick={review}>
            Create a practice shift in this project <ArrowRight />
          </button>
        </>
      )}
      {phase === 'checking' && (
        <p role="status">
          Checking permissions, issue types and existing labels…
        </p>
      )}
      {phase === 'review' && (
        <>
          <p>
            Review five Jira issues in <strong>{preview.key}</strong>. Every
            issue gets <code>last-drive-practice</code>. Tasks also get the two
            labels shown below.
          </p>
          <ol>
            {practice.map((row, i) => (
              <li key={row.summary}>
                <strong>{row.summary}</strong>
                <small>
                  {row.type} · {row.priority}{' '}
                  {i < 4
                    ? '· ' + row.labels.slice(0, 2).join(' · ')
                    : '· Relates to Task 2 (CarPlay)'}
                </small>
              </li>
            ))}
          </ol>
          <p className="warning">
            These are real Jira issues. People with project access may see them
            and receive notifications. Automations may run. Only visible work
            can be checked. Use a private test project with one coordinator.
            Another browser or account could create duplicates.
          </p>
          <label className="inline">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => confirm(e.target.checked)}
            />
            I’m the only person setting this up and have checked for existing
            practice work.
          </label>
          <footer>
            <button onClick={() => set('start')}>Cancel</button>
            <button className="primary" disabled={!checked} onClick={submit}>
              Confirm 5 issues and 1 link
            </button>
          </footer>
        </>
      )}
      {phase === 'creating' && (
        <p role="status">
          Creating practice shift… Stay here until the result appears.
        </p>
      )}
      {phase === 'done' && (
        <p className="good" role="status">
          <Check size={16} /> Created five issues and linked {keys[4]} to{' '}
          {keys[1]}. Jira search may take a moment to catch up.
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      {(keys.length > 0 || phase === 'partial') && (
        <p>
          Confirmed keys · <strong>{keys.join(', ') || 'None returned'}</strong>
        </p>
      )}
      {['start', 'blocked'].includes(phase) && <Manual />}
      {!active && phase !== 'review' && (
        <footer>
          <button
            onClick={reload}
            className={phase === 'done' ? 'primary' : 'jiraLoad'}
          >
            Load Jira
          </button>
        </footer>
      )}
    </div>
  )
}
