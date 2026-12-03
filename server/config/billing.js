// Prices are fixed amounts, not live exchange rates, so customers always see tidy prices.
// A Paystack account charges in its own country's currency (NGN for a Nigerian business).
// USD is only offered if you have USD enabled on your Paystack account: set PAYSTACK_USD=true.
// The USD amounts below are PLACEHOLDERS: set them to what you want to charge.
// methods: "banktransfer" is Pay with Transfer (Nigeria only). "card" works everywhere.
export function prices() {
  const table = {
    NGN: { symbol: '₦', month: 100, year: 1000, methods: ['banktransfer', 'card'] },
  }
  if (process.env.PAYSTACK_USD === 'true') {
    table.USD = { symbol: '$', month: 1, year: 10, methods: ['card'] }
  }
  return table
}

export const INTERVAL_DAYS = { month: 30, year: 365 }

// Visitors in Nigeria (or whose location is unknown) see Naira. Others see USD when it is enabled.
export function currencyFor(country) {
  if (!country || country === 'NG') return 'NGN'
  return prices().USD ? 'USD' : 'NGN'
}
