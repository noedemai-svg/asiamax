import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { categoryColor, CATEGORIES } from '../lib/categories'
import { commonRating, isVeryDifferent, type PersonRatings } from '../lib/ratings'
import { listPhotos, uploadPhoto, deletePhoto, MAX_PHOTOS, type Photo } from '../lib/photos'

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

function stars(n: number): string {
  return '★'.repeat(n)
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
        'name_en, name_local, name_transcription, category, address_local, opening_hours, price_min, price_max, currency, summary, tips, dishes_to_order, to_confirm, review_status, zone:zone_id(name_en)',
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
        setError(err instanceof Error ? err.message : 'Échec de l\'envoi de la photo')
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

  const common = commonRating(ratings)
  const veryDifferent = isVeryDifferent(ratings)
  const waitingFor = ratings.noe === null ? 'Noé' : ratings.hugo === null ? 'Hugo' : null

  return (
    <div style={{ position: 'absolute', inset: 0, background: 'var(--color-bg)', overflowY: 'auto' }}>
      <div style={{ padding: 16 }}>
        <button type="button" onClick={onBack}>
          ← Retour
        </button>
        {error && <p>{error}</p>}

        {photos.length > 0 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '12px 0' }}>
            {photos.map((photo) => (
              <div key={photo.id} style={{ position: 'relative', flex: '0 0 auto' }}>
                <img src={photo.url} alt="" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 8 }} />
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(photo)}
                  aria-label="Supprimer la photo"
                  style={{ position: 'absolute', top: 2, right: 2 }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {photos.length < MAX_PHOTOS && (
          <label style={{ display: 'inline-block', margin: '8px 0' }}>
            <input type="file" accept="image/*" multiple onChange={handleAddPhotos} disabled={uploading} style={{ display: 'none' }} />
            <span style={{ border: '1px solid var(--color-border)', padding: '6px 12px', borderRadius: 6, cursor: 'pointer' }}>
              {uploading ? 'Envoi...' : 'Ajouter des photos'}
            </span>
          </label>
        )}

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

            <p>
              {common !== null ? `${common.toFixed(1).replace('.', ',')} en moyenne` : 'Pas encore noté'}
              <br />
              Noé {ratings.noe !== null ? stars(ratings.noe) : '(pas encore noté)'}
              {' / '}
              Hugo {ratings.hugo !== null ? stars(ratings.hugo) : '(pas encore noté)'}
              {waitingFor && <> · en attente de {waitingFor}</>}
              {veryDifferent && <> · Avis très différents</>}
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
