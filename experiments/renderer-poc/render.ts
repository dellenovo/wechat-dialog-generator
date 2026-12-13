import { createServer, type ViteDevServer } from 'vite'
import { chromium, type Browser } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ChatRenderData, RenderChatToImageOptions, RenderChatToImageResult } from './types'

const pocRoot = path.dirname(fileURLToPath(import.meta.url))

async function startPocServer(): Promise<{ server: ViteDevServer; baseURL: string }> {
  const server = await createServer({
    configFile: path.join(pocRoot, 'vite.config.ts'),
    server: { port: 5188, strictPort: true },
  })
  await server.listen()
  const urls = server.resolvedUrls?.local
  const baseURL = urls?.[0] ?? 'http://127.0.0.1:5188/'
  return { server, baseURL }
}

/**
 * Render chat fixture data through the real `PhonePreview` React tree and
 * capture the phone container with Playwright.
 *
 * Returns an absolute PNG path by default, or a Buffer when `returnBuffer` is set.
 */
export async function renderChatToImage(
  data: ChatRenderData,
  options: RenderChatToImageOptions = {},
): Promise<RenderChatToImageResult> {
  const layout = options.layout ?? 'long'
  const {
    outputPath,
    returnBuffer = false,
    viewport = layout === 'long' ? { width: 1200, height: 2400 } : { width: 420, height: 900 },
    deviceScaleFactor = layout === 'long' ? 1 : 3,
    selector = layout === 'long' ? '.wc-phone' : '.wc-phone-wrap',
    baseURL: providedBaseURL,
    timeoutMs = 30_000,
  } = options

  let server: ViteDevServer | undefined
  let browser: Browser | undefined
  let ownedServer = false

  try {
    let baseURL = providedBaseURL
    if (!baseURL) {
      const started = await startPocServer()
      server = started.server
      baseURL = started.baseURL
      ownedServer = true
    }

    // Prefer system Chrome on this Mac worker so we do not block on a Chromium CDN
    // download. Override with PLAYWRIGHT_CHANNEL or CHROMIUM_PATH when needed.
    const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'darwin' ? 'chrome' : undefined)
    const executablePath = process.env.CHROMIUM_PATH || undefined
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : channel ? { channel } : {}),
    })
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor,
      // Keep locale/fonts closer to the Chinese product UI on this Mac worker.
      locale: 'zh-CN',
    })
    const page = await context.newPage()

    await page.addInitScript(payload => {
      ;(window as unknown as { __RENDERER_POC_DATA__: unknown }).__RENDERER_POC_DATA__ = payload
      ;(window as unknown as { __RENDERER_POC_READY__: boolean }).__RENDERER_POC_READY__ = false
    }, data)

    await page.goto(baseURL, { waitUntil: 'networkidle', timeout: timeoutMs })
    await page.waitForFunction(() => (window as unknown as { __RENDERER_POC_READY__?: boolean }).__RENDERER_POC_READY__ === true, null, {
      timeout: timeoutMs,
    })
    await page.waitForSelector('.wc-phone', { state: 'visible', timeout: timeoutMs })

    if (layout === 'long') {
      // Mirror capture-chat longshot: remove 1/3 preview scale and release chat scroll.
      await page.evaluate(() => {
        const phone = document.querySelector('.wc-phone') as HTMLElement | null
        const wrap = document.querySelector('.wc-phone-wrap') as HTMLElement | null
        const content = document.querySelector('.wc-phone-content') as HTMLElement | null
        const body = document.querySelector('.wc-chat-body') as HTMLElement | null
        const bottom = document.querySelector('.wc-bottom') as HTMLElement | null
        if (!phone || !wrap || !content || !body || !bottom) throw new Error('phone chrome missing')
        content.style.transform = 'none'
        wrap.style.width = '1125px'
        wrap.style.height = 'auto'
        wrap.style.overflow = 'visible'
        wrap.style.borderRadius = '0'
        wrap.style.boxShadow = 'none'
        phone.style.height = 'auto'
        phone.style.overflow = 'visible'
        body.style.position = 'relative'
        body.style.top = 'auto'
        body.style.bottom = 'auto'
        body.style.overflowY = 'visible'
        body.style.height = 'auto'
        bottom.style.position = 'relative'
        bottom.style.bottom = 'auto'
      })
      await new Promise(r => setTimeout(r, 80))
    } else {
      await page.evaluate(() => {
        const body = document.querySelector('.wc-chat-body') as HTMLElement | null
        if (body) body.scrollTop = 0
      })
      await new Promise(r => setTimeout(r, 80))
    }

    const target = page.locator(selector).first()
    const png = await target.screenshot({ type: 'png', animations: 'disabled' })

    if (outputPath) {
      const absolute = path.resolve(outputPath)
      await mkdir(path.dirname(absolute), { recursive: true })
      await writeFile(absolute, png)
      if (returnBuffer) return Buffer.from(png)
      return absolute
    }

    if (returnBuffer) return Buffer.from(png)

    const fallback = path.resolve(pocRoot, 'demo', `chat-${Date.now()}.png`)
    await mkdir(path.dirname(fallback), { recursive: true })
    await writeFile(fallback, png)
    return fallback
  } finally {
    await browser?.close()
    if (ownedServer && server) await server.close()
  }
}

async function inlineLocalMapImages(data: ChatRenderData, fixtureDir: string): Promise<ChatRenderData> {
  const { readFile } = await import('node:fs/promises')
  const messages = await Promise.all(
    data.messages.map(async message => {
      const mapImage = message.params?.mapImage
      if (!mapImage || mapImage.startsWith('data:') || /^https?:\/\//i.test(mapImage)) {
        return message
      }
      const absolute = path.resolve(fixtureDir, mapImage)
      const bytes = await readFile(absolute)
      const ext = path.extname(absolute).toLowerCase()
      const mime =
        ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png'
      return {
        ...message,
        params: {
          ...message.params,
          mapImage: `data:${mime};base64,${bytes.toString('base64')}`,
        },
      }
    }),
  )
  return { ...data, messages }
}

/** CLI / programmatic helper: load JSON fixture from disk. */
export async function loadFixture(fixturePath = path.join(pocRoot, 'fixture.json')): Promise<ChatRenderData> {
  const { readFile } = await import('node:fs/promises')
  const absolute = path.resolve(fixturePath)
  const data = JSON.parse(await readFile(absolute, 'utf8')) as ChatRenderData
  return inlineLocalMapImages(data, path.dirname(absolute))
}
