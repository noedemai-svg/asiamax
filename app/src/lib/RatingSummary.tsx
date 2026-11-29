import { commonRating, isVeryDifferent, type PersonRatings } from './ratings'

export function RatingSummary({ ratings, compact = false }: { ratings: PersonRatings | undefined; compact?: boolean }) {
  const common = commonRating(ratings)
  const veryDifferent = isVeryDifferent(ratings)
  const rows = [
    { name: 'Noé', stars: ratings?.noe ?? null },
    { name: 'Hugo', stars: ratings?.hugo ?? null },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 4 : 8 }}>
      <span
        style={{
          alignSelf: 'flex-start',
          fontFamily: 'var(--font-heading)',
          fontWeight: 600,
          fontSize: compact ? 13 : 15,
          color: common !== null ? 'var(--color-ink)' : 'var(--color-text-secondary)',
          background: common !== null ? 'var(--color-star-2)' : 'var(--color-border)',
          padding: '2px 10px',
          borderRadius: 999,
        }}
      >
        {common !== null ? `${common.toFixed(1).replace('.', ',')} en moyenne` : 'Pas encore noté'}
      </span>

      <div
        style={{
          display: 'flex',
          flexDirection: compact ? 'row' : 'column',
          gap: compact ? 12 : 4,
        }}
      >
        {rows.map((r) => (
          <div
            key={r.name}
            style={{
              display: 'flex',
              justifyContent: compact ? undefined : 'space-between',
              gap: compact ? 4 : 0,
              fontSize: compact ? 13 : 14,
            }}
          >
            <span>{r.name}</span>
            {r.stars !== null ? (
              <span style={{ color: 'var(--color-star-1)', letterSpacing: 1 }}>{'★'.repeat(r.stars)}</span>
            ) : (
              <span style={{ color: 'var(--color-text-secondary)' }}>en attente</span>
            )}
          </div>
        ))}
      </div>

      {veryDifferent && (
        <span style={{ color: 'var(--color-accent)', fontSize: compact ? 12 : 13, fontWeight: 600 }}>
          Avis très différents
        </span>
      )}
    </div>
  )
}
