import { useCallback, useEffect, useRef, useState } from 'react'
import { getHealth, getHistory, getJob, submitRequest } from './api.js'
import {
  DocIcon, DownloadIcon, MenuIcon, PenIcon, PlusIcon,
  RefreshIcon, SendIcon, SparkIcon, XIcon,
} from './icons.jsx'

const TERMINAL = new Set(['success', 'failed'])

const LINKEDIN_URL = 'https://www.linkedin.com/in/rajattyagi1009/'

const STATUS_LABEL = {
  started: 'Starting',
  in_progress: 'Working',
  writing: 'Self-checking',
  success: 'Done',
  failed: 'Failed',
}

const SAMPLES = [
  'Create a professional project proposal for implementing an Employee Attendance Management System for a company with 500 employees.',
  "The client is unhappy after last week's outage and leadership wants something before Friday's review. Cover what went wrong, costs, and next steps — make reasonable assumptions.",
  'Generate detailed meeting minutes for a board meeting covering cloud migration, hiring plans, quarterly financials, and next-quarter objectives. Use realistic mock data.',
  'Write a technical design document for migrating a monolithic Django application to microservices — services, API communication, database strategy, rollback plan.',
  'Create an SOP for onboarding a new software engineer, covering accounts, tools, security training, and a first-week checklist.',
  "Prepare a business report for launching our new AI product next quarter. Target audience and budget aren't finalized — make reasonable assumptions and state them.",
]

/* ---------- small pieces ---------- */

function StatusChip({ status }) {
  return <span className={`chip chip-${status}`}>{STATUS_LABEL[status] || status}</span>
}

function StatusDot({ status }) {
  return <span className={`dot dot-${status}`} />
}

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/* ---------- suggestions ---------- */

function Suggestions({ seed, onRun, onEdit }) {
  const first = (seed * 2) % SAMPLES.length
  const picks = [SAMPLES[first], SAMPLES[(first + 1) % SAMPLES.length]]
  return (
    <div className="samples">
      {picks.map((s) => (
        <div key={s} className="sample-card">
          <button className="sample-body" onClick={() => onRun(s)} title="Run this prompt">
            <span className="sample-icon"><DocIcon size={15} /></span>
            <span className="sample-text">{s}</span>
          </button>
          <button className="sample-edit" onClick={() => onEdit(s)} title="Edit before sending">
            <PenIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

/* ---------- job card ---------- */

function SubtaskRow({ task }) {
  const icon =
    task.status === 'completed' ? '✓'
    : task.status === 'failed' ? '✕'
    : task.status === 'in_progress' ? <span className="spinner" />
    : '·'
  return (
    <li className={`subtask subtask-${task.status}`}>
      <span className="subtask-icon">{icon}</span>
      <span className="subtask-title">{task.title}</span>
      <span className="subtask-tool">{task.tool}</span>
    </li>
  )
}

function JobCard({ job }) {
  const [showTasks, setShowTasks] = useState(true)
  if (!job) return null
  const running = !TERMINAL.has(job.status)
  return (
    <div className="job-card">
      <div className="job-head">
        <StatusChip status={job.status} />
        <span className="job-title">
          {job.document_title || 'Deciding document type…'}
          {job.document_type ? <em> · {job.document_type}</em> : null}
        </span>
        <span className="job-percent">{job.percent}%</span>
      </div>

      <div className="progress">
        <div
          className={`progress-fill ${job.status === 'failed' ? 'progress-failed' : ''} ${running ? 'progress-live' : ''}`}
          style={{ width: `${job.percent}%` }}
        />
      </div>

      {job.status === 'writing' && (
        <div className="muted planning-note">
          <span className="spinner" /> Self-checking the draft against your request and
          rewriting weak sections…
        </div>
      )}

      {job.subtasks?.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowTasks((v) => !v)}>
            {showTasks ? 'Hide' : 'Show'} task list ({job.steps_completed}/{job.steps_total})
          </button>
          {showTasks && (
            <ul className="subtasks">
              {job.subtasks.map((t) => <SubtaskRow key={t.id} task={t} />)}
            </ul>
          )}
        </>
      )}

      {running && job.subtasks?.length === 0 && (
        <div className="muted planning-note">
          <span className="spinner" /> Agent is planning its own task list…
        </div>
      )}

      {job.reflection?.performed && job.reflection.sections_revised?.length > 0 && (
        <div className="reflection">
          <SparkIcon size={14} /> Self-check revised: {job.reflection.sections_revised.join(', ')}
        </div>
      )}

      {job.status === 'failed' && (
        <div className="job-error">{job.error || 'Generation failed.'}</div>
      )}

      {job.status === 'success' && (
        <a className="download-btn" href={`/documents/${job.request_id}`}>
          <DownloadIcon size={15} /> Download .docx
        </a>
      )}
    </div>
  )
}

/* ---------- sidebar ---------- */

function Sidebar({ open, onClose, items, loading, onRefresh, onSelect, onNew, activeId, healthy }) {
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark"><DocIcon size={17} /></span>
          <div className="brand-text">
            <strong>Doc Agent</strong>
            <span>autonomous documents</span>
          </div>
          <button className="icon-btn sidebar-close" onClick={onClose}><XIcon /></button>
        </div>

        <button className="new-chat" onClick={onNew}>
          <PlusIcon size={16} /> New document
        </button>

        <div className="sidebar-section">
          <span>Recent</span>
          <button className="icon-btn" onClick={onRefresh} title="Refresh history">
            <RefreshIcon size={14} />
          </button>
        </div>

        <nav className="side-list">
          {loading && items === null && <div className="side-empty">Loading…</div>}
          {items?.length === 0 && <div className="side-empty">Nothing generated yet.</div>}
          {items?.map((it) => (
            <div
              key={it.request_id}
              className={`side-item ${activeId === it.request_id ? 'active' : ''}`}
              onClick={() => onSelect(it)}
              title={it.prompt}
            >
              <StatusDot status={it.status} />
              <div className="side-item-text">
                <span className="side-item-title">
                  {it.document_title || it.prompt}
                </span>
                <span className="side-item-meta">
                  {timeAgo(it.created_at)}
                  {!TERMINAL.has(it.status) && ` · ${it.percent}%`}
                </span>
              </div>
              {it.document_url && (
                <a
                  className="icon-btn side-download"
                  href={it.document_url}
                  onClick={(e) => e.stopPropagation()}
                  title="Download .docx"
                >
                  <DownloadIcon size={14} />
                </a>
              )}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <span className={`health-dot ${healthy === null ? '' : healthy ? 'ok' : 'down'}`} />
          {healthy ? 'API online' : healthy === false ? 'API unreachable' : 'Checking…'}
        </div>
      </aside>
    </>
  )
}

/* ---------- app ---------- */

export default function App() {
  const [messages, setMessages] = useState([])
  const [jobs, setJobs] = useState({})
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [history, setHistory] = useState(null)
  const [healthy, setHealthy] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const endRef = useRef(null)
  const inputRef = useRef(null)

  const loadHistory = useCallback(() => {
    getHistory().then((page) => setHistory(page.items)).catch(() => {})
  }, [])

  useEffect(() => { loadHistory() }, [loadHistory])

  // Backend liveness.
  useEffect(() => {
    const check = () => getHealth().then(() => setHealthy(true)).catch(() => setHealthy(false))
    check()
    const t = setInterval(check, 20000)
    return () => clearInterval(t)
  }, [])

  // One poller for every non-terminal job; refresh sidebar when one finishes.
  useEffect(() => {
    const active = Object.values(jobs).filter((j) => !TERMINAL.has(j.status))
    if (active.length === 0) return
    const t = setInterval(() => {
      active.forEach((j) => {
        getJob(j.request_id)
          .then((fresh) => {
            setJobs((prev) => ({ ...prev, [fresh.request_id]: fresh }))
            if (TERMINAL.has(fresh.status)) loadHistory()
          })
          .catch(() => { /* transient; next tick retries */ })
      })
    }, 2000)
    return () => clearInterval(t)
  }, [jobs, loadHistory])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, jobs])

  const editPrompt = (text) => {
    setInput(text)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (el) {
        el.focus()
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 180)}px`
      }
    })
  }

  const send = async (text) => {
    const prompt = text.trim()
    if (prompt.length < 10 || sending) return
    setSending(true)
    setMessages((m) => [...m, { kind: 'user', text: prompt, key: `u${Date.now()}` }])
    setInput('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    try {
      const accepted = await submitRequest(prompt)
      setActiveId(accepted.request_id)
      setJobs((prev) => ({
        ...prev,
        [accepted.request_id]: {
          request_id: accepted.request_id,
          status: 'started',
          percent: 0,
          subtasks: [],
          steps_completed: 0,
          steps_total: 0,
        },
      }))
      setMessages((m) => [...m, { kind: 'job', id: accepted.request_id, key: accepted.request_id }])
      loadHistory()
    } catch (e) {
      setMessages((m) => [...m, { kind: 'error', text: e.message, key: `e${Date.now()}` }])
    } finally {
      setSending(false)
    }
  }

  const openPastChat = (item) => {
    setActiveId(item.request_id)
    setSidebarOpen(false)
    setMessages([
      { kind: 'user', text: item.prompt, key: `u${item.request_id}` },
      { kind: 'job', id: item.request_id, key: item.request_id },
    ])
    getJob(item.request_id)
      .then((full) => setJobs((prev) => ({ ...prev, [full.request_id]: full })))
      .catch(() => {})
  }

  const newChat = () => {
    setMessages([])
    setActiveId(null)
    setSidebarOpen(false)
    setInput('')
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  const onInput = (e) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`
  }

  const jobList = Object.values(jobs)
  const allDone =
    messages.length > 0 && jobList.length > 0 && jobList.every((j) => TERMINAL.has(j.status))

  return (
    <div className="shell">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        items={history}
        loading={history === null}
        onRefresh={loadHistory}
        onSelect={openPastChat}
        onNew={newChat}
        activeId={activeId}
        healthy={healthy}
      />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)}>
            <MenuIcon />
          </button>
          <span className="topbar-title">Doc Agent</span>
        </header>

        <main className="chat-scroll">
          <div className="chat-col">
            {messages.length === 0 && (
              <div className="empty">
                <div className="hero-mark"><DocIcon size={26} /></div>
                <h1>What document do you need?</h1>
                <p className="muted">
                  Describe it in plain language — the agent plans its own tasks, writes
                  each section, self-checks the draft, and hands you a Word document.
                </p>
                <div className="credit">
                  <SparkIcon size={13} />
                  <span>
                    Designed &amp; engineered end-to-end by{' '}
                    <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">Rajat</a>
                  </span>
                </div>
                <Suggestions seed={0} onRun={send} onEdit={editPrompt} />
              </div>
            )}

            {messages.map((msg) => {
              if (msg.kind === 'user') {
                return <div key={msg.key} className="bubble user">{msg.text}</div>
              }
              if (msg.kind === 'error') {
                return <div key={msg.key} className="bubble agent job-error">{msg.text}</div>
              }
              return (
                <div key={msg.key} className="bubble agent">
                  <JobCard job={jobs[msg.id]} />
                </div>
              )
            })}

            {allDone && (
              <div className="followup">
                <div className="muted followup-label">Need another document?</div>
                <Suggestions seed={jobList.length} onRun={send} onEdit={editPrompt} />
              </div>
            )}
            <div ref={endRef} />
          </div>
        </main>

        <footer className="composer-wrap">
          <div className="composer">
            <textarea
              ref={inputRef}
              value={input}
              onChange={onInput}
              onKeyDown={onKeyDown}
              placeholder="Describe the document you need…"
              rows={1}
            />
            <button
              className="send-btn"
              disabled={input.trim().length < 10 || sending}
              onClick={() => send(input)}
              title={input.trim().length < 10 ? 'At least 10 characters' : 'Send'}
            >
              {sending ? <span className="spinner" /> : <SendIcon size={16} />}
            </button>
          </div>
          <div className="composer-hint muted">
            Enter to send · Shift+Enter for a new line
          </div>
        </footer>
      </div>
    </div>
  )
}
