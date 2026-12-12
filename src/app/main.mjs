import { h, div, button, link, status } from '../components/dom.mjs'
import { openDatabase, transact } from '../storage/database.mjs'
import { appVersion, elapsed, pauseSession, startSession, completeSession, today } from '../domain/state.mjs'
import { dueItems } from '../domain/learning.mjs'
import { nextWorkplaceSession } from '../domain/workplace.mjs'
import { todayView, learnView, timerView } from '../features/study.mjs'
import { vocabularyView, reviewView, progressView } from '../features/library.mjs'
import { settingsView } from '../features/settings.mjs'
import { CloudStore, request } from '../storage/cloud.mjs'
import { loginView } from '../features/account.mjs'

const nav = {
  today: ['Hôm nay', 'Today', 'today'],
  vocabulary: ['Từ vựng', 'Vocabulary', 'vocabulary'],
  review: ['Ôn tập', 'Review', 'review'],
  progress: ['Tiến độ', 'Progress', 'progress'],
  settings: ['Cài đặt', 'Settings', 'settings'],
}
const categories = {
  baseline: ['Đánh giá đầu vào', 'Baseline'], bim: ['BIM', 'BIM'], daily: ['Đời sống', 'Daily'],
  office: ['Công sở', 'Office'], reflex: ['Nghe và phản xạ', 'Listening and reflex'],
  meeting: ['Cuộc họp', 'Meeting'], review: ['Ôn tập', 'Review'], checkpoint: ['Kiểm tra định kỳ', 'Checkpoint'],
}
const root = document.querySelector('#app')
const message = document.querySelector('#notification')
const ui = {}
const cloud = document.documentElement.dataset.storage === 'cloud' ? new CloudStore() : null
let state
let db
let lessons
let master
let installEvent
let offlineReady = false
let notifyTimer
const changes = typeof BroadcastChannel === 'function' ? new BroadcastChannel('bim-english-changes') : null
let stale = false

const lang = () => state?.settings[0]?.language ?? ui.language ?? 'vi'
const t = (vi, en) => lang() === 'en' ? en : vi
const go = route => {
  if (location.hash === '#' + route) render()
  else location.hash = route
}
function notify(text, error = false) {
  message.textContent = text
  message.className = error ? 'toast negative' : 'toast'
  clearTimeout(notifyTimer)
  notifyTimer = setTimeout(() => { message.className = ''; message.textContent = '' }, 5500)
}

function address() {
  const [request, id] = location.hash.slice(1).split('/')
  return [request === 'learn' || Object.hasOwn(nav, request) ? request : 'today', id]
}

const readState = () => cloud ? cloud.read() : transact(db)

async function logout() {
  try {
    await cloud.pending
    await request('logout', 'POST', {})
    changes?.postMessage('logout')
    location.replace('./')
  } catch (error) { notify(error.message, true) }
}

async function mutate(update, repaint = true) {
  const apply = data => {
    const outcome = update(data)
    return { state: data, outcome }
  }
  let result
  try {
    result = cloud ? await cloud.write(apply) : await transact(db, apply)
  } catch (error) {
    if (cloud && error.status === 401) {
      state = null
      loginView(root, startApp)
    }
    throw error
  }
  state = result.state
  stale = false
  changes?.postMessage('changed')
  if (repaint) render()
  return result.outcome
}

function icon(name) {
  return h('span', { class: 'nav-icon icon-' + name, 'aria-hidden': true },
    { today: '◇', vocabulary: 'Aa', review: '↺', progress: '▥', settings: '⚙' }[name])
}

function render(focus = false) {
  if (!state) return
  const [route, id] = address()
  const hasProfile = state.profiles.length > 0
  const activeRoute = route === 'learn' ? 'today' : route
  document.documentElement.lang = lang()
  const ctx = {
    t, state, ui, lessons, master, render, notify, mutate, go, latest: () => state,
    cloud: Boolean(cloud), coachPlan: cloud?.plan, logout,
    category: key => t(...categories[key]), start, saveReport, toggleTimer, saveNote, savePractice,
    installAvailable: Boolean(installEvent), installApp,
  }
  const content = !hasProfile ? settingsView(ctx, true) : ({
    today: () => todayView(ctx),
    learn: () => learnView(ctx, state.sessions.find(s => s.id === id)),
    vocabulary: () => vocabularyView(ctx),
    review: () => reviewView(ctx),
    progress: () => progressView(ctx),
    settings: () => settingsView(ctx),
  })[route]()
  const brand = h('a', { class: 'brand', href: '#today' }, h('img', { src: './icon-192.png', alt: '', width: 40, height: 40 }),
    h('span', {}, 'BIM English', h('small', {}, 'Coach v' + appVersion)))
  const sidebar = h('aside', { class: 'sidebar' }, brand,
    hasProfile && h('nav', { 'aria-label': t('Điều hướng chính', 'Main navigation') },
      Object.entries(nav).map(([key, [vi, en, symbol]]) => h('a', {
        href: '#' + key, class: 'nav-link', 'aria-current': activeRoute === key ? 'page' : null,
      }, icon(symbol), h('span', {}, t(vi, en))))),
    div('local-status', h('span', { class: 'dot', 'aria-hidden': true }),
      h('span', {}, cloud ? t('Đã đăng nhập · D1', 'Signed in · D1') :
        offlineReady ? t('Sẵn sàng offline', 'Offline ready') : t('Dữ liệu trên thiết bị', 'Local storage'))))
  const upToDate = stale && button(t('Tải thay đổi từ tab khác', 'Load changes from another tab'), async () => {
    try { state = await readState(); stale = false; render(true) } catch (error) { notify(error.message, true) }
  })
  const transfer = !cloud && location.hostname === 'diennguyen08.github.io' && route !== 'learn' &&
    div('hint', h('strong', {}, t('Bản lưu trên thiết bị', 'Device-only edition')),
      hasProfile && h('p', {}, t('Để học tiếp trên nhiều máy, xuất backup JSON trong Cài đặt rồi nhập tệp sau khi đăng nhập.',
        'Export a JSON backup in Settings, then import it after signing in to continue across devices.')),
      div('actions', hasProfile && link(t('Mở Cài đặt', 'Open Settings'), '#settings', 'button'),
        link(t('Mở bản đăng nhập', 'Open cloud edition'), 'https://bim-english-coach.diennguyen2708.workers.dev/', 'button primary')))
  root.replaceChildren(h('a', { class: 'skip', href: '#main', onClick: event => {
    event.preventDefault(); document.querySelector('main')?.focus()
  } }, t('Tới nội dung', 'Skip to content')), sidebar,
  h('main', { id: 'main', class: hasProfile ? 'content' : 'content onboarding', tabindex: '-1' }, upToDate, transfer, content))
  if (focus) {
    document.querySelector('main h1')?.focus()
    window.scrollTo(0, 0)
  }
}

async function start(lessonId, mode, level, workplaceStep) {
  try {
    const id = await mutate(data => {
      if (workplaceStep && !data.sessions.some(s => s.status === 'draft')) {
        const next = nextWorkplaceSession(data.sessions, cloud?.plan)
        if (next?.number !== workplaceStep || next.lessonId !== lessonId) {
          throw new Error(t('Lộ trình đã thay đổi. Tải lại để mở buổi hiện tại.', 'Your plan has changed. Reload to open the current session.'))
        }
      }
      const due = dueItems(data, today(data)).slice(0, 3)
      const recent = [...data.mistakes].sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt)).slice(0, 3)
      const ids = [...new Set([...due, ...recent].map(item => item.id))]
      return startSession(data, lessonId, mode, level, ids, workplaceStep)
    }, false)
    go('learn/' + id)
  } catch (error) { notify(error.message, true) }
}

async function toggleTimer(id) {
  try {
    await mutate(data => {
      const session = data.sessions.find(entry => entry.id === id && entry.status === 'draft')
      if (!session) return
      if (session.runningSince) pauseSession(session)
      else {
        session.runningSince = new Date().toISOString()
        session.updatedAt = session.runningSince
      }
    }, false)
    const session = state.sessions.find(entry => entry.id === id && entry.status === 'draft')
    if (session) document.querySelector('.timer')?.replaceWith(timerView({ t, state, toggleTimer }, session))
  } catch (error) { notify(error.message, true) }
}

async function savePractice() {
  const id = ui.sessionId
  const practice = {
    turn: ui.turn,
    turns: Object.entries(ui.turns).map(([index, outcome]) => ({ index: Number(index), outcome })),
    hints: Object.keys(ui.hints).map(Number),
    recall: Object.entries(ui.recall).filter(([_id, outcome]) => outcome).map(([item_id, outcome]) => ({
      item_id, outcome, evidence: '',
    })),
  }
  try {
    await mutate(data => {
      const s = data.sessions.find(entry => entry.id === id && entry.status === 'draft')
      if (!s) return
      s.practice = practice
      s.updatedAt = new Date().toISOString()
    }, false)
  } catch (error) { notify(error.message, true) }
}

async function saveNote(id, note) {
  try {
    await mutate(data => {
      const s = data.sessions.find(entry => entry.id === id && entry.status === 'draft')
      if (!s) return
      s.note = note.slice(0, 1000)
      s.updatedAt = new Date().toISOString()
    }, false)
  } catch (error) { notify(error.message, true) }
}

async function saveReport(session, replace) {
  try {
    const proposed = ui.report
    if (!proposed) return
    const result = await mutate(data => completeSession(data, session.id, proposed.data, proposed.source, replace ? session.report : null), false)
    ui.report = null
    ui.day = null
    ui.topic = null
    ui.level = null
    go('progress')
    notify(result === 'duplicate'
      ? t('Báo cáo này đã có trong lịch sử.', 'This report is already saved.')
      : t('Đã lưu phiên học.', 'Session saved.'))
  } catch (error) { notify(error.message, true) }
}

async function installApp() {
  if (!installEvent) return
  await installEvent.prompt()
  installEvent = null
  render()
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  installEvent = event
  if (address()[0] === 'settings') render()
})
window.addEventListener('hashchange', async () => {
  if (!state) return
  if (stale || (cloud && address()[0] === 'today')) {
    try { state = await readState(); stale = false } catch (error) {
      if (cloud && error.status === 401) { location.reload(); return }
      notify(error.message, true)
    }
  }
  render(true)
})
if (changes) changes.onmessage = event => {
  if (cloud && event.data === 'logout') { location.reload(); return }
  stale = true
}
if (cloud) {
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !state?.profiles.length || address()[0] !== 'today') return
    try {
      state = await readState()
      stale = false
      if (address()[0] === 'today') render()
    } catch (error) {
      if (error.status === 401) location.reload()
      else notify(error.message, true)
    }
  })
}
setInterval(() => {
  const clock = document.querySelector('#timer')
  if (!clock) return
  const session = state.sessions.find(s => s.id === address()[1])
  if (!session) return
  const seconds = Math.max(0, state.profiles[0].dailyMinutes * 60 - Math.floor(elapsed(session) / 1000))
  clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}, 500)

async function fetchAsset(path, kind) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Could not load ' + path)
  return response[kind]()
}
async function startApp() {
  state = await readState()
  root.removeAttribute('aria-busy')
  render()
  if (!cloud && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      offlineReady = true
      const label = document.querySelector('.local-status span:last-child')
      if (label) label.textContent = t('Sẵn sàng offline', 'Offline ready')
    }).catch(() => {})
  }
}
try {
  [db, lessons, master] = await Promise.all([
    cloud ? null : openDatabase(), fetchAsset('./lessons.json', 'json'), fetchAsset('./master-prompt.md', 'text'),
  ])
  if (cloud && !(await request('session')).authenticated) loginView(root, startApp)
  else await startApp()
} catch (error) {
  root.removeAttribute('aria-busy')
  root.replaceChildren(h('main', { class: 'content' }, h('h1', {}, 'BIM English Coach'), status(error.message, true),
    button('Tải lại / Reload', () => location.reload())))
}
