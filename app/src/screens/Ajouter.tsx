import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, categoryColor, type Category } from '../lib/categories'
import { MapCanvas } from '../lib/MapCanvas'

type Zone = { id: string; name_en: string }

export function Ajouter() {
  const [zones, setZones] = useState<Zone[]>([])
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('manger')
  const [zoneId, setZoneId] = useState('')
  const [position, setPosition] = useState<{ lng: number; lat: number } | null>(null)
  const [status, setStatus] = useState<string | null>(null)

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
        if (data && data[0]) setZoneId(data[0].id)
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
    const { error } = await supabase.from('place').insert({
      zone_id: zoneId,
      category,
      kind: 'point',
      name_en: name.trim(),
      lat: position.lat,
      lng: position.lng,
      position_precision: 'approx',
    })
    if (error) {
      setStatus(error.message)
      return
    }
    setStatus('Lieu ajouté !')
    setName('')
    setPosition(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={{ position: 'relative', flex: 1, minHeight: '45vh' }}>
        <MapCanvas
          center={[105, 30]}
          zoom={3}
          onClick={setPosition}
          markers={position ? [{ lng: position.lng, lat: position.lat, color: categoryColor(category) }] : []}
        />
      </div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 16 }}>
        <label>
          Nom (anglais)
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Catégorie
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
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
        <p>{position ? `Position : ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}` : 'Touche la carte pour placer le lieu.'}</p>
        <button type="submit">Ajouter</button>
        {status && <p>{status}</p>}
      </form>
    </div>
  )
}
