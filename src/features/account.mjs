import { h, field, input, heading, panel, form, submit, status } from '../components/dom.mjs'
import { appVersion } from '../domain/state.mjs'
import { request } from '../storage/cloud.mjs'
import { signRequest } from '../storage/signature.mjs'

export function loginView(root, onLogin) {
  const error = status('', true)
  const submitButton = submit('Đăng nhập')
  const password = input('password', '', { type: 'password', required: true, autocomplete: 'current-password' })
  const login = form(async data => {
    if (submitButton.disabled) return
    submitButton.disabled = true
    error.textContent = ''
    try {
      const url = new URL('./api/login', location.href)
      const proof = await signRequest(data.get('password').trim(), 'POST', url, {})
      await request('login', 'POST', {}, proof)
      password.value = ''
      await onLogin()
    } catch (cause) {
      error.textContent = cause.name === 'NotSupportedError' ? 'Hãy dùng phiên bản mới của Chrome, Edge hoặc Safari để đăng nhập.' : cause.message
      password.focus()
    } finally {
      submitButton.disabled = false
    }
  }, field('Mật khẩu học tập', password), submitButton, error)
  root.removeAttribute('aria-busy')
  root.replaceChildren(h('main', { class: 'content sign-in' },
    h('img', { src: './icon-192.png', width: 50, height: 50, alt: '' }),
    heading('BIM English Coach', 'Đăng nhập để học tiếp và lưu tiến trình trên các thiết bị.'),
    panel('Tài khoản cá nhân', login),
    h('small', { class: 'muted' }, 'Coach v' + appVersion + ' · Cloudflare D1')))
}
