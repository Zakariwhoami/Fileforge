import rateLimit from 'express-rate-limit'

const limiter = (windowMs, limit, message, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
    ...extra,
  })

// Every API request, counted per IP address. Flutterwave's webhook is left out.
export const apiLimiter = limiter(
  60_000,
  120,
  'Too many requests. Wait a minute and try again.',
  { skip: (req) => req.path.startsWith('/billing/webhook') }
)

// Uploads cost CPU and disk, so they get a tighter limit.
export const uploadLimiter = limiter(60_000, 10, 'Too many uploads. Wait a minute and try again.')

export const paymentLimiter = limiter(
  10 * 60_000,
  10,
  'Too many payment attempts. Wait a few minutes and try again.'
)
