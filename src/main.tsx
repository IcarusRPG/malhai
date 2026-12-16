import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/rubik/latin-400.css'
import '@fontsource/rubik/latin-600.css'
import '@fontsource/rubik/latin-700.css'
import './index.css'
import App from './App.tsx'
import { migrarPlano, migrarTriagem } from './app/migracao'

migrarTriagem()
migrarPlano()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Guarda o app no aparelho para abrir sem internet (só no build publicado).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Sem service worker o app continua funcionando, só não abre offline.
    })
  })
}
