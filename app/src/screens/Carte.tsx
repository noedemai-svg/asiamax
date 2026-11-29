import { categoryColor, CATEGORIES } from '../lib/categories'
import { zoneName, type PlaceSummary } from '../lib/places'

function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

export function Carte({
  selected,
  onOpenFiche,
  onClose,
}: {
  selected: PlaceSummary | null
  onOpenFiche: (id: string) => void
  onClose: () => void
}) {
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
      }}
    >
      <h2 style={{ color: categoryColor(selected.category) }}>{selected.name_en}</h2>
      <p>
        {categoryLabel(selected.category)} · {zoneName(selected.zone) ?? 'zone inconnue'}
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
