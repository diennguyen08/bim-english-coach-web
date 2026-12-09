const string = (maxLength = 500, minLength = 1) => ({ type: 'string', maxLength, minLength })
const integer = (maximum = 1000, minimum = 0) => ({ type: 'integer', minimum, maximum })
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, required, additionalProperties: false,
})
const array = (items, maxItems = 50000) => ({ type: 'array', items, maxItems })
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] })
const choices = (...values) => ({ enum: values })
const id = { type: 'string', pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' }
const lesson = { type: 'string', pattern: '^day-(00[1-9]|0[1-8][0-9]|090)$' }
const date = { type: 'string', format: 'date', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }
const instant = { type: 'string', format: 'date-time', pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$' }
const bool = { type: 'boolean' }
const stamp = { createdAt: instant, updatedAt: instant }
const counts = { type: 'number', minimum: 0, maximum: 600 }
export const skills = ['L', 'F', 'G', 'V', 'P', 'B']
const skillValues = schema => Object.fromEntries(skills.map(skill => [skill, schema]))
export const scores = object(skillValues(nullable(integer(4))))
export const evidence = object(skillValues(string(800)), [])
export const levels = ['A1', 'A2', 'B1']
const phrase = object({
  phrase: string(180), meaning_vi: string(250), example: string(350), independent_use: bool,
})
const mistake = object({
  original: string(250), correction: string(250), category: choices('grammar', 'vocabulary', 'clarity', 'pronunciation', 'listening', 'other'),
  priority: choices('P1', 'P2', 'P3'), explanation: string(400),
})
const reviewResult = object({
  item_id: id, outcome: choices('independent', 'hinted', 'forgot'), evidence: string(300, 0),
})
const reportFields = {
  schema_version: choices(1), session_id: id, lesson_id: lesson, summary: string(1200),
  completed_tasks: integer(50), independent_tasks: integer(50), minutes: nullable(counts),
  new_phrases: array(phrase, 5), errors: array(mistake, 3), review_results: array(reviewResult, 10),
  scores, evidence, next_focus: string(500, 0),
}
export const reportSchema = object({ ...reportFields, next_lesson_id: lesson }, Object.keys(reportFields))
const profileFields = {
  id, nativeLanguage: choices('vi'), selfAssessedLevel: choices(...levels), assessedLevel: nullable(choices(...levels)),
  profession: string(120), discipline: string(80, 0), tools: string(150, 0),
  dailyMinutes: integer(60, 5), goals: string(300, 0), timezone: string(80), preferences: object({ transcript: choices(false) }),
  ...stamp,
}
export const profileSchema = object({ ...profileFields, role: string(100, 0) }, Object.keys(profileFields))
const source = choices('self', 'ai')
const eventFields = {
  id, itemType: choices('vocabulary', 'mistakes'), itemId: id, localDate: date,
  outcome: choices('independent', 'hinted', 'forgot'), supportLevel: choices('none', 'hint', 'full'),
  evidence: string(300, 0), source, createdAt: instant, sessionId: nullable(id),
}
const schedule = {
  stage: integer(5), dueDate: date, reviewAnchorDate: date, lastReviewDate: nullable(date), successCount: integer(10000000),
}
const assessment = object({
  id, date, taskSetId: string(100), comparableLevel: choices(...levels), scores, evidence, source,
})
const practice = object({
  turn: integer(6),
  turns: array(object({ index: integer(6), outcome: choices('independent', 'hinted', 'forgot') }), 7),
  hints: array(integer(6), 7),
  recall: array(reviewResult, 10),
})
const sessionFields = {
  id, profileId: id, lessonId: lesson, localDate: date, startedAt: instant, endedAt: nullable(instant),
  minutes: nullable(counts), mode: choices('offline', 'chatgpt_bridge', 'manual', 'chatgpt_plan'),
  status: choices('draft', 'completed', 'abandoned'), reportVersion: nullable(choices(1)), report: nullable(reportSchema),
  source, contextIds: array(id, 10), elapsedMs: integer(36000000), runningSince: nullable(instant),
  level: choices(...levels), note: string(1000, 0), ...stamp,
}
const sessionSchema = object({ ...sessionFields, practice, workplaceStep: integer(14, 1) }, Object.keys(sessionFields))
const stores = {
  profiles: array(profileSchema, 1),
  settings: array(object({
    id, profileId: id, language: choices('vi', 'en'), schemaVersion: choices(1), currentPlan: choices('90-day'),
    reviewSettings: object({ maintenanceDays: integer(120, 7) }), ...stamp,
  }), 1),
  lessons: array(object({ id: lesson, lessonId: lesson, curriculumVersion: choices('3.0.0'), progressStatus: choices('completed'), completedSessionIds: array(id) }), 90),
  sessions: array(sessionSchema),
  vocabulary: array(object({
    id, phrase: string(180), normalizedKey: string(600), meaningVi: string(250), example: string(350),
    tags: array(string(40), 10), independent: bool, ...schedule, ...stamp,
  })),
  mistakes: array(object({
    id, normalizedKey: string(600), ...mistake.properties, occurrenceCount: integer(10000000),
    lastSeenAt: instant, ...schedule, ...stamp,
  })),
  reviewEvents: array(object(eventFields)),
  assessments: array(assessment),
}
export const storeNames = Object.keys(stores)
export const backupSchema = object({
  schemaVersion: choices(1), appVersion: string(25), curriculumVersion: choices('3.0.0'), exportedAt: instant,
  profileId: id, stores: object(stores),
})

export function validate(schema, value, path = '$') {
  const fail = reason => { throw new Error(path + ' — ' + reason) }
  if (schema.anyOf) {
    for (const option of schema.anyOf) {
      try { validate(option, value, path); return } catch { /* Try the next allowed form. */ }
    }
    fail('invalid value')
  }
  if (schema.enum && !schema.enum.includes(value)) fail('unexpected value')
  if (schema.type === 'null' && value !== null) fail('expected null')
  if (schema.type === 'boolean' && typeof value !== 'boolean') fail('expected a boolean')
  if (schema.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('expected an object')
    for (const key of schema.required) {
      if (!Object.hasOwn(value, key)) fail('missing ' + key)
    }
    for (const [key, entry] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, key)) fail('unknown field ' + key)
      validate(schema.properties[key], entry, path + '.' + key)
    }
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length > schema.maxItems) fail('invalid list size')
    value.forEach((entry, index) => validate(schema.items, entry, path + '[' + index + ']'))
  }
  if (schema.type === 'string') {
    if (typeof value !== 'string' || value.length < (schema.minLength ?? 0) ||
      value.length > (schema.maxLength ?? Infinity) || (schema.minLength && !value.trim())) fail('invalid text length')
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) fail('invalid format')
    if (schema.format) {
      const parsed = new Date(value)
      if (!Number.isFinite(+parsed) || !parsed.toISOString().startsWith(value)) fail('invalid date')
    }
  }
  if ((schema.type === 'integer' || schema.type === 'number') &&
      (!Number.isFinite(value) || (schema.type === 'integer' && !Number.isInteger(value)) ||
      value < schema.minimum || value > schema.maximum)) fail('invalid number')
}

export function parseJson(input, maxBytes, fenced = false) {
  if (typeof input !== 'string' || input.length > maxBytes || new TextEncoder().encode(input).length > maxBytes) {
    throw new Error('File/input exceeds ' + maxBytes + ' bytes')
  }
  const text = input.trim()
  return JSON.parse(fenced ? (text.match(/^```(?:json)?\s*([\s\S]+?)\s*```$/i)?.[1] ?? text) : text)
}

export function validateReport(report, session) {
  validate(reportSchema, report)
  if (report.session_id !== session.id || report.lesson_id !== session.lessonId) {
    throw new Error('Report IDs do not match this session')
  }
  if (report.independent_tasks > report.completed_tasks) throw new Error('Independent tasks exceed completed tasks')
  for (const key of skills) {
    if (report.scores[key] !== null && !report.evidence[key]) throw new Error('Evidence required for ' + key)
  }
  const ids = report.review_results.map(result => result.item_id)
  if (new Set(ids).size !== ids.length || ids.some(item => !session.contextIds.includes(item))) {
    throw new Error('Use each review ID once and only from this session’s context')
  }
  return report
}
