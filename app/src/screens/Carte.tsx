import { categoryColor, categoryIcon, CATEGORIES } from '../lib/categories'
import { zoneName, type PlaceSummary } from '../lib/places'
import type { PersonRatings } from '../lib/ratings'
import { RatingSummary } from '../lib/RatingSummary'
import { useMainPhoto } from '../lib/photos'

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

export function Carte({
  selected,
  ratings,
  onOpenFiche,
  onClose,
}: {
  selected: PlaceSummary | null
  ratings: PersonRatings | undefined
  onOpenFiche: (id: string) => void
  onClose: () => void
}) {
  const photo = useMainPhoto(selected?.id ?? null)

  if (!selected) return null

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        background: 'var(--color-bg)',
        borderTop: '1px solid var(--color-border)',
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      {photo ? (
        <img
          src={photo.url}
          alt=""
          style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10 }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: 140,
            borderRadius: 10,
            background: 'var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 40,
          }}
        >
          {categoryIcon(selected.category)}
        </div>
      )}
      <h2 style={{ color: categoryColor(selected.category), fontFamily: 'var(--font-heading)' }}>{selected.name_en}</h2>
      <p style={{ color: 'var(--color-text-secondary)' }}>
        {categoryLabel(selected.category)} · {zoneName(selected.zone) ?? 'zone inconnue'}
      </p>
      <RatingSummary ratings={ratings} compact />
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => onOpenFiche(selected.id)}>
          Voir la fiche complète
        </button>
        <button type="button" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  )
}
