import { handFill } from './markers.ts'
import { Path, Mesh } from 'three'
import type { Group, Material } from 'three'
import type { Design } from '../design.ts'
import { tau } from '../mechanics.ts'
import {
  geometry,
  disk,
  ring,
  pivotHead,
  extrude,
  facets,
  group,
  polygon,
  lathe,
  polishedEdge,
} from './geometry.ts'
import type { Point, Vertex } from './geometry.ts'

export const handWidths = { hour: 0.98, minute: 0.72 } as const

export function handLengths({ indices, track, caliber }: Pick<Design, 'indices' | 'track' | 'caliber'>) {
  const innerScale = indices === 'field' || caliber === 'world'
  const numerals = [
    'modernist',
    'arabic',
    'classicRoman',
    'marine',
    'roman',
    'pilot',
    'instrument',
    'summit',
    'summitLume',
    'navigator',
    'applied',
  ].includes(indices)
  const hour = innerScale ? 9.91 : numerals ? 10.49 : indices === 'wedges' ? 10.65 : 11.37
  const minute = track === 'clear' ? 15.04 : track === 'fine' || track === 'precision' ? 15.79 : 15.61
  return { hour, minute }
}
function leaf(parent: Group, mat: Material, tail: number, length: number, width: number) {
  const outline: [number, number][] = []
  const steps = 48
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const w = i === steps ? 0 : width * 0.774 * Math.sin(Math.PI * t) ** 0.83
    outline.push([w, tail + t * (length - tail)])
  }
  const xyz: number[] = [],
    indices: number[] = []
  const flanks = 10
  xyz.push(0, tail, 0)
  for (const [i, [w, y]] of outline.entries()) {
    if (!i || i === steps) continue
    const apex = 0.193 * Math.sin((Math.PI * i) / steps)
    for (let j = 0; j <= flanks; j++) {
      const t = (2 * j) / flanks - 1
      const k = xyz.length / 3
      xyz.push(t * w, y, apex * (1 - Math.abs(t) ** 1.64))
      if (!j) continue
      const prev = k - flanks - 1
      if (i === 1) indices.push(0, k, k - 1)
      else indices.push(prev - 1, prev, k, prev - 1, k, k - 1)
    }
  }
  const tip = xyz.length / 3
  xyz.push(0, length, 0)
  for (let i = tip - flanks; i < tip; i++) indices.push(i - 1, i, tip)
  parent.add(new Mesh(geometry(xyz, indices), mat))
  return outline
}

type Rail = readonly [inner: number, outer: number, at: number | ((x: number) => number)]

function bladeBevel(parent: Group, mat: Material, rails: Rail[], point?: Point) {
  const faces: Vertex[][] = []
  for (const sign of [1, -1]) {
    const sections = rails.map(([inner, outer, at]): [Vertex, Vertex, Vertex] => {
      const vertex = (x: number, z: number): Vertex => [x * sign, typeof at === 'number' ? at : at(x), z]
      return [vertex(inner, 0.026), vertex(inner * 0.68 + outer * 0.32, 0.084), vertex(outer, 0.026)]
    })
    if (point) {
      const [inner, outer] = point
      sections.push([
        [0, inner, 0.026],
        [0, inner * 0.68 + outer * 0.32, 0.084],
        [0, outer, 0.026],
      ])
    }
    const side: Vertex[][] = []
    for (const [i, row] of sections.entries()) {
      const prev = sections[i - 1]
      if (!prev) side.push(row.toReversed())
      else side.push([prev[0], prev[1], row[1], row[0]], [prev[1], prev[2], row[2], row[1]])
      if (!point && i === sections.length - 1) side.push(row)
    }
    for (const face of side) faces.push(sign === 1 ? face : face.reverse())
  }
  facets(parent, mat, faces)
}

function foldedBlade(axis: Group, mat: Material, outline: Point[], stations: Vertex[]) {
  const faces: Vertex[][] = []
  for (const [i, [width, y, height]] of stations.entries()) {
    outline.push([width, y])
    const prev = stations[i - 1]
    if (!prev) {
      if (width)
        faces.push([
          [-width, y, 0],
          [width, y, 0],
          [0, y, height],
        ])
      continue
    }
    const [w, from, high] = prev
    for (const sign of [1, -1]) {
      const side: Vertex[] = [[0, from, high]]
      if (w) side.push([sign * w, from, 0])
      if (width) side.push([sign * width, y, 0])
      side.push([0, y, height])
      faces.push(sign === 1 ? side : side.reverse())
    }
    if (i === stations.length - 1 && width)
      faces.push([
        [width, y, 0],
        [-width, y, 0],
        [0, y, height],
      ])
  }
  facets(axis, mat, faces)
}

function eyeBlade(
  axis: Group,
  mat: Material,
  outline: Point[],
  length: number,
  center: number,
  radius: number,
  neck: number,
  point: number,
  open: boolean,
) {
  const start = -Math.acos(neck / radius)
  const finish = Math.acos(point / radius)
  const join = (x: number) => center - Math.sqrt((radius * 0.965) ** 2 - x * x)
  outline.push([neck, -0.72])
  for (let i = 0; i <= 80; i++) {
    const angle = start + ((finish - start) * i) / 80
    outline.push([radius * Math.cos(angle), center + radius * Math.sin(angle)])
  }
  outline.push([0, length])
  const inner = open ? 0.675 : 0.8
  lathe(
    axis,
    mat,
    [
      [radius + 0.009, 0.018],
      [radius * 0.984, 0.053],
      [radius * 0.954, 0.08],
      [radius * 0.929, 0.087],
      [radius * (inner + 0.046), 0.087],
      [radius * inner, 0.052],
      [radius * inner, 0.019],
    ],
    160,
    0.48,
  ).position.y = center
  const root = center + Math.sqrt((radius * 0.954) ** 2 - point * point)
  const peak: Vertex = [0, center + radius * 0.953, 0.08]
  const tip: Vertex = [0, length, 0.026]
  facets(axis, mat, [
    [peak, [point, root, 0.026], tip],
    [peak, tip, [-point, root, 0.026]],
  ])
  return join
}

export function fittedHand(parent: Group, metal: Material, lume: Material, width: number, z: number) {
  const axis = group(parent, 0, 0, z)
  const blades = new Map<string, Group>()
  let current: Group | undefined
  return {
    axis,
    fit(style: Design['hands'], length: number) {
      const key = style + ':' + String(length)
      let blade = blades.get(key)
      if (!blade) {
        blade = hand(axis, metal, lume, length, width, 0, style)
        blade.traverse((part) => {
          part.layers.enable(1)
        })
        blades.set(key, blade)
      }
      if (current === blade) return
      if (current) axis.remove(current)
      if (blade.parent !== axis) axis.add(blade)
      current = blade
    },
  }
}

// Hands that carry luminous paint are wider than plain dress hands.
const broad: Partial<Record<Design['hands'], number>> = {
  sword: 1.2,
  pencil: 1.3,
  openwork: 1.14,
  arrow: 1.1,
}

export function hand(
  parent: Group,
  mat: Material,
  lume: Material,
  length: number,
  width: number,
  z: number,
  style: Design['hands'],
) {
  const axis = group(parent, 0, 0, z)
  width *= broad[style] ?? 1
  const tail = length > 12 ? -1.53 : -1.26
  const outline: Point[] = []
  const radius = width * 1.24
  const center = length - radius * 3.6
  if (style === 'openwork') {
    const end = length * 0.799
    bladeBevel(
      axis,
      mat,
      [
        [width * 0.34, width * 0.57, 1.17],
        [width * 0.735, width * 0.986, end - 0.189],
        [width * 0.738, width, end],
      ],
      [length - 0.523, length],
    )
    outline.push([width * 0.49, -0.772], [width * 0.57, 1.02], [width, end], [width * 1.13, end], [0, length])
    handFill(axis, lume, [
      [-width * 0.738, end + 0.056],
      [width * 0.738, end + 0.056],
      [0, length - 0.523],
    ])
  } else if (style === 'lantern') {
    const r = width * 1.947
    const y = length - r * 2.06
    const neck = width * 0.657
    const join = eyeBlade(axis, mat, outline, length, y, r, neck, neck * 0.86, false)
    const stripe = neck * 0.61
    bladeBevel(axis, mat, [
      [stripe, neck, 1.15],
      [stripe, neck, join],
    ])
    handFill(axis, lume, [
      [-stripe, 1.15],
      [stripe, 1.15],
      [stripe, y - r - 0.064],
      [-stripe, y - r - 0.064],
    ])
    const spoke = 0.073
    const inset = r * 0.779
    const start = Math.asin(spoke / inset)
    const arc: Point[] = [[spoke, spoke]]
    for (let j = 0; j <= 24; j++) {
      const a = start + ((Math.PI / 2 - 2 * start) * j) / 24
      arc.push([inset * Math.cos(a), inset * Math.sin(a)])
    }
    for (let i = 0; i < 4; i++) {
      const sector = group(axis, 0, y)
      sector.rotation.z = ((i + 0.5) * tau) / 4
      handFill(sector, lume, arc)
    }
  } else if (style === 'arrow') {
    const neck = width * 0.39,
      base = length * 0.735,
      head = width * 1.66
    bladeBevel(axis, mat, [
      [neck * 0.49, neck, 1.12],
      [neck * 0.49, neck, base],
    ])
    bladeBevel(axis, mat, [[head * 0.712, head * 0.88, base + 0.102]], [length - 0.553, length])
    outline.push([neck, -1.21], [neck, base], [head, base - 0.26], [0, length])
    handFill(axis, lume, [
      [-head * 0.712, base + 0.102],
      [head * 0.712, base + 0.102],
      [0, length - 0.553],
    ])
    handFill(axis, lume, [
      [-neck * 0.49, 1.12],
      [neck * 0.49, 1.12],
      [neck * 0.49, base - 0.274],
      [-neck * 0.49, base - 0.274],
    ])
  } else if (style === 'pencil') {
    const w = width * 0.653
    bladeBevel(
      axis,
      mat,
      [
        [w * 0.59, w, 1.316],
        [w * 0.59, w, length - 0.89],
      ],
      [length - 0.44, length],
    )
    outline.push([w, -0.88], [w, length - 0.811], [0, length])
    handFill(axis, lume, [
      [-w * 0.59, 1.316],
      [w * 0.59, 1.316],
      [w * 0.59, length - 0.89],
      [0, length - 0.44],
      [-w * 0.59, length - 0.89],
    ])
  } else if (style === 'alpha') {
    foldedBlade(axis, mat, outline, [
      [width * 0.22, -0.662, 0.065],
      [width * 0.22, length * 0.203, 0.065],
      [width, length * 0.288, 0.169],
      [0, length, 0],
    ])
  } else if (style === 'sword') {
    const foot = 0.364 + ((1 - 0.364) * (1.22 + 0.69)) / (length * 0.73 + 0.69)
    bladeBevel(
      axis,
      mat,
      [
        [width * 0.232, width * foot, 1.22],
        [width * 0.687, width * 0.992, length * 0.72],
      ],
      [length * 0.912, length],
    )
    outline.push([width * 0.364, -0.69], [width, length * 0.73], [0, length])
    handFill(axis, lume, [
      [-width * 0.232, 1.22],
      [width * 0.232, 1.22],
      [width * 0.687, length * 0.72],
      [0, length * 0.912],
      [-width * 0.687, length * 0.72],
    ])
  } else if (style === 'pomme') {
    const neck = width * 0.19
    const join = eyeBlade(axis, mat, outline, length, center, radius, neck, neck * 0.9, true)
    bladeBevel(axis, mat, [
      [0, neck, 0.42],
      [0, neck, join],
    ])
  } else if (style === 'leaf' || style === 'feuille') {
    outline.push(...leaf(axis, mat, tail, length, style === 'feuille' ? width * 0.66 : width))
  } else if (style === 'baton') {
    foldedBlade(axis, mat, outline, [
      [width * 0.56, tail, 0.095],
      [width * 0.56, 1.23, 0.108],
      [width * 0.43, length, 0.064],
    ])
  } else {
    foldedBlade(axis, mat, outline, [
      [0, tail, 0],
      [width, 0.86, 0.235],
      [0, length, 0],
    ])
  }
  const points = [
    ...outline,
    ...outline
      .toReversed()
      .filter(([w]) => w > 0.00001)
      .map(([x, y]): [number, number] => [-x, y]),
  ]
  const shape = polygon(points)
  if (style === 'openwork') {
    const end = length * 0.799 - 0.189
    shape.holes.push(
      polygon([
        [-width * 0.34, 1.17],
        [-width * 0.735, end],
        [width * 0.735, end],
        [width * 0.34, 1.17],
      ]),
    )
  }
  if (style === 'pomme') {
    const eye = new Path()
    eye.absarc(0, center, radius * 0.675, 0, tau, true)
    shape.holes.push(eye)
  }
  const flat = ['pomme', 'sword', 'arrow', 'pencil', 'openwork', 'lantern'].includes(style)
  polishedEdge(extrude(axis, mat, shape, -0.1, flat ? 0.102 : 0.081, flat ? 0.024 : 0.019, 48, flat ? 6 : 3))
  return axis
}

export function secondsPointers(parent: Group, mat: Material, lume: Material) {
  const needle = group(parent),
    spark = group(parent),
    compass = group(parent),
    pip = group(parent)
  extrude(
    needle,
    mat,
    polygon([
      [-0.095, -1.112],
      [0.095, -1.112],
      [0.058, 4.1],
      [-0.058, 4.1],
    ]),
    0,
    0.045,
    0.018,
  )
  ring(needle, mat, 0.31, 0.197, 0.012, 0.09, 0.022, 40).position.y = -1.36
  extrude(
    spark,
    mat,
    polygon([
      [-0.113, -1.27],
      [0.113, -1.27],
      [0.093, 1.42],
      [0.546, 1.893],
      [0.12, 2.34],
      [0.044, 4.124],
      [-0.064, 4.124],
      [-0.086, 2.267],
      [0.287, 1.893],
      [-0.102, 1.494],
    ]),
    0,
    0.058,
    0.019,
  )
  disk(spark, mat, 0.239, 0.01, 0.061, 0.021, 36).position.y = -1.243
  extrude(
    pip,
    mat,
    polygon([
      [-0.139, -0.957],
      [0.139, -0.957],
      [0.068, 4.16],
      [-0.068, 4.16],
    ]),
    0,
    0.049,
    0.012,
  )
  disk(pip, mat, 0.38, 0.052, 0.056, 0.028, 56).position.y = 2.49
  disk(pip, lume, 0.253, 0.105, 0.014, 0.009, 40).position.y = 2.49
  extrude(
    compass,
    mat,
    polygon([
      [-0.098, -1.087],
      [0.098, -1.087],
      [0.074, 2.96],
      [0.382, 2.96],
      [0, 4.164],
      [-0.382, 2.96],
      [-0.074, 2.96],
    ]),
    0,
    0.06,
    0.013,
  )
  ring(compass, mat, 0.315, 0.172, 0, 0.079, 0.02).position.y = -1.34
  return (style: Design['pointer']) => {
    compass.visible = style === 'compassTip'
    needle.visible = style === 'needle'
    spark.visible = style === 'spark'
    pip.visible = style === 'pip'
  }
}
export function centralHands(
  root: Group,
  mat: Material,
  lume: Material,
  pivot: Material,
  shaft: Material = mat,
) {
  const hub = group(root, 0, 0, 1.503)
  lathe(
    hub,
    mat,
    [
      [0.342, -0.103],
      [0.354, -0.061],
      [0.354, 0.058],
      [0.345, 0.083],
      [0.311, 0.105],
      [0.277, 0.111],
      [0.209, 0.111],
      [0.19, 0.098],
      [0.172, 0.093],
      [0.152, 0.102],
      [0.141, 0.102],
      [0.141, -0.103],
      [0.342, -0.103],
    ],
    80,
    0.58,
  )
  pivotHead(hub, pivot, 0.14, 0.072, 0.087)
  const styles = (['needle', 'spark', 'pip', 'compassTip'] as const).map((style) => {
    const axis = group(hub)
    const tail = style === 'compassTip' ? -1.735 : -3.33
    const blade =
      style === 'spark'
        ? polygon([
            [-0.14, -3.37],
            [0.14, -3.37],
            [0.095, 6.14],
            [0.734, 7.12],
            [0.096, 8.08],
            [0.074, 15.86],
            [-0.074, 15.86],
            [-0.109, 8.035],
            [0.451, 7.12],
            [-0.12, 6.23],
          ])
        : polygon([
            [-0.165, tail],
            [0.165, tail],
            [0.082, 15.86],
            [-0.082, 15.86],
          ])
    extrude(axis, style === 'pip' ? shaft : mat, blade, -0.021, 0.047, 0.014, 12, 3)
    if (style === 'compassTip') {
      extrude(
        axis,
        mat,
        polygon([
          [-0.514, 12.78],
          [0.514, 12.78],
          [0, 15.854],
        ]),
        0.04,
        0.036,
        0.018,
      )
      extrude(
        axis,
        lume,
        polygon([
          [-0.29, 13.029],
          [0.29, 13.029],
          [0, 14.97],
        ]),
        0.099,
        0.01,
        0.007,
      ).geometry.deleteAttribute('uv')
      ring(axis, mat, 0.61, 0.43, -0.045, 0.114, 0.026).position.y = -2.24
    }
    if (style === 'pip') {
      extrude(
        axis,
        mat,
        polygon([
          [-0.118, 10.223],
          [0.118, 10.223],
          [0.082, 15.865],
          [-0.082, 15.865],
        ]),
        0.04,
        0.013,
        0.009,
      )
      disk(axis, mat, 0.685, 0.01, 0.066, 0.029, 64).position.y = 11.69
      disk(axis, lume, 0.485, 0.078, 0.019, 0.011, 64).position.y = 11.69
      disk(axis, shaft, 0.423, 0.003, 0.071, 0.027, 48).position.y = -3.28
    }
    if (style === 'needle') ring(axis, mat, 0.578, 0.393, -0.048, 0.126, 0.019, 64).position.y = -3.81
    else if (style === 'compassTip') {
      polishedEdge(
        extrude(
          axis,
          mat,
          polygon([
            [-0.128, -2.744],
            [0.128, -2.744],
            [0.128, -3.34],
            [-0.128, -3.34],
          ]),
          -0.021,
          0.047,
          0.014,
          12,
          3,
        ),
      )
      pivotHead(axis, mat, 0.323, -0.023, 0.083).position.y = -3.34
    } else if (style === 'spark') pivotHead(axis, mat, 0.323, -0.023, 0.083).position.y = -3.34
    return { style, axis }
  })
  return {
    hub,
    choose(style: Design['pointer']) {
      for (const piece of styles) piece.axis.visible = style === piece.style
    },
  }
}
