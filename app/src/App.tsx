import { useState } from 'react'
import './App.css'
import { MapCanvas, type MapMarker } from './lib/MapCanvas'
import { usePlaces, type PlaceSummary } from './lib/places'
import { categoryColor, type Category } from './lib/categories'
import { useSession } from './lib/auth'
import { usePerson, useAllPersons, TRIP_MEMBERS } from './lib/person'
import { commonRating, useRatingsMap } from './lib/ratings'
import { Carte } from './screens/Carte'
import { Ajouter } from './screens/Ajouter'
import { Fiche } from './screens/Fiche'
import { Noter } from './screens/Noter'
import { Connexion } from './screens/Connexion'

const TABS = [
  { key: 'carte', label: 'Carte' },
  { key: 'noter', label: 'Noter' },
  { key: 'ajouter', label: 'Ajouter' },
] as const

function App() {
  const session = useSession()
  const person = usePerson(session?.user.email)
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('carte')
  const { places, error, reload } = usePlaces()
  const persons = useAllPersons()
  const noeId = persons.find((p) => p.email === TRIP_MEMBERS[0].email)?.id ?? null
  const hugoId = persons.find((p) => p.email === TRIP_MEMBERS[1].email)?.id ?? null
  const { ratings: ratingsMap, error: ratingsError } = useRatingsMap(noeId, hugoId)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [ficheId, setFicheId] = useState<string | null>(null)
  const [addPosition, setAddPosition] = useState<{ lng: number; lat: number } | null>(null)
  const [addCategory, setAddCategory] = useState<Category>('manger')

  if (session === undefined) return null
  if (session === null || !person) return <Connexion />

  if (ficheId) {
    return (
      <Fiche
        placeId={ficheId}
        ratings={ratingsMap[ficheId] ?? { noe: null, hugo: null }}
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
      ? places.map((p) => ({
          id: p.id,
          lng: p.lng,
          lat: p.lat,
          color: categoryColor(p.category),
          starred: (commonRating(ratingsMap[p.id]) ?? 0) >= 2,
        }))
      : tab === 'ajouter' && addPosition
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
        {(error || ratingsError) && (
          <p style={{ position: 'absolute', top: 8, left: 8, right: 8, background: 'var(--color-bg)', padding: 8 }}>
            {error ?? ratingsError}
          </p>
        )}
        {tab === 'carte' && (
          <Carte
            selected={selected}
            ratings={selected ? ratingsMap[selected.id] : undefined}
            onOpenFiche={setFicheId}
            onClose={() => setSelectedId(null)}
          />
        )}
        {tab === 'ajouter' && (
          <Ajouter
            position={addPosition}
            onPositionChange={setAddPosition}
            category={addCategory}
            onCategoryChange={setAddCategory}
            onAdded={() => {
              setAddPosition(null)
              reload()
            }}
          />
        )}
        {tab === 'noter' && (
          <div style={{ position: 'absolute', inset: 0, background: 'var(--color-bg)', overflowY: 'auto' }}>
            <Noter person={person} />
          </div>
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
