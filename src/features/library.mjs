import { h, div, button, link, field, input, select, heading, panel, status, download, skillNames } from '../components/dom.mjs'
import { dueItems, dayAfter, metrics, normalize, safeCsv } from '../domain/learning.mjs'
import { skills } from '../domain/contracts.mjs'
import { today, recordReview } from '../domain/state.mjs'

export function vocabularyView(ctx) {
  const { state, t, ui, render } = ctx
  const tags = [...new Set(state.vocabulary.flatMap(item => item.tags))].sort()
  const filter = input('search', ui.search ?? '', {
    type: 'search', placeholder: t('Ví dụ: model', 'For example: model'),
  })
  const rows = div('vocabulary-list')
  filter.addEventListener('input', () => { ui.search = filter.value; fill() })
  fill()
  return [
    heading(t('Từ vựng', 'Vocabulary'), t('Tìm lại những cụm từ bạn đã lưu trong các phiên học.', 'Look up phrases you’ve saved during practice.')),
    panel(null, div('field-grid',
      field(t('Tìm cụm từ', 'Find a phrase'), filter),
      field(t('Trạng thái', 'Status'), select('stage', ui.stage ?? '', [
        ['', t('Tất cả', 'All')], ['active', t('Đã dùng độc lập', 'Used independently')],
        ['learned', t('Đang học', 'Learning')], ['mastered', t('Đã thuộc', 'Mastered')],
      ], { onChange: event => { ui.stage = event.target.value; fill() } })),
      field(t('Bài liên quan', 'Lesson tag'), select('tag', ui.tag ?? '', [['', t('Tất cả', 'All')], ...tags], {
        onChange: event => { ui.tag = event.target.value; fill() },
      })),
    ), rows),
    panel(t('Lỗi cần nhớ', 'Corrections'),
      state.mistakes.length ? state.mistakes.map(item => div('phrase-row', div('', h('b', { lang: 'en' }, item.correction),
        h('p', { class: 'muted', lang: 'en' }, item.original + ' → ' + item.correction), h('small', {}, item.explanation)),
      h('span', { class: 'pill' }, item.priority + ' · ' + item.occurrenceCount)))
        : status(t('Chưa có lỗi nào được lưu.', 'No corrections have been saved.'))),
    button(t('Xuất từ vựng CSV', 'Export vocabulary CSV'), () => download('bim-english-vocabulary.csv',
      safeCsv([['phrase', 'meaning_vi', 'example', 'tags', 'stage', 'due_date'], ...state.vocabulary.map(item => [
        item.phrase, item.meaningVi, item.example, item.tags.join(' / '), item.stage === 5 ? 'MASTERED' : 'LEARNING', item.dueDate,
      ])]), 'text/csv')),
  ]
  function fill() {
    const query = normalize(ui.search ?? '')
    const items = state.vocabulary.filter(item =>
      normalize(item.phrase + ' ' + item.meaningVi + ' ' + item.example).includes(query) &&
      (!ui.tag || item.tags.includes(ui.tag)) &&
      (!ui.stage || (ui.stage === 'active' && item.independent) || (ui.stage === 'learned' && item.stage < 5) ||
        (ui.stage === 'mastered' && item.stage === 5))).sort((a, b) => a.phrase.localeCompare(b.phrase))
    rows.replaceChildren(...(items.length ? items.map(item => div('phrase-row',
      div('', h('b', { lang: 'en' }, item.phrase), h('p', {}, item.meaningVi), h('small', { lang: 'en' }, item.example)),
      div('row-meta', h('span', { class: 'pill' }, item.stage === 5 ? t('Đã thuộc', 'Mastered') : t('Đang học', 'Learning')),
        h('small', {}, t('Ôn ', 'Due ') + item.dueDate),
        item.dueDate <= today(state) && button(t('Ôn ngay', 'Review now'), () => {
          ui.reviewId = item.id; ui.revealed = false; ctx.go('review'); render()
        }, 'button compact')),
    )) : [status(t('Không có cụm nào phù hợp.', 'No matching phrases.'))]))
  }
}

export function reviewView(ctx) {
  const { state, t, ui, render, mutate } = ctx
  const due = dueItems(state, today(state))
  const item = due.find(entry => entry.id === ui.reviewId) ?? due[0]
  const revealed = ui.revealed && ui.reviewId === item?.id
  return [
    heading(t('Ôn tập', 'Review'), t('Thử nhắc lại cụm từ trước khi xem câu trả lời.', 'Try recalling the phrase before revealing the answer.')),
    item ? panel(t('Thẻ đến hạn', 'Due flashcard'),
      field(t('Chọn mục ôn', 'Choose a flashcard'), select('reviewItem', item.id, due.map(entry => [
        entry.id, entry.meaningVi ?? entry.original,
      ]), { onChange: event => { ui.reviewId = event.target.value; ui.revealed = false; render() } })),
      div('flashcard', h('span', { class: 'muted' }, t('Đến hạn ', 'Due ') + item.dueDate),
        h('p', { class: 'question' }, item.meaningVi ?? item.original),
        revealed ? div('answer', h('strong', { lang: 'en' }, item.phrase ?? item.correction), h('p', {}, item.example ?? item.explanation))
          : button(t('Hiện đáp án', 'Reveal answer'), () => { ui.reviewId = item.id; ui.revealed = true; render() }, 'button primary')),
      revealed && div('actions',
        button(t('Nhớ độc lập', 'Remembered independently'), () => rate('independent'), 'button primary'),
        button(t('Cần gợi ý', 'Needed a hint'), () => rate('hinted')),
        button(t('Quên', 'Forgot'), () => rate('forgot'))),
      h('p', { class: 'muted' }, t('Kết quả ở đây do bạn tự đánh giá.', 'These results are self-assessed.')),
    ) : panel(t('Bạn đã ôn xong', 'You’re caught up'), status(t('Hiện chưa có thẻ đến hạn.', 'There are no due flashcards.')),
      link(t('Xem từ vựng', 'Browse vocabulary'), '#vocabulary', 'button')),
  ]

  async function rate(outcome) {
    try {
      await mutate(data => recordReview(data, item.itemType, item.id, outcome))
      const scheduled = ctx.latest()[item.itemType].find(entry => entry.id === item.id)
      ui.revealed = false
      ui.reviewId = null
      render()
      ctx.notify(t('Đã ghi kết quả. Ôn tiếp ', 'Review saved. Next due ') + scheduled.dueDate + '.')
    } catch (cause) { ctx.notify(cause.message, true) }
  }
}

export function progressView(ctx) {
  const { state, t, ui, lessons, render } = ctx
  const date = today(state)
  const since = ui.period ? dayAfter(date, -(Number(ui.period) - 1)) : null
  const stats = metrics(state, date, since)
  const complete = new Set(state.lessons.map(item => item.lessonId))
  const ratio = value => value === null ? '—' : Math.round(value * 100) + '%'
  const recent = state.sessions.filter(s => s.status === 'completed' && (!since || s.localDate >= since))
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt))
  const recentAssessment = recent.map(s => state.assessments.find(a => a.id === s.id)).filter(Boolean)
  const active = recentAssessment[0]
  const comparable = active ? recentAssessment.filter(a =>
    a.taskSetId === active.taskSetId && a.comparableLevel === active.comparableLevel && a.source === active.source) : []
  const displayed = [
    [t('Phiên đã học', 'Completed sessions'), stats.completed],
    [t('Bài đã hoàn thành', 'Lessons completed'), stats.lessons + ' / 90'],
    [t('Phút đã học', 'Recorded minutes'), stats.minutes === null ? '—' : stats.minutes.toFixed(1).replace(/\.0$/, '')],
    [t('Chuỗi ngày', 'Day streak'), stats.streak],
    [t('Trả lời độc lập', 'Independent tasks'), ratio(stats.independent)],
    [t('Nhớ khi ôn', 'Recall retention'), ratio(stats.retention)],
  ]
  return [
    heading(t('Tiến độ', 'Progress'), t('Theo dõi các buổi đã lưu và kết quả ôn thực tế.', 'Track confirmed sessions and recorded recall attempts.')),
    field(t('Khoảng thời gian', 'Period'), select('period', ui.period ?? '', [
      ['', t('Toàn thời gian', 'All time')], ['7', t('7 ngày qua', 'Last 7 days')], ['30', t('30 ngày qua', 'Last 30 days')],
    ], { onChange: event => { ui.period = event.target.value; render() } })),
    div('metrics', displayed.map(([label, value]) => div('panel mini-stat', h('span', {}, label), h('strong', {}, value)))),
    !stats.doneToday && status(t('Hôm nay chưa có phiên hoàn thành.', 'No completed session today.')),
    stats.unknownMinutes > 0 && status(t('Phiên thiếu thời lượng: ', 'Sessions without recorded minutes: ') + stats.unknownMinutes),
    panel(t('Từ vựng và lỗi lặp lại', 'Vocabulary and recurring errors'),
      h('p', {}, t('Đã học ', 'Learned ') + state.vocabulary.length + ' · ' +
        t('Dùng độc lập ', 'Used independently ') + stats.active + ' · ' + t('Đã thuộc ', 'Mastered ') + stats.mastered + ' · ' +
        t('Lỗi tái xuất hiện ', 'Error recurrences ') + stats.recurrence)),
    panel(t('Sáu kỹ năng', 'Six skills'),
      active ? [h('p', { class: 'muted' }, active.date + ' · ' + active.comparableLevel + ' · ' +
        (active.source === 'ai' ? t('AI quan sát', 'AI-observed') : t('Tự đánh giá', 'Self-assessed'))),
      skills.map(key => {
        const score = active.scores[key]
        return div('skill', h('span', {}, t(...skillNames[key])),
          score === null ? h('span', { class: 'muted' }, '—') :
            h('meter', { min: 0, max: 4, value: score, 'aria-label': t(...skillNames[key]) }),
          h('strong', {}, score === null ? t('Thiếu dữ liệu', 'No data') : score + ' / 4'),
          active.evidence[key] && h('small', {}, active.evidence[key]))
      }),
      comparable.length > 1 && h('details', {},
        h('summary', {}, t('Lần đo cùng bài, mức và nguồn', 'Comparable attempts')),
        comparable.map(a => h('p', {}, a.date + ' · ' + skills.map(key => key + ' ' + (a.scores[key] ?? '—')).join(' · '))),
      )] : status(t('Chưa có điểm kèm bằng chứng.', 'No scores with evidence yet.'))),
    panel(t('Nhật ký phiên học', 'Session history'),
      recent.length ? recent.map(session => {
        const lesson = lessons.find(item => item.id === session.lessonId)
        return div('phrase-row', div('', link(t(lesson.titleVi, lesson.title), '#learn/' + session.id, 'quiet-link'),
          h('p', { class: 'muted' }, session.localDate + ' · ' + session.report.summary)),
        button(t('Tải báo cáo MD', 'Download report MD'), () => download(session.lessonId + '-report.md',
          '# ' + lesson.title + '\n\nDate: ' + session.localDate + '\n\n    ' +
          JSON.stringify(session.report, null, 2).replaceAll('\n', '\n    ') + '\n'), 'button compact'))
      }) : status(t('Chưa có phiên trong khoảng này.', 'No sessions in this period.'))),
    panel(t('Danh sách 90 bài', '90-day checklist'), h('ol', { class: 'checklist' },
      lessons.map(lesson => h('li', { class: complete.has(lesson.id) ? 'done' : '' },
        h('span', { 'aria-hidden': true }, complete.has(lesson.id) ? '✓' : '○'),
        h('span', { class: 'sr-only' }, complete.has(lesson.id) ? t('Đã hoàn thành', 'Completed') : t('Chưa hoàn thành', 'Not completed')),
        button(lesson.day + ' · ' + t(lesson.titleVi, lesson.title), () => {
          ui.day = lesson.id; ui.topic = ''; ui.level = null; ctx.go('today')
        }, 'text-button'))))),
  ]
}
