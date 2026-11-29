const STAR_PATH = 'M12 3l2.7 5.6 6.2.9-4.5 4.3 1.1 6.1L12 17l-5.5 2.9 1.1-6.1L3.1 9.5l6.2-.9z'

export function Star({ filled, size = 16, color }: { filled: boolean; size?: number; color?: string }) {
  if (filled) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color ?? 'var(--color-star-1)'} aria-hidden="true">
        <path d={STAR_PATH} />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--color-star-empty)" strokeWidth={1.6} aria-hidden="true">
      <path d={STAR_PATH} />
    </svg>
  )
}

export function StarRow({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2 }}>
      {[1, 2, 3].map((i) => (
        <Star key={i} filled={i <= count} size={size} />
      ))}
    </span>
  )
}
