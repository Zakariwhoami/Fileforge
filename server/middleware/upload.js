import multer from 'multer'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { TMP_DIR, MAX_FILE_BYTES } from '../config/storage.js'

export const MAX_UPLOAD_FILES = 30

const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.pdf', '.docx', '.doc'])

export const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, TMP_DIR),
    // Never use the client's filename on disk.
    filename: (req, file, cb) => cb(null, `${randomUUID()}.upload`),
  }),
  limits: { fileSize: MAX_FILE_BYTES, files: MAX_UPLOAD_FILES },
  // First check by extension. The real type is verified from the file's bytes later.
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (ALLOWED_EXT.has(ext)) return cb(null, true)
    cb(new Error('Unsupported file type.'))
  },
})

// "file" is a single upload, "files" is one or many.
export const UPLOAD_FIELDS = [
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: MAX_UPLOAD_FILES },
]