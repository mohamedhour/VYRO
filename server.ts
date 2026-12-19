import 'dotenv/config'
import express, { type Request, type Response } from 'express'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { GoogleGenAI } from '@google/genai'
import legacyApi from './backend/server.js'
import promoRules from './backend/promoRules.cjs'
import { resolveOrderIdByNumber } from './backend/order-id'
import checkoutIdempotency from './backend/checkout-idempotency.js'
import stylistFallback from './backend/stylist-fallback.cjs'
const { makeCheckoutIdempotencyClaim, runIdempotentCheckout, CheckoutIdempotencyError } = checkoutIdempotency
const { buildStylistFallbackReply, isCatalogLookupQuestion } = stylistFallback

const app = express()
if (process.env.CLOUDFLARE_WORKER === 'true') app.set('trust proxy', 1)
const port = Number(process.env.PORT || process.env.CHAT_PORT || 3001)
const productsApiBase = (process.env.DATABASE_API_URL || (process.env.NODE_ENV === 'production' ? `http://127.0.0.1:${port}` : process.env.VITE_API_BASE_URL || 'http://localhost:8000')).replace(/\/+$/, '')
const modelName = 'gemini-3.8-flash'
const tryOnModelName = 'gemini-3.1-flash-image'
const maxMessageLength = 2000
const customerStoreFile = path.resolve(process.cwd(), 'data', 'customer-accounts.json')
let customerStoreQueue: Promise<unknown> = Promise.resolve()

// Workers do not have durable local disk. Use the shared MySQL-compatible
// database for this small storefront account/promotion state in that runtime.
function cloudStatePool() {
  const pool = (globalThis as typeof globalThis & { __VYRO_DB_POOL?: any }).__VYRO_DB_POOL
  if (!pool) throw new Error('Durable customer state database is unavailable.')
  return pool
}

type CustomerAccount = {
  id: string
  fullName: string
  email: string
  passwordSalt: string
  passwordHash: string
}
type CustomerStore = {
  accounts: Record<string, CustomerAccount>
  sessions: Record<string, { email: string; expiresAt: number }>
  orders: Record<string, { email: string; orderNumber: string; createdAt: number; subtotalMad: number; discountMad: number; totalMad: number }>
}
type CustomerProfile = { fullName: string; email: string }
class CheckoutError extends Error {}

async function withCloudState<T, R>(key: string, initial: T, operation: (state: T, connection: any) => Promise<R> | R, save: boolean): Promise<R> {
  const connection = await cloudStatePool().getConnection()
  try {
    await connection.beginTransaction()
    await connection.execute('INSERT IGNORE INTO app_state (state_key, state_value) VALUES (?, ?)', [key, JSON.stringify(initial)])
    const [rows] = await connection.execute('SELECT state_value FROM app_state WHERE state_key=? FOR UPDATE', [key]) as any
    const raw = rows[0]?.state_value
    const state = (typeof raw === 'string' ? JSON.parse(raw) : raw) as T
    const result = await operation(state, connection)
    if (save) await connection.execute('UPDATE app_state SET state_value=? WHERE state_key=?', [JSON.stringify(state), key])
    await connection.commit()
    return result
  } catch (error) {
    try {
      await connection.rollback()
    } catch (rollbackError) {
      console.error('Could not roll back VYRO database transaction:', rollbackError)
    }
    throw error
  } finally {
    connection.release()
  }
}

function derivePassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, key) => error ? reject(error) : resolve(key as Buffer))
  })
}

function tokenDigest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

const promoGuestCookieName = 'vyro_promo_session'
function promoCookieId(request: Request, response: Response) {
  const configuredSecret = process.env.VYRO_SESSION_SECRET || ''
  if (configuredSecret.length < 32) throw new Error('Promo guest session signing is unavailable.')
  const cookie = (request.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith(`${promoGuestCookieName}=`))?.slice(promoGuestCookieName.length + 1)
  const [existingId, existingSignature] = cookie?.split('.') || []
  if (existingId && /^[a-f0-9]{64}$/.test(existingId) && existingSignature && /^[a-f0-9]{64}$/.test(existingSignature)) {
    const expected = createHmac('sha256', configuredSecret).update(existingId).digest()
    const actual = Buffer.from(existingSignature, 'hex')
    if (actual.length === expected.length && timingSafeEqual(actual, expected)) return existingId
  }
  const id = randomBytes(32).toString('hex')
  const signature = createHmac('sha256', configuredSecret).update(id).digest('hex')
  response.cookie(promoGuestCookieName, `${id}.${signature}`, { httpOnly: true, sameSite: 'lax', secure: process.env.CLOUDFLARE_WORKER === 'true' || /^(1|true|yes)$/i.test(process.env.VYRO_IS_HTTPS || ''), path: '/', maxAge: 365 * 86400000 })
  return id
}

async function legacyHourClaimIds(connection: any): Promise<string[]> {
  const [rows] = await connection.execute('SELECT state_value FROM app_state WHERE state_key=?', ['hour-promo-claims']) as any
  if (!rows[0]?.state_value) return []
  try {
    const saved = typeof rows[0].state_value === 'string' ? JSON.parse(rows[0].state_value) : rows[0].state_value
    return Array.isArray(saved.customerIds) ? saved.customerIds.filter((value: unknown): value is string => typeof value === 'string') : []
  } catch { return [] }
}

async function promoCustomerKey(request: Request, response: Response, account: CustomerAccount | null, connection: any, code: string, claims: string[]) {
  if (account) return { key: promoRules.makeCustomerKey(`account:${account.email.toLowerCase()}`), legacyClaims: claims }
  const submittedLegacyId = typeof (request.body as any)?.promoCustomerId === 'string' ? String((request.body as any).promoCustomerId) : ''
  if (code === 'HOUR' && /^[A-Za-z0-9_-]{16,80}$/.test(submittedLegacyId) && claims.includes(submittedLegacyId)) {
    return { key: promoRules.makeCustomerKey(`legacy-hour:${submittedLegacyId}`), legacyClaims: claims }
  }
  return { key: promoRules.makeCustomerKey(`guest:${promoCookieId(request, response)}`), legacyClaims: claims }
}

async function getPromoForUse(connection: any, request: Request, response: Response, account: CustomerAccount | null, code: string, subtotal: number, lock = false) {
  const [promoRows] = await connection.execute(`SELECT id,code,discount_type,discount_value,max_total_uses,max_uses_per_customer,min_order_amount,starts_at,expires_at,is_active,deleted_at FROM promo_codes WHERE code=? AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`, [code]) as any
  const promo = promoRows[0]
  if (!promo) throw new CheckoutError('This promo code is not valid.')
  const claims = code === 'HOUR' ? await legacyHourClaimIds(connection) : []
  const { key, legacyClaims } = await promoCustomerKey(request, response, account, connection, code, claims)
  const [countRows] = await connection.execute('SELECT COUNT(*) total_uses FROM promo_code_redemptions WHERE promo_code_id=?', [promo.id]) as any
  const [customerRows] = await connection.execute('SELECT COUNT(*) customer_uses FROM promo_code_redemptions WHERE promo_code_id=? AND customer_key=?', [promo.id, key]) as any
  let totalUses = Number(countRows[0]?.total_uses || 0)
  if (code === 'HOUR' && legacyClaims.length) {
    const [redemptions] = await connection.execute('SELECT customer_key FROM promo_code_redemptions WHERE promo_code_id=?', [promo.id]) as any
    const legacyKeys = new Set(legacyClaims.map((id: string) => promoRules.makeCustomerKey(`legacy-hour:${id}`)))
    totalUses = legacyClaims.length + redemptions.filter((row: any) => !legacyKeys.has(row.customer_key)).length
  }
  const validation = promoRules.validateEligibility(promo, { subtotal, totalUses, customerUses: Number(customerRows[0]?.customer_uses || 0) })
  if (validation) throw new CheckoutError(validation)
  return { promo, customerKey: key, totalUses, customerUses: Number(customerRows[0]?.customer_uses || 0), discountMad: promoRules.calculateDiscount(promo.discount_type, promo.discount_value, subtotal) }
}

async function loadCustomerStore(): Promise<CustomerStore> {
  try {
    const stored = JSON.parse(await readFile(customerStoreFile, 'utf8')) as Partial<CustomerStore>
    return {
      accounts: stored.accounts && typeof stored.accounts === 'object' ? stored.accounts : {},
      sessions: stored.sessions && typeof stored.sessions === 'object' ? stored.sessions : {},
      orders: stored.orders && typeof stored.orders === 'object' ? stored.orders : {},
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return { accounts: {}, sessions: {}, orders: {} }
  }
}

function withCustomerStore<T>(operation: (store: CustomerStore, connection?: any) => Promise<T> | T, save = false): Promise<T> {
  if (process.env.CLOUDFLARE_WORKER === 'true') {
    return withCloudState('customer-store', { accounts: {}, sessions: {}, orders: {} } satisfies CustomerStore, operation, save)
  }
  const queued = customerStoreQueue.then(async () => {
    const store = await loadCustomerStore()
    const result = await operation(store)
    if (save) {
      await mkdir(path.dirname(customerStoreFile), { recursive: true })
      const tempFile = `${customerStoreFile}.tmp`
      await writeFile(tempFile, JSON.stringify(store, null, 2), 'utf8')
      await rename(tempFile, customerStoreFile)
    }
    return result
  })
  customerStoreQueue = queued.then(() => undefined, () => undefined)
  return queued
}

function customerProfile(account: CustomerAccount): CustomerProfile {
  return { fullName: account.fullName, email: account.email }
}

function authenticatedAccount(request: Request, store: CustomerStore) {
  const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return null
  const session = store.sessions[tokenDigest(token)]
  if (!session || session.expiresAt <= Date.now()) return null
  return store.accounts[session.email] ?? null
}

app.use(express.json({ limit: '18mb' }))

const baseInstructions = `You are the VYRO Fashion Stylist, the official shopping assistant for VYRO Kids Fashion in Morocco.
Reply in the customer's language (English, French, Modern Standard Arabic, or Moroccan Darija). Help parents choose children's clothing, coordinate outfits, and find suitable sizes using each product's available sizes.
Use the supplied catalog data for product names, colors, sizes, prices, and stock. Never invent a product, price, or stock status. If information is missing, say so clearly and suggest contacting the store team.
For sizing advice, ask for the child's age and height when useful. Make clear that recommendations are approximate when an exact size chart is unavailable.
Cash on delivery is available throughout Morocco. Do not promise delivery times or return policies unless they appear in the store data.
Keep replies concise, friendly, and ask only one clarifying question at a time.`

let ai: GoogleGenAI | null = null
let lastGeminiError: { status: number | null; message: string } | null = null
let lastTryOnError: { status: number | null; message: string } | null = null

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey || apiKey === 'your_gemini_api_key') return null
  ai ??= new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 20000,
      retryOptions: { attempts: 1 },
    },
  })
  return ai
}

function toText(value: unknown, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

async function loadCatalogContext() {
  let rows: unknown[]
  if (process.env.CLOUDFLARE_WORKER === 'true') {
    const [databaseRows] = await cloudStatePool().execute(
      'SELECT p.name,p.description,p.price_value,p.sizes,p.colors,p.stock,c.name AS category_name FROM products p JOIN categories c ON c.id=p.category_id ORDER BY p.is_new DESC,p.rating DESC LIMIT 100',
    ) as [Record<string, unknown>[], unknown]
    rows = databaseRows
  } else {
    const response = await fetch(`${productsApiBase}/api/products/list.php`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error(`Products API returned ${response.status}`)
    const body = await response.json() as { products?: unknown[]; data?: { products?: unknown[] } }
    rows = Array.isArray(body.products) ? body.products : body.data?.products ?? []
  }
  if (!Array.isArray(rows)) throw new Error('Products API response was invalid')

  return rows.slice(0, 40).map((value) => {
    const product = value as Record<string, unknown>
    const price = product.priceValue ?? product.price_value ?? product.price
    const stock = Number(product.stock)
    const parseArray = (input: unknown) => {
      if (Array.isArray(input)) return input
      if (typeof input !== 'string') return []
      try { const parsed = JSON.parse(input); return Array.isArray(parsed) ? parsed : [] } catch { return input.split(',').map((item) => item.trim()).filter(Boolean) }
    }
    return {
      name: toText(product.name, 'Unnamed product'),
      category: toText(product.category_name) || toText(product.category, 'Other'),
      price: typeof price === 'number' ? `MAD ${price}` : toText(price, 'Price not listed'),
      priceValue: Number(typeof price === 'string' ? price.replace(/[^\d.]/g, '') : price) || 0,
      sizes: parseArray(product.sizes),
      colors: parseArray(product.colors),
      stock: Number.isFinite(stock) ? stock : 0,
      availability: Number.isFinite(stock) ? (stock > 0 ? `In stock (${stock})` : 'Out of stock') : 'Not listed',
      description: toText(product.description).slice(0, 160),
    }
  })
}

function normalizeHistory(value: unknown) {
  if (!Array.isArray(value)) return []

  const normalized: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as { role?: unknown; parts?: unknown[]; text?: unknown }
    const role = record.role === 'assistant' ? 'model' : record.role
    if (role !== 'user' && role !== 'model') continue
    const firstPart = Array.isArray(record.parts) ? record.parts[0] as { text?: unknown } : null
    const text = toText(firstPart?.text ?? record.text)
    if (!text) continue

    const previous = normalized[normalized.length - 1]
    if (previous?.role === role) previous.parts[0].text += `\n${text}`
    else normalized.push({ role, parts: [{ text }] })
  }

  const recent = normalized.slice(-8)
  if (recent[0]?.role === 'model') recent.shift()
  if (recent[recent.length - 1]?.role === 'user') recent.pop()
  return recent
}

function statusFromError(error: unknown) {
  return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
    ? error.status
    : null
}

function createChat(client: GoogleGenAI, model: string, history: ReturnType<typeof normalizeHistory>, systemInstruction: string) {
  return client.chats.create({
    model,
    history,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: 'low' },
      maxOutputTokens: 320,
    },
  })
}

app.get('/health', (_request, response) => {
  response.json({ success: true, model: modelName, tryOnModel: tryOnModelName, apiKeyConfigured: Boolean(getAI()), lastGeminiError, lastTryOnError })
})

app.post('/api/auth/register', async (request: Request, response: Response) => {
  const fullName = toText(request.body?.fullName)
  const email = toText(request.body?.email).toLowerCase()
  const password = typeof request.body?.password === 'string' ? request.body.password : ''
  if (fullName.length < 2 || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 200) {
    response.status(400).json({ error: 'Enter a valid name and email, and use a password with at least 8 characters.' })
    return
  }

  try {
    const result = await withCustomerStore(async (store) => {
      if (store.accounts[email]) return { conflict: true as const }
      const salt = randomBytes(16).toString('hex')
      const passwordHash = (await derivePassword(password, salt)).toString('hex')
      const account: CustomerAccount = {
        id: randomBytes(16).toString('hex'),
        fullName: fullName.trim(),
        email,
        passwordSalt: salt,
        passwordHash,
      }
      const token = randomBytes(32).toString('base64url')
      store.accounts[email] = account
      store.sessions[tokenDigest(token)] = { email, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }
      return { conflict: false as const, token, profile: customerProfile(account) }
    }, true)
    if (result.conflict) {
      response.status(409).json({ error: 'An account with this email already exists. Sign in instead.' })
      return
    }
    response.status(201).json(result)
  } catch (error) {
    console.error('Could not create VYRO customer account:', error)
    response.status(500).json({ error: 'Could not create the account right now. Please try again.' })
  }
})

app.post('/api/auth/login', async (request: Request, response: Response) => {
  const email = toText(request.body?.email).toLowerCase()
  const password = typeof request.body?.password === 'string' ? request.body.password : ''
  try {
    const result = await withCustomerStore(async (store) => {
      const account = store.accounts[email]
      if (!account || !password) return null
      const candidate = await derivePassword(password, account.passwordSalt)
      const expected = Buffer.from(account.passwordHash, 'hex')
      if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return null
      const token = randomBytes(32).toString('base64url')
      store.sessions[tokenDigest(token)] = { email, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }
      return { token, profile: customerProfile(account) }
    }, true)
    if (!result) {
      response.status(401).json({ error: 'Incorrect email or password.' })
      return
    }
    response.json(result)
  } catch (error) {
    console.error('Could not sign in VYRO customer:', error)
    response.status(500).json({ error: 'Could not sign in right now. Please try again.' })
  }
})

app.get('/api/auth/me', async (request: Request, response: Response) => {
  try {
    const profile = await withCustomerStore((store) => {
      const account = authenticatedAccount(request, store)
      return account ? customerProfile(account) : null
    })
    if (!profile) {
      response.status(401).json({ error: 'Your session has expired. Sign in again.' })
      return
    }
    response.json({ profile })
  } catch {
    response.status(500).json({ error: 'Could not load your account right now.' })
  }
})

app.post('/api/auth/logout', async (request: Request, response: Response) => {
  const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (token) {
    await withCustomerStore((store) => { delete store.sessions[tokenDigest(token)] }, true)
  }
  response.json({ success: true })
})

app.post('/api/orders/confirm', async (request: Request, response: Response) => {
  const input = request.body ?? {}
  const fullName = toText(input.fullName).trim()
  const phone = toText(input.phone).trim()
  const city = toText(input.city).trim()
  const address = toText(input.address).trim()
  const promoCode = promoRules.normalizePromoCode(input.promoCode)
  const items = Array.isArray(input.items) ? input.items : []
  if (fullName.length < 2 || !phone || !city || !address || !items.length || items.length > 30) {
    response.status(422).json({ error: 'Enter your delivery details and add at least one valid item.' })
    return
  }
  if (!/^\+?[0-9][0-9 ()-]{7,20}$/.test(phone)) {
    response.status(422).json({ error: 'Enter a valid phone number.' })
    return
  }
  if (promoCode && !promoRules.CODE_PATTERN.test(promoCode)) {
    response.status(422).json({ error: 'Enter a valid promo code.' })
    return
  }
  try {
    if (process.env.CLOUDFLARE_WORKER !== 'true') {
      if (promoCode) {
        response.status(503).json({ error: 'Promo checkout requires the database-backed store service.' })
        return
      }
      const subtotalMad = Number(input.subtotalMad)
      const deliveryFeeMad = Number(input.deliveryFeeMad || 0)
      const fallback = await withCustomerStore((store) => {
        const account = authenticatedAccount(request, store)
        const totalMad = subtotalMad + deliveryFeeMad
        const orderNumber = `VY-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`
        if (account) store.orders[orderNumber] = { email: account.email, orderNumber, createdAt: Date.now(), subtotalMad, discountMad: 0, totalMad }
        return { orderNumber, subtotalMad, discountMad: 0, promoDiscountMad: 0, totalMad, profile: account ? customerProfile(account) : null }
      }, Boolean(request.headers.authorization))
      response.json(fallback)
      return
    }

    const order = await withCustomerStore(async (store, connection) => {
      const account = authenticatedAccount(request, store)
      const canonicalItems = items.map((item: any) => ({ productId: toText(item?.productId), size: toText(item?.size), color: toText(item?.colorName || item?.color), quantity: Number(item?.quantity) }))
      const claim = makeCheckoutIdempotencyClaim({
        customerId: account?.id,
        guestSessionId: toText(input.guestSessionId),
        key: input.idempotencyKey,
        payload: { fullName, email: account?.email || input.email || '', phone, city, address, promoCode, items: canonicalItems },
      })
      return runIdempotentCheckout(connection, claim, async () => {
      const required = new Map<string, number>()
      for (const item of canonicalItems) {
        const productId = item.productId
        const quantity = item.quantity
        if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new CheckoutError('Each item needs a valid product and quantity.')
        required.set(productId, (required.get(productId) || 0) + quantity)
      }
      const products = new Map<string, any>()
      for (const [productId, quantity] of required) {
        const [rows] = await connection.execute('SELECT id,name,price_value,stock,stock_by_size FROM products WHERE id=? FOR UPDATE', [productId]) as any
        if (!rows[0]) throw new CheckoutError(`The product "${productId}" is no longer available.`)
        if (Number(rows[0].stock) < quantity) throw new CheckoutError(`"${rows[0].name}" does not have enough stock available.`)
        const rawStockBySize = rows[0].stock_by_size
        rows[0].stockBySize = rawStockBySize == null ? null : typeof rawStockBySize === 'string' ? JSON.parse(rawStockBySize) : rawStockBySize
        products.set(productId, rows[0])
      }
      const requiredBySize = new Map<string, number>()
      for (const item of canonicalItems) {
        const product = products.get(item.productId)
        if (!product?.stockBySize) continue
        const size = toText(item.size)
        if (!size || !Object.prototype.hasOwnProperty.call(product.stockBySize, size)) throw new CheckoutError(`Choose a valid size for "${product.name}".`)
        const key = `${product.id}\u0000${size}`
        const needed = (requiredBySize.get(key) || 0) + Number(item.quantity)
        requiredBySize.set(key, needed)
        if (Number(product.stockBySize[size] || 0) < needed) throw new CheckoutError(`"${product.name}" in size ${size} is sold out or does not have enough stock.`)
      }
      let subtotalMad = 0
      const lines = canonicalItems.map((item) => {
        const product = products.get(item.productId)
        const quantity = Number(item.quantity)
        const unitPrice = Number(product.price_value)
        subtotalMad += unitPrice * quantity
        return { item, product, quantity, unitPrice }
      })
      if (!Number.isSafeInteger(subtotalMad) || subtotalMad < 0 || subtotalMad > 4294967295) throw new CheckoutError('The order total is outside the supported range.')
      const promoUse = promoCode ? await getPromoForUse(connection, request, response, account, promoCode, subtotalMad, true) : null
      const promoDiscountMad = promoUse?.discountMad || 0
      const totalMad = Math.max(0, subtotalMad - promoDiscountMad)
      const orderNumber = `VYRO-${randomBytes(5).toString('hex').toUpperCase()}`
      const email = account?.email || (typeof input.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ? input.email : null)
      if (promoUse) {
        await connection.execute('INSERT INTO orders(order_number,user_id,full_name,email,phone,address,city,postal_code,payment_method,subtotal,shipping,promo_code,discount_amount,total) VALUES(?,NULL,?,?,?,?,?,NULL,?,?,?,?,?,?)', [orderNumber, fullName, email, phone, address, city, 'cod', subtotalMad, 0, promoCode, promoDiscountMad, totalMad])
      } else {
        await connection.execute('INSERT INTO orders(order_number,user_id,full_name,email,phone,address,city,postal_code,payment_method,subtotal,shipping,total) VALUES(?,NULL,?,?,?,?,?,NULL,?,?,?,?)', [orderNumber, fullName, email, phone, address, city, 'cod', subtotalMad, 0, totalMad])
      }
      const orderId = await resolveOrderIdByNumber(connection, orderNumber)
      for (const line of lines) {
        await connection.execute('INSERT INTO order_items(order_id,product_id,product_name,size,color,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?)',
          [orderId, line.product.id, line.product.name, line.item.size || null, line.item.colorName || line.item.color || null, line.quantity, line.unitPrice, line.quantity * line.unitPrice])
        if (line.product.stockBySize) {
          line.product.stockBySize[line.item.size] -= line.quantity
          await connection.execute('UPDATE products SET stock=stock-?,stock_by_size=? WHERE id=?', [line.quantity, JSON.stringify(line.product.stockBySize), line.product.id])
        } else {
          await connection.execute('UPDATE products SET stock=stock-? WHERE id=?', [line.quantity, line.product.id])
        }
      }
      if (promoUse) await connection.execute('INSERT INTO promo_code_redemptions(promo_code_id,order_id,customer_key,discount_amount) VALUES(?,?,?,?)', [promoUse.promo.id, orderId, promoUse.customerKey, promoDiscountMad])
      if (account) store.orders[orderNumber] = { email: account.email, orderNumber, createdAt: Date.now(), subtotalMad, discountMad: promoDiscountMad, totalMad }
        return { orderId, value: { orderNumber, subtotalMad, discountMad: 0, promoDiscountMad, totalMad, profile: account ? customerProfile(account) : null } }
      }, async (orderId) => {
        const [rows] = await connection.execute('SELECT order_number,subtotal,shipping,total FROM orders WHERE id=? LIMIT 1', [orderId]) as any
        if (!rows[0]) throw new CheckoutIdempotencyError('The original order for this retry could not be found. No replacement order was created.', 409)
        const row = rows[0]
        const subtotalMad = Number(row.subtotal)
        const shippingMad = Number(row.shipping)
        const totalMad = Number(row.total)
        return { orderNumber: row.order_number, subtotalMad, discountMad: 0, promoDiscountMad: Math.max(0, subtotalMad + shippingMad - totalMad), totalMad, profile: account ? customerProfile(account) : null }
      })
    }, true)
    response.json(order)
  } catch (error) {
    if (error instanceof CheckoutIdempotencyError) {
      response.status(error.status).json({ error: error.message })
      return
    }
    if (error instanceof CheckoutError) {
      response.status(422).json({ error: error.message })
      return
    }
    const databaseError = error as {
      name?: unknown
      message?: unknown
      status?: unknown
      code?: unknown
      errno?: unknown
      sqlState?: unknown
      details?: Record<string, unknown> | null
    }
    const details = databaseError?.details
    console.error('Could not confirm VYRO account order:', {
      name: databaseError?.name,
      message: databaseError?.message,
      status: databaseError?.status,
      code: databaseError?.code ?? databaseError?.errno ?? details?.code ?? details?.errorCode,
      sqlState: databaseError?.sqlState ?? details?.sqlState,
      databaseMessage: details?.message ?? details?.error,
    })
    response.status(500).json({ error: 'Could not save the order right now. Please try again.' })
  }
})

app.post('/api/tryon/generate', async (request: Request, response: Response) => {
  const client = getAI()
  if (!client) {
    response.status(503).json({ error: process.env.CLOUDFLARE_WORKER === 'true'
      ? 'VYRO Fit image generation is not configured on this deployment. Configure the GEMINI_API_KEY Worker secret to enable image previews.'
      : 'VYRO Fit image generation needs GEMINI_API_KEY in .env. Add the key and restart the app.' })
    return
  }

  const isImage = (value: unknown): value is { mimeType: string; data: string } =>
    typeof value === 'object' && value !== null &&
    'mimeType' in value && 'data' in value &&
    typeof value.mimeType === 'string' && /^image\/(jpeg|png|webp)$/.test(value.mimeType) &&
    typeof value.data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(value.data)

  const photo = request.body?.photo
  const garments = request.body?.garments
  if (!isImage(photo) || !Array.isArray(garments) || garments.length < 1 || garments.length > 5 ||
      garments.some((garment: any) => !garment || typeof garment.name !== 'string' || !isImage(garment.image))) {
    response.status(400).json({ error: 'Upload a photo and select one to five products with valid product images.' })
    return
  }

  const prompt = [
    'Create a photorealistic virtual clothing try-on image using the first image as the person and the following images as the exact selected garment references.',
    'Edit the first image so this same person is wearing the selected items. Preserve their face, identity, body shape, pose, skin tone, and the original scene as closely as possible.',
    'Reproduce the garments from their reference images as faithfully as possible, including silhouette, color, material, visible logos, and details. Fit them naturally to the person. Do not add unselected clothing items or text. Keep the full person in frame.',
    ...garments.map((garment: any, index: number) => `Garment reference ${index + 1}: ${String(garment.name).slice(0, 120)}.`),
    'Return only the edited image.',
  ].join('\n')

  try {
    const parts: any[] = [
      { inlineData: { mimeType: photo.mimeType, data: photo.data } },
      ...garments.map((garment: any) => ({ inlineData: { mimeType: garment.image.mimeType, data: garment.image.data } })),
      { text: prompt },
    ]
    const result = await client.models.generateContent({
      model: tryOnModelName,
      contents: [{ role: 'user', parts }],
      config: { responseModalities: ['TEXT', 'IMAGE'] },
    })
    const outputParts = result.candidates?.[0]?.content?.parts ?? []
    const generatedImage = outputParts.find((part: any) => part.inlineData?.data)?.inlineData
    if (!generatedImage?.data) {
      throw new Error(outputParts.find((part: any) => part.text)?.text || 'The image model did not return a try-on image. Please try a different photo.')
    }
    lastTryOnError = null
    response.json({ mode: 'generated', image: `data:${generatedImage.mimeType || 'image/png'};base64,${generatedImage.data}`, generatedAt: new Date().toISOString() })
  } catch (error) {
    const status = statusFromError(error)
    const detail = error instanceof Error ? error.message : String(error)
    const safeDetail = detail
      .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
      .replace(/AIza[\w-]{20,}/g, '[redacted]')
      .slice(0, 400)
    lastTryOnError = { status, message: safeDetail }
    console.error('VYRO Fit image generation failed:', lastTryOnError)
    const normalizedDetail = detail.toLowerCase()
    const quotaExceeded = status === 429 || /resource_exhausted|quota|billing|free tier/.test(normalizedDetail)
    const accessDenied = status === 403 || /permission denied|not authorized/.test(normalizedDetail)
    const modelUnavailable = status === 404 || /model .*not found|not supported for generatecontent/.test(normalizedDetail)

    if (quotaExceeded) {
      response.status(429).json({ error: 'Gemini image generation quota is unavailable for this project. Enable billing for the Gemini API project or check its image model limits in Google AI Studio, then try again.' })
      return
    }
    if (accessDenied) {
      response.status(403).json({ error: 'This Gemini project cannot access the image generation model. Check the API key and model access in Google AI Studio.' })
      return
    }
    if (modelUnavailable) {
      response.status(502).json({ error: 'The configured Gemini image model is unavailable for this project. Check model access in Google AI Studio.' })
      return
    }
    response.status(status === 503 ? 503 : 502).json({
      error: status === 503
        ? 'Gemini image generation is temporarily unavailable. Wait a moment and try again.'
        : 'Could not create the try-on image. Try a clear, full-body photo and try again.',
    })
  }
})

app.post('/api/promotions/validate', async (request: Request, response: Response) => {
  if (process.env.CLOUDFLARE_WORKER !== 'true') {
    response.status(503).json({ error: 'Promo validation requires the database-backed store service.' })
    return
  }
  const code = promoRules.normalizePromoCode(request.body?.code)
  const items = Array.isArray(request.body?.items) ? request.body.items : []
  if (!promoRules.CODE_PATTERN.test(code) || !items.length || items.length > 30) {
    response.status(422).json({ error: 'Enter a valid promo code and at least one cart item.' })
    return
  }
  try {
    const result = await withCustomerStore(async (store, connection) => {
      if (!connection) throw new Error('Promo database connection is unavailable.')
      const account = authenticatedAccount(request, store)
      const quantities = new Map<string, number>()
      for (const item of items) {
        const productId = toText(item?.productId).trim()
        const quantity = Number(item?.quantity)
        if (!productId || productId.length > 60 || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new CheckoutError('Each cart item needs a valid product and quantity.')
        quantities.set(productId, (quantities.get(productId) || 0) + quantity)
      }
      const ids = [...quantities.keys()]
      const placeholders = ids.map(() => '?').join(',')
      const [products] = await connection.execute(`SELECT id,price_value FROM products WHERE id IN (${placeholders})`, ids) as any
      if (products.length !== ids.length) throw new CheckoutError('A cart product is no longer available.')
      const byId = new Map(products.map((product: any) => [String(product.id), Number(product.price_value)]))
      let subtotalMad = 0
      for (const [id, quantity] of quantities) subtotalMad += Number(byId.get(id)) * quantity
      if (!Number.isSafeInteger(subtotalMad) || subtotalMad < 0 || subtotalMad > 4294967295) throw new CheckoutError('The order total is outside the supported range.')
      const use = await getPromoForUse(connection, request, response, account, code, subtotalMad)
      return { subtotalMad, promo: use.promo, discountMad: use.discountMad, remaining: use.promo.max_total_uses == null ? null : Math.max(0, Number(use.promo.max_total_uses) - use.totalUses) }
    }, false)
    response.json({ valid: true, discountType: result.promo.discount_type, discountValue: Number(result.promo.discount_value), subtotalMad: result.subtotalMad, discountMad: result.discountMad, remaining: result.remaining })
  } catch (error) {
    if (error instanceof CheckoutError) {
      response.status(422).json({ error: error.message })
      return
    }
    console.error('Promo validation failed:', error instanceof Error ? error.name : 'Error')
    response.status(500).json({ error: 'Promo validation is temporarily unavailable. Please try again.' })
  }
})
app.post('/api/chat', async (request: Request, response: Response) => {
  const message = toText(request.body?.message)
  if (!message) {
    response.status(400).json({ error: 'Please type a question so I can help.' })
    return
  }
  if (message.length > maxMessageLength) {
    response.status(400).json({ error: 'That message is too long. Shorten it and try again.' })
    return
  }

  const client = getAI()
  const locale = ['fr', 'ar', 'ary'].includes(request.body?.locale) ? request.body.locale as string : 'en'
  let catalog: Awaited<ReturnType<typeof loadCatalogContext>> | null = null
  let catalogInstruction = 'The catalog is temporarily unavailable. Do not guess products or prices; ask the customer to try again later.'
  try {
    catalog = await loadCatalogContext()
    catalogInstruction = `Current catalog from the store database (authoritative product, price, and availability data):\n${JSON.stringify(catalog)}`
  } catch (error) {
    console.warn('Could not load VYRO product catalog for chat:', error)
  }

  // Product facts come directly from the current catalog and do not need an
  // extra model round-trip. Keep Gemini for styling and open-ended advice.
  if (catalog && isCatalogLookupQuestion(message)) {
    response.json({ reply: buildStylistFallbackReply(message, catalog, locale), mode: 'catalog' })
    return
  }

  if (!client) {
    if (!catalog) {
      response.status(503).json({ error: 'The VYRO stylist is temporarily unavailable because the live product catalog could not be loaded.' })
      return
    }
    response.json({ reply: buildStylistFallbackReply(message, catalog, locale), mode: 'catalog' })
    return
  }

  try {
    const history = normalizeHistory(request.body?.history)
    const systemInstruction = `${baseInstructions}\nRespond in locale: ${locale}.\n\n${catalogInstruction}`
    const result = await createChat(client, modelName, history, systemInstruction).sendMessage({ message })

    lastGeminiError = null
    response.json({ reply: result.text || 'Sorry, I could not prepare a reply. Please try asking another way.', model: modelName })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    const status = statusFromError(error)
    lastGeminiError = {
      status,
      message: detail
        .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
        .replace(/AIza[\w-]{20,}/g, '[redacted]')
        .slice(0, 500),
    }
    console.error('Gemini stylist request failed:', lastGeminiError)
    if (catalog) {
      response.json({ reply: buildStylistFallbackReply(message, catalog, locale), mode: 'catalog' })
      return
    }
    const isBusy = status === 429 || status === 503 || status === 504
    response.status(isBusy ? 503 : 502).json({
      error: isBusy
        ? 'Gemini is busy or taking too long right now. Please wait a moment and try again.'
        : 'There was a problem connecting to the VYRO Fashion Stylist. Please try again shortly.',
    })
  }
})

if (process.env.NODE_ENV === 'production' && process.env.CLOUDFLARE_WORKER !== 'true') {
  const distDirectory = path.resolve(process.cwd(), 'dist')

  app.use(express.static(distDirectory))
  app.get('*', (request, response, next) => {
    if (request.path.startsWith('/api/') || request.path.startsWith('/uploads/')) return next()
    response.sendFile(path.join(distDirectory, 'index.html'), error => error && next(error))
  })
  app.use(legacyApi)
} else if (process.env.CLOUDFLARE_WORKER === 'true') {
  // Cloudflare serves the Vite build through its Assets binding. Keep the
  // Express API mounted here so browser and API share one public origin.
  app.use(legacyApi)
}

if (process.env.CLOUDFLARE_WORKER !== 'true') {
  app.listen(port, '0.0.0.0', () => {
    console.log(`VYRO ${process.env.NODE_ENV === 'production' ? 'site and API' : 'stylist API'} listening on port ${port}`)
  })
}

export default app
