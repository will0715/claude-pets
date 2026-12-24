/** Moves a loose toy across the pane with the pet after it; drawing only, never stored. */
import type { Toy } from './logic'
import { PIXEL_WIDTH, toyWidth } from './pixels'

/** How often a chase moves, in ms: often enough that nothing jumps. */
export const CHASE_TICK = 200
// The furthest a toy goes past the pet, so the pet gets there within one play.
const THROW = 36
// Ticks the pet enjoys a catch before the toy is off again.
const HOLD = 5
// Columns of the pet's front that overlap the toy it holds.
const GRIP = 4

/** `pet` and `toy` are the left columns of each, `to` is where the toy is headed; `held` counts down a catch. */
export type Chase = { pet: number; toy: number; to: number; right: boolean; held: number; tick: number; until: number }

const between = (n: number, max: number) => Math.min(Math.max(0, max), Math.max(0, n))
const inFront = (pet: number, right: boolean, toy: number) => (right ? pet + PIXEL_WIDTH - GRIP : pet + GRIP - toy)

/** Off to the side with more room, or the other one where the toy is already at that edge. */
function throwFrom(pet: number, toy: number, size: number, columns: number): number {
  const right = between(pet + PIXEL_WIDTH + THROW - size, columns - size)
  const left = between(pet - THROW, columns - size)
  const [first, second] = columns - pet - PIXEL_WIDTH >= pet ? [right, left] : [left, right]
  return Math.abs(first - toy) < size ? second : first
}

export function startChase(name: Toy['name'], pet: number, right: boolean, columns: number, now: number, until: number): Chase {
  const size = toyWidth(name)
  const toy = between(inFront(pet, right, size), columns - size)
  return { pet, right, toy, to: throwFrom(pet, toy, size, columns), held: 0, tick: Math.floor(now / CHASE_TICK), until }
}

/** The chase as of `now`; `speed` is the pet's own, around 1. The pane may have changed width since. */
export function stepChase(from: Chase, name: Toy['name'], columns: number, now: number, speed: number): Chase {
  const size = toyWidth(name)
  const tick = Math.floor(now / CHASE_TICK)
  const c = { ...from, tick, pet: between(from.pet, columns - PIXEL_WIDTH), toy: between(from.toy, columns - size), to: between(from.to, columns - size) }
  for (let i = Math.min(tick - from.tick, 40); i > 0; i--) {
    if (c.held > 0) {
      c.held--
      if (c.held === 0) c.to = throwFrom(c.pet, c.toy, size, columns)
      continue
    }
    // A mouse runs at one pace; a thrown toy starts fast and slows down.
    const gap = c.to - c.toy
    const pace = name === 'mouse' ? 4 : Math.min(6, Math.max(2, Math.ceil(Math.abs(gap) / 4)))
    c.toy += Math.sign(gap) * Math.min(Math.abs(gap), pace)
    c.right = c.toy + size / 2 >= c.pet + PIXEL_WIDTH / 2
    const goal = between(c.right ? c.toy - PIXEL_WIDTH + GRIP : c.toy + size - GRIP, columns - PIXEL_WIDTH)
    // A toy flying back over the pet is let past, not backed away from.
    const isPassing = c.toy !== c.to && (goal - c.pet) * (c.right ? 1 : -1) < 0
    const run = isPassing ? 0 : Math.round(2 + speed)
    c.pet += Math.sign(goal - c.pet) * Math.min(Math.abs(goal - c.pet), run)
    if (c.toy === c.to && c.pet === goal) c.held = HOLD
  }
  return c
}
