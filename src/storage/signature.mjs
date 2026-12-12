import { canonical } from './database.mjs'

const encoder = new TextEncoder()
const base64 = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer)))

// RFC 8410 PKCS#8 wrapper for a 32-byte Ed25519 seed. The login code is
// generated with at least 128 random bits, never a human-chosen password.
async function signingKey(secret, exportable) {
  const seed = await crypto.subtle.digest('SHA-256', encoder.encode('BIM English Coach v1 key\n' + secret))
  const prefix = [48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32]
  const encoded = new Uint8Array([...prefix, ...new Uint8Array(seed)])
  return crypto.subtle.importKey('pkcs8', encoded, 'Ed25519', exportable, ['sign'])
}

export async function publicKey(secret) {
  const jwk = await crypto.subtle.exportKey('jwk', await signingKey(secret, true))
  return jwk.x.replaceAll('-', '+').replaceAll('_', '/') + '='
}

export function messageBytes(method, url, body, time, nonce) {
  const target = new URL(url)
  return encoder.encode(canonical(['bim-coach-v1', method, target.origin + target.pathname, body, time, nonce]))
}

export async function signRequest(secret, method, url, body = null) {
  const time = String(Math.floor(Date.now() / 1000))
  const nonce = crypto.randomUUID()
  const key = await signingKey(secret, false)
  const signature = await crypto.subtle.sign('Ed25519', key, messageBytes(method, url, body, time, nonce))
  return { 'X-Coach-Time': time, 'X-Coach-Nonce': nonce, 'X-Coach-Signature': base64(signature) }
}
