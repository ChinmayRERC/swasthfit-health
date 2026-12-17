// Small shared inline styles for the workouts, yoga and progress screens.
import type { CSSProperties } from 'react'

export const card: CSSProperties = { border: '1px solid rgba(127,127,127,.25)', borderRadius: 12, padding: 12 }
export const chip: CSSProperties = { display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 12, background: 'rgba(22,163,74,.12)', color: '#15803d', marginRight: 6 }
export const muted: CSSProperties = { opacity: 0.7, fontSize: 14 }
export const grid: CSSProperties = { display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }
export const row: CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }
export const page: CSSProperties = { maxWidth: 960, margin: '0 auto', padding: 16 }
