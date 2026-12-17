// Small shared inline styles for the workouts, yoga and progress screens (tokens from index.css).
import type { CSSProperties } from 'react'

export const card: CSSProperties = { background: '#fff', border: '1px solid var(--line)', borderRadius: 20, padding: 16 }
export const chip: CSSProperties = { display: 'inline-block', padding: '2px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: 'var(--green-tint)', color: 'var(--green)', marginRight: 6 }
export const muted: CSSProperties = { color: 'var(--muted)', fontSize: 14 }
export const grid: CSSProperties = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }
export const row: CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }
export const page: CSSProperties = { maxWidth: 1120, margin: '0 auto', padding: '24px 16px 32px' }
