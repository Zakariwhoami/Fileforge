import { Router } from 'express'
import { identify, loadAccount } from '../middleware/identify.js'
import { deleteAccount } from '../controllers/accountController.js'

const router = Router()

router.use(identify, loadAccount)
router.delete('/', deleteAccount)

export default router
