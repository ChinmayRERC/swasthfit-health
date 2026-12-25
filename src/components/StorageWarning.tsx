// Banner shown when the browser refuses to save (storage full or disabled), so data loss is never silent.
import { useEffect, useState } from 'react'
import { STORAGE_ERROR } from '../lib/store'

export default function StorageWarning() {
  const [msg, setMsg] = useState('')
  useEffect(() => {
    const on = (e: Event) => setMsg((e as CustomEvent<string>).detail)
    window.addEventListener(STORAGE_ERROR, on)
    return () => window.removeEventListener(STORAGE_ERROR, on)
  }, [])
  if (!msg) return null
  return (
    <div role="alert" className="storage-warning">
      <span>{msg}</span>
      <button type="button" onClick={() => setMsg('')} aria-label="Dismiss">✕</button>
    </div>
  )
}
