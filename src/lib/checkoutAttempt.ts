type StoredAttempt = { key: string; fingerprint: string }

const ATTEMPT_STORAGE_KEY = 'vyro-checkout-idempotency-v1'
const GUEST_SESSION_STORAGE_KEY = 'vyro-guest-checkout-session-v1'
let memoryAttempt: StoredAttempt | null = null
let memoryGuestSessionId: string | null = null

function randomOpaqueId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function fingerprint(payload: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function readAttempt(): StoredAttempt | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(ATTEMPT_STORAGE_KEY) || 'null') as StoredAttempt | null
    if (parsed && typeof parsed.key === 'string' && typeof parsed.fingerprint === 'string') return parsed
  } catch { /* Use the in-memory fallback when browser storage is unavailable. */ }
  return memoryAttempt
}

function writeAttempt(attempt: StoredAttempt) {
  memoryAttempt = attempt
  try { sessionStorage.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify(attempt)) } catch { /* Keep the key in memory for this page session. */ }
}

function getGuestSessionId() {
  try {
    const existing = sessionStorage.getItem(GUEST_SESSION_STORAGE_KEY)
    if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) return existing
    const created = randomOpaqueId()
    sessionStorage.setItem(GUEST_SESSION_STORAGE_KEY, created)
    return created
  } catch {
    memoryGuestSessionId ||= randomOpaqueId()
    return memoryGuestSessionId
  }
}

export async function getCheckoutAttempt(payload: unknown) {
  const payloadFingerprint = await fingerprint(payload)
  let attempt = readAttempt()
  if (!attempt || attempt.fingerprint !== payloadFingerprint) {
    attempt = { key: randomOpaqueId(), fingerprint: payloadFingerprint }
    writeAttempt(attempt)
  }
  return { idempotencyKey: attempt.key, guestSessionId: getGuestSessionId() }
}

export function clearCheckoutAttempt() {
  memoryAttempt = null
  try { sessionStorage.removeItem(ATTEMPT_STORAGE_KEY) } catch { /* The key is already absent from memory. */ }
}
