import { useState } from 'react'
import './App.css'
import { Carte } from './screens/Carte'
import { Ajouter } from './screens/Ajouter'

const TABS = [
  { key: 'carte', label: 'Carte', screen: Carte },
  { key: 'ajouter', label: 'Ajouter', screen: Ajouter },
] as const

function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('carte')
  const Screen = TABS.find((t) => t.key === tab)!.screen

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100svh' }}>
      <Screen />
      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={t.key === tab ? 'active' : ''}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
