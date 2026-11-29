import { categoryColor, CATEGORIES } from '../lib/categories'
import { zoneName, type PlaceSummary } from '../lib/places'
import { commonRating, type PersonRatings } from '../lib/ratings'

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

function stars(n: number | null): string {
  return n ? '★'.repeat(n) : 'pas encore noté'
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
  if (!selected) return null

  const common = commonRating(ratings)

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
      }}
    >
      <h2 style={{ color: categoryColor(selected.category) }}>{selected.name_en}</h2>
      <p>
        {categoryLabel(selected.category)} · {zoneName(selected.zone) ?? 'zone inconnue'}
      </p>
      <p>
        {common !== null ? (
          <span>{common.toFixed(1).replace('.', ',')} en moyenne</span>
        ) : (
          <span>Pas encore noté</span>
        )}
        {' · '}Noé : {stars(ratings?.noe ?? null)} · Hugo : {stars(ratings?.hugo ?? null)}
      </p>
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
