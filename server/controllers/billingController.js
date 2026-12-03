import crypto from 'node:crypto'
import pool from '../config/database.js'
import { prices, INTERVAL_DAYS, currencyFor } from '../config/billing.js'
import { lookupGeo, normalizeIp } from '../utils/ip.js'

const PAYSTACK_API = 'https://api.paystack.co'
const CHANNELS = { banktransfer: ['bank_transfer'], card: ['card'] }

const ok = (res, data = {}) => res.json({ success: true, ...data })
const fail = (res, status, message) => res.status(status).json({ success: false, message })

const wrap = (handler) => async (req, res) => {
  try {
    await handler(req, res)
  } catch (err) {
    console.error('billing error:', err)
    fail(res, 500, 'Something went wrong with the payment. Try again.')
  }
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

// Always ask Paystack for the real state of a payment. Never trust the browser or the webhook body.
export async function verifyByReference(reference) {
  const response = await fetch(
    `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
  )
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.status !== true || !body.data) {
    throw new Error(`Paystack verify failed (${response.status})`)
  }
  return body.data
}

// Paystack amounts are in the smallest unit (kobo): 100 naira is 10000.
export function matches(payment, data) {
  return (
    data.reference === payment.tx_ref &&
    String(data.currency).toUpperCase() === payment.currency &&
    Number(data.amount) >= Math.round(Number(payment.amount) * 100)
  )
}

// Marks the payment paid and extends Premium. Safe to call twice: it only runs once per payment.
export async function activate(payment, providerTransactionId) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const { rows } = await client.query(
      `UPDATE payments SET status = 'paid', paid_at = NOW(), provider_transaction_id = $2
       WHERE id = $1 AND status <> 'paid' RETURNING id`,
      [payment.id, String(providerTransactionId)]
    )

    if (rows[0]) {
      await client.query(
        `UPDATE users
         SET plan = 'premium',
             plan_expires_at = CASE
               WHEN plan = 'premium' AND plan_expires_at IS NULL THEN NULL
               ELSE GREATEST(COALESCE(plan_expires_at, NOW()), NOW()) + $2::int * INTERVAL '1 day'
             END
         WHERE id = $1`,
        [payment.user_id, INTERVAL_DAYS[payment.billing_interval]]
      )
    }

    await client.query('COMMIT')
    return Boolean(rows[0])
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

async function premiumUntil(userId) {
  const { rows } = await pool.query('SELECT plan, plan_expires_at FROM users WHERE id = $1', [userId])
  return rows[0]?.plan === 'premium' ? rows[0].plan_expires_at : null
}

// Prices in the visitor's currency, chosen from their location unless they pick another.
export const getPlans = wrap(async (req, res) => {
  const table = prices()
  const requested = String(req.query.currency || '').toUpperCase()
  const detected = currencyFor(lookupGeo(normalizeIp(req.ip)).country)
  const currency = table[requested] ? requested : detected
  const price = table[currency]

  ok(res, {
    currency,
    detected,
    symbol: price.symbol,
    methods: price.methods,
    month: price.month,
    year: price.year,
    currencies: Object.entries(table).map(([code, p]) => ({ code, symbol: p.symbol })),
  })
})

export const checkout = wrap(async (req, res) => {
  const userId = req.account?.userId
  if (!userId) return fail(res, 401, 'Log in to upgrade.')
  if (!process.env.PAYSTACK_SECRET_KEY) return fail(res, 503, 'Payments are not set up yet.')

  const { interval, currency, method } = req.body || {}
  const price = prices()[currency]
  if (!INTERVAL_DAYS[interval] || !price || !price.methods.includes(method)) {
    return fail(res, 400, 'Invalid plan.')
  }

  // The amount always comes from the server's price list, never from the browser.
  const amount = price[interval]

  const { rows } = await pool.query('SELECT email FROM users WHERE id = $1', [userId])
  const user = rows[0]
  const reference = `ff-${userId}-${crypto.randomUUID()}`

  await pool.query(
    `INSERT INTO payments (user_id, tx_ref, billing_interval, amount, currency)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, reference, interval, amount, currency]
  )

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '')

  const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: user.email,
      amount: Math.round(amount * 100),
      currency,
      reference,
      callback_url: `${clientUrl}/billing/callback`,
      channels: CHANNELS[method],
      metadata: {
        user_id: userId,
        interval,
        cancel_action: `${clientUrl}/billing/callback?status=cancelled&reference=${reference}`,
      },
    }),
  })
  const body = await response.json().catch(() => ({}))

  if (!response.ok || !body?.data?.authorization_url) {
    console.error('Paystack could not start the payment:', response.status, body?.message)
    await pool.query(`UPDATE payments SET status = 'failed' WHERE tx_ref = $1`, [reference])
    return fail(res, 502, 'We could not start the payment. Try again in a moment.')
  }

  ok(res, { link: body.data.authorization_url })
})

// Called by the page Paystack sends the customer back to.
export const verifyPayment = wrap(async (req, res) => {
  const userId = req.account?.userId
  if (!userId) return fail(res, 401, 'Log in to continue.')

  const reference = req.body?.reference
  if (typeof reference !== 'string' || !reference) return fail(res, 400, 'Missing payment reference.')

  const { rows } = await pool.query(
    'SELECT * FROM payments WHERE tx_ref = $1 AND user_id = $2',
    [reference, userId]
  )
  const payment = rows[0]
  if (!payment) return fail(res, 404, 'Payment not found.')

  if (payment.status === 'paid') {
    return ok(res, { status: 'paid', premiumUntil: await premiumUntil(userId) })
  }

  let data
  try {
    data = await verifyByReference(reference)
  } catch (err) {
    console.error(err.message)
    return fail(res, 502, 'We could not confirm the payment yet. Try again in a moment.')
  }

  if (!matches(payment, data)) {
    console.error('Payment mismatch:', { reference, expected: payment.amount, got: data.amount })
    return fail(res, 400, 'This payment does not match your order.')
  }

  if (data.status === 'success') {
    await activate(payment, data.id)
    return ok(res, { status: 'paid', premiumUntil: await premiumUntil(userId) })
  }
  if (['failed', 'reversed'].includes(data.status)) {
    await pool.query(`UPDATE payments SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [payment.id])
    return ok(res, { status: 'failed' })
  }
  return ok(res, { status: 'pending' }) // for example a bank transfer that has not arrived yet
})

// Paystack signs each webhook. There are two schemes and a delivery may carry either:
//  1. Paystack-Signature: "t=<unix seconds>,v1=<key id>:<hex>", HMAC-SHA512 of "<t>.<raw body>"
//     keyed with your signing secret (starts with whsec_). Set it as PAYSTACK_WEBHOOK_SECRET.
//  2. X-Paystack-Signature (deprecated, still sent): HMAC-SHA512 of the raw body keyed with your secret key.
function webhookSignatureValid(req) {
  const raw = req.rawBody
  if (!raw) return false

  const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET
  const header = req.get('paystack-signature')
  if (header && signingSecret) {
    const parts = header.split(',').map((part) => part.trim())
    const t = parts.find((p) => p.startsWith('t='))?.slice(2)
    const signatures = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3).split(':').pop())

    if (t && /^\d+$/.test(t) && Math.abs(Date.now() / 1000 - Number(t)) <= 300) {
      const expected = crypto.createHmac('sha512', signingSecret).update(`${t}.`).update(raw).digest('hex')
      if (signatures.some((s) => safeEqual(s, expected))) return true
    }
  }

  const legacy = req.get('x-paystack-signature')
  if (legacy && process.env.PAYSTACK_SECRET_KEY) {
    const expected = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex')
    return safeEqual(legacy, expected)
  }
  return false
}

// Paystack calls this when a payment succeeds, even if the customer closed the page.
// This is what activates Premium for bank transfers that arrive a few minutes later.
export async function webhook(req, res) {
  try {
    if (!req.rawBody) {
      console.error('Webhook: raw body missing. Add the verify option to express.json() in server.js.')
      return res.sendStatus(500)
    }
    if (!webhookSignatureValid(req)) return res.sendStatus(401)

    const { event, data } = req.body || {}
    if (event === 'charge.success' && data?.reference) {
      const { rows } = await pool.query('SELECT * FROM payments WHERE tx_ref = $1', [data.reference])
      const payment = rows[0]

      if (payment && payment.status !== 'paid') {
        // Do not trust the webhook body: ask Paystack.
        const verified = await verifyByReference(data.reference)
        if (verified.status === 'success' && matches(payment, verified)) {
          await activate(payment, verified.id)
        }
      }
    }
    return res.sendStatus(200)
  } catch (err) {
    console.error('webhook error:', err)
    return res.sendStatus(500) // a non-200 answer makes Paystack try again later
  }
}
