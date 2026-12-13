/**
 * CLI: render a chat fixture twice and assert byte-identical PNGs.
 *
 *   npx tsx experiments/renderer-poc/screenshot.ts
 *   npm run poc:render
 *   npm run poc:render:location
 *
 * Optional flags:
 *   --fixture <path>   default: experiments/renderer-poc/fixture.json
 *   --out-dir <path>   default: experiments/renderer-poc/demo
 *   --prefix <name>    output file prefix (default: chat | location)
 */
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadFixture, renderChatToImage } from './render'

const pocRoot = path.dirname(fileURLToPath(import.meta.url))

function sha256(buf: Buffer) {
  return createHash('sha256').update(buf).digest('hex')
}

function readArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag)
  if (index < 0) return undefined
  return process.argv[index + 1]
}

async function main() {
  const fixturePath = path.resolve(readArg('--fixture') ?? path.join(pocRoot, 'fixture.json'))
  const outDir = path.resolve(readArg('--out-dir') ?? path.join(pocRoot, 'demo'))
  const prefix =
    readArg('--prefix') ??
    (path.basename(fixturePath).includes('location') ? 'location' : 'chat')

  await mkdir(outDir, { recursive: true })
  const data = await loadFixture(fixturePath)

  const firstPath = path.join(outDir, `${prefix}-run-1.png`)
  const secondPath = path.join(outDir, `${prefix}-run-2.png`)
  const stablePath = path.join(outDir, `${prefix}-stable.png`)
  const reportName = prefix === 'chat' ? 'render-report.json' : `${prefix}-render-report.json`

  console.log(`[poc:render] fixture=${fixturePath}`)
  console.log(`[poc:render] outDir=${outDir} prefix=${prefix}`)
  console.log('[poc:render] rendering run 1…')
  const out1 = await renderChatToImage(data, { outputPath: firstPath, returnBuffer: true })
  if (!Buffer.isBuffer(out1)) throw new Error('expected PNG buffer from run 1')

  console.log('[poc:render] rendering run 2…')
  const out2 = await renderChatToImage(data, { outputPath: secondPath, returnBuffer: true })
  if (!Buffer.isBuffer(out2)) throw new Error('expected PNG buffer from run 2')

  const hash1 = sha256(out1)
  const hash2 = sha256(out2)
  const report = {
    ok: hash1 === hash2,
    prefix,
    fixture: fixturePath,
    bytes: out1.byteLength,
    sha256_run1: hash1,
    sha256_run2: hash2,
    layout: 'long',
    widthHint: 'long layout: native 1125 CSS-px phone, full conversation height',
    files: {
      run1: firstPath,
      run2: secondPath,
      stable: stablePath,
    },
  }

  if (hash1 !== hash2) {
    await writeFile(path.join(outDir, `${prefix}-diff-report.json`), JSON.stringify(report, null, 2))
    console.error('[poc:render] FAIL: unexpected visual diff between two runs')
    console.error(JSON.stringify(report, null, 2))
    process.exitCode = 1
    return
  }

  await copyFile(firstPath, stablePath)
  await writeFile(path.join(outDir, reportName), JSON.stringify(report, null, 2))
  const header = await readFile(stablePath)
  if (header.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error('stable output is not a PNG')
  }

  console.log('[poc:render] OK — identical PNGs')
  console.log(JSON.stringify(report, null, 2))
}

main().catch(error => {
  console.error('[poc:render] error:', error)
  process.exitCode = 1
})
