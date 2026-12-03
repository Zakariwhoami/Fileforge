import fs from 'node:fs/promises'
import sharp from 'sharp'

const MAX_PIXELS = 50_000_000
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' }

export const TARGET_FORMATS = ['jpeg', 'png', 'webp']

export const IMAGE_TOOLS = {
  'compress-image': { accepts: ['jpeg', 'png', 'webp'] },
  'convert-image': { accepts: ['jpeg', 'png', 'webp', 'heic'] }, // target chosen by the user
  'heic-to-jpg': { accepts: ['heic'], output: 'jpeg' },
  'jpg-to-png': { accepts: ['jpeg'], output: 'png' },
  'png-to-jpg': { accepts: ['png'], output: 'jpeg' },
}

// iPhone photos are HEIC. Sharp's standard build cannot read them, so they are detected here
// and decoded with the heic-convert package.
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'])

async function isHeic(filePath) {
  const handle = await fs.open(filePath, 'r')
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(16), 0, 16, 0)
    return (
      bytesRead >= 12 &&
      buffer.toString('latin1', 4, 8) === 'ftyp' &&
      HEIC_BRANDS.has(buffer.toString('latin1', 8, 12))
    )
  } finally {
    await handle.close()
  }
}

// Reads the real format from the file's bytes, not from its name or MIME type.
export async function detectFormat(inputPath) {
  if (await isHeic(inputPath)) return 'heic'
  const meta = await sharp(inputPath, { limitInputPixels: MAX_PIXELS }).metadata()
  return meta.format
}

// Returns something sharp can open: the file path, or for HEIC a decoded PNG in memory.
export async function loadSource(inputPath, inputFormat) {
  if (inputFormat !== 'heic') return inputPath
  const { default: convert } = await import('heic-convert')
  const decoded = await convert({ buffer: await fs.readFile(inputPath), format: 'PNG' })
  return Buffer.from(decoded)
}

export function describeOutput(tool, inputFormat, target) {
  const format =
    IMAGE_TOOLS[tool].output || (tool === 'convert-image' ? target : inputFormat)
  return { format, ext: EXT[format] }
}

export async function runImageTool({ tool, inputPath, outputPath, inputFormat, quality, target }) {
  const { format } = describeOutput(tool, inputFormat, target)
  const compressing = tool === 'compress-image'
  const q = Math.min(100, Math.max(10, Number(quality) || 75))

  const source = await loadSource(inputPath, inputFormat)

  // .rotate() applies EXIF orientation. Sharp drops other metadata by default.
  let image = sharp(source, { limitInputPixels: MAX_PIXELS }).rotate()

  if (format === 'jpeg') {
    // JPG has no transparency, so fill transparent areas with white.
    if (!compressing) image = image.flatten({ background: '#ffffff' })
    image = image.jpeg({ quality: compressing ? q : 90, mozjpeg: true })
  } else if (format === 'png') {
    image =
      compressing
        ? image.png({ quality: q, compressionLevel: 9, palette: true })
        : image.png({ compressionLevel: 9 })
  } else {
    image = image.webp({ quality: compressing ? q : 90 })
  }

  await image.toFile(outputPath)
}