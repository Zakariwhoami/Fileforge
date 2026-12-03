import { request } from './files'

async function json(path, options) {
  const res = await request(`/billing${path}`, options)
  return res.json()
}

export const getPlans = (currency) =>
  json(`/plans${currency ? `?currency=${encodeURIComponent(currency)}` : ''}`)

function post(path, body) {
  return json(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// Returns the Paystack payment page address. The amount is decided by the server, not here.
// method: "banktransfer" or "card"
export async function startCheckout({ interval, currency, method }) {
  const data = await post('/checkout', { interval, currency, method })
  return data.link
}

export const verifyPayment = ({ reference }) => post('/verify', { reference })
