import { expect, mock, test } from 'claude-code/testing'
import type { RenderPropsOf } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import type { World } from '../types'
import { activeToy, adopt, drawnPets, emptyWorld, lookOf, mood } from './logic'
import { NOON } from './fixtures'
import { inks, grid, PIXEL_HEIGHT, PIXEL_WIDTH, petArt, svgOf, halfBlocks, playArt, toyArt, toyWidth } from './pixels'

const KINDS = ['cat', 'dog'] as const
const two = (): World => ({ ...adopt(adopt(emptyWorld(NOON), 'cat', NOON), 'dog', NOON), selected: 0 })
const [CAT, DOG] = two().pets.map(p => `touch-${p.id}`) as [string, string]
const mount = ($: Engine, bodyColumns: number, surface: 'terminal' | 'desktop' = 'terminal', bodyRows = 30) =>
  $.ui.mount({ plugin: 'pets', surface, component: 'Pane', props: { title: 'Pets', bodyColumns, scroll: { offset: 0, bodyRows } } as RenderPropsOf['Pane'], requestId: 'pets', viewport: { columns: 60, rows: 40 } })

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
    const drawn = states.map(q => petArt(kind, lookOf(q, NOON, 0), 0, true, false))
    expect(new Set(drawn.map(rows => JSON.stringify(rows))).size).toBe(5)
    for (const rows of drawn) for (const row of rows) expect(row.length).toBe(PIXEL_WIDTH)
  }
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`on ${surface} a short pane draws the selected pet alone, and next swaps them`, async ($, on) => {
    mock.clock(on, { now: NOON })
    mock.store(on, { world: two() })
    const ui = await mount($, 50, surface)
    await ui.press({ key: 'next' })
    expect(JSON.stringify(await ui.find({ key: DOG }))).toContain(surface === 'terminal' ? '▀' : '<svg')
    expect(await ui.find({ key: CAT })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /^ {2}咪咪 {2}飽\d+ 樂\d+ 精\d+/ })).toBeDefined()
    await ui.press({ key: 'next' })
    expect(await ui.find({ key: CAT })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^ {2}旺財 {2}飽\d+ 樂\d+ 精\d+/ })).toBeDefined()
    await ui.unmount()
  })
}

test('a tall pane draws both, and a click pets the one clicked and selects it', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.store(on, { world: two() })
  const ui = await mount($, 50, 'terminal', 44)
  await ui.press({ key: 'next' })
  await ui.press({ key: 'next' })
  expect(await ui.find({ type: 'Text', text: /^> 咪咪/ })).toBeDefined()
  expect(await ui.find({ key: CAT })).toBeDefined()
  await ui.press({ key: DOG })
  expect(await ui.find({ type: 'Text', text: /^> 旺財/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /旺財 搖尾巴/ })).toBeDefined()
  await ui.unmount()
})

test('pets are drawn while they fit, the selected one first', () => {
  const drawn = (count: number, selected: number, rows: number) => [...drawnPets(count, selected, rows)].sort()
  expect([drawn(2, 1, 0), drawn(2, 1, 33), drawn(2, 1, 34)]).toEqual([[1], [1], [0, 1]])
  expect([drawn(4, 2, 44), drawn(4, 2, 60)]).toEqual([[0, 2], [0, 1, 2, 3]])
  expect(drawn(1, 0, 10)).toEqual([0])
})

test('a dog running with a stick is drawn with it, facing either way', () => {
  const dog = { ...two().pets[1]!, heartsUntil: 0 }
  const look = lookOf(dog, NOON, 0)
  for (const isRight of [true, false]) {
    const without = petArt('dog', look, 0, isRight, false)
    const withStick = petArt('dog', look, 0, isRight, true)
    expect(JSON.stringify(withStick) === JSON.stringify(without)).toBe(false)
    for (const row of withStick) expect(row.length).toBe(PIXEL_WIDTH)
  }
})

test('facing left mirrors the art, and a blink changes the face', () => {
  const cat = { ...two().pets[0]!, heartsUntil: 0 }
  const cells = (isRight: boolean) => petArt('cat', lookOf(cat, NOON, 0), 0, isRight, false)
  expect(cells(false)).toEqual(cells(true).map(row => row.toReversed()))
  // Frame 6 is a blink; frame 4 is the same step with the eyes open.
  const [open, blink] = [4, 6].map(f => petArt('cat', lookOf(cat, NOON, f), f, true, false))
  expect(JSON.stringify(blink) === JSON.stringify(open)).toBe(false)
})

test('where a button shows only its label, the art is drawn without one', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.store(on, { world: two() })
  const ui = await $.ui.mount({ plugin: 'pets', surface: 'mobile', component: 'Pane', props: { title: 'Pets', bodyColumns: 50 } as RenderPropsOf['Pane'], requestId: 'pets', viewport: { columns: 60, rows: 40 } })
  await ui.press({ key: 'next' })
  expect(await ui.find({ key: DOG })).toBeUndefined()
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  await ui.unmount()
})

test('a petted pet has a heart that bobs, and no other mood does', () => {
  for (const pet of two().pets) {
    const drawn = (heartsUntil: number, f: number) => JSON.stringify(petArt(pet.kind, lookOf({ ...pet, heartsUntil }, NOON, f), f, true, false))
    expect(drawn(NOON + 9, 0)).toContain('#ff4d6d')
    expect(drawn(NOON + 9, 0) === drawn(NOON + 9, 1)).toBe(false)
    expect(drawn(0, 0)).not.toContain('#ff4d6d')
  }
})

test('each toy is drawn its own way, but a stick is in the mouth', () => {
  const names = ['yarn', 'wand', 'mouse', 'ball', 'frisbee'] as const
  expect(new Set(names.map(n => JSON.stringify(toyArt(n)))).size).toBe(names.length)
  for (const n of names) {
    expect(toyArt(n).length).toBe(4)
    for (const row of toyArt(n)) expect(row.length).toBe(toyWidth(n))
  }
  expect(toyArt('stick')).toEqual([])
})

test('text and SVG show the same pixels', () => {
  const art = petArt('dog', lookOf(two().pets[1]!, NOON, 0), 0, true, false)
  const inked = art.flat().filter(Boolean).length
  const fromText = halfBlocks(art).flat().reduce((n, r) => n + (r.text[0] === ' ' ? 0 : r.text.length * (r.backgroundColor ? 2 : 1)), 0)
  expect(fromText).toBe(inked)
  const { source, width, height } = svgOf(art)
  const area = [...source.matchAll(/<rect [^>]*width="(\d+)" height="(\d+)"/g)].reduce((n, m) => n + Number(m[1]) * Number(m[2]), 0)
  expect(area).toBe((inked * width * height) / (art.length * PIXEL_WIDTH))
  expect(source.length).toBeLessThan(131072)
})

test('a frisbee flies level with the dog, a ball lands on the ground, and neither moves the pet', () => {
  const dog = petArt('dog', lookOf({ ...two().pets[1]!, heartsUntil: 0 }, NOON, 0), 0, true, false)
  const rowsOf = (name: 'frisbee' | 'ball') => {
    const art = playArt(dog, name, { pet: 10, toy: 50, to: 50, held: 0, tick: 0 }, 60)
    expect([art.length, art[0]!.length]).toEqual([PIXEL_HEIGHT, 60])
    expect(art.map(row => row.slice(10, 38))).toEqual(dog)
    return art.flatMap((row, y) => (row.slice(50).some(Boolean) ? [y] : []))
  }
  expect(Math.max(...rowsOf('frisbee'))).toBeLessThan(PIXEL_HEIGHT - 6)
  expect(Math.max(...rowsOf('ball'))).toBe(PIXEL_HEIGHT - 1)
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`on ${surface} the pane draws the toy in the pet's own picture`, async ($, on) => {
    mock.clock(on, { now: NOON })
    // Which toy it is comes from when the play started: find a start that picks the frisbee.
    const [, dog] = two().pets
    const playing = Array.from({ length: 3 }, (_, i) => ({ ...dog!, heartsUntil: 0, playingUntil: NOON + 3000 + i * 1000 })).find(p => activeToy(p, NOON)?.name === 'frisbee')
    if (!playing) throw new Error('no start picks the frisbee')
    mock.store(on, { world: { ...two(), pets: [two().pets[0]!, playing] } })
    const ui = await mount($, 60, surface)
    await ui.press({ key: 'next' })
    const drawn = JSON.stringify(await ui.find({ key: DOG }))
    expect(drawn).toContain('#35b5d6')
    expect(drawn).toContain(surface === 'terminal' ? '▀' : '<svg')
    await ui.unmount()
  })
}

test('on desktop the picture is as wide before a play as during it', async ($, on) => {
  mock.clock(on, { now: NOON })
  mock.store(on, { world: { ...two(), pets: two().pets.map(p => ({ ...p, heartsUntil: 0 })) } })
  const ui = await mount($, 60, 'desktop')
  await ui.press({ key: 'next' })
  const widthOf = async () => /<svg[^>]* width=\\?"(\d+)/.exec(JSON.stringify(await ui.find({ key: DOG })))?.[1]
  const before = await widthOf()
  expect(before).toBeDefined()
  await ui.press({ key: 'play' })
  expect(await widthOf()).toBe(before)
  await ui.unmount()
})
