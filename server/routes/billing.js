import { Router } from 'express'
import { identify, loadAccount } from '../middleware/identify.js'
import { paymentLimiter } from '../middleware/rateLimits.js'
import { getPlans, checkout, verifyPayment, webhook } from '../controllers/billingController.js'

const router = Router()

router.get('/plans', getPlans) // public prices
router.post('/webhook', webhook) // called by Flutterwave, protected by the secret hash
router.post('/checkout', paymentLimiter, identify, loadAccount, checkout) // signed in only
router.post('/verify', identify, loadAccount, verifyPayment) // signed in only

export default router