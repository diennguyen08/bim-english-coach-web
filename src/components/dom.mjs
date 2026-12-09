export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue
    if (name.startsWith('on')) node.addEventListener(name.slice(2).toLowerCase(), value)
    else if (name === 'checked' || name === 'disabled' || name === 'selected' || name === 'value') node[name] = value
    else node.setAttribute(name, value === true ? '' : String(value))
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false) node.append(child)
  }
  return node
}

export const div = (className, ...children) => h('div', { class: className }, children)
export const button = (text, click, className = 'button', extra = {}) => h('button', { type: 'button', class: className, onClick: click, ...extra }, text)
export const link = (text, href, className = '') => h('a', { href, class: className }, text)
export const field = (label, input, detail) => h('label', { class: 'field' }, h('span', {}, label), input, detail && h('small', {}, detail))
export const input = (name, value, options = {}) => h('input', { name, value, ...options })
export const select = (name, value, options, attrs = {}) => h('select', { name, ...attrs },
  options.map(entry => {
    const [key, title] = Array.isArray(entry) ? entry : [entry, entry]
    return h('option', { value: key, selected: key === value }, title)
  }),
)
export const heading = (title, description) => div('page-heading', h('h1', { tabindex: '-1' }, title), description && h('p', {}, description))
export const panel = (title, ...children) => h('section', { class: 'panel' }, title && h('h2', {}, title), children)
export const status = (text, error = false) => h('p', { class: error ? 'error' : 'muted', role: error ? 'alert' : 'status' }, text)
export const form = (onSubmit, ...children) => h('form', {
  onSubmit: event => { event.preventDefault(); onSubmit(new FormData(event.currentTarget), event.currentTarget) },
}, children)
export const submit = label => h('button', { type: 'submit', class: 'button primary' }, label)

export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  const anchor = h('a', { href: url, download: name })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function readFile(event, maxBytes) {
  const file = event.target.files[0]
  if (!file) return null
  if (file.size > maxBytes) throw new Error('File exceeds ' + maxBytes + ' bytes')
  return file.text()
}

export const skillNames = {
  L: ['Nghe hiểu', 'Listening'], F: ['Lưu loát', 'Fluency'], G: ['Ngữ pháp', 'Grammar'],
  V: ['Từ vựng', 'Vocabulary'], P: ['Phát âm', 'Intelligibility'], B: ['Giao tiếp BIM', 'BIM communication'],
}
