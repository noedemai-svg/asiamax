import { categoryColor, categoryIcon, CATEGORIES } from '../lib/categories'
import { zoneName, type PlaceSummary } from '../lib/places'
import type { PersonRatings } from '../lib/ratings'
import { MoyenneBadge, RatingSummary } from '../lib/RatingSummary'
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
        left: 12,
        right: 12,
        bottom: 12,
        background: '#FFFFFF',
        borderRadius: 18,
        boxShadow: 'var(--shadow-sheet)',
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-heading)',
              fontSize: 17,
              fontWeight: 700,
              color: 'var(--color-ink)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {selected.name_en}
          </h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: '#FFFFFF',
                background: categoryColor(selected.category),
                borderRadius: 6,
                padding: '3px 7px',
              }}
            >
              {categoryLabel(selected.category)}
            </span>
            <span style={{ fontSize: 11, background: '#F1ECE3', borderRadius: 6, padding: '3px 7px' }}>
              {zoneName(selected.zone) ?? 'zone inconnue'}
            </span>
            {selected.to_confirm && (
              <span style={{ fontSize: 11, background: '#FBEBC2', borderRadius: 6, padding: '3px 7px' }}>à confirmer</span>
            )}
            {selected.review_status !== 'ok' && (
              <span style={{ fontSize: 11, background: '#FBEBC2', borderRadius: 6, padding: '3px 7px' }}>à vérifier</span>
            )}
          </div>
          <div style={{ marginTop: 2 }}>
            <MoyenneBadge ratings={ratings} />
          </div>
          <RatingSummary ratings={ratings} compact />
        </div>

        {photo ? (
          <img
            src={photo.url}
            alt=""
            style={{ width: 96, height: 96, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
          />
        ) : (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 12,
              background: '#F1ECE3',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 32,
            }}
          >
            {categoryIcon(selected.category)}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          onClick={() => onOpenFiche(selected.id)}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 44,
            borderRadius: 12,
            background: 'var(--color-ink)',
            color: '#FFFFFF',
            border: 'none',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          Ouvrir la fiche
        </button>
        <button
          type="button"
          onClick={onClose}
          style={{
            minHeight: 44,
            padding: '0 16px',
            borderRadius: 12,
            background: '#FFFFFF',
            border: '1px solid var(--color-border)',
            color: 'var(--color-ink)',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          Fermer
        </button>
      </div>
    </div>
  )
}
