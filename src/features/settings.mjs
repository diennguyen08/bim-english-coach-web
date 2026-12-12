import { h, div, button, field, input, select, heading, panel, status, form, submit, download, readFile } from '../components/dom.mjs'
import { parseJson } from '../domain/contracts.mjs'
import { backup, checkBackup, mergeBackup, profileDefaults, updateProfile } from '../domain/state.mjs'
import { canonical, emptyState } from '../storage/database.mjs'
import { CloudError } from '../storage/cloud.mjs'

const maxBackup = 12 * 1024 * 1024
const displayLanguage = language => [['vi', 'Tiếng Việt'], ['en', 'English']].find(([key]) => key === language)?.[1]

export function settingsView(ctx, onboarding = false) {
  const { state, t, ui, render, mutate, notify } = ctx
  const profile = state.profiles[0] ?? { ...profileDefaults, ...(ui.onboarding ?? {}) }
  const settings = state.settings[0]
  const language = settings?.language ?? ui.language ?? 'vi'
  const routeData = () => {
    if (onboarding) {
      ui.onboardingStep = 0
      ui.onboarding = null
    }
    ctx.go('today')
  }
  const save = async (fields, locale, maintenanceDays) => {
    try {
      await mutate(data => updateProfile(data, fields, locale, maintenanceDays))
      if (onboarding) routeData()
      notify(t('Đã lưu hồ sơ.', 'Profile saved.'))
    } catch (error) {
      notify(error instanceof CloudError ? error.message : t('Kiểm tra múi giờ và các thông tin hồ sơ.', 'Check your time zone and profile details.'), true)
    }
  }
  if (onboarding) {
    const step = ui.onboardingStep ?? 0
    const questions = [
      [t('Bạn tự đánh giá ở mức nào?', 'What is your current level?'),
        field(t('Mức tự đánh giá', 'Self-assessed level'), select('selfAssessedLevel', profile.selfAssessedLevel, ['A1', 'A2', 'B1'])),
        'selfAssessedLevel'],
      [t('Bạn làm về bộ môn nào?', 'Which discipline do you work in?'),
        field(t('Bộ môn (tùy chọn)', 'Discipline (optional)'), input('discipline', profile.discipline, { maxlength: 80 })),
        'discipline'],
      [t('Bạn thường dùng công cụ gì?', 'Which tools do you use?'),
        field(t('Công cụ (tùy chọn)', 'Tools (optional)'), input('tools', profile.tools, { maxlength: 150 })),
        'tools'],
      [t('Bạn đảm nhận vai trò nào?', 'What is your role on the team?'),
        field(t('Vai trò (tùy chọn)', 'Role (optional)'), input('role', profile.role, { maxlength: 100 })),
        'role'],
      [t('Bạn muốn học bao lâu mỗi ngày?', 'How long do you want to practice each day?'),
        field(t('Phút mỗi ngày', 'Minutes per day'), input('dailyMinutes', profile.dailyMinutes, { type: 'number', min: 5, max: 60, required: true })),
        'dailyMinutes'],
    ]
    const [title, question, key] = questions[step]
    const next = async value => {
      ui.onboarding = { ...(ui.onboarding ?? {}), [key]: value }
      if (step < questions.length - 1) { ui.onboardingStep = step + 1; render(); return }
      await save(ui.onboarding, language, 30)
    }
    return [
      div('onboarding-head', heading(t('Bắt đầu luyện tiếng Anh', 'Start practicing English'),
        ctx.cloud ? t('Đã có tiến trình trên GitHub Pages? Nhập bản sao lưu JSON ở dưới hoặc tạo hồ sơ mới.',
          'Already studying on GitHub Pages? Import your JSON backup below or create a new profile.') :
          t('Tạo hồ sơ học trên thiết bị này. Bạn có thể sửa sau trong Cài đặt.', 'Create a learning profile on this device. You can edit it in Settings.')),
        button(displayLanguage(language === 'vi' ? 'en' : 'vi'), () => { ui.language = language === 'vi' ? 'en' : 'vi'; render() }, 'button compact')),
      panel(title, form(data => next(key === 'dailyMinutes' ? Number(data.get(key)) : String(data.get(key)).trim()),
        question,
        div('actions', submit(step === questions.length - 1 ? t('Tạo hồ sơ', 'Create profile') : t('Tiếp tục', 'Continue')),
          [1, 2, 3].includes(step) && button(t('Bỏ qua', 'Skip'), () => next(profile[key])),
          step > 0 && button(t('Quay lại', 'Back'), () => { ui.onboardingStep--; render() }, 'button compact'),
        )),
        h('progress', { max: questions.length, value: step + 1, 'aria-label': t('Tiến độ tạo hồ sơ', 'Profile setup progress') })),
      backupPanel(ctx, routeData),
      ctx.cloud && button(t('Đăng xuất', 'Sign out'), ctx.logout),
    ]
  }
  return [
    heading(t('Cài đặt và dữ liệu', 'Settings and data'), t('Quản lý hồ sơ, ngôn ngữ và bản sao lưu.', 'Manage your profile, language and backups.')),
    ctx.cloud && panel(t('Tài khoản cá nhân', 'Personal account'),
      h('p', {}, t('Bài học và báo cáo được lưu trên Cloudflare D1. Mở lại trang để tải thay đổi từ máy khác.',
        'Your progress and reports are stored in Cloudflare D1. Refresh to load changes from another device.')),
      button(t('Đăng xuất', 'Sign out'), ctx.logout)),
    panel(t('Hồ sơ học', 'Learning profile'),
      form(data => save({
        selfAssessedLevel: data.get('selfAssessedLevel'), discipline: data.get('discipline').trim(), tools: data.get('tools').trim(), role: data.get('role').trim(),
        profession: data.get('profession').trim(), dailyMinutes: Number(data.get('dailyMinutes')),
        goals: data.get('goals').trim(), timezone: data.get('timezone').trim(),
      }, data.get('language'), Number(data.get('maintenanceDays'))),
      div('field-grid',
        field(t('Ngôn ngữ giao diện', 'Interface language'), select('language', language, [['vi', 'Tiếng Việt'], ['en', 'English']])),
        field(t('Mức tự đánh giá', 'Self-assessed level'), select('selfAssessedLevel', profile.selfAssessedLevel, ['A1', 'A2', 'B1'])),
        field(t('Nghề nghiệp', 'Profession'), input('profession', profile.profession, { required: true, maxlength: 120 })),
        field(t('Bộ môn', 'Discipline'), input('discipline', profile.discipline, { maxlength: 80 })),
        field(t('Công cụ', 'Tools'), input('tools', profile.tools, { maxlength: 150 })),
        field(t('Vai trò', 'Role'), input('role', profile.role ?? '', { maxlength: 100 })),
        field(t('Phút mỗi ngày', 'Minutes per day'), input('dailyMinutes', profile.dailyMinutes, { type: 'number', min: 5, max: 60, required: true })),
        field(t('Múi giờ IANA', 'IANA time zone'), input('timezone', profile.timezone, { required: true, maxlength: 80 }), 'Asia/Ho_Chi_Minh'),
        field(t('Chu kỳ ôn sau khi thuộc (ngày)', 'Mastered review interval (days)'),
          input('maintenanceDays', settings.reviewSettings.maintenanceDays, { type: 'number', min: 7, max: 120, required: true })),
      ),
      field(t('Mục tiêu', 'Goals'), input('goals', profile.goals, { maxlength: 300 })),
      submit(t('Lưu cài đặt', 'Save settings')))),
    panel(t('ChatGPT và cài ứng dụng', 'ChatGPT and installation'),
      h('p', {}, t('Sao chép prompt sang ChatGPT Voice và dán báo cáo vào đây sau buổi học.',
        'Copy the prompt to ChatGPT Voice and paste your report here after practice.')),
      status(t('ChatGPT text trực tiếp: chưa xác minh.', 'Direct ChatGPT text: unverified.')),
      div('actions', ctx.installAvailable && button(t('Cài ứng dụng', 'Install app'), ctx.installApp),
        !ctx.cloud && navigator.storage?.persist && button(t('Yêu cầu lưu trữ lâu dài', 'Request persistent storage'), async () => {
          try {
            const granted = await navigator.storage.persist()
            notify(granted ? t('Trình duyệt đã cấp quyền.', 'Persistent storage granted.') : t('Trình duyệt chưa cấp quyền.', 'The browser did not grant persistent storage.'))
          } catch (error) { notify(error.message, true) }
        }))),
    backupPanel(ctx),
    !ctx.cloud && panel(t('Xóa dữ liệu học', 'Delete learning data'),
      h('p', { class: 'muted' }, t('Nếu cần giữ một bản sao, hãy xuất backup trước.', 'Export a backup first if you want to keep a copy.')),
      button(t('Xóa dữ liệu trên thiết bị', 'Delete local data'), async () => {
        const word = 'DELETE'
        if (!confirm(t('Xóa hồ sơ và toàn bộ phiên học trên trình duyệt này?', 'Delete this browser’s profile and sessions?'))) return
        if (prompt(t('Nhập DELETE để xác nhận.', 'Enter DELETE to confirm.')) !== word) return
        try {
          await mutate(data => Object.assign(data, emptyState()))
          ui.backup = null
          routeData()
          notify(t('Đã xóa dữ liệu học.', 'Learning data deleted.'))
        } catch (error) { notify(error.message, true) }
      }, 'button danger')),
  ]
}

function backupPanel(ctx, afterRestore) {
  const { t, state, ui, render, mutate, notify } = ctx
  const downloadBackup = (data, prefix = 'bim-english-backup') => {
    const payload = backup(data)
    download(prefix + '-' + payload.exportedAt.slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json')
  }
  const plan = ui.backup ? mergeBackup(state, ui.backup) : null
  async function restore(replace) {
    const payload = ui.backup
    if (!payload) return
    const snapshot = ctx.latest()
    if (replace && !confirm(ctx.cloud ? t('Thay toàn bộ dữ liệu trên tài khoản Cloudflare bằng bản sao lưu này?',
      'Replace all cloud data with this backup?') : t('Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu này?', 'Replace all current records with this backup?'))) return
    if (replace && snapshot.profiles.length) downloadBackup(snapshot, 'before-replace-backup')
    try {
      const restored = await mutate(data => {
        if (replace) {
          if (canonical(data) !== canonical(snapshot)) throw new Error('Local data changed. Reload the preview before replacing it.')
          Object.assign(data, structuredClone(payload.stores))
          return Object.values(payload.stores).reduce((sum, group) => sum + group.length, 0)
        }
        const result = mergeBackup(data, payload)
        if (result.conflicts.length) throw new Error('Backup conflict: ' + result.conflicts.join(', '))
        checkBackup({ ...payload, stores: result.merged })
        Object.assign(data, result.merged)
        return result.additions
      })
      ui.backup = null
      ui.backupError = ''
      if (afterRestore) afterRestore()
      else render()
      notify(t('Đã nhập dữ liệu. Số bản ghi: ', 'Import complete. Records: ') + restored)
    } catch (error) { notify(error.message, true) }
  }
  return panel(t('Sao lưu và chuyển thiết bị', 'Backup and transfer'),
    h('p', { class: 'muted' }, t('Tệp JSON chưa mã hóa. Hãy lưu ở nơi cá nhân được bảo vệ.', 'The JSON backup is unencrypted. Keep it in a protected personal location.')),
    state.profiles[0] && button(t('Xuất backup JSON', 'Export JSON backup'), () => downloadBackup(state), 'button primary'),
    field(t('Chọn backup để xem trước', 'Select a backup for preview'), input('backup-file', '', {
      type: 'file', accept: '.json,application/json', onChange: async event => {
        try {
          const text = await readFile(event, maxBackup)
          if (text === null) return
          ui.backup = checkBackup(parseJson(text, maxBackup))
          ui.backupError = ''
        } catch (cause) { ui.backup = null; ui.backupError = cause.message }
        render()
      },
    })),
    ui.backupError && status(ui.backupError, true),
    plan && div('report-preview',
      h('h3', {}, t('Xem trước backup', 'Backup preview')),
      h('p', {}, ui.backup.exportedAt + ' · ' + ui.backup.stores.sessions.length + ' ' + t('phiên', 'sessions') +
        ' · ' + ui.backup.stores.vocabulary.length + ' ' + t('cụm từ', 'phrases')),
      plan.conflicts.length > 0 && [
        status(t('Có xung đột khi gộp.', 'Conflicts prevent merging.'), true),
        h('ul', {}, plan.conflicts.slice(0, 12).map(conflict => h('li', {}, conflict))),
      ],
      div('actions',
        button(t('Xác nhận gộp', 'Confirm merge'), () => restore(false), 'button primary', { disabled: plan.conflicts.length > 0 }),
        state.profiles[0] && button(t('Thay toàn bộ dữ liệu', 'Replace all data'), () => restore(true), 'button danger')),
    ),
  )
}
