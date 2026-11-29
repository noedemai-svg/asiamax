import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type PersonRatings = { noe: number | null; hugo: number | null }
export type PlaceRatings = Record<string, PersonRatings>

// Seuil à partir duquel une note commune affiche l'étoile sur la carte (2 et 3 -> 2,5 -> étoile ; 2 et 2 -> pas d'étoile).
export const STARRED_THRESHOLD = 2.5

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

/**
 * noeId/hugoId : ids réels de la table `person`. On compare des ids, jamais
 * des noms (un accent mal encodé après un copier-coller suffit à casser une
 * comparaison de chaînes, alors qu'un id ne bouge jamais).
 */
export function useRatingsMap(noeId: string | null, hugoId: string | null) {
  const [ratings, setRatings] = useState<PlaceRatings>({})
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    if (!noeId || !hugoId) return
    supabase
      .from('rating')
      .select('place_id, person_id, stars')
      .then(({ data, error }) => {
        if (error) {
          setError(error.message)
          return
        }
        const map: PlaceRatings = {}
        for (const row of data ?? []) {
          const entry = map[row.place_id] ?? { noe: null, hugo: null }
          if (row.person_id === noeId) entry.noe = row.stars
          else if (row.person_id === hugoId) entry.hugo = row.stars
          map[row.place_id] = entry
        }
        setRatings(map)
      })
  }, [noeId, hugoId])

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

  return { ratings, error }
}
