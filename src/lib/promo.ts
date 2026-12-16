export type PromoCartLine = { productId: string; quantity: number }
export type PromoValidation = {
  valid: true;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  subtotalMad: number;
  discountMad: number;
  remaining: number | null;
}

const PROMO_CUSTOMER_ID_KEY = 'vyro_promo_customer_id'

// Used only to associate pre-migration HOUR reservations with the same browser.
// New guest usage limits are keyed by a signed, HttpOnly server cookie.
export function getPromoCustomerId(): string {
  try {
    const existing = localStorage.getItem(PROMO_CUSTOMER_ID_KEY)
    if (existing) return existing
    const id = globalThis.crypto?.randomUUID?.() ?? `vyro-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(PROMO_CUSTOMER_ID_KEY, id)
    return id
  } catch {
    return `vyro-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`
  }
}

export async function validatePromoCode(code: string, items: PromoCartLine[], token?: string, promoCustomerId?: string): Promise<PromoValidation> {
  const response = await fetch('/api/promotions/validate', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ code: code.trim().toUpperCase(), items, ...(promoCustomerId ? { promoCustomerId } : {}) }),
  })
  const body = await response.json().catch(() => ({})) as Partial<PromoValidation> & { error?: string }
  if (!response.ok || !body.valid) throw new Error(body.error || 'Promo validation is temporarily unavailable.')
  return body as PromoValidation
}
