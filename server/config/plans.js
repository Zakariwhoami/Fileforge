const MB = 1024 * 1024

// dailyLimit:    conversions per rolling 24 hours (null = unlimited)
// maxBytes:      largest single file on that plan
// maxTotalBytes: largest total upload in one request
// batchFiles:    files processed at once by a single-file tool, delivered as a ZIP (1 = not allowed)
// mergeFiles:    files accepted by Merge PDF and Images to PDF (0 = not allowed)
// tools:         which tools the plan can use (null = all of them)
export const PLANS = {
  guest: {
    label: 'Guest',
    dailyLimit: 3,
    maxBytes: 50 * MB,
    maxTotalBytes: 50 * MB,
    batchFiles: 1,
    mergeFiles: 0,
    tools: ['compress-image', 'convert-image', 'heic-to-jpg', 'jpg-to-png', 'png-to-jpg'],
  },
  free: {
    label: 'Free',
    dailyLimit: 10,
    maxBytes: 50 * MB,
    maxTotalBytes: 100 * MB,
    batchFiles: 1,
    mergeFiles: 10,
    tools: null,
  },
  premium: {
    label: 'Premium',
    dailyLimit: null,
    maxBytes: 100 * MB,
    maxTotalBytes: 300 * MB,
    batchFiles: 20,
    mergeFiles: 30,
    tools: null,
  },
}

// Slow tools get a lower batch limit than the plan's.
export const BATCH_CAPS = { 'word-to-pdf': 5, 'compress-pdf': 10 }