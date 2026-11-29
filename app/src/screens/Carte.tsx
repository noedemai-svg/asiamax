import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor } from '../lib/categories'
import { MapCanvas, type MapMarker } from '../lib/MapCanvas'

export function Carte() {
  const [markers, setMarkers] = useState<MapMarker[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('place')
      .select('lat, lng, category')
      .not('lat', 'is', null)
      .then(({ data, error }) => {
        if (error) {
          setError(error.message)
          return
        }
        setMarkers(
          (data ?? [])
            .filter((p) => p.lat != null && p.lng != null)
            .map((p) => ({ lng: p.lng as number, lat: p.lat as number, color: categoryColor(p.category) })),
        )
      })
  }, [])

  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <MapCanvas center={[105, 30]} zoom={3} markers={markers} />
      {error && (
        <p style={{ position: 'absolute', top: 8, left: 8, right: 8, background: 'var(--color-bg)', padding: 8 }}>
          {error}
        </p>
      )}
    </div>
  )
}
