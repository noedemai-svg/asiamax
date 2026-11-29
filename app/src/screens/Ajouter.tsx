import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, type Category } from '../lib/categories'
import { uploadPhoto, MAX_PHOTOS } from '../lib/photos'
import { searchPlace, type GeocodeResult } from '../lib/geocode'

type Zone = { id: string; name_en: string }

export function Ajouter({
  position,
  onPositionChange,
  category,
  onCategoryChange,
  onAdded,
}: {
  position: { lng: number; lat: number } | null
  onPositionChange: (position: { lng: number; lat: number }) => void
  category: Category
  onCategoryChange: (category: Category) => void
  onAdded: () => void
}) {
  const [zones, setZones] = useState<Zone[]>([])
  const [name, setName] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeocodeResult[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    supabase
      .from('zone')
      .select('id, name_en')
      .then(({ data, error }) => {
        if (error) {
          setStatus(error.message)
          return
        }
        setZones(data ?? [])
        setZoneId((current) => current || (data && data[0]?.id) || '')
      })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!position) {
      setStatus('Touche la carte pour placer le lieu.')
      return
    }
    if (!name.trim() || !zoneId) {
      setStatus('Nom et zone sont obligatoires.')
      return
    }
    setStatus('Enregistrement...')
    const { data, error } = await supabase
      .from('place')
      .insert({
        zone_id: zoneId,
        category,
        kind: 'point',
        name_en: name.trim(),
        lat: position.lat,
        lng: position.lng,
        position_precision: 'approx',
      })
      .select('id')
      .single()
    if (error || !data) {
      setStatus(error?.message ?? 'Erreur')
      return
    }
    if (photos.length > 0) {
      setStatus('Envoi des photos...')
      for (const file of photos) {
        try {
          await uploadPhoto(data.id, file)
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Échec de l'envoi d'une photo")
        }
      }
    }
    setStatus('Lieu ajouté !')
    setName('')
    setPhotos([])
    onAdded()
  }

  function handlePhotosChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS)
    e.target.value = ''
    setPhotos(files)
  }

  async function handleSearch() {
    if (!query.trim()) return
    setSearching(true)
    setStatus(null)
    try {
      setResults(await searchPlace(query.trim()))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Recherche impossible')
    }
    setSearching(false)
  }

  function pickResult(r: GeocodeResult) {
    onPositionChange({ lng: r.lng, lat: r.lat })
    if (!name.trim()) setName(r.name)
    setResults([])
    setQuery('')
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        maxHeight: '70%',
        overflowY: 'auto',
        background: 'var(--color-bg)',
        borderTop: '1px solid var(--color-border)',
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
        <label>
          Chercher un nom ou une adresse
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSearch()
                }
              }}
            />
            <button type="button" onClick={handleSearch} disabled={searching}>
              {searching ? '...' : 'Chercher'}
            </button>
          </div>
        </label>
        {results.length > 0 && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, border: '1px solid var(--color-border)', borderRadius: 6 }}>
            {results.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => pickResult(r)}
                  style={{ width: '100%', textAlign: 'left', padding: 8, border: 'none', background: 'none' }}
                >
                  <strong>{r.name}</strong>
                  {r.subtitle && <span style={{ color: 'var(--color-text-secondary)' }}> — {r.subtitle}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label>
        Nom (anglais)
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Catégorie
        <select value={category} onChange={(e) => onCategoryChange(e.target.value as Category)}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Zone
        <select value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name_en}
            </option>
          ))}
        </select>
      </label>
      <label>
        Photos (3 maximum)
        <input type="file" accept="image/*" multiple onChange={handlePhotosChange} />
      </label>
      {photos.length > 0 && <p>{photos.length} photo(s) sélectionnée(s)</p>}
      <p>{position ? `Position : ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}` : 'Touche la carte pour placer le lieu.'}</p>
      <button type="submit">Ajouter</button>
      {status && <p>{status}</p>}
      </form>
    </div>
  )
}
