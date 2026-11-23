import { FileText, FileType2, Image as ImageIcon, Minimize2 } from 'lucide-react'

export const tools = [
  {
    id: 'compress-image',
    guest: true, // guests may use this tool (the server enforces it too)
    group: 'Compress',
    title: 'Compress image',
    description: 'Reduce image file size.',
    icon: Minimize2,
    ready: true,
    exts: ['.jpg', '.jpeg', '.png', '.webp'],
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    hint: `JPG, PNG or WebP`,
    action: 'Compress',
    hasQuality: true,
  },
  {
    id: 'convert-image',
    guest: true, // guests may use this tool (the server enforces it too)
    group: 'Convert',
    title: 'Convert image',
    description: 'Switch between JPG, PNG and WebP.',
    icon: ImageIcon,
    ready: true,
    exts: ['.jpg', '.jpeg', '.png', '.webp'],
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    hint: `JPG, PNG or WebP`,
    action: 'Convert',
    hasTarget: true,
  },
  {
    id: 'word-to-pdf',
    group: 'Convert',
    title: 'Word to PDF',
    description: 'Turn .docx files into PDFs.',
    icon: FileText,
    ready: true,
    exts: ['.docx', '.doc'],
    hint: 'A Word document (.docx or .doc)',
    action: 'Convert to PDF',
  },
  { id: 'pdf-to-word', group: 'Convert', title: 'PDF to Word', description: 'Get an editable document from a PDF.', icon: FileType2, ready: false },
  {
    id: 'compress-pdf',
    group: 'Compress',
    title: 'Compress PDF',
    description: 'Make PDFs easier to send.',
    icon: Minimize2,
    ready: true,
    exts: ['.pdf'],
    hint: 'A PDF file',
    action: 'Compress PDF',
    hasLevel: true,
  },
]

export const toolById = Object.fromEntries(tools.map((t) => [t.id, t]))
