import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, type Category } from '../lib/categories'
import { uploadPhoto, MAX_PHOTOS } from '../lib/photos'
import { searchPlace, type GeocodeResult } from '../lib/geocode'
import { resolveZone, type ResolvedZone } from '../lib/zones'

const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }
const inputStyle: React.CSSProperties = {
  fontSize: 15,
  minHeight: 46,
  border: '1px solid #D6CFC3',
  borderRadius: 12,
  padding: '0 12px',
  boxSizing: 'border-box',
  background: '#FFFFFF',
  width: '100%',
}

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
  const [name, setName] = useState('')
  const [zone, setZone] = useState<ResolvedZone | null>(null)
  const [zoneLoading, setZoneLoading] = useState(false)
  const [photos, setPhotos] = useState<File[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeocodeResult[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!position) {
      setZone(null)
      return
    }
    let cancelled = false
    setZoneLoading(true)
    resolveZone(position.lng, position.lat)
      .then((z) => {
        if (!cancelled) setZone(z)
      })
      .catch((err) => {
        if (!cancelled) setStatus(err instanceof Error ? err.message : 'Zone introuvable')
      })
      .finally(() => {
        if (!cancelled) setZoneLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [position])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!position) {
      setStatus('Touche la carte pour placer le lieu.')
      return
    }
    if (!name.trim() || !zone) {
      setStatus('Le nom est obligatoire, et la zone doit être détectée.')
      return
    }
    setStatus('Enregistrement...')
    const { data, error } = await supabase
      .from('place')
      .insert({
        zone_id: zone.id,
        out_of_trip: zone.outOfTrip,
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
        maxHeight: '78%',
        overflowY: 'auto',
        background: 'var(--color-bg)',
        borderRadius: '20px 20px 0 0',
        boxShadow: 'var(--shadow-sheet)',
        padding: '18px 20px 24px',
      }}
    >
      <h1 style={{ margin: '0 0 14px', fontFamily: 'var(--font-heading)', fontSize: 22, fontWeight: 700 }}>Ajouter un lieu</h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
        <label htmlFor="recherche-lieu" style={labelStyle}>
          Nom ou adresse
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            id="recherche-lieu"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleSearch()
              }
            }}
            style={inputStyle}
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            style={{
              minHeight: 46,
              padding: '0 16px',
              borderRadius: 12,
              border: '1px solid #D6CFC3',
              background: '#FFFFFF',
              fontSize: 14,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {searching ? '...' : 'Chercher'}
          </button>
        </div>
        {results.length > 0 && (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              background: '#FFFFFF',
              border: '1px solid var(--color-border)',
              borderRadius: 12,
              overflow: 'hidden',
            }}
          >
            {results.map((r, i) => (
              <li key={i} style={{ borderBottom: i < results.length - 1 ? '1px solid var(--color-border)' : 'none' }}>
                <button
                  type="button"
                  onClick={() => pickResult(r)}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: 'none', fontSize: 14 }}
                >
                  <strong>{r.name}</strong>
                  {r.subtitle && <span style={{ color: 'var(--color-text-secondary)' }}> — {r.subtitle}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="nom-lieu" style={labelStyle}>
            Nom (anglais)
          </label>
          <input id="nom-lieu" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="categorie-lieu" style={labelStyle}>
            Catégorie
          </label>
          <select
            id="categorie-lieu"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as Category)}
            style={inputStyle}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.icon} {c.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={labelStyle}>Photos (3 maximum)</span>
          <input type="file" accept="image/*" multiple onChange={handlePhotosChange} />
          {photos.length > 0 && <span style={{ fontSize: 13 }}>{photos.length} photo(s) sélectionnée(s)</span>}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12 }}>
          <span style={{ background: '#F1ECE3', borderRadius: 6, padding: '4px 8px' }}>
            {position ? `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}` : 'Touche la carte pour placer le lieu'}
          </span>
          {(zoneLoading || zone) && (
            <span style={{ background: zone?.outOfTrip ? '#FBEBC2' : '#F1ECE3', borderRadius: 6, padding: '4px 8px' }}>
              {zoneLoading ? 'Détection de la zone...' : `Zone : ${zone!.name}${zone!.outOfTrip ? ' (hors voyage, masqué par défaut)' : ''}`}
            </span>
          )}
        </div>

        <button
          type="submit"
          style={{
            minHeight: 48,
            borderRadius: 12,
            background: 'var(--color-accent)',
            color: '#FFFFFF',
            border: 'none',
            fontSize: 15,
            fontWeight: 600,
          }}
        >
          Ajouter
        </button>
        {status && <p style={{ margin: 0, fontSize: 13, color: 'var(--color-accent)' }}>{status}</p>}
      </form>
    </div>
  )
}
