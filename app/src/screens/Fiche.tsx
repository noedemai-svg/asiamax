import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'

type PlaceDetail = {
  name_en: string
  name_local: string | null
  name_transcription: string | null
  category: string
  address_local: string | null
  opening_hours: string | null
  price_min: number | null
  price_max: number | null
  currency: string | null
  summary: string | null
  tips: string | null
  dishes_to_order: string | null
  to_confirm: boolean
  review_status: string
  zone: { name_en: string } | { name_en: string }[] | null
}

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

function zoneName(zone: PlaceDetail['zone']): string | null {
  if (!zone) return null
  return Array.isArray(zone) ? (zone[0]?.name_en ?? null) : zone.name_en
}

export function Fiche({
  placeId,
  onBack,
  onDeleted,
}: {
  placeId: string
  onBack: () => void
  onDeleted: () => void
}) {
  const [place, setPlace] = useState<PlaceDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    if (!confirm('Supprimer ce lieu définitivement ?')) return
    const { error } = await supabase.from('place').delete().eq('id', placeId)
    if (error) {
      setError(error.message)
      return
    }
    onDeleted()
  }

  useEffect(() => {
    supabase
      .from('place')
      .select(
        'name_en, name_local, name_transcription, category, address_local, opening_hours, price_min, price_max, currency, summary, tips, dishes_to_order, to_confirm, review_status, zone:zone_id(name_en)',
      )
      .eq('id', placeId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setPlace(data as PlaceDetail)
      })
  }, [placeId])

  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--color-bg)', overflowY: 'auto' }}>
      <div style={{ padding: 16 }}>
        <button type="button" onClick={onBack}>
          ← Retour
        </button>
        {error && <p>{error}</p>}
        {place && (
          <>
            <h1 style={{ color: categoryColor(place.category) }}>{place.name_en}</h1>
            {place.name_local && (
              <p className="name-local">
                {place.name_local}
                {place.name_transcription ? ` (${place.name_transcription})` : ''}
              </p>
            )}
            <p>
              {categoryLabel(place.category)} · {zoneName(place.zone) ?? 'zone inconnue'}
              {place.to_confirm && ' · à confirmer'}
              {place.review_status !== 'ok' && ' · à vérifier'}
            </p>
            {place.address_local && <p>{place.address_local}</p>}
            {place.opening_hours && <p>Horaires : {place.opening_hours}</p>}
            {(place.price_min || place.price_max) && (
              <p>
                Prix par personne : {place.price_min ?? '?'}–{place.price_max ?? '?'} {place.currency ?? ''}
              </p>
            )}
            {place.summary && <p>{place.summary}</p>}
            {place.tips && <p>Astuces : {place.tips}</p>}
            {place.dishes_to_order && <p>Plats à commander : {place.dishes_to_order}</p>}
            <p>
              <button type="button" onClick={handleDelete}>
                Supprimer ce lieu
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
