import sharp from 'sharp'
import { resolve, dirname } from 'path'
import { mkdirSync } from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const makeSvg = (size: number) => {
  const fontSize = Math.round(size * 0.45)
  const y = Math.round(size * 0.62)
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <rect width="${size}" height="${size}" fill="#09090b"/>
  <text x="${size / 2}" y="${y}" font-family="monospace,Courier New"
        font-size="${fontSize}" font-weight="bold"
        fill="#5ecfcf" text-anchor="middle">&gt;_</text>
</svg>`)
}

const publicDir = resolve(__dirname, '../public')

async function main() {
  mkdirSync(publicDir, { recursive: true })
  for (const size of [192, 512]) {
    await sharp(makeSvg(size)).resize(size, size).png().toFile(
      `${publicDir}/icon-${size}x${size}.png`
    )
    console.log(`Generated icon-${size}x${size}.png`)
  }
  await sharp(makeSvg(180)).resize(180, 180).png().toFile(
    `${publicDir}/apple-touch-icon.png`
  )
  console.log('Generated apple-touch-icon.png')
}

main().catch(console.error)
