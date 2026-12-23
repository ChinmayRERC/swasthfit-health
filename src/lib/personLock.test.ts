// Self-check for following one person when others are in view. Run: npm test
import assert from 'node:assert/strict'
import { PersonLock, type Seen } from './personLock.ts'

const RED = [.8, .1, .1], BLUE = [.1, .2, .8], SKIN = [.8, .6, .5], DARK = [.2, .2, .2]
const person = (cx: number, size: number, top: number[], shape = .8): Seen =>
  ({ cx, cy: .5, size, shape, colour: [...SKIN, ...top, ...top, ...DARK, ...DARK], box: [cx - .1, .2, cx + .1, .95] })

// 1. Alone: locks on and follows.
const lock = new PersonLock()
assert.equal(lock.pick([person(.5, .25, RED)], 0), 0)

// 2. Someone else walks in, bigger and in the middle: still coaches the first person.
let t = 66
for (let k = 0; k < 30; k++, t += 66) {
  const me = person(.45 - k * .003, .25, RED), other = person(.55 + k * .01, .3, BLUE, .95)
  assert.equal(lock.pick([other, me], t), 1, `frame ${k}: should stay on the red top`)
  assert.equal(lock.others, 1)
}

// 3. They walk across and stand right where I was: colours and shape still tell us apart.
assert.equal(lock.pick([person(.36, .27, BLUE, .95), person(.2, .25, RED)], t += 66), 1)

// 4. I step out; the other person alone is not taken straight away.
for (let k = 0; k < 20; k++) assert.equal(lock.pick([person(.4, .3, BLUE, .95)], t += 66), -1)
assert.equal(lock.lost, true)

// 5. I come back: picked up again.
assert.equal(lock.pick([person(.4, .3, BLUE, .95), person(.7, .25, RED)], t += 66), 1)
assert.equal(lock.lost, false)

// 6. Tapping the other person switches the coach to them.
assert.equal(lock.choose([person(.4, .3, BLUE, .95), person(.7, .25, RED)], .41, .5, t += 66), 0)
assert.equal(lock.pick([person(.4, .3, BLUE, .95), person(.7, .25, RED)], t += 66), 0)

// 7. First lock with two people: the bigger one near the middle (the one who set the phone up).
assert.equal(new PersonLock().pick([person(.15, .2, RED), person(.5, .28, BLUE)], 0), 1)

console.log('personLock: all checks passed')
