import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'
import type { PersonRatings } from '../lib/ratings'
import { MoyenneBadge, RatingSummary } from '../lib/RatingSummary'
import { listPhotos, uploadPhoto, deletePhoto, MAX_PHOTOS, type Photo } from '../lib/photos'

type PlaceDetail = {
  name_en: string
  name_local: string | null
  name_transcription: string | null
  category: string
  address_local: string | null
  opening_hours: string | null
  closed_days: string | null
  price_min: number | null
  price_max: number | null
  currency: string | null
  duration_minutes: number | null
  best_time: string | null
  extra_transport: string | null
  extra_transport_cost: number | null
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

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${m}`
}

const infoCardStyle: React.CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid var(--color-border)',
  borderRadius: 12,
  padding: '10px 12px',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
}

export function Fiche({
  placeId,
  ratings,
  onBack,
  onDeleted,
}: {
  placeId: string
  ratings: PersonRatings
  onBack: () => void
  onDeleted: () => void
}) {
  const [place, setPlace] = useState<PlaceDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [uploading, setUploading] = useState(false)

  async function handleDelete() {
    if (!confirm('Supprimer ce lieu définitivement ?')) return
    const { error } = await supabase.from('place').delete().eq('id', placeId)
    if (error) {
      setError(error.message)
      return
    }
    onDeleted()
  }

  function reloadPhotos() {
    listPhotos(placeId)
      .then(setPhotos)
      .catch((e) => setError(e.message))
  }

  useEffect(() => {
    supabase
      .from('place')
      .select(
        'name_en, name_local, name_transcription, category, address_local, opening_hours, closed_days, price_min, price_max, currency, duration_minutes, best_time, extra_transport, extra_transport_cost, summary, tips, dishes_to_order, to_confirm, review_status, zone:zone_id(name_en)',
      )
      .eq('id', placeId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setPlace(data as PlaceDetail)
      })
    reloadPhotos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeId])

  async function handleAddPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - photos.length)
    e.target.value = ''
    if (files.length === 0) return
    setUploading(true)
    setError(null)
    for (const file of files) {
      try {
        await uploadPhoto(placeId, file)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Échec de l'envoi de la photo")
      }
    }
    setUploading(false)
    reloadPhotos()
  }

  async function handleDeletePhoto(photo: Photo) {
    try {
      await deletePhoto(photo)
      reloadPhotos()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la suppression')
    }
  }

  const infoCards = place
    ? [
        place.duration_minutes != null && { label: 'Temps à prévoir', value: formatDuration(place.duration_minutes) },
        place.best_time && { label: 'Meilleur moment', value: place.best_time },
        (place.price_min || place.price_max) && {
          label: 'Prix par personne',
          value: `${place.price_min ?? '?'}–${place.price_max ?? '?'} ${place.currency ?? ''}`,
        },
        place.closed_days && { label: 'Jour de fermeture', value: place.closed_days },
      ].filter((c): c is { label: string; value: string } => Boolean(c))
    : []

  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--color-bg)', overflowY: 'auto' }}>
      <div
        style={{
          height: 180,
          background: photos[0] ? undefined : '#33402F',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {photos[0] && (
          <img src={photos[0].url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        )}
        {!photos[0] && (
          <span style={{ color: '#D6DDCF', fontSize: 12 }}>Pas encore de photo</span>
        )}
        <button
          type="button"
          onClick={onBack}
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--color-ink)',
            background: '#FFFFFF',
            border: 'none',
            borderRadius: 999,
            padding: '8px 12px',
          }}
        >
          ← Retour
        </button>
      </div>

      <div style={{ padding: '16px 20px 40px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <p style={{ color: 'var(--color-accent)' }}>{error}</p>}

        {place && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                {place.name_en}
              </h1>
              {place.name_local && (
                <span className="name-local" style={{ fontSize: 15 }}>
                  {place.name_local}
                  {place.name_transcription ? ` · ${place.name_transcription}` : ''}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <MoyenneBadge ratings={ratings} />
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#FFFFFF',
                  background: categoryColor(place.category),
                  borderRadius: 6,
                  padding: '4px 8px',
                }}
              >
                {categoryLabel(place.category)}
              </span>
              <span style={{ fontSize: 12, background: '#F1ECE3', borderRadius: 6, padding: '4px 8px' }}>
                {zoneName(place.zone) ?? 'zone inconnue'}
              </span>
              {place.to_confirm && (
                <span style={{ fontSize: 12, background: '#FBEBC2', borderRadius: 6, padding: '4px 8px' }}>à confirmer</span>
              )}
              {place.review_status !== 'ok' && (
                <span style={{ fontSize: 12, background: '#FBEBC2', borderRadius: 6, padding: '4px 8px' }}>à vérifier</span>
              )}
            </div>

            <RatingSummary ratings={ratings} />

            {place.summary && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h2 style={{ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>
                  Pourquoi y aller
                </h2>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>{place.summary}</p>
              </section>
            )}

            {infoCards.length > 0 && (
              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {infoCards.map((c) => (
                  <div key={c.label} style={infoCardStyle}>
                    <span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{c.label}</span>
                    <span style={{ fontSize: 15, fontWeight: 600 }}>{c.value}</span>
                  </div>
                ))}
              </section>
            )}

            {place.extra_transport && (
              <div style={{ ...infoCardStyle, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>Transport en plus du métro</span>
                <span style={{ fontSize: 14, fontWeight: 600 }}>
                  {place.extra_transport}
                  {place.extra_transport_cost ? ` · ≈ ${place.extra_transport_cost} par personne` : ''}
                </span>
              </div>
            )}

            {place.address_local && <p style={{ margin: 0 }}>{place.address_local}</p>}
            {place.opening_hours && <p style={{ margin: 0 }}>Horaires : {place.opening_hours}</p>}
            {place.tips && <p style={{ margin: 0 }}>Astuces : {place.tips}</p>}
            {place.dishes_to_order && <p style={{ margin: 0 }}>Plats à commander : {place.dishes_to_order}</p>}

            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>
                Photos
              </h2>
              {photos.length > 0 && (
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                  {photos.map((photo) => (
                    <div key={photo.id} style={{ position: 'relative', flex: '0 0 auto' }}>
                      <img src={photo.url} alt="" style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: 10 }} />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(photo)}
                        aria-label="Supprimer la photo"
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 22,
                          height: 22,
                          borderRadius: 999,
                          border: '1px solid var(--color-border)',
                          background: '#FFFFFF',
                          lineHeight: 1,
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {photos.length < MAX_PHOTOS && (
                <label style={{ display: 'inline-block' }}>
                  <input type="file" accept="image/*" multiple onChange={handleAddPhotos} disabled={uploading} style={{ display: 'none' }} />
                  <span
                    style={{
                      display: 'inline-block',
                      border: '1px solid var(--color-border)',
                      padding: '8px 14px',
                      borderRadius: 10,
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {uploading ? 'Envoi...' : 'Ajouter des photos'}
                  </span>
                </label>
              )}
            </section>

            <button
              type="button"
              onClick={handleDelete}
              style={{
                alignSelf: 'flex-start',
                background: 'none',
                border: 'none',
                color: 'var(--color-accent)',
                fontSize: 13,
                fontWeight: 600,
                padding: 0,
              }}
            >
              Supprimer ce lieu
            </button>
          </>
        )}
      </div>
    </div>
  )
}
