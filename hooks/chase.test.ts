import { expect, test } from 'claude-code/testing'
import { CHASE_TICK, startChase, stepChase } from './chase'
import { PIXEL_WIDTH, toyWidth } from './pixels'

const LOOSE = ['yarn', 'wand', 'mouse', 'ball', 'frisbee'] as const

test('the pet runs after the toy facing it, catches it, and nothing jumps', () => {
  for (const name of LOOSE) for (const columns of [28, 33, 60, 95]) for (const speed of [0.6, 1.4]) for (const right of [true, false]) {
    const size = toyWidth(name)
    let c = startChase(name, Math.floor((columns - PIXEL_WIDTH) / 2), right, columns, 0, 6000)
    let catches = 0
    for (let t = CHASE_TICK; t < 6000; t += CHASE_TICK) {
      const next = stepChase(c, name, columns, t, speed)
      expect(Math.abs(next.toy - c.toy)).toBeLessThan(7)
      expect(Math.abs(next.pet - c.pet)).toBeLessThan(4)
      expect(next.pet >= 0 && next.pet <= columns - PIXEL_WIDTH && next.toy >= 0 && next.toy <= columns - size).toBe(true)
      expect(next.right).toBe(next.toy + size / 2 >= next.pet + PIXEL_WIDTH / 2)
      if (next.held > 0 && c.held === 0) catches++
      // Off again after a catch, never stuck at an edge.
      if (c.held === 1) expect(Math.abs(next.to - next.toy)).toBeGreaterThanOrEqual(size)
      // It never walks backwards after a toy on the move.
      if (next.toy !== next.to) expect((next.pet - c.pet) * (next.right ? 1 : -1)).toBeGreaterThanOrEqual(0)
      // A caught toy stays at the pet's front, and both stay put.
      if (c.held > 1) expect([next.pet, next.toy]).toEqual([c.pet, c.toy])
      c = next
    }
    expect(catches).toBeGreaterThan(0)
  }
})

test('a redraw within the same tick moves nothing, and a narrower pane keeps both inside', () => {
  const c = stepChase(startChase('ball', 40, true, 95, 0, 6000), 'ball', 95, 1000, 1)
  expect(stepChase(c, 'ball', 95, 1000 + CHASE_TICK - 1, 1)).toEqual(c)
  const narrow = stepChase(c, 'ball', 30, 1000, 1)
  expect(narrow.pet <= 2 && narrow.toy <= 26).toBe(true)
})
