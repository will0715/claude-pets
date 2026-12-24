import type { Kind } from '../types'
import type { Look, Toy } from './logic'

// The pets as pixel art, from two 32x24 drawings trimmed at the sides; one letter per pixel.
// A terminal gets colored text, as iTerm blinks each time a picture is replaced; everywhere else
// lines of text have gaps between them, which cut the art into strips, so there it is an SVG.
// Four near-repeated rows of each are left out: in a typical terminal half a cell is 1.2 times as tall as wide.
type Face = 'open' | 'blink' | 'happy' | 'sad'
type Pose = 'stand' | 'step' | 'sit' | 'eat' | 'eatDown' | 'sleep'

type Art = {
  body: string[]
  feet: string
  /** Mid-step: what takes the place of the body's last row, then the legs. */
  step: string[]
  /** The upper of the eyes' two rows, and each eye's first and last column. */
  eyeRow: number
  eyes: [number, number][]
  /** Where the head starts on each of its rows, so other poses can wear the same head. */
  headFrom: number[]
  colors: Record<string, string>
}

const ART: Record<Kind, Art> = {
  cat: {
    body: [
      '...ss.........os........o...',
      '..sss........soos.....sooo..',
      '.osss........opoos....ooop..',
      '.oos........soppoossossspp..',
      'ssoo........sopoooossosoos..',
      'sss.........sooooooososooo..',
      'soo........sooooooooooooooo.',
      'ssossssoosssooooookkooookko.',
      '.sooossossssooooookkowwwkkos',
      '.soossoossosooooooooowwpwwos',
      '..sossoossossoooooowwwwwwwos',
      '..sossoosoooosssoosowwwwws..',
      '..sooooosooooooossssswww....',
      '..soooooooooooooosswsws.....',
      '..ssoooooooooooooowwwws.....',
      '...soooswwwwsoooswwwss......',
      '..ssssssssssssoossssss......',
    ],
    feet: '....www.sso..wwww..oww......',
    step: ['..ssssssssssssoossssss......', '...ss.ooo......ooo.ss.......', '...ss.www......www.ss.......'],
    eyeRow: 7,
    eyes: [[18, 19], [24, 25]],
    headFrom: [13, 13, 13, 12, 12, 12, 11, 12, 12, 12, 13, 14, 16],
    colors: { o: '#ff8c00', s: '#e05400', p: '#ff96b4', k: '#3c1e14', w: '#ffd296' },
  },
  dog: {
    body: [
      '...............ooooo........',
      '.............ooooooooo......',
      '..........sssoooooooooo.....',
      '.........sssssooooooooooo...',
      '...oo...osssssooooooooooo...',
      '..oo...oosssssoookkooooko...',
      '..ooo..oosssssoookkooooko...',
      '..ooo..oossssooooooowwwww...',
      '..ooo...oosssoooooowwwkkkw..',
      '..oooo..oossoooooowwwwwkww..',
      '....oooooooooroooowwwwwww...',
      '.....oooooooooroooowwwww....',
      '....ooooooooooorrrrrrr......',
      '....ooooooooooooowwww.......',
      '....oooooooooooowwooo.......',
      '...oooooooooooooooooo.......',
      '...ooo.ss......ss.ooo.......',
    ],
    feet: '..www..ss......ss..www......',
    step: ['...oooooooooooooooooo.......', '...ss.ooo......ooo.ss.......', '...ss.www......www.ss.......'],
    eyeRow: 5,
    eyes: [[17, 18], [23, 23]],
    headFrom: [7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 13, 14, 15],
    colors: { o: '#965828', s: '#6e3d1a', k: '#3c1e14', w: '#ffd296', r: '#dc3232' },
  },
}

export const PIXEL_WIDTH = 28
export const PIXEL_HEIGHT = 20
const EMPTY = '.'.repeat(PIXEL_WIDTH)

const SHARED: Record<string, string> = { t: '#6fc3f7', b: '#4a90c8', f: '#b5713a', h: '#ff4d6d', i: '#ffd0d8' }

/** The art's letters, for checking it. */
export const inks = (kind: Kind): Set<string> => new Set(['.', ...Object.keys(ART[kind].colors), ...Object.keys(SHARED)])

function withFace(art: Art, face: Face): string[] {
  if (face === 'open') return art.body
  if (face === 'sad') {
    // Under an eye one pixel wide a tear would run over the nose.
    const tears = art.eyes.filter(([first, last]) => last > first).map(([first]) => first)
    return art.body.map((row, y) => (y === art.eyeRow + 2 || y === art.eyeRow + 3 ? [...row].map((c, x) => (tears.includes(x) ? 't' : c)).join('') : row))
  }
  const upper = [...(art.body[art.eyeRow] ?? '')]
  const lower = [...(art.body[art.eyeRow + 1] ?? '')]
  for (const [first, last] of art.eyes)
    for (let x = first - 1; x <= last + 1; x++) {
      const isEye = x >= first && x <= last
      if (face === 'blink' && isEye) upper[x] = 'o'
      if (face === 'happy') lower[x] = isEye ? 'o' : 'k'
    }
  return art.body.map((row, y) => (y === art.eyeRow ? upper.join('') : y === art.eyeRow + 1 ? lower.join('') : row))
}

// A body for the head to sit on: per row its first and last column, `s` along the back, a pale chest.
const SITTING: [number, number][] = [[10, 20], [9, 20], [8, 21], [8, 21], [7, 21], [7, 21], [6, 21], [6, 22], [6, 22]]
const LYING: [number, number][] = [[6, 13], [4, 15], [3, 16], [2, 17], [1, 18], [1, 19], [1, 20], [1, 21], [2, 20]]

const put = (on: string[][], x: number, y: number, c: string) => {
  const row = on[y]
  if (row && x >= 0 && x < PIXEL_WIDTH) row[x] = c
}

function lowerBody(kind: Kind, isLying: boolean): string[][] {
  const g = Array.from({ length: PIXEL_HEIGHT }, () => [...EMPTY])
  const top = 10
  const shape = isLying ? LYING : SITTING
  const stamp = (parts: [number, number, string][]) => parts.forEach(([x, y, text]) => [...text].forEach((c, i) => c !== '.' && put(g, x + i, y, c)))
  if (!isLying) stamp(kind === 'cat' ? [[1, 15, 'ss'], [1, 16, 'sso'], [2, 17, 'soooo'], [3, 18, 'sssss']] : [[2, 14, 'oo'], [2, 15, 'ooo'], [2, 16, 'oooo'], [3, 17, 'oooo'], [4, 18, 'sss']])
  shape.forEach(([first, last], i) => {
    for (let x = first; x <= last; x++) put(g, x, top + i, x === first || (isLying && i === shape.length - 1) ? 's' : 'o')
  })
  if (isLying) {
    if (kind === 'cat') stamp([[5, 11, 's'], [5, 12, 's'], [5, 13, 's'], [8, 10, 's'], [8, 11, 's'], [8, 12, 's'], [8, 13, 's'], [1, 16, 'ssssss'], [2, 17, 'ooooosss'], [2, 18, 'sssssss']])
    else stamp([[2, 16, 'ssssss'], [2, 17, 'oooooow'], [3, 18, 'ssssss']])
    return g
  }
  stamp([[17, 13, 'www'], [17, 14, 'www'], [17, 15, 'www'], [18, 16, 'ww'], [16, 18, 'wwwswww'], [15, 17, 's'], [7, 18, 'sssswwww'], [12, 15, 'ss'], [13, 16, 's'], [14, 17, 's']])
  if (kind === 'cat') stamp([[8, 12, 'sss'], [8, 14, 'sss'], [7, 16, 'ss']])
  return g
}

function wearHead(g: string[][], art: Art, face: Face, down: number) {
  const body = withFace(art, face)
  art.headFrom.forEach((from, y) => [...(body[y] ?? '')].forEach((c, x) => x >= from && c !== '.' && put(g, x, y + down, c)))
}

/** The whole pet in a pose; mid-step it stands a pixel higher. */
export function grid(kind: Kind, pose: Pose, face: Face): string[] {
  const art = ART[kind]
  if (pose === 'stand' || pose === 'step') {
    const body = withFace(art, face)
    return pose === 'step' ? [...body.slice(0, -1), ...art.step, EMPTY] : [EMPTY, ...body, art.feet, EMPTY]
  }
  const g = lowerBody(kind, pose === 'sleep')
  wearHead(g, art, face, pose === 'sleep' ? 6 : pose === 'eatDown' ? 3 : 1)
  if (pose === 'eat' || pose === 'eatDown') ['.ffff.', 'bbbbbb', '.bbbb.'].forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(g, 22 + i, 16 + j, c)))
  return g.map(row => row.join(''))
}

const POSES: Record<Look['pose'], Pose> = { walkA: 'stand', walkB: 'step', sit: 'sit', sleep: 'sleep' }

function poseOf(look: Look, frame: number): Pose {
  if (look.mood === 'eat') return frame % 2 === 0 ? 'eat' : 'eatDown'
  return POSES[look.pose]
}

function faceOf(look: Look): Face {
  if (look.mood === 'sleep' || look.isBlinking) return 'blink'
  return look.mood === 'love' || look.isHappy ? 'happy' : look.mood === 'sad' ? 'sad' : 'open'
}

// The stick a dog runs with, in its mouth.
function withStick(art: string[], pose: Pose): string[] {
  const mouth = pose === 'step' ? 9 : 10
  return art.map((row, y) => (y === mouth ? row.slice(0, 20) + 'ffffffff' : row))
}

const HEART = ['.hh.hh.', 'hihhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...']

// A petted one's heart, bobbing in the empty corner behind its head.
function withHeart(art: string[], frame: number): string[] {
  const from = frame % 2
  return art.map((row, y) => {
    const heart = HEART[y - from]
    return heart ? [...row].map((c, x) => (c === '.' ? (heart[x] ?? c) : c)).join('') : row
  })
}

export type Run = { text: string; color?: string; backgroundColor?: string }

/** Rows of pixel colors, `undefined` where nothing is drawn. */
export type Pixels = (string | undefined)[][]

/** The pet as it looks now. */
export function petArt(kind: Kind, look: Look, frame: number, isRight: boolean, carries: boolean): Pixels {
  const pose = poseOf(look, frame)
  const plain = grid(kind, pose, faceOf(look))
  const whole = look.mood === 'love' ? withHeart(plain, frame) : plain
  return (carries ? withStick(whole, pose) : whole).map(row => (isRight ? [...row] : [...row].reverse()).map(c => ART[kind].colors[c] ?? SHARED[c]))
}

// A stick is drawn in the dog's mouth instead.
const TOY_ART: Record<Toy['name'], string[]> = {
  yarn: ['.yyyy...', 'yYyyYy..', 'yyYYyy..', '.yyyyyyy'],
  wand: ['......gg', '....ggGg', '..ffgGg.', 'ff......'],
  mouse: ['.....mm.', '..mmmmm.', 'pmmmmkmp', '..m..m..'],
  ball: ['.rr.', 'rwrr', 'rrrr', '.rr.'],
  frisbee: ['........', '.cccccc.', 'ccCCCCcc', '.cccccc.'],
  stick: [],
}
const TOY_COLORS: Record<string, string> = {
  y: '#e85d9c', Y: '#b83d78', g: '#5ec46b', G: '#3b9a4b', f: '#b5713a', m: '#a9b0bd', p: '#ff96b4', k: '#3c1e14', r: '#e2504a', w: '#ffffff', c: '#35b5d6', C: '#1f8aa8',
}
// The pixel rows a toy's top goes through as it moves, and where it is once caught (a dog holds its toy in its mouth).
const TOY_TOP: Record<Toy['name'], { moving: number[]; caught: number }> = {
  yarn: { moving: [16], caught: 16 },
  wand: { moving: [3, 5, 7, 5], caught: 9 },
  mouse: { moving: [16], caught: 16 },
  ball: { moving: [16, 12, 10, 12], caught: 9 },
  frisbee: { moving: [8, 7, 6, 7], caught: 9 },
  stick: { moving: [0], caught: 0 },
}

export const toyWidth = (name: Toy['name']): number => TOY_ART[name][0]?.length ?? 0

export function toyArt(name: Toy['name']): Pixels {
  return TOY_ART[name].map(row => [...row].map(c => TOY_COLORS[c]))
}

/** The pet alone in a picture `columns` wide. */
export const placed = (pet: Pixels, at: number, columns: number): Pixels => pet.map(row => Array.from({ length: columns }, (_, x) => row[x - at]))

/** A pet and its loose toy in one picture `columns` wide, the toy in front. */
export function playArt(pet: Pixels, name: Toy['name'], at: { pet: number; toy: number; to: number; held: number; tick: number }, columns: number): Pixels {
  const { moving, caught } = TOY_TOP[name]
  const isMoving = at.toy !== at.to
  const top = at.held > 0 ? caught : isMoving ? moving[at.tick % moving.length]! : moving[0]!
  // A mouse faces the way it runs; yarn turns over as it rolls.
  const isFlipped = name === 'mouse' ? at.to < at.toy : name === 'yarn' && isMoving && at.tick % 2 === 1
  const toy = toyArt(name).map(row => (isFlipped ? row.toReversed() : row))
  return pet.map((row, y) => Array.from({ length: columns }, (_, x) => toy[y - top]?.[x - at.toy] ?? row[x - at.pet]))
}

/** For a terminal: rows of colored text, where a half block shows two pixels, one above the other. */
export function halfBlocks(art: Pixels): Run[][] {
  return Array.from({ length: art.length / 2 }, (_, y) => {
    const runs: Run[] = []
    for (let x = 0; x < (art[0]?.length ?? 0); x++) {
      const top = art[y * 2]?.[x]
      const bottom = art[y * 2 + 1]?.[x]
      const cell: Run = top ? { text: '▀', color: top, ...(bottom && { backgroundColor: bottom }) } : bottom ? { text: '▄', color: bottom } : { text: ' ' }
      const last = runs.at(-1)
      if (last && last.text[0] === cell.text && last.color === cell.color && last.backgroundColor === cell.backgroundColor) last.text += cell.text
      else runs.push(cell)
    }
    return runs
  })
}

// A pixel in CSS pixels, a little tall as in a terminal.
const SVG_X = 7
const SVG_Y = 8

/** For everywhere else: one SVG, a rectangle for each run of one color. */
export function svgOf(art: Pixels): { source: string; width: number; height: number } {
  const width = (art[0]?.length ?? 0) * SVG_X
  const height = art.length * SVG_Y
  const rects = art.flatMap((row, y) => {
    const found: string[] = []
    for (let x = 0; x < row.length; ) {
      const color = row[x]
      let end = x + 1
      while (end < row.length && row[end] === color) end++
      if (color) found.push(`<rect x="${x * SVG_X}" y="${y * SVG_Y}" width="${(end - x) * SVG_X}" height="${SVG_Y}" fill="${color}"/>`)
      x = end
    }
    return found
  })
  return { source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects.join('')}</svg>`, width, height }
}
