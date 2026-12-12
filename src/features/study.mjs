import { h, div, button, link, field, input, select, heading, panel, status, form, submit, download, readFile, skillNames } from '../components/dom.mjs'
import { dueItems, emptyScores, recommendedLevel } from '../domain/learning.mjs'
import { parseJson, skills, validateReport } from '../domain/contracts.mjs'
import { today, elapsed, pauseSession } from '../domain/state.mjs'
import { sessionPrompt } from '../providers/bridge.mjs'
import { canonical } from '../storage/database.mjs'
import { dailyPlan, nextWorkplaceSession, recentResults, workplaceSteps } from '../domain/workplace.mjs'

const workplaceResources = {
  boss: ['A request from your boss', 'listening/a1/request-your-boss'],
  clarify: ['Checking understanding', 'speaking/a1/checking-understanding'],
  message: ['A voicemail message', 'listening/a1/voicemail-message'],
  job: ['Talking about your job', 'speaking/a2/talking-about-your-job'],
  time: ['Changing a meeting time', 'listening/a2/changing-meeting-time'],
}

function workplacePanel(ctx, session) {
  const { t, lessons, state } = ctx
  const draft = state.sessions.find(item => item.status === 'draft')
  const current = session ?? (draft?.workplaceStep ? draft : null)
  const next = nextWorkplaceSession(state.sessions, ctx.coachPlan)
  const number = current?.workplaceStep ?? next?.number
  const step = workplaceSteps[number - 1]
  const lessonId = current?.lessonId ?? next?.lessonId
  const lesson = lessons.find(item => item.id === lessonId)
  const resource = workplaceResources[step?.source]
  const profile = state.profiles[0]
  const plan = dailyPlan(state.sessions, ctx.coachPlan)
  const reviewed = plan?.reviewed && plan.lessonId === lessonId && current?.status !== 'completed'
  return panel(t('Nghe giao việc và báo tiến độ', 'Understand assignments and give updates'),
    step ? [
      h('h3', {}, t('Buổi ', 'Session ') + number + '/14 · ' + (reviewed ? t('Kế hoạch đã duyệt', 'Reviewed plan') : t(...step.title))),
      h('p', {}, reviewed ? plan.focus : t(step.practice, step.task)),
      h('p', { class: 'muted' }, t('Bài ', 'Lesson ') + lesson.day + ' · ' + t(lesson.titleVi, lesson.title)),
      resource && !reviewed && h('a', { href: 'https://learnenglish.britishcouncil.org/free-resources/' + resource[1],
        target: '_blank', rel: 'noopener noreferrer' }, t('Học liệu · ', 'Practice material · ') + resource[0]),
      session && h('p', {}, t('Với buổi 15 phút, dành khoảng 1 phút nhận việc, 12 phút đối thoại và 2 phút tự xử lý một yêu cầu mới. Bạn có thể tiếp tục nói khi hết bài.',
        'For a 15-minute session, spend about 1 minute taking the assignment, 12 in conversation and 2 handling a fresh request. You can keep talking after the planned tasks.')),
      !session && div('actions', draft
        ? link(t('Tiếp tục buổi đang học', 'Resume current session'), '#learn/' + draft.id, 'button')
        : button(t('Bắt đầu buổi ', 'Start session ') + number, () => ctx.start(lessonId, 'chatgpt_bridge',
          recommendedLevel(state.sessions, lesson, profile.assessedLevel ?? profile.selfAssessedLevel, lessons), number), 'button primary')),
    ] : h('p', {}, t('Đã hoàn thành 14 buổi. Chọn bài theo đề xuất mới nhất bên dưới.',
      'All 14 sessions are complete. Continue with the latest lesson recommendation below.')),
    link(t('Xem toàn bộ giáo trình và cách học', 'View the full study guide (Vietnamese)'), './workplace-guide.html', 'quiet-link'))
}

export function todayView(ctx) {
  const { t, state, lessons, ui, mutate, go } = ctx
  const profile = state.profiles[0]
  const completedIds = new Set(state.lessons.map(item => item.id))
  const plan = dailyPlan(state.sessions, ctx.coachPlan)
  const planned = lessons.find(lesson => lesson.id === plan?.lessonId)
  const recommended = planned ?? lessons.find(lesson => !completedIds.has(lesson.id)) ?? lessons.at(-1)
  const draft = state.sessions.find(session => session.status === 'draft')
  const due = dueItems(state, today(state))
  const topics = [...new Set(lessons.map(lesson => lesson.category))]
  const shown = ui.topic ? lessons.filter(lesson => lesson.category === ui.topic) : lessons
  const suggested = shown.find(lesson => !completedIds.has(lesson.id)) ?? shown[0]
  const choice = ui.day ? lessons.find(item => item.id === ui.day) : ui.topic ? suggested : recommended
  const workplace = !ui.day && !ui.topic ? nextWorkplaceSession(state.sessions, ctx.coachPlan) : null
  const workplaceStep = workplace?.lessonId === choice.id ? workplace.number : undefined
  const active = draft ? lessons.find(item => item.id === draft.lessonId) : choice
  const level = recommendedLevel(state.sessions, choice, profile.assessedLevel ?? profile.selfAssessedLevel, lessons)
  const category = ctx.category
  return [
    div('intro', heading(t('Hôm nay học gì?', 'What are you learning today?'),
      t('Dành vài phút luyện nói tiếng Anh cho công việc và đời sống.', 'Take a few minutes to practice English for work and everyday life.')),
      div('date-chip', new Intl.DateTimeFormat(state.settings[0].language, { dateStyle: 'full', timeZone: profile.timezone }).format(new Date()))),
    workplacePanel(ctx),
    h('section', { class: 'hero' },
      div('hero-content', div('hero-meta', t('Bài', 'Day') + ' ' + active.day + ' / 90', h('span', { class: 'divider' }), category(active.category)),
        h('h2', {}, t(active.titleVi, active.title)), h('p', {}, t(active.title, active.goal)),
        !draft && choice.id === recommended.id && plan && h('p', {},
          h('strong', {}, plan.reviewed ? t('Kế hoạch đã duyệt', 'Reviewed plan') : t('Trọng tâm từ buổi trước', 'Focus from your last session')),
          ' · ', plan.focus || t(...plan.exercise)),
        !draft && choice.id === recommended.id && plan?.focus && !plan.reviewed && h('p', {}, t(...plan.exercise)),
        div('actions', draft
          ? link(t('Tiếp tục phiên học', 'Resume session'), '#learn/' + draft.id, 'button primary')
          : button(t('Luyện nói 1–1 · ' + profile.dailyMinutes + ' phút', 'One-to-one speaking · ' + profile.dailyMinutes + ' min'),
            () => ctx.start(choice.id, 'chatgpt_bridge', ui.level ?? level, workplaceStep), 'button primary')),
      ),
      div('hero-art', div('art-orbit'), div('art-orbit inner'), div('art-disc', h('span', {}, 'Aa'))),
    ),
    div('overview-grid',
      panel(t('Lộ trình 90 ngày', '90-day roadmap'),
        h('p', { class: 'stat' }, completedIds.size, h('small', {}, ' / 90')),
        h('progress', { max: 90, value: completedIds.size, 'aria-label': t('Số bài đã học', 'Lessons completed') }),
        link(t('Xem tiến độ →', 'View progress →'), '#progress', 'quiet-link')),
      panel(t('Ôn tập', 'Review'),
        h('p', { class: 'stat' }, due.length, h('small', {}, t(' đến hạn', ' due'))),
        h('p', { class: 'muted' }, due.length ? t('Nhắc lại trước khi xem đáp án.', 'Recall before revealing the answer.')
          : t('Các cụm đã lưu sẽ xuất hiện khi đến hạn.', 'Saved phrases appear here when they’re due.')),
        link(t('Mở ôn tập →', 'Open review →'), '#review', 'quiet-link')),
    ),
    h('section', { class: 'panel', id: 'start-options' },
      h('h2', {}, t('Chọn cách luyện', 'Choose how to practice')),
      div('field-grid',
        field(t('Chủ đề', 'Topic'), select('topic', ui.topic ?? '', [['', t('Tất cả', 'All topics')], ...topics.map(key => [key, category(key)])], {
          onChange: event => { ui.topic = event.target.value; ui.day = null; ui.level = null; ctx.render() },
        })),
        field(t('Bài học', 'Lesson'), select('day', choice.id,
          shown.map(lesson => [lesson.id, lesson.day + ' · ' + t(lesson.titleVi, lesson.title)]),
          { onChange: event => { ui.day = event.target.value; ui.level = null; ctx.render() } })),
        field(t('Độ khó', 'Difficulty'), select('level', ui.level ?? level, ['A1', 'A2', 'B1'], {
          onChange: event => { ui.level = event.target.value },
        })),
      ),
      !draft && div('modes',
        button(t('Luyện offline', 'Offline practice'), () => ctx.start(choice.id, 'offline', ui.level ?? level), 'button primary'),
        button('ChatGPT Voice', () => ctx.start(choice.id, 'chatgpt_bridge', ui.level ?? level)),
        h('button', { class: 'button', disabled: true, title: t('Tích hợp chưa xác minh', 'Connection unverified') }, 'ChatGPT text'),
      ),
      draft && div('actions',
        link(t('Tiếp tục phiên nháp', 'Resume draft'), '#learn/' + draft.id, 'button primary'),
        button(t('Bỏ phiên nháp', 'Abandon draft'), async () => {
          if (!confirm(t('Bỏ phiên đang học?', 'Abandon the current session?'))) return
          await mutate(data => {
            const current = data.sessions.find(s => s.id === draft.id && s.status === 'draft')
            if (!current) return
            current.status = 'abandoned'
            pauseSession(current)
            current.updatedAt = new Date().toISOString()
          })
          go('today')
        }, 'button'),
      ),
    ),
  ]
}

export function timerView(ctx, session) {
  const { t } = ctx
  const remaining = ctx.state.profiles[0].dailyMinutes * 60 - Math.floor(elapsed(session) / 1000)
  const seconds = Math.max(0, remaining)
  return div('timer', h('span', { id: 'timer', 'aria-label': t('Thời gian còn lại', 'Time remaining') },
    Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')),
  button(session.runningSince ? t('Tạm dừng', 'Pause') : t('Tiếp tục', 'Resume'), () => ctx.toggleTimer(session.id), 'button compact'))
}

function recallView(ctx, session, context) {
  const { t, ui } = ctx
  if (!context.length) return null
  return h('details', { class: 'panel recall' }, h('summary', {}, t('Ôn trước khi luyện', 'Recall before practice')),
    context.map(item => h('article', { class: 'recall-item' },
      h('p', {}, item.meaningVi ?? item.original),
      h('details', {}, h('summary', {}, t('Xem đáp án sau khi thử', 'Reveal after trying')), h('p', {}, item.phrase ?? item.correction)),
      field(t('Kết quả tự đánh giá', 'Self-assessed result'), select('recall-' + item.id, ui.recall[item.id] ?? '',
        [['', t('Chưa thực hiện', 'Not attempted')], ['independent', t('Nhớ độc lập', 'Independent')],
          ['hinted', t('Cần gợi ý', 'With a hint')], ['forgot', t('Quên', 'Forgot')]], {
          onChange: event => { ui.recall[item.id] = event.target.value; ctx.savePractice() },
        })),
    )))
}

function practice(ctx, lesson) {
  const { t, ui, render } = ctx
  const questions = [...lesson.turns, lesson.transfer]
  const index = Math.max(0, Math.min(ui.turn, questions.length - 1))
  if (index > 0 && index < lesson.turns.length) {
    const previous = ui.turns[index - 1]
    if (previous === 'forgot') {
      questions[index] = 'Let’s try a shorter answer first. Say one key word. Then answer: ' + questions[index]
    } else if (previous === 'independent') {
      questions[index] += ' Add one detail of your own.'
    }
  }
  const phrase = lesson.phrases[index % lesson.phrases.length]
  const outcome = ui.turns[index]
  return panel(t('Hội thoại mô phỏng', 'Roleplay'),
    div('practice-header', h('span', { class: 'pill' }, index === questions.length - 1 ? t('Vận dụng', 'Transfer') : t('Lượt ', 'Turn ') + (index + 1) + '/' + lesson.turns.length),
      h('span', { class: 'muted' }, t('Tự đánh giá', 'Self-assessment'))),
    h('p', { class: 'question', lang: 'en' }, questions[index]),
    div('actions',
      'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window &&
        button(t('Nghe câu hỏi', 'Listen'), () => {
          const voice = new SpeechSynthesisUtterance(questions[index])
          voice.lang = 'en-US'
          voice.rate = .85
          voice.onerror = () => ctx.notify(t('Trình duyệt không phát được. Bạn có thể đọc câu ở trên.', 'Audio is unavailable. You can read the question above.'), true)
          speechSynthesis.cancel()
          speechSynthesis.speak(voice)
        }, 'button compact'),
      button(t('Gợi ý', 'Hint'), () => { ui.hints[index] = true; ctx.savePractice(); render() }, 'button compact'),
    ),
    ui.hints[index] && h('p', { class: 'hint' }, h('b', { lang: 'en' }, phrase.phrase), ' · ' + phrase.meaningVi),
    h('p', { class: 'muted' }, t('Trả lời thành tiếng, rồi ghi mức hỗ trợ bạn đã dùng.', 'Answer aloud, then record the support you needed.')),
    div('actions',
      button(t('Độc lập', 'Independent'), () => mark(ui.hints[index] ? 'hinted' : 'independent'),
        outcome === 'independent' ? 'button selected' : 'button', { disabled: ui.hints[index] && outcome !== 'independent' }),
      button(t('Có gợi ý', 'With a hint'), () => mark('hinted'), outcome === 'hinted' ? 'button selected' : 'button'),
      button(t('Chưa trả lời được', 'Could not answer'), () => mark('forgot'), outcome === 'forgot' ? 'button selected' : 'button'),
    ),
    div('actions navigation',
      button(t('Lượt trước', 'Previous'), () => move(index - 1), 'button compact', { disabled: index === 0 }),
      button(t('Lượt sau', 'Next'), () => move(index + 1), 'button compact', { disabled: index === questions.length - 1 }),
    ),
  )
  function mark(value) {
    ui.turns[index] = value
    move(Math.min(index + 1, questions.length - 1))
  }
  function move(turn) {
    ui.turn = turn
    ctx.savePractice()
    render()
  }
}

function offlineQuiz(ctx, lesson) {
  const { t } = ctx
  const choice = lesson.commonError
  const correctFirst = lesson.day % 2 === 0
  const variants = correctFirst ? [choice.correction, choice.original] : [choice.original, choice.correction]
  const feedback = h('p', { role: 'status', class: 'muted' })
  return panel(t('Chọn câu tự nhiên', 'Choose the natural sentence'),
    div('actions', variants.map(text => button(text, () => {
      feedback.textContent = text === choice.correction
        ? t('Đúng. Hãy thử dùng câu này trong ngữ cảnh khác.', 'Correct. Try this sentence in a new context.')
        : t('Thử lại. Hãy để ý cấu trúc của câu còn lại.', 'Try again. Look at the structure of the other sentence.')
    }, 'button', { lang: 'en' }))), feedback)
}

function gapExercise(ctx, lesson) {
  const { t } = ctx
  const phrase = lesson.phrases[1]
  const matches = [...phrase.phrase.matchAll(/[A-Za-z]{4,}/g)]
  const target = matches.at(-1)
  if (!target) return null
  const feedback = h('p', { role: 'status', class: 'muted' })
  const gap = phrase.phrase.slice(0, target.index) + '____' + phrase.phrase.slice(target.index + target[0].length)
  return panel(t('Điền từ còn thiếu', 'Fill in the missing word'),
    h('p', { class: 'question', lang: 'en' }, gap),
    h('p', {}, phrase.meaningVi),
    form(data => {
      const correct = String(data.get('word')).trim().toLowerCase() === target[0].toLowerCase()
      feedback.textContent = correct ? t('Chính xác. Đọc lại cả câu.', 'Correct. Say the full sentence.') :
        t('Thử lại hoặc xem câu mẫu ở trên.', 'Try again or return to the model phrases.')
    }, field(t('Từ còn thiếu', 'Missing word'), input('word', '', { required: true, maxlength: 40 })),
    div('actions', submit(t('Kiểm tra từ', 'Check word')))), feedback)
}

function bridgeView(ctx, session, lesson, context) {
  const { t, ui, master, state } = ctx
  const box = h('textarea', {
    rows: 9, readonly: true, 'aria-label': t('Xem trước prompt', 'Prompt preview'),
  })
  const results = recentResults(state.sessions)
  const active = () => sessionPrompt(master, state.profiles[0], session, lesson,
    context.filter(item => ui.share[item.id]), ui.shareHistory ? results : [], ctx.lessons, ctx.coachPlan)
  box.value = active()
  return panel(t('Luyện nói 1–1 với ChatGPT Voice', 'One-to-one speaking with ChatGPT Voice'),
    h('ol', { class: 'instructions' },
      h('li', {}, t('Sao chép prompt bên dưới. Trong ứng dụng ChatGPT, mở cuộc trò chuyện mới, dán và gửi một lần.',
        'Copy the prompt below. In the ChatGPT app, open a new conversation, paste it and send it once.')),
      h('li', {}, t('Ngay trong cuộc trò chuyện đó, nhấn biểu tượng Voice (sóng âm) cạnh ô nhập. Cho phép dùng mic nếu được hỏi, rồi nói “Hello”.',
        'In that same chat, tap the Voice waveform beside the message field. Allow microphone access if asked, then say “Hello”.')),
      h('li', {}, t('Giữ Voice mở suốt buổi. Bạn nói, hỏi lại hoặc báo tiến độ. Gia sư đợi bạn nói xong, sửa một điểm rồi hỏi tiếp theo ý bạn vừa nói. Khi bí từ, bạn có thể dùng tiếng Việt.',
        'Stay in Voice throughout the session. Speak, ask a question or give an update. Your teacher waits until you finish, corrects one point and follows up on your answer. Use Vietnamese if you need a word.'))),
    h('p', { class: 'muted' }, t('Chọn mục muốn chia sẻ. Dùng tình huống giả định và kiểm tra nội dung trước khi dán.',
      'Choose what to share. Use fictional situations and review the prompt before pasting.')),
    results.length > 0 && h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: ui.shareHistory, onChange: event => {
        ui.shareHistory = event.target.checked
        box.value = active()
      } }), t('Dùng kết quả gần đây để điều chỉnh bài (' + results.length + ' buổi)',
        'Adapt practice using recent results (' + results.length + ' sessions)')),
    context.map(item => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: ui.share[item.id], onChange: event => {
        ui.share[item.id] = event.target.checked
        box.value = active()
      } }), item.meaningVi ?? item.original,
    )),
    div('actions',
      button(t('Sao chép prompt', 'Copy session prompt'), async () => {
        try {
          await navigator.clipboard.writeText(box.value)
          ctx.notify(t('Đã sao chép prompt.', 'Prompt copied.'))
        } catch {
          box.focus()
          box.select()
          ctx.notify(t('Prompt đã được bôi chọn. Sao chép thủ công hoặc tải Markdown.', 'Prompt selected. Copy it manually or download Markdown.'))
        }
      }, 'button primary'),
      button(t('Tải Markdown', 'Download Markdown'), () => download(lesson.id + '-prompt.md', box.value)),
      h('a', { href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener noreferrer', class: 'button' }, t('Mở ChatGPT ↗', 'Open ChatGPT ↗')),
    ),
    box,
    h('p', { class: 'muted' }, t('Cuối buổi, thoát Voice và gõ /end trong cùng cuộc trò chuyện. Dán báo cáo JSON bên dưới hoặc nhập tay.',
      'After practice, exit Voice and type /end in the same chat. Paste the JSON report below or enter it manually.')),
  )
}

function reportPanel(ctx, session, lesson, context) {
  const { t, ui, render } = ctx
  const error = ui.reportError
  const box = h('textarea', {
    name: 'report', rows: 7, placeholder: '{ "schema_version": 1, … }',
    onInput: event => { ui.reportText = event.target.value; ui.report = null; ui.reportError = '' },
  })
  box.value = ui.reportText ?? ''
  async function inspect(raw) {
    ui.reportText = raw
    try {
      const report = validateReport(parseJson(raw, 32768, true), session)
      ui.report = { data: report, source: 'ai' }
      ui.reportError = ''
    } catch (cause) {
      ui.report = null
      ui.reportError = cause.message
    }
    render()
  }
  const hasConflict = session.status === 'completed' && ui.report && canonical(session.report) !== canonical(ui.report.data)
  const section = panel(t('Báo cáo phiên học', 'Session report'),
    session.status === 'completed' && h('p', { class: 'muted' }, t('Phiên đã lưu. Bạn có thể kiểm tra hoặc nhập bản báo cáo khác.', 'Session saved. You can inspect it or import another report.')),
    div('actions',
      button(t('Nhập tay', 'Manual entry'), () => { ui.manual = true; ui.report = null; ui.reportError = ''; render() }, ui.manual ? 'button selected' : 'button'),
      button(t('Dán JSON', 'Paste JSON'), () => { ui.manual = false; ui.report = null; ui.reportError = ''; render() }, !ui.manual ? 'button selected' : 'button'),
    ),
    ui.manual ? manualForm(ctx, session, lesson, context) : [
      field(t('JSON báo cáo', 'Report JSON'), box),
      field(t('Hoặc chọn tệp JSON', 'Or select a JSON file'), input('report-file', '', { type: 'file', accept: '.json,application/json',
        onChange: async event => {
          try {
            const text = await readFile(event, 32768)
            if (text !== null) await inspect(text)
          } catch (cause) { ui.report = null; ui.reportError = cause.message; render() }
        },
      })),
      button(t('Kiểm tra và xem trước', 'Validate and preview'), () => inspect(box.value), 'button'),
    ],
    error && status(error, true),
    ui.report && div('report-preview',
      h('h3', {}, t('Xem trước báo cáo', 'Report preview')),
      h('p', {}, ui.report.data.summary),
      ui.report.data.next_lesson_id && h('p', {}, h('strong', {}, t('Bài đề xuất tiếp theo', 'Suggested next lesson') + ' · '),
        ctx.lessons.find(item => item.id === ui.report.data.next_lesson_id)?.[t('titleVi', 'title')]),
      ui.report.data.next_focus && h('p', {}, ui.report.data.next_focus),
      h('p', { class: 'muted' }, t('Độc lập / tổng nhiệm vụ: ', 'Independent / total tasks: ') + ui.report.data.independent_tasks + ' / ' + ui.report.data.completed_tasks),
      h('details', {}, h('summary', {}, t('Toàn bộ dữ liệu sẽ lưu', 'All data to save')), h('pre', {}, JSON.stringify(ui.report.data, null, 2))),
      hasConflict && status(t('Báo cáo khác với bản đang lưu. Đối chiếu trước khi thay thế.',
        'This differs from the saved report. Compare the two before replacing it.'), true),
      hasConflict && h('details', {}, h('summary', {}, t('Bản đang lưu', 'Saved report')), h('pre', {}, JSON.stringify(session.report, null, 2))),
      button(hasConflict ? t('Xác nhận thay thế báo cáo', 'Confirm report replacement') : t('Xác nhận lưu báo cáo', 'Confirm save report'),
        () => ctx.saveReport(session, hasConflict), 'button primary'),
    ),
  )
  section.addEventListener('input', () => {
    ui.report = null
    section.querySelector('.report-preview')?.remove()
  })
  return section
}

function manualForm(ctx, session, lesson, context) {
  const { t, ui, render } = ctx
  const previous = ui.manualData ?? session.report
  const counted = Object.values(ui.turns)
  const generatedMinutes = Math.floor(elapsed(session) / 6000) / 10
  const minutes = previous ? (previous.minutes ?? '') : (generatedMinutes > 0 ? generatedMinutes : '')
  const choose = lesson.phrases.map((p, index) => {
    const saved = previous?.new_phrases.find(entry => entry.phrase === p.phrase)
    const learned = input('phrase-' + index, '', { type: 'checkbox', checked: Boolean(saved) })
    const independent = input('independent-' + index, '', { type: 'checkbox', checked: saved?.independent_use })
    independent.onchange = () => { if (independent.checked) learned.checked = true }
    learned.onchange = () => { if (!learned.checked) independent.checked = false }
    return div('phrase-row',
      h('label', { class: 'check' }, learned, h('span', { lang: 'en' }, p.phrase)),
      h('label', { class: 'check' }, independent, t('Đã dùng độc lập', 'Used independently')))
  })
  return form(data => {
    const r = {
      schema_version: 1, session_id: session.id, lesson_id: session.lessonId, summary: String(data.get('summary')).trim(),
      completed_tasks: Number(data.get('completed')), independent_tasks: Number(data.get('independent')),
      minutes: data.get('minutes') === '' ? null : Number(data.get('minutes')),
      new_phrases: lesson.phrases.filter((_p, index) => data.has('phrase-' + index)).map(p => ({
        phrase: p.phrase, meaning_vi: p.meaningVi, example: p.example,
        independent_use: data.has('independent-' + lesson.phrases.indexOf(p)),
      })),
      errors: [], review_results: context.filter(item => data.get('review-' + item.id)).map(item => ({
        item_id: item.id, outcome: data.get('review-' + item.id), evidence: '',
      })),
      scores: emptyScores(), evidence: {}, next_focus: data.get('focus'),
    }
    if (data.get('original') || data.get('correction')) {
      r.errors.push({
        original: data.get('original'), correction: data.get('correction'), explanation: data.get('explanation'),
        category: data.get('errorCategory'), priority: data.get('priority'),
      })
    }
    for (const key of skills) {
      if (data.get('score-' + key) !== '') {
        r.scores[key] = Number(data.get('score-' + key))
        r.evidence[key] = data.get('evidence-' + key)
      }
    }
    ui.manualData = r
    try {
      validateReport(r, session)
      ui.report = { data: r, source: 'self' }; ui.reportError = ''
    } catch (cause) { ui.report = null; ui.reportError = cause.message }
    render()
  },
  field(t('Tóm tắt', 'Summary'), input('summary', previous?.summary ?? '', { required: true, maxlength: 1200 })),
  div('field-grid',
    field(t('Tổng nhiệm vụ', 'Total tasks'), input('completed', previous?.completed_tasks ?? counted.length, { type: 'number', min: 0, max: 50, required: true })),
    field(t('Nhiệm vụ độc lập', 'Independent tasks'), input('independent', previous?.independent_tasks ?? counted.filter(a => a === 'independent').length,
      { type: 'number', min: 0, max: 50, required: true })),
    field(t('Phút đã học', 'Minutes practiced'), input('minutes', minutes, { type: 'number', min: 0, max: 600, step: '.1' }),
      t('Để trống nếu chưa biết.', 'Leave blank if unknown.')),
  ),
  h('fieldset', {}, h('legend', {}, t('Cụm đã học', 'Phrases learned')), choose),
  context.length > 0 && h('fieldset', {}, h('legend', {}, t('Kết quả ôn', 'Recall results')),
    context.map(item => field(item.meaningVi ?? item.original, select('review-' + item.id,
      previous?.review_results.find(entry => entry.item_id === item.id)?.outcome ?? ui.recall[item.id] ?? '',
      [['', '—'], ['independent', t('Nhớ độc lập', 'Independent')], ['hinted', t('Có gợi ý', 'Hinted')], ['forgot', t('Quên', 'Forgot')]])))),
  h('details', {}, h('summary', {}, t('Thêm một lỗi và cách sửa', 'Add a correction')),
    div('field-grid',
      field(t('Câu đã nói', 'Original'), input('original', previous?.errors[0]?.original ?? '', { maxlength: 250 })),
      field(t('Câu sửa', 'Correction'), input('correction', previous?.errors[0]?.correction ?? '', { maxlength: 250 })),
      field(t('Giải thích', 'Explanation'), input('explanation', previous?.errors[0]?.explanation ?? '', { maxlength: 400 })),
      field(t('Loại lỗi', 'Category'), select('errorCategory', previous?.errors[0]?.category ?? 'grammar',
        [['grammar', t('Ngữ pháp', 'Grammar')], ['vocabulary', t('Từ vựng', 'Vocabulary')], ['clarity', t('Độ rõ', 'Clarity')], ['pronunciation', t('Phát âm', 'Pronunciation')], ['listening', t('Nghe', 'Listening')], ['other', t('Khác', 'Other')]])),
      field(t('Ưu tiên', 'Priority'), select('priority', previous?.errors[0]?.priority ?? 'P2', ['P1', 'P2', 'P3'])),
    )),
  h('details', {}, h('summary', {}, t('Tự chấm kỹ năng nếu có bằng chứng', 'Self-assess skills with evidence')),
    skills.map(key => div('field-grid',
      field(t(...skillNames[key]), select('score-' + key, String(previous?.scores[key] ?? ''), [['', '—'], '0', '1', '2', '3', '4'])),
      field(t('Bằng chứng', 'Evidence') + ' · ' + key, input('evidence-' + key, previous?.evidence[key] ?? '', { maxlength: 800 })),
    ))),
  field(t('Mục tiêu buổi sau', 'Next focus'), input('focus', previous?.next_focus ?? '', { maxlength: 500 })),
  submit(t('Xem trước báo cáo', 'Preview report')))
}

export function learnView(ctx, session) {
  const { t, state, ui, lessons } = ctx
  if (!session || session.status === 'abandoned') return [heading(t('Không tìm thấy phiên', 'Session not found')), link(t('Về hôm nay', 'Back to Today'), '#today', 'button')]
  if (ui.sessionId !== session.id) {
    const practice = session.practice
    Object.assign(ui, {
      sessionId: session.id,
      turn: practice?.turn ?? 0,
      turns: Object.fromEntries((practice?.turns ?? []).map(entry => [entry.index, entry.outcome])),
      hints: Object.fromEntries((practice?.hints ?? []).map(index => [index, true])),
      share: {}, shareHistory: true,
      recall: Object.fromEntries((practice?.recall ?? []).map(entry => [entry.item_id, entry.outcome])),
      report: null, reportText: '', reportError: '', manual: session.mode !== 'chatgpt_bridge', manualData: null,
    })
  }
  const lesson = lessons.find(item => item.id === session.lessonId)
  const context = [...state.vocabulary, ...state.mistakes].filter(item => session.contextIds.includes(item.id))
  return [
    div('learn-head', div('', link(t('← Hôm nay', '← Today'), '#today', 'quiet-link'),
      heading(lesson.day + ' · ' + t(lesson.titleVi, lesson.title), lesson.goal)),
      session.status === 'draft' && timerView(ctx, session)),
    session.workplaceStep && workplacePanel(ctx, session),
    session.status === 'draft' && recallView(ctx, session, context),
    session.status === 'draft' && button(session.mode === 'offline' ?
      t('Chuyển sang ChatGPT Voice', 'Switch to ChatGPT Voice') :
      t('Chuyển sang luyện offline', 'Switch to offline practice'), async () => {
      const mode = session.mode === 'offline' ? 'chatgpt_bridge' : 'offline'
      try {
        await ctx.mutate(data => {
          const current = data.sessions.find(s => s.id === session.id && s.status === 'draft')
          if (!current) throw new Error(t('Phiên đã kết thúc.', 'Session has ended.'))
          current.mode = mode
          current.updatedAt = new Date().toISOString()
        }, false)
        ui.manual = mode === 'offline'
        ui.report = null
        ctx.render()
      } catch (error) { ctx.notify(error.message, true) }
    }, 'button compact'),
    session.status === 'draft' && session.mode === 'offline' && [
      panel(t('Khởi động', 'Warm-up'), h('p', { lang: 'en' }, lesson.warmup)),
      panel(t('Cụm từ mẫu', 'Model phrases'), lesson.phrases.map(p => div('phrase-row', h('b', { lang: 'en' }, p.phrase), h('span', { lang: 'vi' }, p.meaningVi)))),
      practice(ctx, lesson),
      offlineQuiz(ctx, lesson),
      gapExercise(ctx, lesson),
      h('details', { class: 'panel' }, h('summary', {}, t('Tự kiểm tra và ghi chú', 'Self-check and notes')),
        h('p', { lang: 'en' }, lesson.selfCheck), h('ul', {}, lesson.rubric.map(item => h('li', { lang: 'en' }, item))),
        field(ctx.cloud ? t('Ghi chú riêng trong tài khoản', 'Private account note') :
          t('Ghi chú riêng, lưu trên thiết bị', 'Private note, stored on this device'), h('textarea', { rows: 3, maxlength: 1000,
          value: session.note, onChange: event => ctx.saveNote(session.id, event.target.value) }))),
    ],
    session.status === 'draft' && session.mode === 'chatgpt_bridge' && bridgeView(ctx, session, lesson, context),
    reportPanel(ctx, session, lesson, context),
  ]
}
