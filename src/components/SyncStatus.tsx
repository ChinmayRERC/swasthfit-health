// Shows whether this device's changes have reached the cloud (sync.ts). Announced to screen readers.
import { useSyncExternalStore } from 'react'
import { onSyncState, syncState } from '../lib/sync'

const TEXT = { off: '', syncing: 'Syncing…', synced: 'Your data is synced.', offline: '', error: '' }

export default function SyncStatus() {
  const s = useSyncExternalStore(onSyncState, () => syncState().state + '|' + syncState().message)
  const [state, message] = s.split('|') as [keyof typeof TEXT, string]
  return <span role="status" aria-live="polite" style={state === 'error' ? { color: 'var(--danger, #b42318)' } : undefined}>{message || TEXT[state]}</span>
}
