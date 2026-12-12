# Renderer PoC — tech analysis (Phase 1)

Repo: `wechat-dialog-generator` on branch base `lifei/poc_1`. Scope: prove chat UI reuse + Playwright-stable screenshot. No LLM/VLM, restaurant, editor/account/payment refactor.

## 1. Overall architecture

- **Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Base UI + Lucide.
- **Shell:** single-spa style workspace in `src/App.tsx` — hash/query workspace routes, IndexedDB project store, account/quota API, batch studio, moments/scenes, export logs.
- **Chat path:** parse/import → local `users` / `messages` / `settings` / `selfId` state → `PhonePreview` → export via `captureChatPhone` → `renderChatCanvas` (html-to-image SVG path).
- **No React Context / Router library** for chat preview. App uses `useState` + hash route helpers (`src/lib/workspace-route.ts`). `PhonePreview` is a pure props component.

## 2. Components that render chat UI

| Role | Path |
|------|------|
| Main chat phone | `src/components/PhonePreview.tsx` (+ `PhonePreview.css`) |
| Status + nav header | `src/components/WechatPhoneHeader.tsx` |
| Message image (export-safe load) | `src/components/CaptureMessageImage.tsx` |
| Bundled chrome icons (data URLs) | `src/lib/phone-chrome.ts` |
| Default avatars | `src/lib/parser.ts` → `getDefaultAvatar` / `bundled-avatars.ts` |
| Types | `src/types.ts` |

**Not chat UI (exclude from PoC):** `MessageEditor`, `ImportPanel`, `UserAvatarManager`, `SettingsPanel`, `AccountDialog`, `PaymentDialog`, `BatchStudio`, `MomentsEditor`, `WechatSceneEditor`, `ToolHome`, growth/reward, export log pages.

`WechatPhoneChrome` is a compact chrome used by non-chat scenes, not the full chat phone.

## 3. Message schema

```ts
// src/types.ts
ChatUser { id, name, avatar }
MessageType = 'text' | 'time' | 'image' | 'voice' | 'redpacket' | 'transfer'
ChatMessage { id, type, senderId, content, params: { duration?, transcript?, amount?, remark? } }
PhoneSettings { platform, time, signal, secondarySignal, simMode, wifiEnabled, battery,
  contactName, unreadCount, selfBubbleColor, otherBubbleColor, backgroundColor, backgroundImage }
```

- **L/R:** `senderId === selfId` → `.wc-dialog-right`.
- **Time separator:** `type: 'time'` → `TimeNotice` (centered notice).
- **Image:** `content` = URL / data URL; placeholder if empty/`placeholder`.
- **Transfer / redpacket:** orange card bubbles; amount/remark in `params`.
- **Voice:** duration width + optional transcript.
- **Group nick:** shown only when `users.length > 2` and not self.
- **Consecutive messages:** every bubble keeps its avatar; spacing is fixed `margin-bottom: 50px` — no WeChat-style avatar collapse.

## 4. Chat UI vs editor / account / payment / quota / business

| Layer | What |
|-------|------|
| Chat UI | `PhonePreview` tree + CSS + phone chrome assets + types |
| Editor | import/editor panels, avatar manager, settings, project panel |
| Account / quota / payment | `account-api`, `AccountDialog`, `PaymentDialog`, debit on export |
| Business / product | analytics, share links, guides, landing, scenes, moments |

Export today couples capture → quota debit in App. Capture libs themselves are browser-DOM only.

## 5. Screenshots today

1. **Product path:** `captureChatPhone` (`src/lib/capture-chat.ts`) expands scaled phone to **1125×2436**, then `renderChatCanvas` (`capture-render.ts`) → `html-to-image` SVG build/decode (`capture-svg*`, `capture-resources`).
2. **Batch:** `batch-chat-render.tsx` mounts offscreen `PhonePreview`, same capture pipeline.
3. **Regression:** `tests/browser/capture-regression.tsx` + `scripts/capture-regression-smoke.mjs` — Playwright/Edge drives the regression page; paths are Windows-codex hardcoded today.
4. **Workspace smoke scripts** also use Playwright for full-page UI shots, not isolated chat-container PNGs.

**PoC choice:** Playwright element screenshot of the chat phone container (not html-to-image), to validate independent reuse + pixel stability without quota/export plumbing.

## 6. Preview size, scale, CSS, fonts

- Logical phone: **1125×2436** (`.wc-phone`), `font-size: 36px` root on phone.
- Preview scale: `.wc-phone-content { transform: scale(1/3) }` → wrap **375×812**.
- Scene tools use a separate **390px** frame (`ScenePreviewFrame`) — not used by chat.
- Fonts: system stack `PingFang SC` / `Microsoft YaHei` / `-apple-system` from `src/index.css` body (and phone inherits).
- Status icons: `public/ios-*.png` via `import.meta.env.BASE_URL`.
- Bubble/chrome icons: inlined in `phone-chrome.ts` (capture-safe offline).

## 7. Reuse as-is vs light adapters

**Reuse as-is**

- `PhonePreview`, `WechatPhoneHeader`, `CaptureMessageImage`
- `PhonePreview.css`, types, `phone-chrome`, `getDefaultAvatar` / bundled avatars
- Public status-bar PNGs

**Light adapters (PoC only)**

- Minimal Vite entry that mounts `PhonePreview` with fixture props (no App)
- Import enough global font CSS (subset of `index.css` or local copy)
- Playwright runner + `renderChatToImage` API
- Fixture JSON using original schema; image messages as data URLs / local public assets
- Optional: disable `onUpdateMessage` so upload/export recovery UI stays idle

**Avoid**

- Pulling App, account, payment, IndexedDB, analytics
- Upgrading React/Vite
- Extracting a formal package yet (directory boundary only)

## 8. Global state / Context / router / editor deps

| Concern | Chat preview dependency |
|---------|-------------------------|
| React Context | None |
| Router | None inside `PhonePreview` |
| Editor state | None — props only |
| Account / quota | None in preview; only App export button path |
| Side effects | Auto-scroll on `messages` change; image remote preflight in `CaptureMessageImage` |

## Recommended minimal reuse plan

1. Bound work under `experiments/renderer-poc/` with its own Vite root + `@` → `../../src`.
2. Fixed fixture: 2 users, nav/settings, L/R text, consecutive same-side, time, image, transfer + redpacket, multiline.
3. Page: render only `PhonePreview`; wait `document.fonts.ready` + images.
4. Playwright: fixed viewport, `deviceScaleFactor: 3`, screenshot `.wc-phone-wrap` (or expanded `.wc-phone`) to `demo/`.
5. Export `renderChatToImage(data, options)` returning path or `Buffer`.
6. `npm run poc:render` — run twice, assert identical PNG bytes (or hash).

## Risks / limitations

- Chinese font metrics depend on host OS fonts (PingFang on macOS).
- Product export still uses html-to-image; PoC Playwright PNGs may differ slightly from product exports.
- No location-share / map message type exists yet.
- `CaptureMessageImage` remote checks need network/CORS; fixture should prefer data URLs.
- Consecutive-avatar collapse is not implemented in this codebase.
