export const CATEGORIES = [
  { value: 'manger', label: 'Manger', color: '#C2412D', icon: '🍜' },
  { value: 'boire', label: 'Boire', color: '#8B5A2B', icon: '🍹' },
  { value: 'culture', label: 'Culture', color: '#2F5DA8', icon: '🏛️' },
  { value: 'nature', label: 'Nature', color: '#2E7D4F', icon: '🌳' },
  { value: 'loisirs', label: 'Loisirs et jeux', color: '#7B3FA0', icon: '🎮' },
  { value: 'shopping', label: 'Shopping', color: '#B03A72', icon: '🛍️' },
  { value: 'sortir', label: 'Sortir', color: '#1C1B19', icon: '🌙' },
  { value: 'pratique', label: 'Pratique', color: '#8A857C', icon: '🧳' },
] as const

export type Category = (typeof CATEGORIES)[number]['value']

export function categoryColor(category: string): string {
  return CATEGORIES.find((c) => c.value === category)?.color ?? '#8A857C'
}

export function categoryIcon(category: string): string {
  return CATEGORIES.find((c) => c.value === category)?.icon ?? '📍'
}
