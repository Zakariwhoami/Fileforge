// Prices are fixed amounts per currency, not live exchange rates, so customers always see tidy prices.
// NGN is the real price. The other amounts are PLACEHOLDERS: set them to what you want to charge.
// Bank transfer only works for NGN on Flutterwave, so every other currency uses card.
export const PRICES = {
  NGN: { symbol: '₦', month: 100, year: 1000, method: 'banktransfer' },
  USD: { symbol: '$', month: 1, year: 10, method: 'card' },
  GHS: { symbol: 'GH₵', month: 10, year: 100, method: 'card' },
  KES: { symbol: 'KSh', month: 100, year: 1000, method: 'card' },
}

export const INTERVAL_DAYS = { month: 30, year: 365 }

const COUNTRY_CURRENCY = { NG: 'NGN', GH: 'GHS', KE: 'KES' }
const DEFAULT_CURRENCY = process.env.DEFAULT_CURRENCY || 'NGN'

// Currency from the visitor's country. If the location is unknown (for example on localhost),
// DEFAULT_CURRENCY is used.
export function currencyFor(country) {
  if (!country) return DEFAULT_CURRENCY
  return COUNTRY_CURRENCY[country] || 'USD'
}