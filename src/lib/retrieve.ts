// Real-time retrieval for the AI coach (lightweight RAG): before each chat message, find the app's own
// exercises, poses and programs the question mentions and send their full details with it, so answers
// use SwasthFit's steps, tips and safety notes. Runs on the device in well under a millisecond.
import { LIBRARY, PROGRAMS } from './library'

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Words too common in names or questions to identify an exercise on their own.
const GENERIC = new Set(
  'pose stretch standing seated lying side single one two arm leg legs with the and for how what when why does do should can raise up down front back half full simple easy breath breathing morning daily'.split(' '),
)

const keyWords = (name: string) =>
  norm(name).split(' ').filter((w) => w.length > 3 && !GENERIC.has(w)).map((w) => w.replace(/s$/, ''))

/** Library items and programs the question refers to, best match first. */
export function lookupForQuestion(question: string) {
  const q = ` ${norm(question)} `
  const has = (w: string) => q.includes(` ${w} `) || q.includes(` ${w}s `)
  const score = (name: string, id: string) => {
    const phrase = [norm(name), norm(name.replace(/\(.*?\)/g, '')), id.replace(/-/g, ' ')]
    const inner = name.match(/\(([^)]+)\)/)?.[1]
    if (inner) phrase.push(norm(inner))
    const whole = phrase.some((p) => p && q.includes(` ${p} `)) ? 10 : 0
    return whole + keyWords(`${name} ${id}`).filter(has).length
  }
  const rank = <T,>(list: T[], s: (x: T) => number) =>
    list.map((x) => ({ x, s: s(x) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.x)

  const exercises = rank(LIBRARY, (e) => score(e.name, e.id)).slice(0, 3).map((e) => ({
    name: e.name, kind: e.kind, difficulty: e.difficulty, equipment: e.equipment,
    muscles: e.primary, suggested: e.rx, steps: e.steps, tips: e.tips, mistakes: e.mistakes, safety: e.safety,
    easier: e.easier, harder: e.harder, cameraFormCheck: e.hasFormCoach,
  }))
  const programs = rank(PROGRAMS, (p) => score(p.name, p.id)).slice(0, 2).map((p) => ({
    name: p.name, description: p.description, days: p.days.map((d) => `${d.label}: ${d.items.length} items`),
  }))
  return exercises.length || programs.length ? { exercises, programs } : undefined
}
