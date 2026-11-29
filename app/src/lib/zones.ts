import { supabase } from './supabase'

export const OUT_OF_TRIP_ZONE_NAME = 'Out of trip'

export type ResolvedZone = { id: string; name: string; outOfTrip: boolean }

async function outOfTripZone(): Promise<ResolvedZone> {
  const { data, error } = await supabase.from('zone').select('id').eq('name_en', OUT_OF_TRIP_ZONE_NAME).single()
  if (error || !data) throw new Error(`Zone "${OUT_OF_TRIP_ZONE_NAME}" introuvable en base`)
  return { id: data.id, name: OUT_OF_TRIP_ZONE_NAME, outOfTrip: true }
}

/**
 * Déduit le pays (zone) depuis une position, n'importe où dans le monde :
 * si le pays n'a pas encore de zone, elle est créée à la volée (pour
 * pouvoir réutiliser l'app sur d'autres voyages, pas seulement les pays
 * prévus pour celui-ci). "Hors voyage" ne sert plus qu'au cas où la
 * position ne peut pas être rattachée à un pays (pleine mer, API indisponible).
 */
export async function resolveZone(lng: number, lat: number): Promise<ResolvedZone> {
  let countryCode: string | null = null
  let countryName: string | null = null
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&lang=en`)
    if (res.ok) {
      const data = await res.json()
      const props = data.features?.[0]?.properties
      countryCode = props?.countrycode ?? null
      countryName = props?.country ?? null
    }
  } catch {
    // réseau coupé ou API indisponible : on range en "hors voyage"
  }

  if (!countryCode || !countryName) return outOfTripZone()

  const { data: existing } = await supabase.from('zone').select('id, name_en').eq('country_code', countryCode).maybeSingle()
  if (existing) return { id: existing.id, name: existing.name_en, outOfTrip: false }

  const { data: created, error: createError } = await supabase
    .from('zone')
    .insert({ type: 'country', name_en: countryName, country_code: countryCode })
    .select('id, name_en')
    .single()
  if (createError || !created) {
    // une autre requête a pu créer la zone entre-temps (concurrence rare) : on la relit
    const { data: retry } = await supabase.from('zone').select('id, name_en').eq('country_code', countryCode).maybeSingle()
    if (retry) return { id: retry.id, name: retry.name_en, outOfTrip: false }
    throw new Error(createError?.message ?? 'Création de la zone impossible')
  }
  return { id: created.id, name: created.name_en, outOfTrip: false }
}
