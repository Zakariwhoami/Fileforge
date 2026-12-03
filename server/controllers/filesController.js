import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import pool from '../config/database.js'
import { OUT_DIR, TMP_DIR, FILE_TTL_MINUTES } from '../config/storage.js'
import {
  IMAGE_TOOLS,
  TARGET_FORMATS,
  detectFormat,
  describeOutput,
  runImageTool,
} from '../services/imageService.js'
import {
  DOC_TOOLS,
  detectDocType,
  convertWordToPdf,
  compressPdf,
} from '../services/documentService.js'
import { getUsage } from '../services/usageService.js'
import { PLANS, BATCH_CAPS } from '../config/plans.js'
import { lookupGeo } from '../utils/ip.js'
import { mergePdfs, imagesToPdf } from '../services/pdfService.js'
import { zipFiles } from '../services/zipService.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

class HttpError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

const safeUnlink = (p) => (p ? fs.unlink(p).catch(() => {}) : Promise.resolve())

function fail(res, status, message, code) {
  return res.status(status).json({ success: false, code, message })
}

// History, downloads and deletes are for signed-in users only.
function requireUser(req, res) {
  if (req.account.userId) return req.account.userId
  fail(res, 401, 'Sign up or log in to download your files.', 'LOGIN_REQUIRED')
  return null
}

function toJob(row) {
  return {
    id: Number(row.id),
    tool: row.tool,
    originalName: row.original_name,
    outputName: row.output_name,
    inputBytes: Number(row.input_bytes),
    outputBytes: row.output_bytes == null ? null : Number(row.output_bytes),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    downloadable: Boolean(row.stored_name) && new Date(row.expires_at) > new Date(),
  }
}

const safeBase = (name) =>
  path.parse(name || '').name.replace(/[^\w.\- ]+/g, '_').slice(0, 100) || 'file'

const collectFiles = (req) => [...(req.files?.file || []), ...(req.files?.files || [])]

// A "plan" says what the output will be and how to produce it.
async function planImage(tool, req, inputPath, batch = false) {
  const def = IMAGE_TOOLS[tool]

  let inputFormat = null
  try {
    inputFormat = await detectFormat(inputPath)
  } catch {
    // not a readable image
  }
  if (!def.accepts.includes(inputFormat)) {
    throw new HttpError(400, 'This tool does not accept that file. It may be damaged or the wrong type.')
  }

  const target = req.body.target
  if (tool === 'convert-image') {
    if (!TARGET_FORMATS.includes(target)) throw new HttpError(400, 'Choose a format to convert to.')
    // A single file already in the chosen format is an obvious mistake. In a batch it is simply re-saved.
    if (target === inputFormat && !batch) {
      throw new HttpError(400, 'That image is already in this format. Choose a different one.')
    }
  }

  return {
    ext: describeOutput(tool, inputFormat, target).ext,
    suffix: tool === 'compress-image' ? '-compressed' : '',
    run: (outputPath) =>
      runImageTool({ tool, inputPath, outputPath, inputFormat, quality: req.body.quality, target }),
  }
}

async function planDocument(tool, req, inputPath) {
  const def = DOC_TOOLS[tool]

  const type = await detectDocType(inputPath).catch(() => null)
  if (!def.accepts.includes(type)) throw new HttpError(400, def.reject)

  return {
    ext: 'pdf',
    suffix: def.suffix,
    run: (outputPath) =>
      tool === 'word-to-pdf'
        ? convertWordToPdf({ inputPath, type, outputPath })
        : compressPdf({ inputPath, outputPath, level: req.body.level }),
  }
}

function planSingle(tool, req, inputPath, batch = false) {
  if (IMAGE_TOOLS[tool]) return planImage(tool, req, inputPath, batch)
  if (DOC_TOOLS[tool]) return planDocument(tool, req, inputPath)
  throw new HttpError(400, 'Unknown tool.')
}

// Tools that combine several files into one PDF.
const MULTI_TOOLS = {
  'merge-pdf': { kind: 'pdf', accepts: ['pdf'], min: 2, outputName: 'merged.pdf' },
  'images-to-pdf': {
    kind: 'image',
    accepts: ['jpeg', 'png', 'webp', 'heic'],
    min: 1,
    outputName: 'images.pdf',
  },
}

async function planMulti(tool, files, plan) {
  const def = MULTI_TOOLS[tool]

  if (!plan.mergeFiles) {
    throw new HttpError(403, 'Sign up free to use this tool.', 'TOOL_NOT_ALLOWED')
  }
  if (files.length < def.min) throw new HttpError(400, `Add at least ${def.min} files.`)
  if (files.length > plan.mergeFiles) {
    throw new HttpError(
      400,
      `You can combine up to ${plan.mergeFiles} files at once on your plan.`,
      'TOO_MANY_FILES'
    )
  }

  for (const file of files) {
    const kind =
      def.kind === 'pdf'
        ? await detectDocType(file.path).catch(() => null)
        : await detectFormat(file.path).catch(() => null)
    if (!def.accepts.includes(kind)) {
      throw new HttpError(400, `"${file.originalname}" is not a supported file for this tool.`)
    }
  }

  const paths = files.map((f) => f.path)
  return {
    ext: 'pdf',
    outputName: def.outputName,
    run: (outputPath) =>
      def.kind === 'pdf' ? mergePdfs(paths, outputPath) : imagesToPdf(paths, outputPath),
  }
}

// Several files through one single-file tool, delivered as a ZIP. Premium only.
async function planBatch(tool, files, req, plan) {
  if (plan.batchFiles <= 1) {
    throw new HttpError(
      403,
      'Processing several files at once is a Premium feature.',
      'BATCH_NOT_ALLOWED'
    )
  }
  const cap = Math.min(plan.batchFiles, BATCH_CAPS[tool] ?? Infinity)
  if (files.length > cap) {
    throw new HttpError(400, `You can process up to ${cap} files at once with this tool.`, 'TOO_MANY_FILES')
  }

  const items = []
  for (const file of files) {
    try {
      items.push({ file, plan: await planSingle(tool, req, file.path, true) })
    } catch (err) {
      items.push({ file, error: err instanceof HttpError ? err.message : 'could not be read' })
    }
  }
  if (items.every((item) => item.error)) throw new HttpError(400, items[0].error)

  return {
    ext: 'zip',
    outputName: `fileforge-${files.length}-files.zip`,
    async run(outputPath) {
      const workDir = path.join(TMP_DIR, randomUUID())
      await fs.mkdir(workDir)

      try {
        const used = new Set()
        const entries = []
        const notes = []

        for (const item of items) {
          if (item.error) {
            notes.push(`${item.file.originalname}: ${item.error}`)
            continue
          }

          const base = safeBase(item.file.originalname)
          let name = `${base}${item.plan.suffix}.${item.plan.ext}`
          for (let n = 2; used.has(name.toLowerCase()); n++) {
            name = `${base}${item.plan.suffix}-${n}.${item.plan.ext}`
          }
          used.add(name.toLowerCase())

          const target = path.join(workDir, name)
          try {
            await item.plan.run(target)
            entries.push({ path: target, name })
          } catch (err) {
            if (err.code === 'TOOL_MISSING') throw err
            console.error('batch item failed:', err.message)
            notes.push(`${item.file.originalname}: could not be processed`)
          }
        }

        if (!entries.length) throw new HttpError(500, 'None of the files could be processed.')

        if (notes.length) {
          const notePath = path.join(workDir, '_not-processed.txt')
          await fs.writeFile(notePath, notes.join('\n'))
          entries.push({ path: notePath, name: '_not-processed.txt' })
        }

        await zipFiles(entries, outputPath)
      } finally {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {})
      }
    },
  }
}

export async function processFile(req, res) {
  const files = collectFiles(req)
  let outputPath

  try {
    if (!files.length) throw new HttpError(400, 'No file uploaded.')

    const { account } = req
    if (req.user && !account.userId) {
      throw new HttpError(401, 'Your account is not set up yet. Log in again.')
    }

    const usage = await getUsage(req)
    if (usage.remaining === 0) {
      throw new HttpError(
        429,
        account.userId
          ? `You have used all ${usage.limit} conversions for today. Upgrade to Premium for unlimited conversions.`
          : 'You have used your free conversions for today. Create a free account to get more.',
        'LIMIT_REACHED'
      )
    }

    const plan = PLANS[account.plan]
    const tool = req.body.tool

    // Guests may only use some tools. This is checked here so it cannot be bypassed in the browser.
    if (plan.tools && !plan.tools.includes(tool)) {
      throw new HttpError(
        403,
        'Sign up free to use this tool. Guests can use the image tools.',
        'TOOL_NOT_ALLOWED'
      )
    }

    if (files.some((f) => f.size > usage.maxBytes)) {
      throw new HttpError(
        413,
        `A file is larger than the ${Math.round(usage.maxBytes / 1024 / 1024)} MB limit for your plan.`,
        'FILE_TOO_LARGE'
      )
    }
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
    if (totalBytes > plan.maxTotalBytes) {
      throw new HttpError(
        413,
        `The files add up to more than the ${Math.round(plan.maxTotalBytes / 1024 / 1024)} MB limit for your plan.`,
        'FILE_TOO_LARGE'
      )
    }

    let result
    if (MULTI_TOOLS[tool]) {
      result = await planMulti(tool, files, plan)
    } else if (!IMAGE_TOOLS[tool] && !DOC_TOOLS[tool]) {
      throw new HttpError(400, 'Unknown tool.')
    } else if (files.length > 1) {
      result = await planBatch(tool, files, req, plan)
    } else {
      const single = await planSingle(tool, req, files[0].path)
      result = {
        ext: single.ext,
        outputName: `${safeBase(files[0].originalname)}${single.suffix}.${single.ext}`,
        run: single.run,
      }
    }

    const storedName = `${randomUUID()}.${result.ext}`
    outputPath = path.join(OUT_DIR, storedName)

    await result.run(outputPath)

    const geo = lookupGeo(req.clientIp)
    const outputBytes = (await fs.stat(outputPath)).size

    const { rows } = await pool.query(
      `INSERT INTO jobs
        (user_id, guest_id, ip, country, city, tool, original_name, output_name, stored_name, input_bytes, output_bytes, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW() + ($12 || ' minutes')::interval)
       RETURNING *`,
      [
        account.userId || null,
        account.userId ? null : req.guestId,
        (req.clientIp || '').slice(0, 64) || null,
        geo.country,
        geo.city,
        tool,
        files.length > 1 ? `${files.length} files` : files[0].originalname.slice(0, 255),
        result.outputName,
        storedName,
        totalBytes,
        outputBytes,
        String(FILE_TTL_MINUTES),
      ]
    )

    return res.status(201).json({
      success: true,
      job: toJob(rows[0]),
      usage: await getUsage(req),
    })
  } catch (err) {
    await safeUnlink(outputPath)

    if (err instanceof HttpError) return fail(res, err.status, err.message, err.code)

    console.error('processFile error:', err)
    if (err.code === 'TOOL_MISSING') {
      console.error('Set SOFFICE_PATH or GS_PATH in server/.env to the full path of the program.')
      return fail(res, 503, 'This tool is not set up on the server yet.')
    }
    if (err.killed) {
      return fail(res, 504, 'This took too long to process. Try fewer or smaller files.')
    }
    return fail(res, 500, 'We could not process these files. They may be damaged or protected by a password.')
  } finally {
    await Promise.all(files.map((f) => safeUnlink(f.path)))
  }
}

export async function getHistory(req, res) {
  try {
    const userId = requireUser(req, res)
    if (!userId) return

    const { rows } = await pool.query(
      `SELECT * FROM jobs WHERE user_id = $1 AND status <> 'deleted'
       ORDER BY created_at DESC LIMIT 20`,
      [userId]
    )
    return res.json({ success: true, jobs: rows.map(toJob) })
  } catch (err) {
    console.error('getHistory error:', err)
    return fail(res, 500, 'Could not load your history.')
  }
}

export async function downloadFile(req, res) {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return fail(res, 400, 'Invalid file.')

    const userId = requireUser(req, res)
    if (!userId) return

    // Email and password accounts must confirm their email first.
    if (req.user?.email_verified === false) {
      return fail(
        res,
        403,
        'Verify your email to download your files. Check your inbox for the link.',
        'EMAIL_NOT_VERIFIED'
      )
    }

    const { rows } = await pool.query(
      'SELECT * FROM jobs WHERE id = $1 AND user_id = $2',
      [id, userId]
    )
    const job = rows[0]

    if (!job || !toJob(job).downloadable) {
      return fail(res, 404, 'This file is no longer available. Files are kept for 1 hour.')
    }

    const filePath = path.join(OUT_DIR, path.basename(job.stored_name))
    res.download(filePath, job.output_name, (err) => {
      if (err && !res.headersSent) fail(res, 404, 'This file is no longer available.')
    })
  } catch (err) {
    console.error('downloadFile error:', err)
    return fail(res, 500, 'Download failed.')
  }
}

export async function deleteFile(req, res) {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return fail(res, 400, 'Invalid file.')

    const userId = requireUser(req, res)
    if (!userId) return

    const { rows } = await pool.query(
      `SELECT stored_name FROM jobs WHERE id = $1 AND user_id = $2 AND status <> 'deleted'`,
      [id, userId]
    )
    if (!rows[0]) return fail(res, 404, 'Not found.')

    // Keep the row (so deleting history cannot reset the daily limit), remove the file.
    await pool.query(
      `UPDATE jobs SET status = 'deleted', stored_name = NULL WHERE id = $1`,
      [id]
    )
    if (rows[0].stored_name) {
      await safeUnlink(path.join(OUT_DIR, path.basename(rows[0].stored_name)))
    }
    return res.json({ success: true })
  } catch (err) {
    console.error('deleteFile error:', err)
    return fail(res, 500, 'Could not delete this file.')
  }
}

export async function getUsageInfo(req, res) {
  try {
    if (req.user && !req.account.userId) {
      return fail(res, 401, 'Your account is not set up yet. Log in again.')
    }
    return res.json({ success: true, usage: await getUsage(req) })
  } catch (err) {
    console.error('getUsageInfo error:', err)
    return fail(res, 500, 'Could not load usage.')
  }
}

// After signing up or logging in, attach the files made as a guest to the account.
export async function claimGuestJobs(req, res) {
  try {
    const userId = requireUser(req, res)
    if (!userId) return

    const guestId = req.body?.guestId
    if (typeof guestId !== 'string' || !UUID_RE.test(guestId)) {
      return res.json({ success: true, claimed: 0 })
    }

    const result = await pool.query(
      'UPDATE jobs SET user_id = $1 WHERE guest_id = $2 AND user_id IS NULL',
      [userId, guestId]
    )
    return res.json({ success: true, claimed: result.rowCount })
  } catch (err) {
    console.error('claimGuestJobs error:', err)
    return fail(res, 500, 'Could not link your files.')
  }
}