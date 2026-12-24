// Self-check for daily targets. Run: npm test
import assert from 'node:assert/strict'
import { showWeight, targetsFor } from './profile.ts'

const base = { name: 'A', age: 20, heightCm: 172, weightKg: 72, equipment: [], units: 'metric' as const }
// Mifflin-St Jeor male: 10×72 + 6.25×172 − 5×20 + 5 = 1700; × 1.375 = 2337.5 -> 2350
assert.equal(targetsFor({ ...base, gender: 'male', goal: 'maintain', level: 'beginner' }).calories, 2350)
// lose: −500, rounded to 50
assert.equal(targetsFor({ ...base, gender: 'male', goal: 'lose', level: 'beginner' }).calories, 1850)
// never below 1200
assert.equal(targetsFor({ ...base, gender: 'female', weightKg: 35, heightCm: 140, age: 60, goal: 'lose', level: 'beginner' }).calories, 1200)
assert.equal(targetsFor({ ...base, gender: 'female', goal: 'maintain', level: 'beginner' }).waterMl, 2200)
assert.equal(showWeight(72, 'imperial'), '159 lb')
assert.equal(showWeight(undefined), '--')
console.log('profile: all checks passed')

{
  const { placeholderProfile } = await import('./profile.ts')
  const p = placeholderProfile()
  assert.equal(p.incomplete, true)
  assert.ok(p.targets.calories > 1500 && p.targets.calories < 2600, `placeholder calories ${p.targets.calories}`)
  console.log('profile: placeholder ok')
}
