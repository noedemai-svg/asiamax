import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type PlaceSummary = {
  id: string
  name_en: string
  category: string
  lat: number
  lng: number
  out_of_trip: boolean
  zone: { name_en: string } | { name_en: string }[] | null
}

export function zoneName(zone: PlaceSummary['zone']): string | null {
  if (!zone) return null
  return Array.isArray(zone) ? (zone[0]?.name_en ?? null) : zone.name_en
}

export function usePlaces(includeOutOfTrip = false) {
  const [places, setPlaces] = useState<PlaceSummary[]>([])
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    let query = supabase
      .from('place')
      .select('id, name_en, category, lat, lng, out_of_trip, zone:zone_id(name_en)')
      .not('lat', 'is', null)
    if (!includeOutOfTrip) query = query.eq('out_of_trip', false)
    query.then(({ data, error }) => {
      if (error) setError(error.message)
      else setPlaces((data ?? []) as PlaceSummary[])
    })
  }, [includeOutOfTrip])

  useEffect(reload, [reload])

  return { places, error, reload }
}
