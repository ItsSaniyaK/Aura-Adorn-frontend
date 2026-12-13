/**
 * src/services/api.js
 * ------------------------------------------------------------------
 * The single place where the frontend talks to the backend.
 *
 * WHY ONE FILE
 * Every service URL lives in an environment variable, so no production
 * hostname is ever hardcoded in a component. If a Render service is
 * redeployed under a new URL, you change one .env file -- not twenty
 * components.
 *
 * HOW AUTHENTICATION WORKS HERE
 * There is NO token in this file, and there is no localStorage.
 *
 *   1. auth-service sets the JWT as an HTTP-only cookie. JavaScript
 *      physically cannot read it, so an XSS bug cannot steal it.
 *   2. `withCredentials: true` makes the browser attach that cookie to
 *      every cross-origin request, which is what the backend's
 *      allowCredentials(true) CORS setting expects.
 *   3. Because the credentials ride on an automatically-attached cookie,
 *      the backend also expects a CSRF token on anything that changes
 *      state. Spring Security writes it into a readable `XSRF-TOKEN`
 *      cookie, and the request interceptor below copies it into the
 *      `X-XSRF-TOKEN` header. The token is not a secret -- an attacker on
 *      another site cannot read our cookies -- it only proves the request
 *      came from our own JavaScript.
 */

import axios from 'axios'

/** Turns a missing env var into a helpful message instead of "undefined/api" */
function required(name, fallback) {
  const value = import.meta.env[name] ?? fallback
  if (!value) {
    throw new Error(
      `${name} is not set. Copy frontend/.env.example to frontend/.env and fill it in.`
    )
  }
  return String(value).replace(/\/+$/, '')
}

export const SERVICE_URLS = {
  users: required('VITE_USER_SERVICE_URL', 'http://localhost:8081'),
  auth: required('VITE_AUTH_SERVICE_URL', 'http://localhost:8082'),
  products: required('VITE_PRODUCT_SERVICE_URL', 'http://localhost:8083'),
  cart: required('VITE_CART_SERVICE_URL', 'http://localhost:8084'),
  payment: required('VITE_PAYMENT_SERVICE_URL', 'http://localhost:8085'),
  orders: required('VITE_ORDER_SERVICE_URL', 'http://localhost:8086'),
}

/**
 * Optional public Razorpay key id.
 *
 * The checkout does not depend on this: the key id also arrives with the
 * response from POST /api/payment/create-order, and that value is
 * preferred. The env var is a fallback for showing the checkout button
 * before an order exists.
 *
 * NEVER add a VITE_RAZORPAY_KEY_SECRET here. Everything prefixed VITE_
 * is inlined into the public JavaScript bundle.
 */
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID ?? ''

// ---------------------------------------------------------------------
//  Axios instances
// ---------------------------------------------------------------------

const commonConfig = {
  // Sends the HTTP-only JWT cookie to a different origin.
  withCredentials: true,
  // 120s: free Render services spin down when idle and can take over a
  // minute (wake + Spring startup) to answer the first request.
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
}

/** Reads a cookie value by name. Used only for the CSRF token. */
function readCookie(name) {
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[2]) : null
}

/**
 * One CSRF token per service, fetched on demand and cached.
 *
 * WHY A FETCH AND NOT JUST THE COOKIE
 * Reading `XSRF-TOKEN` with document.cookie is the usual shortcut, and it
 * works in development because cookies ignore ports -- a cookie set by
 * localhost:8082 is visible to the page on localhost:5173.
 *
 * In production it breaks. The app is on *.vercel.app and the services are
 * on *.onrender.com. auth-service sets its CSRF cookie as host-only, so the
 * browser sends it to the right service but the Vercel page cannot READ it:
 * document.cookie only shows cookies belonging to its own origin. Every
 * add-to-cart would then be rejected with 403.
 *
 * The fix is the GET /api/csrf endpoint that every service exposes, which
 * returns the token in the response body. Nothing secret is exposed -- an
 * attacker's page still cannot read this response -- and the value matches
 * the cookie the server validates against, because Spring generates it
 * once and hands the same string to both.
 *
 * The cookie is tried first so a same-origin deployment needs no extra
 * round trip; the endpoint is the fallback.
 */
const csrfTokens = new WeakMap()

function cookieCsrfToken() {
  return readCookie('XSRF-TOKEN')
}

/**
 * Returns a usable CSRF token for one service.
 *
 * `force` is what makes the 403-retry actually work. Without it a retry
 * would re-read the same `XSRF-TOKEN` cookie that the server just rejected
 * and send the identical stale value back, so the retry would be a no-op.
 * Forcing skips both the cache and the cookie and asks the service
 * directly for a freshly issued token.
 */
async function resolveCsrfToken(client, { force = false } = {}) {
  if (!force) {
    // Fast path: a token we already hold for this service.
    const cached = csrfTokens.get(client)
    if (cached) return cached

    // Same-origin deployment: the readable cookie is enough.
    const fromCookie = cookieCsrfToken()
    if (fromCookie) {
      csrfTokens.set(client, fromCookie)
      return fromCookie
    }
  }

  // Cross-origin deployment, or a retry after a rejection: ask the service
  // for the value explicitly.
  const response = await client.get('/api/csrf')
  const token = response.data?.data
  if (!token) {
    throw new Error('We could not establish a secure session. Please reload the page.')
  }
  csrfTokens.set(client, token)
  return token
}

/** Called by the auth flow: a fresh login gets a fresh CSRF token. */
export function resetCsrfTokens() {
  for (const client of allClients()) {
    csrfTokens.delete(client)
  }
}

const SAFE_METHODS = ['get', 'head', 'options']

/**
 * Builds the request interceptor for one Axios instance.
 *
 * The client is closed over rather than taken from `config`, because the
 * token cache is keyed by client and only the client can make the
 * `/api/csrf` call. An Axios request config has no `.get` method, so
 * passing `config` in here would fail on the first write in production.
 *
 * The interceptor is async because resolving the token may need a network
 * call. Axios awaits it, so the header is set before the request leaves.
 */
function createCsrfRequestInterceptor(client) {
  return async function csrfRequestInterceptor(config) {
    const method = (config.method ?? 'get').toLowerCase()
    if (SAFE_METHODS.includes(method)) {
      return config
    }

    config.headers = config.headers ?? {}

    // The 403 retry below re-enters this interceptor with the fresh token
    // already in the headers. Resolving again would cost a second
    // round trip to /api/csrf and could hand back yet another value.
    if (config.headers['X-XSRF-TOKEN']) {
      return config
    }

    try {
      const token = await resolveCsrfToken(client, { force: config.__csrfRetried })
      config.headers['X-XSRF-TOKEN'] = token
    } catch {
      // No token available: send the request anyway. The server answers
      // 403, and the response interceptor fetches a fresh token and tries
      // once more before giving up.
    }

    return config
  }
}

/**
 * Turns an Axios failure into something a person can read.
 *
 * The backend always answers with
 *   { success, message, data, error, timestamp }
 * so `message` is already human-friendly and safe to display. Anything
 * that is not a backend response (network down, CORS blocked, timeout)
 * becomes one of the fixed strings below -- a raw stack trace or
 * "Network Error" is never shown to a customer.
 */
function toFriendlyError(error) {
  if (error.response) {
    const payload = error.response.data
    if (payload && typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }
    const status = error.response.status
    if (status === 401) return 'Please sign in to continue.'
    if (status === 403) return 'You do not have permission to do that.'
    if (status === 404) return 'We could not find what you were looking for.'
    if (status === 409) return 'That change conflicts with something that already exists.'
    if (status >= 500) return 'Something went wrong on our side. Please try again.'
    return 'That request could not be completed. Please try again.'
  }

  if (error.code === 'ECONNABORTED') {
    return 'That took too long. Please check your connection and try again.'
  }
  if (!error.response) {
    return 'We could not reach the shop. Please check your connection and try again.'
  }
  return 'Something went wrong. Please try again.'
}

function createClient(baseURL) {
  const client = axios.create({ baseURL, ...commonConfig })
  client.interceptors.request.use(createCsrfRequestInterceptor(client))
  client.interceptors.response.use(
    (response) => response,

    async (error) => {
      // A 403 on a write is very often a stale CSRF token: a tab left open
      // overnight, or a token that rotated when the customer signed in again
      // on another tab. Try exactly once with a freshly issued token, so a
      // genuine "you are not allowed" is still reported rather than retried
      // forever.
      const config = error.config
      const method = (config?.method ?? 'get').toLowerCase()
      const isWrite = !SAFE_METHODS.includes(method)
      const notRetriedYet = config && !config.__csrfRetried

      if (error.response?.status === 403 && isWrite && notRetriedYet) {
        // Marked before the await so two failures cannot both start a retry.
        config.__csrfRetried = true
        csrfTokens.delete(client)
        try {
          const token = await resolveCsrfToken(client, { force: true })
          config.headers = config.headers ?? {}
          config.headers['X-XSRF-TOKEN'] = token
          return await client.request(config)
        } catch {
          // Fall through to the normal error path below.
        }
      }

      error.friendlyMessage = toFriendlyError(error)
      error.status = error.response?.status ?? null
      return Promise.reject(error)
    }
  )
  return client
}

const userClient = createClient(SERVICE_URLS.users)
const authClient = createClient(SERVICE_URLS.auth)
const productClient = createClient(SERVICE_URLS.products)
const cartClient = createClient(SERVICE_URLS.cart)
const paymentClient = createClient(SERVICE_URLS.payment)
const orderClient = createClient(SERVICE_URLS.orders)

/**
 * Every client, for the rare operations that must cover all of them --
 * currently just dropping the cached CSRF tokens on login or logout.
 */
function allClients() {
  return [userClient, authClient, productClient, cartClient, paymentClient, orderClient]
}

/** Unwraps { success, message, data } and throws a plain Error on failure. */
async function unwrap(promise) {
  try {
    const response = await promise
    return response.data?.data
  } catch (error) {
    throw new Error(error.friendlyMessage ?? toFriendlyError(error))
  }
}

// =====================================================================
//  USER SERVICE
// =====================================================================

export const userApi = {
  /** POST /api/users/register */
  register: (payload) => unwrap(userClient.post('/api/users/register', payload)),

  /** GET /api/users/{id} */
  getById: (id) => unwrap(userClient.get(`/api/users/${id}`)),

  /** PUT /api/users/{id} */
  update: (id, payload) => unwrap(userClient.put(`/api/users/${id}`, payload)),
}

// =====================================================================
//  AUTH SERVICE
// =====================================================================

export const authApi = {
  /**
   * POST /api/auth/login
   * The JWT arrives as a Set-Cookie header, which Axios stores for us
   * because withCredentials is on. The response body has no token.
   */
  login: (identifier, password) =>
    unwrap(authClient.post('/api/auth/login', { identifier, password })),

  /**
   * GET /api/auth/session
   * Called once when the app boots. Answers "am I still signed in?" and,
   * as a side effect, causes the backend to set the XSRF-TOKEN cookie that
   * login and every later write need.
   */
  session: () => unwrap(authClient.get('/api/auth/session')),

  /** POST /api/auth/logout -- revokes the session server-side. */
  logout: () => unwrap(authClient.post('/api/auth/logout')),

  me: () => unwrap(authClient.get('/api/auth/me')),
}

/**
 * Warms the CSRF cache for every service.
 *
 * Not needed for correctness -- the request interceptor fetches a token on
 * demand -- but doing it once while the app is idle means the first
 * add-to-cart does not pay for an extra round trip. Failures are ignored
 * on purpose: a warm cache is an optimisation, and an unreachable service
 * should surface as a normal request error, not as a thrown error here.
 */
export async function primeCsrfTokens() {
  await Promise.allSettled(allClients().map((client) => resolveCsrfToken(client, { force: true })))
}

// =====================================================================
//  PRODUCT SERVICE
// =====================================================================

export const productApi = {
  /** GET /api/products?category=&search=&sort=&limit= */
  list: ({ category, search, sort = 'newest', limit = 60 } = {}) =>
    unwrap(
      productClient.get('/api/products', {
        params: { category: category || undefined, search: search || undefined, sort, limit },
      })
    ),

  getById: (id) => unwrap(productClient.get(`/api/products/${id}`)),

  related: (id, limit = 4) =>
    unwrap(productClient.get(`/api/products/${id}/related`, { params: { limit } })),

  // ---- admin only ----
  create: (payload) => unwrap(productClient.post('/api/products', payload)),
  update: (id, payload) => unwrap(productClient.put(`/api/products/${id}`, payload)),
  remove: (id) => unwrap(productClient.delete(`/api/products/${id}`)),
}

export const categoryApi = {
  list: () => unwrap(productClient.get('/api/categories')),
  getById: (id) => unwrap(productClient.get(`/api/categories/${id}`)),

  // ---- admin only ----
  create: (payload) => unwrap(productClient.post('/api/categories', payload)),
  update: (id, payload) => unwrap(productClient.put(`/api/categories/${id}`, payload)),
  remove: (id) => unwrap(productClient.delete(`/api/categories/${id}`)),
}

// =====================================================================
//  CART SERVICE   (the user id is never sent -- the JWT decides)
// =====================================================================

export const cartApi = {
  /** POST /api/cart/add */
  add: (pid, quantity = 1) => unwrap(cartClient.post('/api/cart/add', { pid, quantity })),

  /** GET /api/cart */
  get: () => unwrap(cartClient.get('/api/cart')),

  /** GET /api/cart/count -- the header badge */
  count: () => unwrap(cartClient.get('/api/cart/count')),

  /** PUT /api/cart/{cid} */
  updateQuantity: (cid, quantity) => unwrap(cartClient.put(`/api/cart/${cid}`, { quantity })),

  /** DELETE /api/cart/{cid} */
  removeItem: (cid) => unwrap(cartClient.delete(`/api/cart/${cid}`)),

  /** DELETE /api/cart/clear */
  clear: () => unwrap(cartClient.delete('/api/cart/clear')),
}

// =====================================================================
//  ORDER SERVICE
// =====================================================================

export const orderApi = {
  /** POST /api/orders/create -- turns the cart into an order (CREATED) */
  create: () => unwrap(orderClient.post('/api/orders/create')),

  /** GET /api/orders -- the signed-in customer's history */
  history: () => unwrap(orderClient.get('/api/orders')),

  /** GET /api/orders/{orderId} */
  getById: (orderId) => unwrap(orderClient.get(`/api/orders/${orderId}`)),

  /** GET /api/orders/user/{userid} -- own id, or any id for an ADMIN */
  historyOfUser: (userid) => unwrap(orderClient.get(`/api/orders/user/${userid}`)),

  /** GET /api/orders/admin/orders -- ADMIN only: the whole order book */
  adminOrders: (limit = 50) =>
    unwrap(orderClient.get('/api/orders/admin/orders', { params: { limit } })),

  /** GET /api/orders/admin/orders/pending -- ADMIN only: unsettled orders */
  adminPendingOrders: (limit = 50) =>
    unwrap(orderClient.get('/api/orders/admin/orders/pending', { params: { limit } })),

  /**
   * PUT /api/orders/{orderId}/status -- ADMIN only.
   *
   * The backend also allows payment-service to call this with the internal
   * token; a customer calling it is rejected with 403. The browser never
   * sends that header, so a customer can only ever mark a *fulfilled*
   * order as shipped, never a pending one as paid.
   */
  setStatus: (orderId, status, extra = {}) =>
    unwrap(orderClient.put(`/api/orders/${orderId}/status`, { status, ...extra })),
}

// =====================================================================
//  PAYMENT SERVICE
// =====================================================================

export const paymentApi = {
  /** GET /api/payment/config -- public key id + brand name */
  config: () => unwrap(paymentClient.get('/api/payment/config')),

  /**
   * POST /api/payment/create-order
   * Only the order id is sent. The backend looks the amount up itself, so
   * the charge cannot be tampered with in the browser.
   */
  createOrder: (orderId) => unwrap(paymentClient.post('/api/payment/create-order', { orderId })),

  /**
   * POST /api/payment/verify
   * These three values come straight from Razorpay's checkout handler and
   * are UNTRUSTED. The backend recomputes the HMAC signature with the
   * secret key; a mismatch marks the order FAILED.
   */
  verify: ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) =>
    unwrap(
      paymentClient.post('/api/payment/verify', {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    ),

  statusForOrder: (orderId) => unwrap(paymentClient.get(`/api/payment/order/${orderId}`)),
}

export { readCookie, toFriendlyError }