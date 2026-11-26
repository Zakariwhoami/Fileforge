import crypto from 'node:crypto'
import pool from '../config/database.js'
import { PRICES, INTERVAL_DAYS, currencyFor } from '../config/billing.js'
import { lookupGeo, normalizeIp } from '../utils/ip.js'

const FLW_API = 'https://api.flutterwave.com/v3'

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

// Always ask Flutterwave for the real state of a payment. Never trust the browser or the webhook body.
async function flwVerify(transactionId) {
  const response = await fetch(
    `${FLW_API}/transactions/${encodeURIComponent(transactionId)}/verify`,
    { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } }
  )
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.status !== 'success') {
    throw new Error(`Flutterwave verify failed (${response.status})`)
  }
  return body.data
}

function matches(payment, data) {
  return (
    data.tx_ref === payment.tx_ref &&
    data.currency === payment.currency &&
    Number(data.amount) >= Number(payment.amount)
  )
}

// Marks the payment paid and extends Premium. Safe to call twice: it only runs once per payment.
async function activate(payment, flwTransactionId) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const { rows } = await client.query(
      `UPDATE payments SET status = 'paid', paid_at = NOW(), flw_transaction_id = $2
       WHERE id = $1 AND status <> 'paid' RETURNING id`,
      [payment.id, String(flwTransactionId)]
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
  const requested = String(req.query.currency || '').toUpperCase()
  const detected = currencyFor(lookupGeo(normalizeIp(req.ip)).country)
  const currency = PRICES[requested] ? requested : detected
  const price = PRICES[currency]

  ok(res, {
    currency,
    detected,
    symbol: price.symbol,
    method: price.method,
    month: price.month,
    year: price.year,
    currencies: Object.entries(PRICES).map(([code, p]) => ({ code, symbol: p.symbol })),
  })
})

export const checkout = wrap(async (req, res) => {
  const userId = req.account?.userId
  if (!userId) return fail(res, 401, 'Log in to upgrade.')
  if (!process.env.FLW_SECRET_KEY) return fail(res, 503, 'Payments are not set up yet.')

  const interval = req.body?.interval
  const currency = req.body?.currency
  if (!INTERVAL_DAYS[interval] || !PRICES[currency]) return fail(res, 400, 'Invalid plan.')

  // The amount always comes from the server's price list, never from the browser.
  const price = PRICES[currency]
  const amount = price[interval]

  const { rows } = await pool.query('SELECT email, display_name FROM users WHERE id = $1', [userId])
  const user = rows[0]
  const txRef = `ff-${userId}-${crypto.randomUUID()}`

  await pool.query(
    `INSERT INTO payments (user_id, tx_ref, billing_interval, amount, currency)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, txRef, interval, amount, currency]
  )

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '')

  const response = await fetch(`${FLW_API}/payments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: txRef,
      amount,
      currency,
      redirect_url: `${clientUrl}/billing/callback`,
      payment_options: price.method,
      customer: { email: user.email, name: user.display_name || user.email },
      customizations: {
        title: 'FileForge Premium',
        description: interval === 'year' ? 'Premium for 1 year' : 'Premium for 1 month',
      },
    }),
  })
  const body = await response.json().catch(() => ({}))

  if (!response.ok || !body?.data?.link) {
    console.error('Flutterwave could not start the payment:', response.status, body?.message)
    await pool.query(`UPDATE payments SET status = 'failed' WHERE tx_ref = $1`, [txRef])
    return fail(res, 502, 'We could not start the payment. Try again in a moment.')
  }

  ok(res, { link: body.data.link })
})

// Called by the page Flutterwave sends the customer back to.
export const verifyPayment = wrap(async (req, res) => {
  const userId = req.account?.userId
  if (!userId) return fail(res, 401, 'Log in to continue.')

  const { transaction_id: transactionId, tx_ref: txRef } = req.body || {}
  if (typeof txRef !== 'string' || !txRef) return fail(res, 400, 'Missing payment reference.')

  const { rows } = await pool.query(
    'SELECT * FROM payments WHERE tx_ref = $1 AND user_id = $2',
    [txRef, userId]
  )
  const payment = rows[0]
  if (!payment) return fail(res, 404, 'Payment not found.')

  if (payment.status === 'paid') {
    return ok(res, { status: 'paid', premiumUntil: await premiumUntil(userId) })
  }
  if (!transactionId) return ok(res, { status: 'pending' })

  let data
  try {
    data = await flwVerify(transactionId)
  } catch (err) {
    console.error(err.message)
    return fail(res, 502, 'We could not confirm the payment yet. Try again in a moment.')
  }

  if (!matches(payment, data)) {
    console.error('Payment mismatch:', { txRef, expected: payment.amount, got: data.amount })
    return fail(res, 400, 'This payment does not match your order.')
  }

  if (data.status === 'successful') {
    await activate(payment, data.id)
    return ok(res, { status: 'paid', premiumUntil: await premiumUntil(userId) })
  }
  if (data.status === 'failed') {
    await pool.query(`UPDATE payments SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [payment.id])
    return ok(res, { status: 'failed' })
  }
  return ok(res, { status: 'pending' }) // for example a bank transfer that has not arrived yet
})

// Flutterwave calls this when a payment completes, even if the customer closed the page.
// This is what activates Premium for bank transfers that arrive a few minutes later.
export async function webhook(req, res) {
  try {
    const secretHash = process.env.FLW_SECRET_HASH
    const signature = req.get('verif-hash')
    if (!secretHash || !signature || !safeEqual(signature, secretHash)) {
      return res.sendStatus(401)
    }

    const data = req.body?.data
    if (req.body?.event === 'charge.completed' && data?.id && data?.tx_ref) {
      const { rows } = await pool.query('SELECT * FROM payments WHERE tx_ref = $1', [data.tx_ref])
      const payment = rows[0]

      if (payment && payment.status !== 'paid') {
        // Do not trust the webhook body: ask Flutterwave.
        const verified = await flwVerify(data.id)
        if (verified.status === 'successful' && matches(payment, verified)) {
          await activate(payment, verified.id)
        }
      }
    }
    return res.sendStatus(200)
  } catch (err) {
    console.error('webhook error:', err)
    return res.sendStatus(500) // a non-200 answer makes Flutterwave try again later
  }
}
