const MB = 1024 * 1024

// dailyLimit: conversions per rolling 24 hours (null = unlimited)
// maxBytes: largest file accepted on that plan
// tools: which tools the plan can use (null = all of them)
export const PLANS = {
  guest: {
    label: 'Guest',
    dailyLimit: 3,
    maxBytes: 10 * MB,
    tools: ['compress-image', 'convert-image', 'jpg-to-png', 'png-to-jpg'],
  },
  free: { label: 'Free', dailyLimit: 10, maxBytes: 25 * MB, tools: null },
  premium: { label: 'Premium', dailyLimit: null, maxBytes: 100 * MB, tools: null },
}
