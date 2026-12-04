import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'
import { TRIP_MEMBERS, type Person } from '../lib/person'
import { Star, StarRow } from '../lib/Star'
import { useMainPhoto } from '../lib/photos'

type QueuePlace = {
  id: string
  name_en: string
  category: string
  summary: string | null
  price_min: number | null
  price_max: number | null
  currency: string | null
  duration_minutes: number | null
  extra_transport: string | null
  to_confirm: boolean
  review_status: string
  zone: { name_en: string } | { name_en: string }[] | null
}

type RatingsState = { mine: number | null; partner: number | null }

const RATING_OPTIONS = [
  { stars: 1, label: 'Pourquoi pas' },
  { stars: 2, label: 'Envie' },
  { stars: 3, label: 'Incontournable' },
] as const

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

function zoneName(zone: QueuePlace['zone']): string | null {
  if (!zone) return null
  return Array.isArray(zone) ? (zone[0]?.name_en ?? null) : zone.name_en
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  return minutes % 60 === 0 ? `${h} h` : `${h} h ${minutes % 60}`
}

export function Noter({ person }: { person: Person }) {
  const [queue, setQueue] = useState<QueuePlace[] | null>(null)
  const [ratings, setRatings] = useState<RatingsState>({ mine: null, partner: null })
  const [lastAction, setLastAction] = useState<{ placeId: string; previousStars: number | null } | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function loadQueue() {
    const { data: allPlaces, error } = await supabase
      .from('place')
      .select('id, name_en, category, summary, price_min, price_max, currency, duration_minutes, extra_transport, to_confirm, review_status, zone:zone_id(name_en)')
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
  const photo = useMainPhoto(current?.id ?? null)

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

  function skip() {
    setQueue((q) => (q && q.length > 1 ? [...q.slice(1), q[0]] : q))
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

  const chips = [
    zoneName(current.zone),
    (current.price_min || current.price_max) &&
      `≈ ${current.price_min ?? current.price_max}${current.currency ? ` ${current.currency}` : ''} / pers.`,
    current.duration_minutes != null && formatDuration(current.duration_minutes),
    current.extra_transport,
  ].filter((c): c is string => Boolean(c))

  return (
    <div style={{ padding: '20px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: 26, fontWeight: 700 }}>Noter</h1>
        <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{queue.length} restant{queue.length > 1 ? 's' : ''}</span>
      </div>

      <article
        style={{
          background: '#FFFFFF',
          border: '1px solid var(--color-border)',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ height: 220, background: '#2E2925', position: 'relative' }}>
          {photo && <img src={photo.url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
          <span
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              fontSize: 12,
              fontWeight: 600,
              color: '#FFFFFF',
              background: categoryColor(current.category),
              borderRadius: 999,
              padding: '4px 10px',
            }}
          >
            {categoryLabel(current.category)}
          </span>
          {(current.to_confirm || current.review_status !== 'ok') && (
            <span
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                fontSize: 12,
                fontWeight: 600,
                background: '#FBEBC2',
                borderRadius: 999,
                padding: '4px 10px',
              }}
            >
              {current.to_confirm ? 'à confirmer' : 'à vérifier'}
            </span>
          )}
        </div>
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 700, fontFamily: 'var(--font-heading)' }}>{current.name_en}</h2>
          {current.summary && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>{current.summary}</p>}
          {chips.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {chips.map((c, i) => (
                <span key={i} style={{ fontSize: 12, background: '#F1ECE3', borderRadius: 6, padding: '4px 8px' }}>
                  {c}
                </span>
              ))}
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12,
              color: 'var(--color-text-secondary)',
              borderTop: '1px solid #EFEAE1',
              paddingTop: 10,
            }}
          >
            <span>
              {ratings.partner !== null ? (
                <>
                  {partnerName} : <StarRow count={ratings.partner} size={12} />
                </>
              ) : (
                `Note de ${partnerName} : après la tienne`
              )}
            </span>
          </div>
        </div>
      </article>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {RATING_OPTIONS.map((opt) => {
          const topTier = opt.stars === 3
          return (
            <button
              key={opt.stars}
              type="button"
              onClick={() => rate(opt.stars)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                background: topTier ? 'var(--color-ink)' : '#FFFFFF',
                border: topTier ? 'none' : '1px solid #D6CFC3',
                borderRadius: 14,
                padding: '12px 4px',
                minHeight: 72,
                color: topTier ? '#FFFFFF' : 'var(--color-ink)',
              }}
            >
              <span style={{ display: 'flex', gap: 2 }}>
                {[1, 2, 3].map((i) => (
                  <Star key={i} filled={i <= opt.stars} size={18} color={topTier ? 'var(--color-star-2)' : undefined} />
                ))}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{opt.label}</span>
            </button>
          )
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" onClick={skip} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 600, padding: 0 }}>
          Passer, noter plus tard
        </button>
        <button
          type="button"
          disabled={!lastAction}
          onClick={undo}
          style={{
            background: 'none',
            border: 'none',
            fontSize: 13,
            fontWeight: 600,
            color: lastAction ? 'var(--color-accent)' : 'var(--color-text-secondary)',
            padding: 0,
          }}
        >
          Annuler la dernière note
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}>
        <span style={{ width: 8, height: 8, borderRadius: 999, background: '#1E6B50' }} />
        Synchronisé en direct avec {partnerName}
      </div>

      {status && <p style={{ color: 'var(--color-accent)' }}>{status}</p>}
    </div>
  )
}
