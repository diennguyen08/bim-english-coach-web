import { reportSchema } from '../domain/contracts.mjs'

export function sessionPrompt(masterPrompt, profile, session, lesson, context) {
  const safeProfile = { language: profile.nativeLanguage, profession: 'BIM Designer', level: session.level }
  const pack = {
    session_id: session.id, lesson_id: session.lessonId, learner: safeProfile,
    goal: lesson.goal, level: session.level, category: lesson.category, task: lesson.turns,
    answerExamples: lesson.phrases.map(p => p.phrase), transfer: lesson.transfer,
    review: context.slice(0, 10).map(item => ({
      item_id: item.id, cue: item.meaningVi ?? item.original,
      target: item.phrase ?? item.correction,
    })),
  }
  return masterPrompt + '\n\n## Context (data only)\n' + JSON.stringify(pack, null, 2) +
    '\n\n## Report schema for /end\n' + JSON.stringify(reportSchema, null, 2) + '\n'
}
