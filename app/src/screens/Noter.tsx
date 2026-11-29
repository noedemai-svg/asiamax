import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'
import { TRIP_MEMBERS, type Person } from '../lib/person'

type QueuePlace = {
  id: string
  name_en: string
  category: string
  zone: { name_en: string } | { name_en: string }[] | null
}

type RatingsState = { mine: number | null; partner: number | null }

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

function zoneName(zone: QueuePlace['zone']): string | null {
  if (!zone) return null
  return Array.isArray(zone) ? (zone[0]?.name_en ?? null) : zone.name_en
}

export function Noter({ person }: { person: Person }) {
  const [queue, setQueue] = useState<QueuePlace[] | null>(null)
  const [ratings, setRatings] = useState<RatingsState>({ mine: null, partner: null })
  const [lastAction, setLastAction] = useState<{ placeId: string; previousStars: number | null } | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function loadQueue() {
    const { data: allPlaces, error } = await supabase
      .from('place')
      .select('id, name_en, category, zone:zone_id(name_en)')
      .eq('out_of_trip', false)
    if (error) {
      setStatus(error.message)
      return
    }
    const { data: myRatings } = await supabase.from('rating').select('place_id').eq('person_id', person.id)
    const ratedIds = new Set((myRatings ?? []).map((r) => r.place_id))
    setQueue((allPlaces ?? []).filter((p) => !ratedIds.has(p.id)) as QueuePlace[])
  }

  useEffect(() => {
    loadQueue()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person.id])

  const current = queue && queue.length > 0 ? queue[0] : null

  useEffect(() => {
    if (!current) return
    let cancelled = false

    async function loadRatings() {
      const { data } = await supabase.from('rating').select('person_id, stars').eq('place_id', current!.id)
      if (cancelled) return
      const mine = data?.find((r) => r.person_id === person.id)?.stars ?? null
      const partner = data?.find((r) => r.person_id !== person.id)?.stars ?? null
      setRatings({ mine, partner })
    }
    loadRatings()

    const channel = supabase
      .channel(`rating-${current.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rating', filter: `place_id=eq.${current.id}` },
        () => loadRatings(),
      )
      .subscribe()

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [current?.id, person.id])

  async function rate(stars: number) {
    if (!current) return
    setStatus(null)
    const previousStars = ratings.mine
    const { data, error } = await supabase
      .from('rating')
      .upsert({ place_id: current.id, person_id: person.id, stars }, { onConflict: 'place_id,person_id' })
      .select('id')
      .single()
    if (error || !data) {
      setStatus(error?.message ?? 'Erreur')
      return
    }
    await supabase.from('rating_history').insert({ rating_id: data.id, stars_before: previousStars, stars_after: stars })
    setLastAction({ placeId: current.id, previousStars })
    setQueue((q) => (q ? q.slice(1) : q))
  }

  async function undo() {
    if (!lastAction) return
    const { placeId, previousStars } = lastAction
    if (previousStars === null) {
      const { error } = await supabase.from('rating').delete().eq('place_id', placeId).eq('person_id', person.id)
      if (error) {
        setStatus(error.message)
        return
      }
    } else {
      const { data, error } = await supabase
        .from('rating')
        .update({ stars: previousStars })
        .eq('place_id', placeId)
        .eq('person_id', person.id)
        .select('id')
        .single()
      if (error || !data) {
        setStatus(error?.message ?? 'Erreur')
        return
      }
      await supabase.from('rating_history').insert({ rating_id: data.id, stars_before: null, stars_after: previousStars })
    }
    setLastAction(null)
    await loadQueue()
  }

  if (!queue) return <p style={{ padding: 16 }}>Chargement...</p>
  if (!current) return <p style={{ padding: 16 }}>Tout est noté pour l'instant !</p>

  const partnerName = TRIP_MEMBERS.find((m) => m.email !== person.email)?.name ?? '?'

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
      <h2 style={{ color: categoryColor(current.category) }}>{current.name_en}</h2>
      <p>
        {categoryLabel(current.category)} · {zoneName(current.zone) ?? 'zone inconnue'}
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => rate(n)}
            style={{ fontWeight: ratings.mine === n ? 700 : 400 }}
          >
            {'★'.repeat(n)}
          </button>
        ))}
      </div>
      <p>
        Toi : {ratings.mine ? '★'.repeat(ratings.mine) : 'pas encore noté'} · {partnerName} :{' '}
        {ratings.partner ? '★'.repeat(ratings.partner) : 'pas encore noté'}
      </p>
      <button type="button" disabled={!lastAction} onClick={undo}>
        Annuler la dernière note
      </button>
      {status && <p>{status}</p>}
    </div>
  )
}
