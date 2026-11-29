import { Map as MapLibreMap, Marker, setWorkerUrl, type MapMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef } from 'react'

// Vite ne détecte pas le Worker construit en interne par maplibre-gl, donc le
// fichier n'est jamais mis dans le build : sans cette ligne, seul le fond de
// carte (relief) s'affiche, sans routes, labels ni villes.
setWorkerUrl(maplibreWorkerUrl)

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

export type MapMarker = {
  id?: string
  lng: number
  lat: number
  color: string
  starred?: boolean
}

type Props = {
  center: [number, number]
  zoom: number
  markers?: MapMarker[]
  onClick?: (lngLat: { lng: number; lat: number }) => void
  onMarkerClick?: (id: string) => void
}

export function MapCanvas({ center, zoom, markers = [], onClick, onMarkerClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Marker[]>([])

  useEffect(() => {
    if (!containerRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center,
      zoom,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
    // garde le pincement pour zoomer, mais pas la rotation à 2 doigts
    map.touchZoomRotate.disableRotation()
    mapRef.current = map
    return () => map.remove()
    // center/zoom only matter at creation; the map pans/zooms freely after that
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const handler = (e: MapMouseEvent) => onClick?.(e.lngLat)
    if (onClick) map.on('click', handler)
    return () => {
      if (onClick) map.off('click', handler)
    }
  }, [onClick])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = markers.flatMap((m) => {
      const marker = new Marker({ color: m.color }).setLngLat([m.lng, m.lat]).addTo(map)
      if (m.id) {
        marker.getElement().addEventListener('click', (e) => {
          e.stopPropagation()
          onMarkerClick?.(m.id!)
        })
      }
      if (!m.starred) return [marker]
      // badge étoile doré : un 2e marker non interactif, décalé en haut à droite du pin
      const starEl = document.createElement('div')
      starEl.textContent = '★'
      starEl.style.color = '#D99A00'
      starEl.style.fontSize = '16px'
      starEl.style.pointerEvents = 'none'
      const starMarker = new Marker({ element: starEl, anchor: 'center', offset: [10, -22] })
        .setLngLat([m.lng, m.lat])
        .addTo(map)
      return [marker, starMarker]
    })
  }, [markers, onMarkerClick])

  return <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
}
