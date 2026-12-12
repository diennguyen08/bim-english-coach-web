import { reportSchema } from './contracts.mjs'

export const workplaceSteps = [
  {
    title: ["Đo điểm xuất phát","Baseline listening"], lessonId: 'day-031',
    practice: "Nghe một chỉ dẫn mới từ Voice. Lượt một chỉ nói đồng nghiệp muốn bạn làm gì. Lượt hai mới nói đối tượng và hạn. Ghi rõ phần cần nghe lại.",
    task: "Give one unfamiliar spoken request. Ask for its main action first, then its object and deadline after a second listen.", source: 'boss',
  },
  {
    title: ["Nhận ra động từ chính","Hear the main verb"], lessonId: 'day-033',
    practice: "Nghe các yêu cầu ngắn có check, update, send. Sau mỗi câu, nói một ý hành động bằng tiếng Việt nếu cần, rồi nói lại bằng tiếng Anh với gia sư.",
    task: "Contrast check, update and send using new drawings. Ask for the intended action, then an English confirmation.", source: 'boss',
  },
  {
    title: ["Hỏi đúng điều nghe sót","Ask for the missing detail"], lessonId: 'day-034',
    practice: "Nghe “check the model” trong một chỉ dẫn thiếu tên tầng. Hỏi một câu cụ thể và xác nhận câu trả lời. Dùng một tình huống tương tự với một bản vẽ.",
    task: "Give an instruction with an unspecified floor. Let the learner clarify, then change the file and try again.", source: 'clarify',
  },
  {
    title: ["Giữ ý chính khi có số","Hear numbers in context"], lessonId: 'day-004',
    practice: "Nghe một tin nhắn. Sau khi nêu được việc cần làm, mới nghe lại để lấy giờ hoặc mã. Chỉ ôn cặp số nếu thực sự nghe nhầm.",
    task: "Play the role of a caller leaving a message. Elicit the main request, then one number, time or reference.", source: 'message',
  },
  {
    title: ["Báo trạng thái thật ngắn","Give a short update"], lessonId: 'day-022',
    practice: "Gia sư hỏi về đầu việc vừa giao. Tự nói hai câu về việc đã xong và việc đang làm. Nếu bí, nghe mẫu, nói lại, rồi thử với một việc khác.",
    task: "Ask for two short sentences about completed and ongoing work, then change the assignment and remove the model.", source: 'job',
  },
  {
    title: ["Chốt lại việc và hạn","Confirm the task and deadline"], lessonId: 'day-055',
    practice: "Nghe thông báo đổi thời gian. Xác nhận mốc cuối cùng và đề xuất khi nào mình sẽ cập nhật. Nếu audio A2 còn khó, dùng chỉ dẫn một câu do gia sư nói.",
    task: "Change a meeting or delivery time. Ask the learner to confirm the final time and when they will update you.", source: 'time',
  },
  {
    title: ["Kiểm tra lần một","First listening checkpoint"], lessonId: 'day-037',
    practice: "Ba yêu cầu mới, mỗi lần chỉ nghe một yêu cầu. Ghi số lần tự hiểu đúng hành động ở lượt nghe đầu, riêng số lần nói lại đúng. Dùng bảng rẽ nhánh bên dưới.",
    task: "Give three new requests one at a time. Track first-listen gist separately from independent English confirmation.",
  },
  {
    title: ["Luyện đúng điểm còn yếu","Work on the weakest skill"], lessonId: 'day-031',
    practice: "Nếu còn mất ý, quay về một câu có một hành động. Nếu đã hiểu ý, giữ tốc độ và thêm tên tệp. Nếu hiểu nhưng bí nói, tập trả lời bằng khung “I’ll … by …” rồi bỏ khung.",
    task: "Use the checkpoint evidence to address the weak point: gist, file detail, or independent confirmation. Probe if evidence is missing.",
  },
  {
    title: ["Nhận diện phiên bản & phạm vi","Check the revision and scope"], lessonId: 'day-035',
    practice: "Nghe giao rà soát một phiên bản nhưng thiếu phạm vi. Hỏi phần nào cần kiểm. Đổi mã phiên bản ở lượt sau để tránh nhớ đáp án.",
    task: "Give a revision reference with ambiguous scope. Elicit a specific question, then change the revision.", source: 'clarify',
  },
  {
    title: ["Họp nhanh với người phụ trách","Give a stand-up update"], lessonId: 'day-052',
    practice: "Báo ba ý trong khoảng 30 giây. Đồng nghiệp hỏi lại một ý, bạn trả lời bằng chính thông tin đã nghe.",
    task: "Ask for a 30-second update covering finished, ongoing and next tasks, then ask an unexpected follow-up.", source: 'job',
  },
  {
    title: ["Báo vướng mắc & nhờ hỗ trợ","Explain a blocker"], lessonId: 'day-054',
    practice: "Nghe lý do phải chờ thông tin, giải thích ảnh hưởng bằng một câu và nhờ đúng người giúp.",
    task: "Give a reason for a delay. Ask the learner to state its impact and request help from the right colleague.",
  },
  {
    title: ["Nghe thay đổi giữa chừng","Handle a last-minute change"], lessonId: 'day-058',
    practice: "Gia sư đổi hạn hoặc đổi đầu việc sau khi bạn xác nhận. Nói câu cập nhật mới, làm rõ phần còn mâu thuẫn.",
    task: "Change one instruction after confirmation. Ask the learner to update the plan and clarify any conflict.", source: 'time',
  },
  {
    title: ["Nghe giọng khác & đổi bối cảnh","Transfer to a new speaker or context"], lessonId: 'day-033',
    practice: "Dùng một đoạn thu khác với đoạn đã thuộc. Nghe giao việc văn phòng rồi áp dụng cùng cách xác nhận vào một đầu việc BIM giả định.",
    task: "Use new wording for an office request. Transfer the same confirmation skill to an unfamiliar BIM assignment.", source: 'message',
  },
  {
    title: ["Kiểm tra bằng tình huống mới","Final workplace checkpoint"], lessonId: 'day-060',
    practice: "Nhận việc, hỏi lại một chi tiết, báo tiến độ rồi chốt bước tiếp theo. So với ngày 1 theo từng kỹ năng. Dùng điểm còn yếu để chọn chặng tiếp theo.",
    task: "Run an unfamiliar exchange: assign work, leave one detail unclear, ask for progress and confirm the next action. Compare with the baseline.",
  },
]

export function recentResults(sessions) {
  return sessions.filter(entry => entry.status === 'completed')
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt) || b.id.localeCompare(a.id))
    .slice(0, 7)
}

const exercises = {
  listen: [
    'Nghe một yêu cầu ngắn. Nói lại hành động chính trước khi hỏi về hạn hoặc mã bản vẽ.',
    'Give one short request. Elicit the main action on first listen, then invite a question about the deadline or drawing reference.',
  ],
  speak: [
    'Tự xác nhận việc và thời hạn. Nếu cần, dùng khung “I’ll … by …”, rồi thử lại với dữ kiện mới.',
    'Elicit an independent confirmation. Offer “I’ll … by …” only if needed, then change the details and remove the cue.',
  ],
  check: [
    'Thử một yêu cầu mới để kiểm tra riêng khả năng nghe hiểu và tự trả lời.',
    'Use a new spoken request to check first-listen comprehension and independent speaking separately.',
  ],
  transfer: [
    'Thử một tình huống khác cùng độ khó. Tự hỏi lại chi tiết còn thiếu rồi báo tiến độ.',
    'Change the situation at the same level. Let the learner clarify a missing detail and give an update independently.',
  ],
}

const lessonPattern = new RegExp(reportSchema.properties.next_lesson_id.pattern)

function isReviewed(plan) {
  return typeof plan?.lessonId === 'string' && lessonPattern.test(plan.lessonId) &&
    typeof plan.focus === 'string' && plan.focus.trim().length > 0 && plan.focus.length <= 500
}

// Recompute from confirmed reports so restoring or replacing a report changes the next practice too.
export function dailyPlan(sessions, coachPlan) {
  const recent = recentResults(sessions)
  const latest = recent[0]
  if (!latest) return null
  const { scores, errors, next_lesson_id, next_focus } = latest.report
  const recurring = errors.find(error => recent.slice(1).some(entry =>
    entry.report.errors.some(previous => previous.category === error.category)))?.category
  const reviewed = isReviewed(coachPlan)
  let exercise = 'check'
  let fallback
  if (scores.L !== null && scores.L < 3) {
    exercise = 'listen'
    fallback = 'day-033'
  } else if (scores.L >= 3 && scores.F !== null && scores.F < 3) {
    exercise = 'speak'
    fallback = 'day-031'
  } else if (scores.L >= 3 && scores.F >= 3) {
    exercise = 'transfer'
  }
  return {
    lessonId: reviewed ? coachPlan.lessonId : next_lesson_id ?? fallback,
    focus: reviewed ? coachPlan.focus.trim() : next_focus,
    reviewed, recurring, exercise: exercises[exercise],
  }
}

export function nextWorkplaceSession(sessions, coachPlan) {
  const completed = sessions.filter(session => session.workplaceStep && session.status === 'completed')
  const number = workplaceSteps.findIndex((_, index) => !completed.some(session => session.workplaceStep === index + 1)) + 1
  if (!number) return null
  if (isReviewed(coachPlan) && sessions.some(session => session.status === 'completed')) {
    return { number, lessonId: coachPlan.lessonId }
  }
  const previous = completed.filter(session => session.workplaceStep === number - 1)
  const next = dailyPlan(previous)?.lessonId
  return { number, lessonId: next ?? workplaceSteps[number - 1].lessonId }
}
