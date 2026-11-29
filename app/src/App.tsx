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

function MapIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  )
}

function StarIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l2.7 5.6 6.2.9-4.5 4.3 1.1 6.1L12 17l-5.5 2.9 1.1-6.1L3.1 9.5l6.2-.9z" />
    </svg>
  )
}

function AddIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

const TABS = [
  { key: 'carte', label: 'Carte', Icon: MapIcon },
  { key: 'noter', label: 'Noter', Icon: StarIcon },
  { key: 'ajouter', label: 'Ajouter', Icon: AddIcon },
] as const

function App() {
  const session = useSession()
  const person = usePerson(session?.user.email)
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('carte')
  const [showOutOfTrip, setShowOutOfTrip] = useState(false)
  const { places, error, reload } = usePlaces(showOutOfTrip)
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
          color: p.out_of_trip ? '#8A857C' : categoryColor(p.category),
          starred: !p.out_of_trip && (commonRating(ratingsMap[p.id]) ?? 0) >= 2,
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
        {tab === 'carte' && (
          <button
            type="button"
            aria-pressed={showOutOfTrip}
            onClick={() => setShowOutOfTrip((v) => !v)}
            style={{
              position: 'absolute',
              left: 12,
              top: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              background: showOutOfTrip ? 'var(--color-ink)' : '#FFFFFF',
              color: showOutOfTrip ? '#FFFFFF' : 'var(--color-ink)',
              border: showOutOfTrip ? 'none' : '1px solid var(--color-border)',
              borderRadius: 999,
              padding: '6px 12px',
              minHeight: 34,
              boxShadow: 'var(--shadow-float)',
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#8A857C' }} />
            Hors voyage
          </button>
        )}
        {(error || ratingsError) && (
          <p
            style={{
              position: 'absolute',
              top: 56,
              left: 8,
              right: 8,
              background: 'var(--color-bg)',
              padding: 8,
              borderRadius: 8,
            }}
          >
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
          <button key={t.key} type="button" className={t.key === tab ? 'active' : ''} onClick={() => setTab(t.key)}>
            <t.Icon />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
