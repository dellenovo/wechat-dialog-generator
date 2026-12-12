import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PocApp } from './PocApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PocApp />
  </StrictMode>,
)
