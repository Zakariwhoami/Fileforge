import fs from 'node:fs/promises'
import sharp from 'sharp'
import { PDFDocument } from 'pdf-lib'
import { detectFormat, loadSource } from './imageService.js'

const A4 = [595.28, 841.89] // points
const MARGIN = 24

// Joins PDFs in the order given. Password-protected PDFs make pdf-lib throw.
export async function mergePdfs(paths, outputPath) {
  const merged = await PDFDocument.create()

  for (const filePath of paths) {
    const source = await PDFDocument.load(await fs.readFile(filePath))
    const pages = await merged.copyPages(source, source.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
  }

  await fs.writeFile(outputPath, await merged.save())
}

// One image per A4 page, in the order given. Landscape images get landscape pages.
export async function imagesToPdf(paths, outputPath) {
  const pdf = await PDFDocument.create()

  for (const filePath of paths) {
    const format = await detectFormat(filePath)
    const source = await loadSource(filePath, format)
    const picture = sharp(source, { limitInputPixels: 50_000_000 }).rotate()

    const isPng = format === 'png'
    const buffer = isPng
      ? await picture.png().toBuffer()
      : await picture.flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer()
    const image = isPng ? await pdf.embedPng(buffer) : await pdf.embedJpg(buffer)

    const landscape = image.width > image.height
    const [pageW, pageH] = landscape ? [A4[1], A4[0]] : A4
    const scale = Math.min(
      (pageW - 2 * MARGIN) / image.width,
      (pageH - 2 * MARGIN) / image.height,
      1 // never enlarge small images
    )
    const w = image.width * scale
    const h = image.height * scale

    const page = pdf.addPage([pageW, pageH])
    page.drawImage(image, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h })
  }

  await fs.writeFile(outputPath, await pdf.save())
}