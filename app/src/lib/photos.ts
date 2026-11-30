import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const BUCKET = 'media'
export const MAX_PHOTOS = 3
const TARGET_BYTES = 150 * 1024 // visé ~100 Ko, marge acceptée jusqu'à 150 Ko

export type Photo = { id: string; path: string; url: string }

// Les images tirées d'un réel (reel_frame) s'affichent exactement comme
// les photos ajoutées à la main (personal_photo).
const DISPLAYED_MEDIA_TYPES = ['personal_photo', 'reel_frame']

export async function listPhotos(placeId: string): Promise<Photo[]> {
  const { data, error } = await supabase
    .from('media')
    .select('id, storage_path')
    .eq('place_id', placeId)
    .in('type', DISPLAYED_MEDIA_TYPES)
    .order('created_at')
  if (error) throw error
  return (data ?? []).map((m) => ({
    id: m.id,
    path: m.storage_path,
    url: supabase.storage.from(BUCKET).getPublicUrl(m.storage_path).data.publicUrl,
  }))
}

export async function getMainPhoto(placeId: string): Promise<Photo | null> {
  const { data, error } = await supabase
    .from('media')
    .select('id, storage_path')
    .eq('place_id', placeId)
    .in('type', DISPLAYED_MEDIA_TYPES)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return { id: data.id, path: data.storage_path, url: supabase.storage.from(BUCKET).getPublicUrl(data.storage_path).data.publicUrl }
}

export function useMainPhoto(placeId: string | null): Photo | null {
  const [photo, setPhoto] = useState<Photo | null>(null)

  useEffect(() => {
    if (!placeId) {
      setPhoto(null)
      return
    }
    let cancelled = false
    getMainPhoto(placeId)
      .then((p) => {
        if (!cancelled) setPhoto(p)
      })
      .catch(() => {
        if (!cancelled) setPhoto(null)
      })
    return () => {
      cancelled = true
    }
  }, [placeId])

  return photo
}

async function compressToWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const maxDim = 1600
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  let last: Blob | null = null
  // shortcut: 4 essais de qualité décroissante, on garde le plus petit obtenu
  // si aucun ne descend sous ~150 Ko (photo très détaillée)
  for (const quality of [0.7, 0.5, 0.35, 0.2]) {
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
    if (!blob) continue
    last = blob
    if (blob.size <= TARGET_BYTES) return blob
  }
  if (!last) throw new Error('Compression impossible')
  return last
}

export async function uploadPhoto(placeId: string, file: File): Promise<void> {
  const blob = await compressToWebp(file)
  const path = `${placeId}/${crypto.randomUUID()}.webp`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp' })
  if (uploadError) throw uploadError
  const { error: insertError } = await supabase
    .from('media')
    .insert({ place_id: placeId, type: 'personal_photo', storage_path: path })
  if (insertError) throw insertError
}

export async function deletePhoto(photo: Photo): Promise<void> {
  await supabase.storage.from(BUCKET).remove([photo.path])
  const { error } = await supabase.from('media').delete().eq('id', photo.id)
  if (error) throw error
}
