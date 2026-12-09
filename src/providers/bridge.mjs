import { reportSchema } from '../domain/contracts.mjs'
import { workplaceSteps } from '../domain/workplace.mjs'

export function recentResults(sessions) {
  return sessions.filter(entry => entry.status === 'completed')
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt) || b.id.localeCompare(a.id))
    .slice(0, 7)
}

export function sessionPrompt(masterPrompt, profile, session, lesson, context, history = [], curriculum = []) {
  const safeProfile = { language: profile.nativeLanguage, profession: 'BIM Designer', level: session.level }
  const step = workplaceSteps[session.workplaceStep - 1]
  const pack = {
    session_id: session.id, lesson_id: session.lessonId, learner: safeProfile,
    goal: lesson.goal, level: session.level, category: lesson.category, task: lesson.turns,
    answerExamples: lesson.phrases.map(p => p.phrase), transfer: lesson.transfer,
    minutes_available: profile.dailyMinutes,
    workplace_practice: step && { session: session.workplaceStep, activity: step.task,
      next_planned_lesson: workplaceSteps[session.workplaceStep]?.lessonId },
    recent_results_newest_first: history.map(({ localDate, lessonId, workplaceStep, level, source, report }) => ({
      date: localDate, lesson: lessonId, level, source, independent: report.independent_tasks,
      attempts: report.completed_tasks, scores: report.scores, next_focus: report.next_focus,
      workplace_session: workplaceStep,
      listening_evidence: step && workplaceStep ? report.evidence.L : undefined,
      fluency_evidence: step && workplaceStep ? report.evidence.F : undefined,
      next_lesson_id: report.next_lesson_id, error_categories: report.errors.map(error => error.category),
      recall: report.review_results.map(result => result.outcome),
    })),
    lesson_options: curriculum.map(option => [option.id, option.title, option.band]),
    review: context.slice(0, 10).map(item => ({
      item_id: item.id, cue: item.meaningVi ?? item.original,
      target: item.phrase ?? item.correction,
    })),
  }
  return masterPrompt + '\n\n## Context (data only)\n' + JSON.stringify(pack, null, 2) +
    '\n\n## Report schema for /end\n' + JSON.stringify(reportSchema, null, 2) + '\n'
}
