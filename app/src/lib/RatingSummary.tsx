import { Star, StarRow } from './Star'
import { commonRating, isVeryDifferent, type PersonRatings } from './ratings'

export function MoyenneBadge({ ratings }: { ratings: PersonRatings | undefined }) {
  const common = commonRating(ratings)
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 12,
        fontWeight: 700,
        color: common !== null ? 'var(--color-ink)' : 'var(--color-text-secondary)',
        background: common !== null ? '#FBEBC2' : 'var(--color-border)',
        borderRadius: 6,
        padding: '4px 8px',
        whiteSpace: 'nowrap',
      }}
    >
      {common !== null && <Star filled size={13} color="#B07D00" />}
      {common !== null ? `${common.toFixed(1).replace('.', ',')} en moyenne` : 'Pas encore noté'}
    </span>
  )
}

export function RatingSummary({ ratings, compact = false }: { ratings: PersonRatings | undefined; compact?: boolean }) {
  const veryDifferent = isVeryDifferent(ratings)
  const rows = [
    { name: 'Noé', stars: ratings?.noe ?? null },
    { name: 'Hugo', stars: ratings?.hugo ?? null },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {rows.map((r) => (
          <span
            key={r.name}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: compact ? 12 : 13,
              background: '#FFFFFF',
              border: '1px solid var(--color-border)',
              borderRadius: 999,
              padding: compact ? '3px 8px' : '5px 10px',
            }}
          >
            {r.name}
            {r.stars !== null ? (
              <StarRow count={r.stars} size={compact ? 12 : 13} />
            ) : (
              <span style={{ color: 'var(--color-text-secondary)' }}>en attente</span>
            )}
          </span>
        ))}
      </div>
      {veryDifferent && (
        <span style={{ color: 'var(--color-accent)', fontSize: compact ? 11 : 12, fontWeight: 600 }}>
          Avis très différents
        </span>
      )}
    </div>
  )
}
