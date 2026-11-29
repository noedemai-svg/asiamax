import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// shortcut: PWA registerType "autoUpdate" active le nouveau service worker en
// silence, mais ne recharge pas l'onglet déjà ouvert ; sans ça, les 2 iPhones
// resteraient sur une version figée après chaque déploiement.
if ('serviceWorker' in navigator) {
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    location.reload()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
