// Saved routines and sessions hold only ExerciseDB ids. This hook loads the missing details and re-renders when they arrive.
import { useEffect, useSyncExternalStore } from 'react'
import { loadExercise } from './exercisedb'
import { needsLoading, remoteVersion, subscribeRemote } from './library'

const loading = new Set<string>()

export function useRemote(ids: string[]) {
  useSyncExternalStore(subscribeRemote, remoteVersion)
  const missing = [...new Set(ids)].filter(needsLoading).join(' ')
  useEffect(() => {
    void (async () => {
      for (const id of missing.split(' ')) {
        if (!id || loading.has(id)) continue
        loading.add(id)
        try { await loadExercise(id) } catch { return } finally { loading.delete(id) } // offline or busy: placeholders stay
      }
    })()
  }, [missing])
}
