import { useEffect, useRef, useState } from "react"
import TaskCategorySuggestion from "./TaskCategorySuggestion"
import "./App.css"

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "")
const DEFAULT_METADATA = { difficulty: 3, importance: 3, deadline: "", estimated_hours: 1 }

// Small inline SVG icon set: no extra npm packages required.
const ICONS = {
  check: <path d="m5 12 4 4L19 6" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  flag: <><path d="M5 21V4m0 1c4-4 10 4 15 0v11c-5 4-11-4-15 0"/></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  sparkles: <><path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3ZM20 2v4m-2-2h4"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
  moon: <path d="M20.9 13.2A9 9 0 0 1 10.8 3.1 9 9 0 1 0 20.9 13.2Z"/>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
  circleCheck: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  edit: <><path d="m14 5 5 5M4 20l5-1 12-12-5-5L4 14l0 6Z"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
}
function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, options)
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return response.json()
}
function jsonRequest(method, body) {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
}
function prepareMetadata(metadata) {
  return { difficulty: Number(metadata.difficulty), importance: Number(metadata.importance), deadline: metadata.deadline || null, estimated_hours: Number(metadata.estimated_hours) }
}
function priorityClass(level) {
  return level === "High priority" ? "high" : level === "Medium priority" ? "medium" : "low"
}
function scoreText(score) { return Number(score.toFixed(2)) }
function MetadataFields({ metadata, setMetadata, disabled }) {
  function update(field, value) { setMetadata(previous => ({ ...previous, [field]: value })) }
  return (
    <fieldset className="metadata-grid" disabled={disabled}>
      <label className="metadata-field"><span>Difficulty</span><select value={metadata.difficulty} onChange={e => update("difficulty", e.target.value)}>{["Very easy", "Easy", "Moderate", "Difficult", "Very difficult"].map((label, i) => <option key={i} value={i + 1}>{i + 1} — {label}</option>)}</select></label>
      <label className="metadata-field"><span>Importance</span><select value={metadata.importance} onChange={e => update("importance", e.target.value)}>{["Very low", "Low", "Moderate", "Important", "Very important"].map((label, i) => <option key={i} value={i + 1}>{i + 1} — {label}</option>)}</select></label>
      <label className="metadata-field"><span>Deadline (optional)</span><input type="date" value={metadata.deadline} onChange={e => update("deadline", e.target.value)}/></label>
      <label className="metadata-field"><span>Estimated hours</span><input type="number" min="0" step="any" required value={metadata.estimated_hours} onChange={e => update("estimated_hours", e.target.value)}/></label>
    </fieldset>
  )
}
function ProgressRing({ value }) {
  const circumference = 2 * Math.PI * 46
  return <div className="ring" role="progressbar" aria-label="Task completion rate" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
    <svg viewBox="0 0 112 112" aria-hidden="true"><circle className="ring-track" cx="56" cy="56" r="46"/><circle className="ring-fill" cx="56" cy="56" r="46" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - value / 100)} transform="rotate(-90 56 56)"/></svg>
    <strong>{value}<small>%</small></strong>
  </div>
}
// Local calendar dates: avoid UTC conversion shifting dates by a day.
function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}
function DashboardAnalytics({ tasks, recommendations, completionRate, loading, priorityLoading, priorityError, loadError }) {
  const pending = tasks.filter(task => !task.completed)
  const completed = tasks.length - pending.length
  const levels = ["High priority", "Medium priority", "Low priority"]
  const colors = ["#db78ee", "#a17aef", "#8c92a0"]
  const counts = levels.map(level => recommendations.filter(item => item.priority_level === level).length)
  const total = counts.reduce((sum, n) => sum + n, 0)
  const circumference = 2 * Math.PI * 45
  let offset = 0
  const today = new Date()
  const days = Array.from({ length: 5 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
    const key = localDateKey(date)
    return { key, label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date), hours: pending.filter(task => task.deadline === key).reduce((sum, task) => sum + Number(task.estimated_hours || 0), 0) }
  })
  const maximum = Math.max(1, ...days.map(day => day.hours))
  const hoursText = value => Number(value.toFixed(1))
  return <section className="studio-analytics" aria-label="Task analytics">
    <article className="glass analytics-card">
      <div className="analytics-heading"><h2>Priority distribution</h2><Icon name="flag" size={16}/></div>
      {loadError ? <p className="chart-message">Task data unavailable.</p> : loading || priorityLoading ? <p className="chart-message">Calculating priorities…</p> : priorityError ? <p className="chart-message">Priority data unavailable.</p> : <div className="donut-layout">
        <div className="distribution-ring" role="img" aria-label={`${total} ranked tasks: ${counts[0]} high, ${counts[1]} medium, ${counts[2]} low priority`}>
          <svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="45" fill="none" stroke="var(--track)" strokeWidth="15"/>{counts.map((count, i) => { const length = total ? count / total * circumference : 0; const start = offset; offset += length; return length > 0 ? <circle key={levels[i]} cx="56" cy="56" r="45" fill="none" stroke={colors[i]} strokeWidth="15" strokeDasharray={`${Math.max(0, length - (count === total ? 0 : Math.min(3, length / 2)))} ${circumference}`} strokeDashoffset={-start} transform="rotate(-90 56 56)"/> : null })}</svg>
          <div><strong>{total}</strong><small>Ranked</small></div>
        </div>
        <div className="distribution-legend">{levels.map((level, i) => <div key={level} style={{ "--legend-color": colors[i] }}><strong>{total ? Math.round(counts[i] / total * 100) : 0}%</strong><small>{level.replace(" priority", "")} · {counts[i]}</small></div>)}</div>
      </div>}
    </article>
    <article className="glass analytics-card completion-analytics">
      <div className="analytics-heading"><h2>Completion rate</h2><Icon name="circleCheck" size={16}/></div>
      {loadError || loading ? <p className="chart-message">{loadError ? "Task data unavailable." : "Loading tasks…"}</p> : <><div className="completion-visual"><ProgressRing value={completionRate}/><div className="completion-breakdown"><strong>{completed}</strong><small>Completed</small><strong>{pending.length}</strong><small>Pending</small></div></div><div className="analytics-foot">{tasks.length} total tasks · Live workspace</div></>}
    </article>
    <article className="glass analytics-card">
      <div className="analytics-heading"><h2>Upcoming workload</h2><Icon name="clock" size={16}/></div>
      {loadError || loading ? <p className="chart-message">{loadError ? "Task data unavailable." : "Loading tasks…"}</p> : <><div className="workload-chart" role="img" aria-label={days.map(day => `${day.key}: ${hoursText(day.hours)} estimated hours`).join(", ")}>
        {days.map(day => <div key={day.key} className="workload-column"><div className="workload-track"><span className="workload-value">{hoursText(day.hours)}h</span><div className="workload-fill" style={{ height: `${day.hours / maximum * 100}%` }}/></div><small>{day.label}</small></div>)}
      </div><div className="analytics-foot">Next 5 days · Pending tasks with deadlines</div></>}
    </article>
  </section>
}
function DeadlineBoard({ tasks, recommendations, loading, loadError, onTask, onCreate, readOnly }) {
  const today = new Date()
  const todayKey = localDateKey(today)
  const weekKey = localDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7))
  const pending = tasks.filter(task => !task.completed)
  const ranks = new Map(recommendations.map((task, i) => [task.id, i]))
  const ordered = [...pending].sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity) || a.id - b.id)
  const groups = [
    { label: "Due now", subtitle: "Today or overdue", tasks: ordered.filter(task => task.deadline && task.deadline <= todayKey) },
    { label: "Coming up", subtitle: "Next 7 days", tasks: ordered.filter(task => task.deadline && task.deadline > todayKey && task.deadline <= weekKey) },
    { label: "Later", subtitle: "Future or unscheduled", tasks: ordered.filter(task => !task.deadline || task.deadline > weekKey) }
  ]
  const byId = Object.fromEntries(recommendations.map(task => [task.id, task]))
  return <section className="glass deadline-board" aria-label="Task deadline board">
    <div className="analytics-heading"><div><h2>Task manager</h2><p>Pending tasks by deadline</p></div><button className="primary-button" type="button" onClick={onCreate}><Icon name={readOnly ? "sparkles" : "plus"} size={15}/> {readOnly ? "Try AI" : "Add task"}</button></div>
    {loadError || loading ? <p className="chart-message">{loadError ? "Task data unavailable." : "Loading your tasks…"}</p> : <div className="deadline-columns">{groups.map((group, i) => <div key={group.label} className={`deadline-column lane-${i}`}>
      <div className="lane-heading"><strong>{group.label}</strong><span>{group.tasks.length}</span><small>{group.subtitle}</small></div>
      <div className="lane-cards">{group.tasks.length ? group.tasks.map(task => <button type="button" key={task.id} className="board-task" onClick={() => onTask(task)}><strong>{task.title}</strong><small>{task.deadline ? `Due ${task.deadline}` : "No deadline"}</small><div className="board-task-meta"><span><Icon name="clock" size={13}/> {task.estimated_hours}h</span>{byId[task.id] && <span className={`priority-badge ${priorityClass(byId[task.id].priority_level)}`}>{byId[task.id].priority_level.replace(" priority", "")}</span>}</div>{byId[task.id] && <div className={`priority-track ${priorityClass(byId[task.id].priority_level)}`}><div className="priority-fill" style={{ width: `${Math.max(0, Math.min(100, byId[task.id].priority_score))}%` }}/></div>}</button>) : <p className="lane-empty">No tasks here</p>}</div>
    </div>)}</div>}
  </section>
}

const NAV = [["dashboard", "grid", "Overview"], ["recommendations", "flag", "Priorities"], ["tasks", "list", "My Tasks"], ["create-task", "plus", "Create"], ["intelligence", "sparkles", "Intelligence"]]
function initialTheme() {
  try { return localStorage.getItem("taskflow-theme") === "light" ? "light" : "dark" } catch { return "dark" }
}

export default function App() {
  const [tasks, setTasks] = useState([])
  const [demoMode, setDemoMode] = useState(null)
  const readOnly = demoMode !== false
  const [input, setInput] = useState("")
  const [metadata, setMetadata] = useState({ ...DEFAULT_METADATA })
  const [recommendations, setRecommendations] = useState([])
  const [recommendationsLoading, setRecommendationsLoading] = useState(true)
  const [recommendationsError, setRecommendationsError] = useState("")
  const [recommendationsRetry, setRecommendationsRetry] = useState(0)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [editTitle, setEditTitle] = useState("")
  const [editMetadata, setEditMetadata] = useState({ ...DEFAULT_METADATA })
  const [filter, setFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState("")
  const [toast, setToast] = useState(null)
  const [theme, setTheme] = useState(initialTheme)
  const [activeNav, setActiveNav] = useState("dashboard")
  const [spotlightQuery, setSpotlightQuery] = useState("")
  const dialogRef = useRef(null)
  const newTitleRef = useRef(null)
  const mutationLock = useRef(false)

  const completedCount = tasks.filter(task => task.completed).length
  const pendingCount = tasks.length - completedCount
  const completionRate = tasks.length ? Math.round(completedCount / tasks.length * 100) : 0
  const filteredTasks = tasks.filter(task => (filter === "all" || (filter === "pending" && !task.completed) || (filter === "completed" && task.completed)) && task.title.toLowerCase().includes(searchQuery.trim().toLowerCase()))
  const recommendationById = Object.fromEntries(recommendations.map(item => [item.id, item]))
  const spotlightResults = tasks.filter(task => task.title.toLowerCase().includes(spotlightQuery.trim().toLowerCase())).slice(0, 8)
  const now = new Date()
  const greeting = now.getHours() < 12 ? "Good morning." : now.getHours() < 18 ? "Good afternoon." : "Good evening."
  const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now)

  useEffect(() => {
    const controller = new AbortController()
    async function loadTasks() {
      setIsLoading(true); setLoadError(""); setDemoMode(null)
      try {
        const [data, info] = await Promise.all([
          apiRequest("/tasks", { signal: controller.signal }),
          apiRequest("/", { signal: controller.signal })
        ])
        if (!controller.signal.aborted) {
          setTasks(data)
          setDemoMode(info.demo_mode === false ? false : true)
        }
      }
      catch (error) { if (!controller.signal.aborted) { console.error(error); setLoadError("Unable to load tasks. Please try again.") } }
      finally { if (!controller.signal.aborted) setIsLoading(false) }
    }
    loadTasks()
    return () => controller.abort()
  }, [reloadKey])

  useEffect(() => {
    if (isLoading || loadError) return
    const controller = new AbortController()
    async function loadRecommendations() {
      setRecommendationsLoading(true); setRecommendationsError(""); setRecommendations([])
      try { const data = await apiRequest("/recommendations", { signal: controller.signal }); if (!controller.signal.aborted) setRecommendations(data) }
      catch (error) { if (!controller.signal.aborted) { console.error(error); setRecommendationsError("Unable to load recommendations.") } }
      finally { if (!controller.signal.aborted) setRecommendationsLoading(false) }
    }
    loadRecommendations()
    return () => controller.abort()
  }, [tasks, isLoading, loadError, recommendationsRetry])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])
  useEffect(() => { try { localStorage.setItem("taskflow-theme", theme) } catch { /* Theme still works for this session. */ } }, [theme])
  useEffect(() => {
    function shortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        if (dialogRef.current?.open) dialogRef.current.close()
        else { setSpotlightQuery(""); dialogRef.current?.showModal() }
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [])

  function showToast(message, type = "success") { setToast({ message, type }) }
  function beginMutation(name) {
    if (readOnly) { showToast("Task editing is unavailable in this workspace.", "error"); return false }
    if (mutationLock.current) return false
    mutationLock.current = true; setBusy(name); return true
  }
  function endMutation() { mutationLock.current = false; setBusy("") }
  function navigate(id) { setActiveNav(id); document.getElementById(id)?.scrollIntoView({ block: "start" }) }
  function openSpotlight() { setSpotlightQuery(""); if (!dialogRef.current?.open) dialogRef.current?.showModal() }
  function chooseTask(task) {
    dialogRef.current?.close(); setFilter("all"); setSearchQuery(task.title); setActiveNav("tasks"); document.getElementById("task-results")?.scrollIntoView({ block: "start" })
  }
  function validateForm(title, details) {
    if (!title) { showToast("Please enter a task title.", "error"); return false }
    if (!Number.isFinite(details.estimated_hours) || details.estimated_hours <= 0) { showToast("Estimated hours must be greater than zero.", "error"); return false }
    return true
  }
  async function addTask(event) {
    event.preventDefault()
    const title = input.trim(), details = prepareMetadata(metadata)
    if (!validateForm(title, details) || !beginMutation("adding")) return
    try {
      const data = await apiRequest("/tasks", jsonRequest("POST", { title, ...details }))
      setTasks(previous => [...previous, data.task]); setInput(""); setMetadata({ ...DEFAULT_METADATA }); setFilter("all"); setSearchQuery(""); showToast("Task created successfully!")
    } catch (error) { console.error(error); showToast("Unable to create task.", "error") }
    finally { endMutation() }
  }
  async function toggleTask(task) {
    if (!beginMutation("updating")) return
    try {
      const data = await apiRequest(`/tasks/${task.id}`, jsonRequest("PUT", { title: task.title, completed: !task.completed }))
      setTasks(previous => previous.map(item => item.id === task.id ? data.task : item)); showToast("Task status updated!")
    } catch (error) { console.error(error); showToast("Unable to update task.", "error") }
    finally { endMutation() }
  }
  function startEditing(task) {
    if (readOnly) return
    setEditingTaskId(task.id); setEditTitle(task.title)
    setEditMetadata({ difficulty: task.difficulty ?? 3, importance: task.importance ?? 3, deadline: task.deadline ?? "", estimated_hours: task.estimated_hours ?? 1 })
  }
  function cancelEditing() { setEditingTaskId(null); setEditTitle(""); setEditMetadata({ ...DEFAULT_METADATA }) }
  async function saveTask(task) {
    const title = editTitle.trim(), details = prepareMetadata(editMetadata)
    if (!validateForm(title, details) || !beginMutation("saving")) return
    try {
      const data = await apiRequest(`/tasks/${task.id}`, jsonRequest("PUT", { title, completed: task.completed, ...details }))
      setTasks(previous => previous.map(item => item.id === task.id ? data.task : item)); cancelEditing(); showToast("Task updated successfully!")
    } catch (error) { console.error(error); showToast("Unable to update task.", "error") }
    finally { endMutation() }
  }
  async function deleteTask(taskId) {
    if (!beginMutation("deleting")) return
    try {
      await apiRequest(`/tasks/${taskId}`, { method: "DELETE" })
      setTasks(previous => previous.filter(task => task.id !== taskId)); if (editingTaskId === taskId) cancelEditing(); showToast("Task deleted successfully!")
    } catch (error) { console.error(error); showToast("Unable to delete task.", "error") }
    finally { endMutation() }
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <aside className="sidebar glass">
        <a href="#dashboard" className="brand" onClick={() => setActiveNav("dashboard")}><span className="brand-icon"><Icon name="check" size={25}/></span><span>TaskFlow<small>YOUR WORKSPACE</small></span></a>
        <button className="sidebar-search" onClick={openSpotlight}><Icon name="search" size={17}/> Search <kbd>Ctrl K</kbd></button>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="Workspace">{NAV.map(([id, icon, label]) => <a href={`#${id}`} key={id} className={`nav-link ${activeNav === id ? "active" : ""}`} onClick={() => setActiveNav(id)} aria-current={activeNav === id ? "location" : undefined}><Icon name={icon}/><span>{label}</span></a>)}</nav>
        <div className="sidebar-footer"><span className="workspace-avatar">T</span><div><strong>Personal workspace</strong><small>TaskFlow</small></div></div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar"><div><p className="eyebrow">WORKSPACE / OVERVIEW</p><h1>{greeting}</h1></div><div className="header-actions"><button className="icon-button" onClick={openSpotlight} aria-label="Search tasks" title="Search (Ctrl K)"><Icon name="search"/></button><button className="icon-button" onClick={() => setTheme(value => value === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}><Icon name={theme === "dark" ? "sun" : "moon"}/></button><button className="primary-button header-add" onClick={() => { navigate("create-task"); newTitleRef.current?.focus({ preventScroll: true }) }}><Icon name={readOnly ? "sparkles" : "plus"} size={17}/> {readOnly ? "Try AI" : "New task"}</button></div></header>
        <div className="studio-date"><span>{dateLabel}</span><span>Make room for what matters.</span></div>

        {demoMode === true && <div className="glass" role="status" style={{ padding: "16px 20px", marginBottom: 20, lineHeight: 1.6 }}><strong>Public demo · Read-only workspace</strong><p style={{ margin: "4px 0 0" }}>Explore fictional tasks, analytics and priorities. Try the AI category classifier below; creating, editing and deleting tasks is disabled.</p></div>}
        <DashboardAnalytics tasks={tasks} recommendations={recommendations} completionRate={completionRate} loading={isLoading} priorityLoading={recommendationsLoading} priorityError={recommendationsError} loadError={loadError}/>
        <div className="studio-workspace">
          <DeadlineBoard readOnly={readOnly} tasks={tasks} recommendations={recommendations} loading={isLoading} loadError={loadError} onTask={chooseTask} onCreate={() => { navigate("create-task"); newTitleRef.current?.focus({ preventScroll: true }) }}/>
        <section className="recommendations-section" id="recommendations">
          <div className="section-heading"><div><p className="eyebrow">SMART PRIORITIZATION</p><h2>Up next</h2><p>Highest priority first</p></div><span className="quiet-label">Priority engine</span></div>
          {loadError ? <div className="glass task-state">Load your tasks to view recommendations.</div> : isLoading || recommendationsLoading ? <div className="glass task-state"><span className="loading-spinner"/> Calculating priorities…</div> : recommendationsError ? <div className="glass task-state"><p role="alert">{recommendationsError}</p><button className="secondary-button" onClick={() => setRecommendationsRetry(value => value + 1)}>Try again</button></div> : recommendations.length === 0 ? <div className="glass empty-state"><Icon name="circleCheck" size={29}/><h3>No pending tasks</h3><p>Add a task to receive recommendations.</p></div> : <div className="recommendations-list">{recommendations.map((item, index) => <article key={item.id} className={`glass recommendation-card ${priorityClass(item.priority_level)}`}><div className="recommendation-top"><div className="recommendation-heading"><span className="recommendation-rank">{String(index + 1).padStart(2, "0")}</span><h3>{item.title}</h3></div><span className="priority-badge">{item.priority_level}</span></div><div className="priority-score-heading"><span>Priority score</span><strong>{scoreText(item.priority_score)}/100</strong></div><div className="priority-track" role="progressbar" aria-label={`${item.title} priority`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.priority_score}><div className="priority-fill" style={{ width: `${Math.max(0, Math.min(100, item.priority_score))}%` }}/></div><div className="recommendation-reasons">{item.reasons.length ? item.reasons.map(reason => <span className="reason-chip" key={reason}>{reason}</span>) : <span className="reason-chip">No major priority factors</span>}</div></article>)}</div>}
        </section>
        </div>

        <section className="tasks-section" id="tasks">
          <div className="section-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h2>My tasks</h2></div><span className="quiet-label">{tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span></div>
          <form className="glass priority-task-form" id="create-task" onSubmit={addTask}>
            <div className="form-heading"><span className="metric-icon blue"><Icon name="plus"/></span><div><h3>{readOnly ? "Try task classification" : "Create a task"}</h3><p>{readOnly ? "Enter a fictional task title to try the AI classifier. Tasks cannot be saved in demo mode." : "Add details for better priority recommendations."}</p></div></div>
            <label className="metadata-field"><span>Task title</span><input ref={newTitleRef} placeholder="What needs to get done?" value={input} maxLength={100} required disabled={Boolean(busy)} onChange={event => setInput(event.target.value)}/></label>
            <MetadataFields metadata={metadata} setMetadata={setMetadata} disabled={Boolean(busy) || readOnly}/>
            <div id="intelligence"><TaskCategorySuggestion key={input.trim()} title={input} apiUrl={API_URL} disabled={Boolean(busy)}/></div>
            <button className="primary-button add-button" type="submit" disabled={readOnly || Boolean(busy) || isLoading || Boolean(loadError)}><Icon name="plus" size={17}/>{readOnly ? "Task editing unavailable" : busy === "adding" ? "Adding…" : "Add task"}</button>
          </form>
          <div className="task-toolbar" id="task-results"><div className="filter-tabs" role="group" aria-label="Filter tasks">{[["all", "All", tasks.length], ["pending", "Pending", pendingCount], ["completed", "Completed", completedCount]].map(([value, label, count]) => <button key={value} className={`filter-tab ${filter === value ? "active" : ""}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} <span>{count}</span></button>)}</div><label className="search-box"><Icon name="search" size={17}/><input type="search" aria-label="Search tasks" placeholder="Search tasks…" value={searchQuery} onChange={event => setSearchQuery(event.target.value)}/></label></div>
          {isLoading ? <div className="glass task-state"><span className="loading-spinner"/>Loading your tasks…</div> : loadError ? <div className="glass task-state"><p role="alert">{loadError}</p><button className="secondary-button" onClick={() => setReloadKey(value => value + 1)}>Try again</button></div> : filteredTasks.length === 0 ? <div className="glass empty-state"><Icon name="sparkles" size={28}/><h3>{tasks.length ? "No matching tasks" : "Your workspace is clear"}</h3><p>{tasks.length ? "Try changing your filter or search." : "Add your first task to get started."}</p>{(filter !== "all" || searchQuery) && <button className="secondary-button" onClick={() => { setFilter("all"); setSearchQuery("") }}>Clear filters</button>}</div> : <ul className="task-list">{filteredTasks.map(task => <li key={task.id} className={`glass task-row ${task.completed ? "is-completed" : ""}`}>
            {editingTaskId === task.id ? <form className="edit-form" onSubmit={event => { event.preventDefault(); saveTask(task) }}><label className="metadata-field"><span>Edit title</span><input className="task-edit-input" value={editTitle} maxLength={100} required autoFocus disabled={Boolean(busy)} onChange={event => setEditTitle(event.target.value)}/></label><MetadataFields metadata={editMetadata} setMetadata={setEditMetadata} disabled={readOnly || Boolean(busy)}/><div className="task-actions"><button className="secondary-button" type="button" onClick={cancelEditing} disabled={Boolean(busy)}>Cancel</button><button className="primary-button" type="submit" disabled={readOnly || Boolean(busy)}>{busy === "saving" ? "Saving…" : "Save changes"}</button></div></form> : <><div className="task-main"><input className="task-checkbox" type="checkbox" checked={Boolean(task.completed)} disabled={readOnly || Boolean(busy)} onChange={() => toggleTask(task)} aria-label={`Mark ${task.title} as ${task.completed ? "pending" : "completed"}`}/><div className="task-copy"><span className={`task-title ${task.completed ? "completed" : ""}`}>{task.title}</span><div className="task-labels"><span className={`task-status ${task.completed ? "status-completed" : "status-pending"}`}>{task.completed ? "Completed" : "Pending"}</span>{!task.completed && recommendationById[task.id] && <span className={`priority-badge ${priorityClass(recommendationById[task.id].priority_level)}`}>{recommendationById[task.id].priority_level}</span>}</div><div className="task-metadata-summary"><span>Difficulty {task.difficulty}/5</span><span>Importance {task.importance}/5</span><span>{task.estimated_hours}h estimated</span><span>{task.deadline ? `Due ${task.deadline}` : "No deadline"}</span></div></div></div><div className="task-actions"><button className="icon-button" disabled={readOnly || Boolean(busy)} aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => startEditing(task)}><Icon name="edit" size={17}/></button><button className="icon-button danger" disabled={readOnly || Boolean(busy)} aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => deleteTask(task.id)}><Icon name="trash" size={17}/></button></div></>}
          </li>)}</ul>}
        </section>
        <footer className="app-footer">TaskFlow <span>·</span> Built with React, FastAPI, SQLite &amp; scikit-learn.</footer>
      </main>

      <nav className="mobile-dock glass" aria-label="Quick navigation">{NAV.map(([id, icon, label]) => <a key={id} href={`#${id}`} className={activeNav === id ? "active" : ""} onClick={() => setActiveNav(id)} aria-current={activeNav === id ? "location" : undefined}><Icon name={icon} size={21}/><span>{label === "Intelligence" ? "AI" : label === "My Tasks" ? "Tasks" : label}</span></a>)}</nav>

      <dialog className="spotlight" ref={dialogRef} aria-label="Spotlight task search" onClick={event => { if (event.target === event.currentTarget) dialogRef.current.close() }}>
        <div className="spotlight-inner"><div className="spotlight-search"><Icon name="search" size={24}/><input autoFocus placeholder="Find a task…" aria-label="Find a task" value={spotlightQuery} onChange={event => setSpotlightQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && spotlightResults[0]) { event.preventDefault(); chooseTask(spotlightResults[0]) } }}/><button className="icon-button" aria-label="Close search" onClick={() => dialogRef.current.close()}><Icon name="x"/></button></div><p className="spotlight-label">{spotlightQuery ? "MATCHING TASKS" : "YOUR TASKS"}</p><div className="spotlight-results">{spotlightResults.length ? spotlightResults.map(task => <button key={task.id} onClick={() => chooseTask(task)}><Icon name={task.completed ? "circleCheck" : "clock"}/><span>{task.title}</span><Icon name="arrow" size={16}/></button>) : <p>No matching tasks.</p>}</div><div className="spotlight-footer">Enter to open first result <kbd>Esc to close</kbd></div></div>
      </dialog>
      {toast && <div className={`toast glass toast-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}><span className="toast-icon"><Icon name={toast.type === "success" ? "circleCheck" : "x"}/></span><span>{toast.message}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast(null)}><Icon name="x" size={16}/></button></div>}
    </div>
  )
}
