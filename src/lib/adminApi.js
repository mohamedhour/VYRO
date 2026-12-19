import { API_BASE } from './apiBase'

/**
 * Every admin request goes through here. Session auth relies on the
 * browser sending the PHP session cookie, hence `credentials: 'include'`
 * on every call — this only works because the backend's CORS config
 * echoes back a specific allowed origin (never '*') with
 * Access-Control-Allow-Credentials: true. See vyro-backend/config/config.php.
 */
async function request(path, options = {}) {
  const controller = options.signal ? null : new AbortController()
  const signal = options.signal || controller.signal
  const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null
  let csrfToken = null
  try {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes((options.method || 'GET').toUpperCase())) {
      const csrfResponse = await fetch(`${API_BASE}/api/auth/csrf.php`, { credentials: 'include', signal })
      const csrfBody = await csrfResponse.json().catch(() => null)
      if (!csrfResponse.ok || !csrfBody?.success || !csrfBody?.data?.csrfToken) {
        throw new ApiError('Could not establish a secure session. Refresh and try again.', csrfResponse.status)
      }
      csrfToken = csrfBody.data.csrfToken
    }
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...options.headers, ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}) },
      signal,
    })
    const body = await response.json().catch(() => null)

    if (!response.ok || !body?.success) {
      throw new ApiError(body?.error ?? 'Something went wrong. Please try again.', response.status, body?.details)
    }

    return body.data
  } catch (error) {
    if (signal.aborted) throw new ApiError('The request timed out. Please try again.', 0)
    if (error instanceof ApiError) throw error
    throw new ApiError('Could not reach the server. Please try again.', 0)
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details ?? null
  }
}

const post = (path, payload) => request(path, { method: 'POST', body: JSON.stringify(payload) })

export const adminApi = {
  // Auth (shared endpoints — admin-ness is checked server-side per request)
  login: (email, password) => post('/api/auth/login.php', { email, password }),
  logout: () => post('/api/auth/logout.php', {}),
  me: () => request('/api/auth/me.php'),

  // Admin profile and account security
  profile: () => request('/api/admin/profile.php'),
  storeWhatsApp: () => request('/api/admin/store-whatsapp.php'),
  saveStoreWhatsApp: (whatsAppNumber) => post('/api/admin/store-whatsapp.php', { whatsAppNumber }),
  updateProfile: (fullName) => post('/api/admin/profile-update.php', { fullName }),
  changeProfilePassword: (currentPassword, newPassword, confirmPassword) => post('/api/admin/profile-password.php', { currentPassword, newPassword, confirmPassword }),
  removeProfileImage: () => request('/api/admin/profile-photo.php', { method: 'DELETE' }),
  administratorAccessList: () => request('/api/admin/access-list.php'),
  grantAdministratorAccess: (email, currentPassword) => post('/api/admin/access-grant.php', { email, currentPassword }),

  // Dashboard
  dashboard: () => request('/api/admin/dashboard.php'),
  revenueHistory: () => request('/api/admin/revenue-history.php'),
  analytics: (from, to) => request(`/api/admin/analytics.php?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  dropCampaign: () => request('/api/admin/drop-campaign.php'),
  saveDropCampaign: (campaign) => post('/api/admin/drop-campaign.php', campaign),

  // Products
  products: () => request('/api/admin/products-list.php'),
  createProduct: (data) => post('/api/admin/products-create.php', data),
  updateProduct: (data) => post('/api/admin/products-update.php', data),
  deleteProduct: (id) => post('/api/admin/products-delete.php', { id }),
  uploadProductImage: (imageDataUrl) => post('/api/admin/products-upload-image.php', { imageDataUrl }),
  discardProductImage: (imageUrl) => post('/api/admin/products-discard-image.php', { imageUrl }),

  // Categories
  categories: () => request('/api/categories/list.php'),
  createCategory: (name) => post('/api/admin/categories-create.php', { name }),
  updateCategory: (id, name) => post('/api/admin/categories-update.php', { id, name }),
  deleteCategory: (id) => post('/api/admin/categories-delete.php', { id }),

  // Orders
  orders: (archived = false) => request(`/api/admin/orders-list.php${archived === 'all' ? '?archived=all' : archived ? '?archived=1' : ''}`),
  orderDetail: (id) => request(`/api/admin/order-detail.php?id=${encodeURIComponent(id)}`),
  updateOrderStatus: (id, status) => post('/api/admin/orders-update-status.php', { id, status }),
  archiveOrder: (id) => post('/api/admin/orders-archive.php', { id }),
  restoreOrder: (id) => post('/api/admin/orders-restore.php', { id }),

  // Customers & inventory
  customers: () => request('/api/admin/customers-list.php'),
  promoCodes: () => request('/api/admin/promo-codes.php'),
  createPromoCode: (data) => post('/api/admin/promo-codes-create.php', data),
  updatePromoCode: (data) => post('/api/admin/promo-codes-update.php', data),
  setPromoCodeStatus: (id, isActive) => post('/api/admin/promo-codes-status.php', { id, isActive }),
  deletePromoCode: (id) => post('/api/admin/promo-codes-delete.php', { id }),
  inventory: () => request('/api/admin/inventory-list.php'),
  inventoryMovements: () => request('/api/admin/inventory-movements.php'),
  adjustInventory: (data) => post('/api/admin/inventory-adjust.php', data),

  // VYRO Fit statistics
  tryOnStats: () => request('/api/admin/tryon-stats.php'),
}

/**
 * Fire-and-forget: called from the live VYRO Fit flow (not the admin
 * panel) every time a preview is actually generated. Never throws and
 * never blocks the UI — if the backend is unreachable, VYRO Fit still
 * works exactly as before, it just doesn't get counted.
 */
export async function logTryOnEvent(productIds) {
  try {
    const csrfResponse = await fetch(`${API_BASE}/api/auth/csrf.php`, { credentials: 'include' })
    const csrfBody = await csrfResponse.json()
    if (!csrfResponse.ok || !csrfBody?.success) return
    await fetch(`${API_BASE}/api/tryon-events/log.php`, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfBody.data.csrfToken },
      body: JSON.stringify({ productIds }),
    })
  } catch { /* best effort: analytics must not block VYRO Fit */ }
}
