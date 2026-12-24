import { expect, mock, test } from 'claude-code/testing'
import type { RenderPropsOf } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import type { World } from '../types'
import { adopt, emptyWorld, lookOf, mood } from './logic'
import { NOON } from './fixtures'
import { inks, grid, PIXEL_HEIGHT, PIXEL_WIDTH, pixelRows } from './pixels'

const KINDS = ['cat', 'dog'] as const
const two = (): World => ({ ...adopt(adopt(emptyWorld(NOON), 'cat', NOON), 'dog', NOON), selected: 0 })
const mount = ($: Engine, bodyColumns: number, surface: 'terminal' | 'desktop' = 'terminal') =>
  $.ui.mount({ plugin: 'pets', surface, component: 'Pane', props: { title: 'Pets', bodyColumns } as RenderPropsOf['Pane'], requestId: 'pets', viewport: { columns: 60, rows: 40 } })

test('every pose and face is a full grid of known colors', () => {
  for (const kind of KINDS)
    for (const pose of ['stand', 'step', 'sit', 'eat', 'eatDown', 'sleep'] as const)
      for (const face of ['open', 'blink', 'happy', 'sad'] as const) {
        const art = grid(kind, pose, face)
        expect(art.length).toBe(PIXEL_HEIGHT)
        expect(art.every(row => row.length === PIXEL_WIDTH)).toBe(true)
        expect([...art.join('')].filter(c => !inks(kind).has(c))).toEqual([])
      }
})

test('each mood is drawn its own way, on rows of the full width', () => {
  for (const kind of KINDS) {
    const p = { ...two().pets.find(q => q.kind === kind)!, heartsUntil: 0 }
    const later = NOON + 60000
    const states = [p, { ...p, sleepingUntil: later }, { ...p, eatingUntil: later }, { ...p, heartsUntil: later }, { ...p, fun: 10 }]
    expect(new Set(states.map(q => mood(q, NOON))).size).toBe(5)
    const drawn = states.map(q => pixelRows(kind, lookOf(q, NOON, 0), 0, true, false))
    expect(new Set(drawn.map(rows => JSON.stringify(rows))).size).toBe(5)
    for (const rows of drawn) for (const row of rows) expect(row.map(r => r.text).join('').length).toBe(PIXEL_WIDTH)
  }
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`on ${surface} the selected pet is drawn, the other takes a line, and next swaps them`, async ($, on) => {
    mock.clock(on, { now: NOON })
    mock.store(on, { world: two() })
    const ui = await mount($, 50, surface)
    await ui.press({ key: 'next' })
    const dog = JSON.stringify(await ui.find({ key: 'touch' }))
    expect(dog).toContain('▀')
    expect(await ui.find({ type: 'Text', text: /^ {2}咪咪 {2}飽\d+ 樂\d+ 精\d+/ })).toBeDefined()
    await ui.press({ key: 'next' })
    expect(await ui.find({ type: 'Text', text: /^ {2}旺財 {2}飽\d+ 樂\d+ 精\d+/ })).toBeDefined()
    expect(JSON.stringify(await ui.find({ key: 'touch' })) === dog).toBe(false)
    await ui.unmount()
  })
}

test('a click on the pet pets it', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.store(on, { world: two() })
  const ui = await mount($, 50)
  await ui.press({ key: 'next' })
  await ui.press({ key: 'touch' })
  expect(await ui.find({ type: 'Text', text: /<3/ })).toBeDefined()
  await ui.unmount()
})

test('a dog running with a stick is drawn with it, facing either way', () => {
  const dog = { ...two().pets[1]!, heartsUntil: 0 }
  const look = lookOf(dog, NOON, 0)
  for (const isRight of [true, false]) {
    const without = pixelRows('dog', look, 0, isRight, false)
    const withStick = pixelRows('dog', look, 0, isRight, true)
    expect(JSON.stringify(withStick) === JSON.stringify(without)).toBe(false)
    for (const row of withStick) expect(row.map(r => r.text).join('').length).toBe(PIXEL_WIDTH)
  }
})

test('facing left mirrors the art, and a blink changes the face', () => {
  const cat = { ...two().pets[0]!, heartsUntil: 0 }
  const cells = (isRight: boolean) => pixelRows('cat', lookOf(cat, NOON, 0), 0, isRight, false).map(row => row.flatMap(({ text, ...paint }) => [...text].map(c => JSON.stringify([c, paint]))))
  expect(cells(false)).toEqual(cells(true).map(row => row.toReversed()))
  // Frame 6 is a blink; frame 4 is the same step with the eyes open.
  const [open, blink] = [4, 6].map(f => pixelRows('cat', lookOf(cat, NOON, f), f, true, false))
  expect(JSON.stringify(blink) === JSON.stringify(open)).toBe(false)
})

test('where a button shows only its label, the art is drawn without one', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.store(on, { world: two() })
  const ui = await $.ui.mount({ plugin: 'pets', surface: 'mobile', component: 'Pane', props: { title: 'Pets', bodyColumns: 50 } as RenderPropsOf['Pane'], requestId: 'pets', viewport: { columns: 60, rows: 40 } })
  await ui.press({ key: 'next' })
  expect(await ui.find({ key: 'touch' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /▀/ })).toBeDefined()
  await ui.unmount()
})
