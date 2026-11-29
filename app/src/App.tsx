import { useState } from 'react'
import './App.css'
import { MapCanvas, type MapMarker } from './lib/MapCanvas'
import { usePlaces, type PlaceSummary } from './lib/places'
import { categoryColor, type Category } from './lib/categories'
import { Carte } from './screens/Carte'
import { Ajouter } from './screens/Ajouter'
import { Fiche } from './screens/Fiche'

const TABS = [
  { key: 'carte', label: 'Carte' },
  { key: 'ajouter', label: 'Ajouter' },
] as const

function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('carte')
  const { places, error, reload } = usePlaces()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [ficheId, setFicheId] = useState<string | null>(null)
  const [addPosition, setAddPosition] = useState<{ lng: number; lat: number } | null>(null)
  const [addCategory, setAddCategory] = useState<Category>('manger')

  if (ficheId) {
    return (
      <Fiche
        placeId={ficheId}
        onBack={() => setFicheId(null)}
        onDeleted={() => {
          setFicheId(null)
          setSelectedId(null)
          reload()
        }}
      />
    )
  }

  const markers: MapMarker[] =
    tab === 'carte'
      ? places.map((p) => ({ id: p.id, lng: p.lng, lat: p.lat, color: categoryColor(p.category) }))
      : addPosition
        ? [{ lng: addPosition.lng, lat: addPosition.lat, color: categoryColor(addCategory) }]
        : []

  const selected: PlaceSummary | null = places.find((p) => p.id === selectedId) ?? null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100svh' }}>
      <div style={{ position: 'relative', flex: 1 }}>
        {/* Une seule carte, montée une fois : changer d'onglet ne la recharge pas. */}
        <MapCanvas
          center={[105, 30]}
          zoom={3}
          markers={markers}
          onClick={tab === 'ajouter' ? setAddPosition : undefined}
          onMarkerClick={tab === 'carte' ? setSelectedId : undefined}
        />
        {error && (
          <p style={{ position: 'absolute', top: 8, left: 8, right: 8, background: 'var(--color-bg)', padding: 8 }}>
            {error}
          </p>
        )}
        {tab === 'carte' && (
          <Carte selected={selected} onOpenFiche={setFicheId} onClose={() => setSelectedId(null)} />
        )}
        {tab === 'ajouter' && (
          <Ajouter
            position={addPosition}
            category={addCategory}
            onCategoryChange={setAddCategory}
            onAdded={() => {
              setAddPosition(null)
              reload()
            }}
          />
        )}
      </div>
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
