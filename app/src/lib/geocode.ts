// Recherche gratuite, sans clé (API publique Photon/Komoot, basée sur OpenStreetMap).
// Remplacée en phase 3 par Google Places (adresses, horaires, statut du commerce).
type PhotonFeature = {
  properties: { name?: string; district?: string; city?: string; country?: string }
  geometry: { coordinates: [number, number] }
}

export type GeocodeResult = { name: string; subtitle: string; lng: number; lat: number }

export async function searchPlace(query: string): Promise<GeocodeResult[]> {
  const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`)
  if (!res.ok) throw new Error('Recherche indisponible pour le moment')
  const data: { features: PhotonFeature[] } = await res.json()
  return data.features.map((f) => ({
    name: f.properties.name ?? query,
    subtitle: [f.properties.district, f.properties.city, f.properties.country].filter(Boolean).join(', '),
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
  }))
}
