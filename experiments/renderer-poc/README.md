# Renderer PoC

Phase-1 validation: reuse the project's chat phone UI (`PhonePreview`) on a minimal page and screenshot it with Playwright.

## What this is

- Fixed chat fixture (`fixture.json`) using the original `ChatUser` / `ChatMessage` / `PhoneSettings` schema
- Minimal React page — no editor, account, payment, or quota
- `renderChatToImage(data, options)` → PNG path or `Buffer`
- `npm run poc:render` runs the pipeline twice and checks byte identity

See [ANALYSIS.md](./ANALYSIS.md) for architecture notes.

## New dependency

- **`playwright`** (dev): required for the Node screenshot pipeline. Existing smoke scripts already assumed Playwright via hard-coded Windows runtime paths; this PoC declares it properly for local/Mac use.
- Does **not** upgrade React / Vite.

## Run

```bash
# from repo root
npm install
# Optional: bundled Chromium. On macOS the PoC defaults to system Google Chrome
# via Playwright channel "chrome" (override with PLAYWRIGHT_CHANNEL / CHROMIUM_PATH).
# npx playwright install chromium
npm run poc:render
```

Outputs land in `experiments/renderer-poc/demo/`:

- `chat-run-1.png` / `chat-run-2.png` — two consecutive captures
- `chat-stable.png` — copy of run 1 when hashes match
- `render-report.json` — hashes and paths

## Call the TS API

```ts
import { renderChatToImage, loadFixture } from './experiments/renderer-poc/render'

const data = await loadFixture()
const pngPath = await renderChatToImage(data, {
  outputPath: './experiments/renderer-poc/demo/custom.png',
  deviceScaleFactor: 3,
  selector: '.wc-phone-wrap',
})

const buf = await renderChatToImage(data, { returnBuffer: true })
```

## Boundary

This directory is the future Renderer package boundary. It imports from `../../src` but must not modify product editor/account/payment flows.
