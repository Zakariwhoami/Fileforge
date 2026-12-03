import fs from 'node:fs'
import { ZipArchive } from 'archiver'

// entries: [{ path, name }]
export function zipFiles(entries, outputPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath)
    const archive = new ZipArchive({ zlib: { level: 6 } })

    output.on('close', resolve)
    output.on('error', reject)
    archive.on('error', reject)

    archive.pipe(output)
    for (const entry of entries) archive.file(entry.path, { name: entry.name })
    archive.finalize()
  })
}
