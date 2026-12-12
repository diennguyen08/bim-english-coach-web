import { backupSchema, profileSchema, validate, validateReport } from './contracts.mjs'
import { canonical, emptyState } from '../storage/database.mjs'
import { initialSchedule, localDate, mistakeKey, nextReview, phraseKey } from './learning.mjs'

export const curriculumVersion = '3.0.0'
export const appVersion = '4.0.0'
export const uuid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export const stamp = at => ({ createdAt: at, updatedAt: at })
export const profileDefaults = {
  nativeLanguage: 'vi', selfAssessedLevel: 'A1', assessedLevel: null,
  profession: 'BIM Designer', discipline: '', tools: '', role: '', dailyMinutes: 15,
  goals: 'Daily English · Listening and speaking · Business/BIM English',
  timezone: 'Asia/Ho_Chi_Minh', preferences: { transcript: false },
}
export const today = state => localDate(state.profiles[0]?.timezone ?? profileDefaults.timezone)

export function updateProfile(state, fields, language, maintenanceDays = 30) {
  const at = now()
  const profile = { id: uuid(), ...stamp(at), ...profileDefaults, ...state.profiles[0], ...fields, updatedAt: at }
  validate(profileSchema, profile)
  localDate(profile.timezone)
  state.profiles = [profile]
  state.settings = [{
    id: profile.id, profileId: profile.id, ...stamp(at), schemaVersion: 1, currentPlan: '90-day',
    ...state.settings[0], language, reviewSettings: { maintenanceDays }, updatedAt: at,
  }]
  validate(backupSchema.properties.stores.properties.settings, state.settings)
}

export function startSession(state, lessonId, mode, level, contextIds, workplaceStep) {
  const existing = state.sessions.find(s => s.status === 'draft')
  if (existing) return existing.id
  const at = now()
  const session = {
    id: uuid(), profileId: state.profiles[0].id, lessonId, mode, level, contextIds,
    ...(workplaceStep ? { workplaceStep } : {}),
    localDate: today(state), startedAt: at, endedAt: null, minutes: null, status: 'draft',
    reportVersion: null, report: null, source: 'self', elapsedMs: 0, runningSince: at, note: '', ...stamp(at),
  }
  state.sessions.push(session)
  return session.id
}

export function elapsed(session, at = Date.now()) {
  const current = session.runningSince ? Math.max(0, at - Date.parse(session.runningSince)) : 0
  return Math.min(36000000, session.elapsedMs + current)
}

export function pauseSession(session) {
  session.elapsedMs = elapsed(session)
  session.runningSince = null
  session.updatedAt = now()
}

const ordering = (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)
const support = { independent: 'none', hinted: 'hint', forgot: 'full' }

export function rebuild(state) {
  const learned = { vocabulary: new Map(), mistakes: new Map() }
  const former = Object.fromEntries(Object.keys(learned).map(type => [type,
    new Map(state[type].map(item => [item.normalizedKey, item])),
  ]))
  const byId = new Map()
  const lessonMap = new Map()
  const assessments = []
  const completed = state.sessions.filter(s => s.status === 'completed').map(s => ({
    at: s.endedAt, id: s.id, session: s,
  }))
  const events = state.reviewEvents.filter(event => event.sessionId === null)
  const formerEvents = new Map(state.reviewEvents.filter(e => e.sessionId !== null)
    .map(e => [e.sessionId + '/' + e.itemId, e.id]))
  const timeline = [...completed, ...events.map(event => ({ at: event.createdAt, id: event.id, event }))].sort(ordering)
  const maintenanceDays = state.settings[0]?.reviewSettings.maintenanceDays

  function add(type, key, date, at, update) {
    const previous = learned[type].get(key)
    const record = {
      normalizedKey: key, id: former[type].get(key)?.id ?? uuid(), ...stamp(at),
      ...initialSchedule(date), ...previous, ...update(previous), updatedAt: at,
    }
    byId.set(record.id, record)
    learned[type].set(key, record)
  }

  function applyReview(event) {
    const item = byId.get(event.itemId)
    if (!item) throw new Error('A review references an item removed from its original report')
    Object.assign(item, nextReview(item, event.localDate, event.outcome, maintenanceDays), {
      updatedAt: event.createdAt, independent: item.independent || event.outcome === 'independent',
    })
    if (event.itemType === 'mistakes') delete item.independent
  }

  for (const entry of timeline) {
    if (entry.event) { applyReview(entry.event); continue }
    const s = entry.session
    const r = s.report
    lessonMap.set(s.lessonId, [...(lessonMap.get(s.lessonId) ?? []), s.id])
    if (Object.keys(r.evidence).length) {
      assessments.push({
        id: s.id, date: s.localDate, taskSetId: s.lessonId, comparableLevel: s.level, scores: r.scores, evidence: r.evidence, source: s.source,
      })
    }
    for (const p of r.new_phrases) {
      add('vocabulary', phraseKey(p), s.localDate, entry.at, previous => ({
        phrase: p.phrase, meaningVi: p.meaning_vi, example: p.example, tags: [...new Set([...(previous?.tags ?? []), s.lessonId])].slice(0, 10),
        independent: previous?.independent || p.independent_use,
      }))
    }
    for (const m of r.errors) {
      add('mistakes', mistakeKey(m), s.localDate, entry.at, previous => ({
        ...m, lastSeenAt: entry.at, occurrenceCount: (previous?.occurrenceCount ?? 0) + 1,
        ...(previous ? { dueDate: [previous.dueDate, initialSchedule(s.localDate).dueDate].sort()[0] } : {}),
      }))
    }
    for (const result of r.review_results) {
      const item = byId.get(result.item_id)
      if (!item) throw new Error('Review item is missing from local data')
      const event = {
        id: formerEvents.get(s.id + '/' + item.id) ?? uuid(),
        itemType: Object.hasOwn(item, 'phrase') ? 'vocabulary' : 'mistakes',
        itemId: item.id, localDate: s.localDate, outcome: result.outcome, supportLevel: support[result.outcome],
        evidence: result.evidence, source: s.source, createdAt: entry.at, sessionId: s.id,
      }
      events.push(event)
      applyReview(event)
    }
  }
  state.vocabulary = Array.from(learned.vocabulary.values())
  state.mistakes = Array.from(learned.mistakes.values())
  state.reviewEvents = events
  state.assessments = assessments
  state.lessons = Array.from(lessonMap, ([id, completedSessionIds]) => ({
    id, lessonId: id, curriculumVersion, progressStatus: 'completed', completedSessionIds,
  }))
}

export function completeSession(state, id, report, source, confirmedReport) {
  const session = state.sessions.find(entry => entry.id === id)
  if (!session || session.status === 'abandoned') throw new Error('Session unavailable')
  validateReport(report, session)
  if (session.status === 'completed') {
    if (canonical(session.report) === canonical(report)) return 'duplicate'
    if (!confirmedReport || canonical(session.report) !== canonical(confirmedReport)) throw new Error('Session conflict: preview and confirm the current record')
  }
  if (session.status === 'draft') {
    pauseSession(session)
    session.endedAt = now()
    session.localDate = today(state)
  }
  Object.assign(session, { minutes: report.minutes, reportVersion: 1, report, source, status: 'completed', updatedAt: now() })
  delete session.practice
  rebuild(state)
  return 'saved'
}

export function recordReview(state, type, id, outcome) {
  const item = state[type].find(record => record.id === id)
  if (!item || item.dueDate > today(state)) throw new Error('This flashcard is no longer due')
  state.reviewEvents.push({
    id: uuid(), itemType: type, itemId: id, localDate: today(state), outcome, supportLevel: support[outcome],
    evidence: '', source: 'self', createdAt: now(), sessionId: null,
  })
  rebuild(state)
}

export function backup(state) {
  return { schemaVersion: 1, appVersion, curriculumVersion, exportedAt: now(), profileId: state.profiles[0].id, stores: state }
}

export function checkBackup(envelope) {
  if (Number.isInteger(envelope?.schemaVersion) && envelope.schemaVersion > 1) {
    throw new Error('This backup needs a newer version of BIM English Coach')
  }
  validate(backupSchema, envelope)
  const s = envelope.stores
  if (s.profiles[0]?.id !== envelope.profileId || s.settings[0]?.profileId !== envelope.profileId || s.settings[0]?.id !== envelope.profileId) {
    throw new Error('Backup profile references do not match')
  }
  localDate(s.profiles[0].timezone)
  for (const records of Object.values(s)) {
    if (new Set(records.map(item => item.id)).size !== records.length) throw new Error('Duplicate backup record ID')
  }
  const sessions = new Map(s.sessions.map(item => [item.id, item]))
  const items = { vocabulary: new Set(s.vocabulary.map(item => item.id)), mistakes: new Set(s.mistakes.map(item => item.id)) }
  for (const key of Object.keys(items)) {
    if (new Set(s[key].map(item => item.normalizedKey)).size !== s[key].length) throw new Error('Duplicate review item key')
  }
  for (const session of s.sessions) {
    if (session.profileId !== envelope.profileId) throw new Error('Unknown session profile')
    if (session.status === 'completed') {
      if (!session.endedAt || session.reportVersion !== 1 || session.runningSince || session.minutes !== session.report?.minutes) {
        throw new Error('Invalid completed session')
      }
      validateReport(session.report, session)
      if (session.report.review_results.some(r => !items.vocabulary.has(r.item_id) && !items.mistakes.has(r.item_id))) {
        throw new Error('Unknown report review item')
      }
    } else if (session.report || session.reportVersion || session.minutes !== null) {
      throw new Error('Unexpected report on an unfinished session')
    }
  }
  if (s.sessions.filter(session => session.status === 'draft').length > 1) throw new Error('Multiple active drafts')
  for (const event of s.reviewEvents) {
    if (!items[event.itemType].has(event.itemId) ||
      (event.sessionId && !sessions.get(event.sessionId)?.report?.review_results.some(r => r.item_id === event.itemId))) {
      throw new Error('Invalid review event reference')
    }
  }
  for (const entry of s.lessons) {
    if (entry.id !== entry.lessonId || entry.completedSessionIds.some(id =>
      sessions.get(id)?.status !== 'completed' || sessions.get(id).lessonId !== entry.lessonId)) {
      throw new Error('Invalid lesson reference')
    }
  }
  for (const assessment of s.assessments) {
    if (sessions.get(assessment.id)?.status !== 'completed') throw new Error('Unknown assessment session')
  }
  return envelope
}

export function mergeBackup(state, envelope) {
  const incoming = envelope.stores
  const conflicts = []
  let additions = 0
  if (state.profiles[0] && state.profiles[0].id !== envelope.profileId) {
    conflicts.push('Different learner profile')
  }
  const merged = emptyState()
  for (const key of Object.keys(merged)) {
    const entries = new Map(state[key].map(entry => [entry.id, entry]))
    for (const entry of incoming[key]) {
      const current = entries.get(entry.id)
      if (!current) { entries.set(entry.id, entry); additions++; continue }
      if (canonical(current) !== canonical(entry)) conflicts.push(key + ' / ' + entry.id)
    }
    merged[key] = [...entries.values()]
  }
  if (merged.sessions.filter(s => s.status === 'draft').length > 1) conflicts.push('Multiple active drafts')
  for (const key of ['vocabulary', 'mistakes']) {
    if (new Set(merged[key].map(item => item.normalizedKey)).size !== merged[key].length) conflicts.push(key + ' / duplicate phrase or correction')
  }
  return { merged, conflicts, additions }
}
