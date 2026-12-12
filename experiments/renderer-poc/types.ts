import type { ChatMessage, ChatUser, PhoneSettings } from '../../src/types'

/** Original project chat snapshot shape used by PhonePreview / batch capture. */
export interface ChatRenderData {
  users: ChatUser[]
  messages: ChatMessage[]
  settings: PhoneSettings
  selfId: number | null
}

export interface RenderChatToImageOptions {
  /** Absolute or relative path for the PNG. Ignored when `returnBuffer` is true and no path is set. */
  outputPath?: string
  /** When true, resolve with a PNG Buffer (still writes `outputPath` if provided). */
  returnBuffer?: boolean
  /**
   * `phone` — standard 375×812 (× deviceScaleFactor) wrap, may clip tall chats.
   * `long` — expand like product longshot so the full conversation is visible (PoC default).
   */
  layout?: 'phone' | 'long'
  /** Playwright viewport CSS pixels. */
  viewport?: { width: number; height: number }
  /** Default 1 for `long` (native 1125 CSS px), 3 for `phone` (375×3). */
  deviceScaleFactor?: number
  /** CSS selector for the screenshot target. Defaults depend on `layout`. */
  selector?: string
  /** Base URL of a running PoC Vite server. When omitted, a local server is started. */
  baseURL?: string
  /** Max wait for React + fonts + images. Default 30000ms. */
  timeoutMs?: number
}

export type RenderChatToImageResult = string | Buffer
