# Location share card PoC — analysis (POC 2)

Builds on POC 1 (`experiments/renderer-poc/`). No second chat renderer.

## Code truth (POC 1 + chat path)

| Topic | Finding |
|-------|---------|
| POC1 entry | `experiments/renderer-poc/` — Vite root, `main.tsx` → `PocApp` → `PhonePreview`; `render.ts` / `screenshot.ts`; `npm run poc:render` |
| Schema | `src/types.ts`: `MessageType` includes `location`; `ChatMessage { id, type, senderId, content, params }` with `title` / `address` / `lat` / `lng` / `mapImage` |
| Type render | `PhonePreview.tsx` `ChatBubble.renderContent()` → `LocationMessage` |
| Message list | `messages.map` in `PhonePreview`; `type==='time'` → `TimeNotice`; else `ChatBubble` |
| L/R + spacing | `.wc-dialog` / `.wc-dialog-right`; avatar absolute 123×123; `margin-bottom: 50px` |
| Playwright | `renderChatToImage` + `screenshot.ts`; dual-run hash; system Chrome on macOS |
| Fixture → React | `page.addInitScript` sets `window.__RENDERER_POC_DATA__`; local `mapImage` paths inlined to data URLs in `loadFixture` |
| Map assets | `assets/TEST-map-xinjiekou.png`, `assets/TEST-map-xiaochuniang.png` (synthetic TEST only) |

## Real WeChat location card

Repo has **no** WeChat location-card screenshot/CSS. Conservative native style:

- White rounded share-style card (not green/white speech fill)
- Title + gray address + static map image with red pin overlay
- Left and right use the same white card chrome

## Commands

```bash
npm run poc:render              # POC1 fixture (unchanged)
npm run poc:render:location     # location + mixed chat fixture
```

## Gaps / later real map API

- Swap `params.mapImage` for a static-map URL builder (vendor key, zoom, size, marker)
- Keep card shell unchanged; only the image `src` becomes dynamic
- Backend: store title/address/lat/lng; optionally cache static map bytes; never require live tiles at screenshot time for deterministic export
