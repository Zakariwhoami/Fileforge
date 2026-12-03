import { Router } from 'express'
import { upload, UPLOAD_FIELDS } from '../middleware/upload.js'
import { identify, loadAccount } from '../middleware/identify.js'
import { uploadLimiter } from '../middleware/rateLimits.js'
import {
  processFile,
  getUsageInfo,
  claimGuestJobs,
  getHistory,
  downloadFile,
  deleteFile,
} from '../controllers/filesController.js'

const router = Router()

// Every route accepts a signed-in user or a guest. Each handler decides what a guest may do.
router.use(identify, loadAccount)

function handleUpload(req, res, next) {
  upload.fields(UPLOAD_FIELDS)(req, res, (err) => {
    if (!err) return next()
    const tooBig = err.code === 'LIMIT_FILE_SIZE'
    const tooMany = ['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE'].includes(err.code)
    res.status(tooBig ? 413 : 400).json({
      success: false,
      code: tooBig ? 'FILE_TOO_LARGE' : tooMany ? 'TOO_MANY_FILES' : undefined,
      message: tooBig ? 'That file is too large.' : tooMany ? 'Too many files at once.' : err.message,
    })
  })
}

router.get('/usage', getUsageInfo)
router.post('/process', uploadLimiter, handleUpload, processFile) // guests allowed
router.post('/claim', claimGuestJobs) // signed in only
router.get('/history', getHistory) // signed in only
router.get('/:id/download', downloadFile) // signed in only
router.delete('/:id', deleteFile) // signed in only

export default router