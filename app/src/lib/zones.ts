import { supabase } from './supabase'

const COUNTRY_CODE_TO_ZONE_NAME: Record<string, string> = {
  CN: 'China',
  HK: 'Hong Kong',
  MO: 'Macao',
  KR: 'South Korea',
  TH: 'Thailand',
}

export const OUT_OF_TRIP_ZONE_NAME = 'Out of trip'

export type ResolvedZone = { id: string; name: string; outOfTrip: boolean }

export async function resolveZone(lng: number, lat: number): Promise<ResolvedZone> {
  let countryCode: string | null = null
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&lang=en`)
    if (res.ok) {
      const data = await res.json()
      countryCode = data.features?.[0]?.properties?.countrycode ?? null
    }
  } catch {
    // shortcut: si la détection échoue (réseau coupé...), le lieu part en "hors voyage"
  }

  const name = (countryCode && COUNTRY_CODE_TO_ZONE_NAME[countryCode]) || OUT_OF_TRIP_ZONE_NAME
  const { data, error } = await supabase.from('zone').select('id').eq('name_en', name).single()
  if (error || !data) throw new Error(`Zone "${name}" introuvable en base`)
  return { id: data.id, name, outOfTrip: name === OUT_OF_TRIP_ZONE_NAME }
}
