import { skills } from './contracts.mjs'

export const DAY_MS = 86400000
const steps = [1, 3, 7, 14, 30]
export const emptyScores = () => Object.fromEntries(skills.map(key => [key, null]))
export const localDate = (timezone, now = new Date()) => {
  const format = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const parts = Object.fromEntries(format.formatToParts(now).map(({ type, value }) => [type, value]))
  return parts.year + '-' + parts.month + '-' + parts.day
}
export const dayAfter = (date, days = 1) => new Date(Date.parse(date + 'T00:00:00Z') + days * DAY_MS).toISOString().slice(0, 10)
export const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ')
export const phraseKey = p => normalize(p.phrase) + ' | ' + normalize(p.meaning_vi)
export const mistakeKey = m => normalize(m.original) + ' | ' + normalize(m.correction)
export const initialSchedule = date => ({
  stage: 0, dueDate: dayAfter(date), reviewAnchorDate: date, lastReviewDate: null, successCount: 0,
})

export function nextReview(item, date, outcome, maintenanceDays = 30) {
  if (outcome !== 'independent') return { ...initialSchedule(date), lastReviewDate: date, successCount: item.successCount }
  const stage = Math.min(5, item.stage + 1)
  const target = stage === 5 ? dayAfter(date, maintenanceDays) : dayAfter(item.reviewAnchorDate, steps[stage])
  return {
    stage, dueDate: target > date ? target : dayAfter(date), reviewAnchorDate: item.reviewAnchorDate,
    lastReviewDate: date, successCount: item.successCount + 1,
  }
}

export function dueItems(state, date) {
  const items = [
    ...state.vocabulary.map(item => ({ ...item, itemType: 'vocabulary' })),
    ...state.mistakes.map(item => ({ ...item, itemType: 'mistakes' })),
  ]
  const priority = item => item.priority === 'P1' ? 0 : item.priority === 'P2' ? 1 : 2
  return items.filter(item => item.dueDate <= date).sort((a, b) =>
    Number(b.dueDate < date) - Number(a.dueDate < date) ||
    priority(a) - priority(b) || a.dueDate.localeCompare(b.dueDate))
}

export function metrics(state, today, since) {
  const sessions = state.sessions.filter(s => s.status === 'completed' && (!since || s.localDate >= since))
  const dates = new Set(sessions.map(s => s.localDate))
  let day = dates.has(today) ? today : dayAfter(today, -1)
  let streak = 0
  while (dates.has(day)) {
    streak++
    day = dayAfter(day, -1)
  }
  const attempts = sessions.reduce((sum, s) => sum + s.report.completed_tasks, 0)
  const independent = sessions.reduce((sum, s) => sum + s.report.independent_tasks, 0)
  const recalls = state.reviewEvents.filter(e => !since || e.localDate >= since)
  const durations = sessions.filter(s => s.minutes !== null)
  return {
    completed: sessions.length, lessons: new Set(sessions.map(s => s.lessonId)).size,
    minutes: durations.length ? durations.reduce((sum, s) => sum + s.minutes, 0) : null,
    unknownMinutes: sessions.length - durations.length,
    streak, doneToday: dates.has(today), independent: attempts ? independent / attempts : null,
    retention: recalls.length ? recalls.filter(e => e.outcome === 'independent').length / recalls.length : null,
    active: state.vocabulary.filter(v => v.independent).length, mastered: state.vocabulary.filter(v => v.stage === 5).length,
    recurrence: state.mistakes.reduce((sum, m) => sum + Math.max(0, m.occurrenceCount - 1), 0),
  }
}

export function recommendedLevel(sessions, lesson, fallback, curriculum) {
  const category = new Map(curriculum.map(item => [item.id, item.category]))
  const recent = sessions.filter(s => s.status === 'completed' && s.level === fallback &&
    category.get(s.lessonId) === lesson.category && s.report.completed_tasks >= 2)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 2)
  const ratios = recent.map(s => s.report.independent_tasks / s.report.completed_tasks)
  const levels = ['A1', 'A2', 'B1']
  const index = levels.indexOf(fallback)
  if (ratios[0] < .5) return levels[Math.max(0, index - 1)]
  if (ratios.length === 2 && ratios.every(ratio => ratio >= .8)) return levels[Math.min(index + 1, 2)]
  return fallback
}

export function safeCsv(rows) {
  const cell = value => {
    let text = String(value)
    if (/^[\u0000-\u0020]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')
}
