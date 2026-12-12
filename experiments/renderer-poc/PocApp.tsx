import { useEffect, useRef, useState } from 'react'
import { PhonePreview } from '../../src/components/PhonePreview'
import type { ChatRenderData } from './types'
import defaultFixture from './fixture.json'
import './poc.css'

declare global {
  interface Window {
    __RENDERER_POC_DATA__?: ChatRenderData
    __RENDERER_POC_READY__?: boolean
  }
}

function readData(): ChatRenderData {
  return (window.__RENDERER_POC_DATA__ ?? defaultFixture) as ChatRenderData
}

export function PocApp() {
  const [data, setData] = useState<ChatRenderData>(() => readData())
  const [ready, setReady] = useState(false)
  const phoneRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const onData = () => setData(readData())
    window.addEventListener('renderer-poc-data', onData)
    return () => window.removeEventListener('renderer-poc-data', onData)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function markReady() {
      await document.fonts.ready
      const root = phoneRef.current
      if (root) {
        const images = [...root.querySelectorAll('img')]
        await Promise.all(
          images.map(
            img =>
              img.complete && img.naturalWidth > 0
                ? Promise.resolve()
                : new Promise<void>(resolve => {
                    img.addEventListener('load', () => resolve(), { once: true })
                    img.addEventListener('error', () => resolve(), { once: true })
                  }),
          ),
        )
        // Match product preview: start at top so the screenshot is deterministic.
        const body = root.querySelector('.wc-chat-body') as HTMLElement | null
        if (body) body.scrollTop = 0
      }
      // One frame after layout/scroll settle.
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      if (!cancelled) {
        window.__RENDERER_POC_READY__ = true
        setReady(true)
      }
    }
    void markReady()
    return () => {
      cancelled = true
      window.__RENDERER_POC_READY__ = false
    }
  }, [data])

  return (
    <div className="poc-page" data-poc="chat">
      <span id="poc-ready" data-ready={ready ? 'true' : 'false'} />
      <PhonePreview
        users={data.users}
        messages={data.messages}
        settings={data.settings}
        selfId={data.selfId}
        phoneRef={phoneRef}
      />
    </div>
  )
}
