import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type PersonRatings = { noe: number | null; hugo: number | null }
export type PlaceRatings = Record<string, PersonRatings>

export function commonRating(r: PersonRatings | undefined): number | null {
  if (!r) return null
  const given = [r.noe, r.hugo].filter((v): v is number => v !== null)
  if (given.length === 0) return null
  return given.reduce((a, b) => a + b, 0) / given.length
}

export function isVeryDifferent(r: PersonRatings | undefined): boolean {
  if (!r || r.noe === null || r.hugo === null) return false
  return Math.abs(r.noe - r.hugo) >= 2
}

export function useRatingsMap(): PlaceRatings {
  const [ratings, setRatings] = useState<PlaceRatings>({})

  const reload = useCallback(() => {
    supabase
      .from('rating')
      .select('place_id, stars, person:person_id(name)')
      .then(({ data }) => {
        const map: PlaceRatings = {}
        for (const row of data ?? []) {
          const person = Array.isArray(row.person) ? row.person[0] : row.person
          const entry = map[row.place_id] ?? { noe: null, hugo: null }
          if (person?.name === 'Noé') entry.noe = row.stars
          else if (person?.name === 'Hugo') entry.hugo = row.stars
          map[row.place_id] = entry
        }
        setRatings(map)
      })
  }, [])

  useEffect(() => {
    reload()
    const channel = supabase
      .channel('ratings-all')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rating' }, reload)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [reload])

  return ratings
}
