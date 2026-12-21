// Animated demonstration. The dumbbell icon sits underneath: the GIF covers it as soon as its first frame arrives
// (their server can be slow), and it stays when the GIF is missing (some links are broken).
import { useState } from 'react'
import Icon from './Icon'

export default function ExerciseGif({ url, name }: { url?: string; name: string }) {
  const [broken, setBroken] = useState<string>()
  return (
    <span className="exercise-media">
      <Icon name="dumbbell" size={44} />
      {url && url !== broken && (
        <img src={url} alt={`${name} demonstration`} loading="lazy" decoding="async" onError={() => setBroken(url)} />
      )}
    </span>
  )
}
