// Real-person demo videos for the exercise pages. Every entry is a public YouTube video that allows
// embedding (checked with YouTube's oEmbed endpoint). We only embed or link them, never re-host them.
// Exercises without an entry get a YouTube search link instead.

export interface Demo {
  video: string
  channel: string
}

export const DEMOS: Record<string, Demo> = {
  squat: { video: 'P-yaD24bUE8', channel: 'Runna' },
  lunge: { video: 'NcDtORTfVNQ', channel: 'Colossus Fitness' },
  'reverse-lunge': { video: 'RZKXLMxPF_I', channel: 'FITTR' },
  'push-up': { video: 'WDIpL0pjun0', channel: 'NASM' },
  plank: { video: 'A2b2EmIg0dA', channel: 'E3 Rehab' },
  'glute-bridge': { video: 'wPM8icPu6H8', channel: 'Well+Good' },
  'bicep-curl': { video: 'XE_pHwbst04', channel: 'Fit Father Project' },
  'hammer-curl': { video: '8XLxfXROrTo', channel: 'ScottHermanFitness' },
  'shoulder-press': { video: 'qEwKCR5JCog', channel: 'ScottHermanFitness' },
  'lateral-raise': { video: 'pgrWjBfaFe8', channel: 'Colossus Fitness' },
  'dumbbell-romanian-deadlift': { video: '3VXmecChYYM', channel: 'Max Euceda' },
  'russian-twist': { video: 'fCHFQTBqm-U', channel: 'Colossus Fitness' },
  'mountain-climber': { video: 'cnyTQDSE884', channel: 'Well+Good' },
  burpee: { video: 'qLBImHhCXSw', channel: 'Well+Good' },
  'surya-namaskar': { video: '1xRX1MuoImw', channel: 'Mind Body Soul' },
  vrikshasana: { video: 'yVE4XXFFO70', channel: 'Yoga With Adriene' },
  'adho-mukha-svanasana': { video: 'j97SSGsnCAQ', channel: 'Yoga With Adriene' },
}

export const thumbnailUrl = (video: string) => `https://i.ytimg.com/vi/${video}/hqdefault.jpg`
export const embedUrl = (video: string) => `https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0`
export const watchUrl = (video: string) => `https://www.youtube.com/watch?v=${video}`
export const searchUrl = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form tutorial`)}`
