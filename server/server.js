import 'dotenv/config'
import os from 'node:os'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'

import authRoutes from './routes/auth.js'
import filesRoutes from './routes/files.js'
import adminRoutes from './routes/admin.js'
import billingRoutes from './routes/billing.js'
import { startCleanup } from './services/cleanup.js'
import { apiLimiter } from './middleware/rateLimits.js'
import accountRoutes from './routes/account.js'
import './config/guards.js'

const app = express()
const PORT = process.env.PORT || 5000

app.set('trust proxy', 1) // only correct when deployed behind a host's proxy

//____________________________________________-
// How many proxies sit between the internet and this server.
// Leave it unset (0) on your own computer. Set TRUST_PROXY=1 when deployed behind one proxy.
// const proxies = Number(process.env.TRUST_PROXY || 0)
// if (proxies > 0) app.set('trust proxy', proxies)

app.use(helmet())

// Every network address this computer has right now (Wi-Fi, ethernet, and so on).
function ownAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter(Boolean)
    .map((net) => net.address)
}

function isThisMachineOrLocalNetwork(origin) {
  try {
    const { hostname } = new URL(origin)
    return (
      hostname === 'localhost' ||
      ownAddresses().includes(hostname) ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname) ||
      hostname.endsWith('.local') ||
      !hostname.includes('.')
    )
  } catch {
    return false
  }
}

app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = (process.env.CLIENT_ORIGINS || 'http://localhost:5173')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)

      if (!origin || allowed.includes(origin)) return callback(null, true)
      if (process.env.NODE_ENV !== 'production' && isThisMachineOrLocalNetwork(origin)) {
        return callback(null, true)
      }

      console.warn('CORS blocked origin:', origin)
      return callback(null, false)
    },
  })
)

app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf } }))


app.use('/api', apiLimiter)          // right after app.use(express.json())

app.use('/api/account', accountRoutes)   // with the other routes

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'FileForge API is running' })
})

// Routes go last, after CORS and JSON parsing.
app.use('/api/auth', authRoutes)
app.use('/api/files', filesRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/billing', billingRoutes)

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`)
  startCleanup()
})

// app.get('/api/debug-ip', (req, res) => {
//   res.json({ ip: req.ip, forwarded: req.headers['x-forwarded-for'] })
// })