import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'
import { MapCanvas, type MapMarker } from '../lib/MapCanvas'
import { Fiche } from './Fiche'

type PlaceSummary = {
  id: string
  name_en: string
  category: string
  lat: number
  lng: number
  zone: { name_en: string } | { name_en: string }[] | null
}

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

function zoneName(zone: PlaceSummary['zone']): string | null {
  if (!zone) return null
  return Array.isArray(zone) ? (zone[0]?.name_en ?? null) : zone.name_en
}

export function Carte() {
  const [places, setPlaces] = useState<PlaceSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [ficheId, setFicheId] = useState<string | null>(null)

  function loadPlaces() {
    supabase
      .from('place')
      .select('id, name_en, category, lat, lng, zone:zone_id(name_en)')
      .not('lat', 'is', null)
      .then(({ data, error }) => {
        if (error) {
          setError(error.message)
          return
        }
        setPlaces((data ?? []) as PlaceSummary[])
      })
  }

  useEffect(loadPlaces, [])

  if (ficheId) {
    return (
      <Fiche
        placeId={ficheId}
        onBack={() => setFicheId(null)}
        onDeleted={() => {
          setFicheId(null)
          setSelectedId(null)
          loadPlaces()
        }}
      />
    )
  }

  const markers: MapMarker[] = places.map((p) => ({
    id: p.id,
    lng: p.lng,
    lat: p.lat,
    color: categoryColor(p.category),
  }))
  const selected = places.find((p) => p.id === selectedId) ?? null

  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <MapCanvas center={[105, 30]} zoom={3} markers={markers} onMarkerClick={setSelectedId} />
      {error && (
        <p style={{ position: 'absolute', top: 8, left: 8, right: 8, background: 'var(--color-bg)', padding: 8 }}>
          {error}
        </p>
      )}
      {selected && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            background: 'var(--color-bg)',
            borderTop: '1px solid var(--color-border)',
            padding: 16,
          }}
        >
          <h2 style={{ color: categoryColor(selected.category) }}>{selected.name_en}</h2>
          <p>
            {categoryLabel(selected.category)} · {zoneName(selected.zone) ?? 'zone inconnue'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setFicheId(selected.id)}>
              Voir la fiche complète
            </button>
            <button type="button" onClick={() => setSelectedId(null)}>
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
