import { CubicBezierCurve, Mesh, Vector2 } from 'three'
import { bandScale } from '../design.ts'
import { geometry } from './geometry.ts'
import type { CaseMaterials } from './surface.ts'

function contour(radius: number, span: number) {
  const length = radius + 3.61
  const inner = 10 * span + 0.04
  const shoulder = Math.sqrt(radius ** 2 - inner ** 2)
  const quadrant: { point: Vector2; bore: number }[] = []
  function add(x: number, y: number, bore: number) {
    quadrant.push({ point: new Vector2(x, y), bore })
  }
  const start = 0.312
  for (let i = 0; i <= 24; i++) {
    const a = (start * i) / 24
    add(radius * Math.cos(a), radius * Math.sin(a), a)
  }
  const x = radius * Math.cos(start),
    y = radius * Math.sin(start)
  const taper = 0.166
  const tip = Math.min(12.87, 12.08 + 0.223 * (radius - 18)) + (radius === 18 ? 0 : 10 * (span - 1))
  const end = new Vector2(tip, length - 0.76)
  const flank = new CubicBezierCurve(
    new Vector2(x, y),
    new Vector2(x - 1.67, y + 1.67 / Math.tan(start)),
    new Vector2(tip + 5.4 * Math.tan(taper), end.y - 5.4),
    end,
  )
  for (let i = 1; i <= 64; i++) {
    const t = i / 64
    const point = flank.getPoint(t)
    add(point.x, point.y, start + (0.785 - start) * t)
  }
  const outerX = tip - 0.57 * Math.cos(taper)
  const outerY = end.y - 0.57 * Math.sin(taper)
  const bevel = Math.PI / 2 - 0.28
  for (let i = 1; i <= 12; i++) {
    const a = taper + ((bevel - taper) * i) / 12
    add(outerX + 0.57 * Math.cos(a), outerY + 0.57 * Math.sin(a), 0.785 + (0.006 * i) / 12)
  }
  const toe = new CubicBezierCurve(
    new Vector2(outerX + 0.57 * Math.cos(bevel), outerY + 0.57 * Math.sin(bevel)),
    new Vector2(outerX - 0.45, outerY + 0.57 / Math.sin(bevel) + 0.45 / Math.tan(bevel)),
    new Vector2(inner + 0.86, length),
    new Vector2(inner + 0.38, length),
  )
  for (let i = 1; i < 12; i++) {
    const point = toe.getPoint(i / 12)
    add(point.x, point.y, 0.791 + (0.039 * i) / 12)
  }
  for (let i = 0; i <= 12; i++) {
    const a = (i * Math.PI) / 24
    add(inner + 0.38 * (1 - Math.sin(a)), length - 0.38 * (1 - Math.cos(a)), 0.83 + (0.006 * i) / 12)
  }
  for (let i = 1; i <= 22; i++) {
    const t = i / 22
    add(inner, (length - 0.38) * (1 - t) + (shoulder + 0.21) * t, 0.836 + 0.048 * t)
  }
  const corner = Math.acos((inner - 0.13) / radius)
  for (let i = 0; i <= 48; i++) {
    const t = i / 48,
      a = corner + (0.5 * Math.PI - corner) * t
    add(radius * Math.cos(a), radius * Math.sin(a), 0.885 + (0.5 * Math.PI - 0.885) * t)
  }
  const top = [
    ...quadrant,
    ...quadrant
      .slice(0, -1)
      .reverse()
      .map(({ point, bore }) => ({
        point: new Vector2(-point.x, point.y),
        bore: Math.PI - bore,
      })),
  ]
  return [
    ...top,
    ...top
      .slice(1, -1)
      .reverse()
      .map(({ point, bore }) => ({
        point: new Vector2(point.x, -point.y),
        bore: -bore,
      })),
  ]
}

export function softRound(mat: CaseMaterials, radius: number, span = bandScale('pebble', radius * 2)) {
  const path = contour(radius, span)
  const xyz: number[] = [],
    polish: number[] = [],
    brush: number[] = []
  const roll = [
    [0.295, -3.71],
    [0.174, -3.663],
    [0.085, -3.545],
    [0.039, -3.286],
    [0.008, -2.535],
    [0, -1.778],
    [0.012, -1.033],
    [0.047, -0.398],
    [0.083, -0.112],
    [0.095, -0.021],
    [0.113, 0.011],
    [0.184, 0.073],
    [0.215, 0.084],
  ] as const
  const shoulderSteps = 8
  const stride = roll.length + shoulderSteps + 2
  for (const [i, { point, bore }] of path.entries()) {
    const prev = path.at(i - 1),
      next = path[(i + 1) % path.length]
    if (!prev || !next) throw new Error('Incomplete case contour')
    const along = point
      .clone()
      .sub(prev.point)
      .normalize()
      .add(next.point.clone().sub(point).normalize())
      .normalize()
    const inward = new Vector2(-along.y, along.x)
    const seat = new Vector2(Math.cos(bore), Math.sin(bore)).multiplyScalar(16.91)
    const edge = (d: number) => point.clone().addScaledVector(inward, d)
    function vertex(p: Vector2, z: number) {
      const drop = Math.max(0, (p.length() - radius + 0.47) / 7)
      const slope = 1.66 - 0.65 * Math.min(1, (0.1 - z) / 3.81)
      xyz.push(p.x, p.y, z - slope * drop ** 1.67)
    }
    vertex(seat, -3.71)
    for (const [d, z] of roll) vertex(edge(d), z)
    for (let j = 1; j <= shoulderSteps; j++) {
      const t = j / shoulderSteps
      vertex(edge(0.215).lerp(seat, t), 0.084 + 0.034 * t)
    }
    vertex(seat, -0.126)
    const here = i * stride,
      there = ((i + 1) % path.length) * stride
    for (let j = 0; j < stride; j++) {
      const list = j >= roll.length && j < roll.length + shoulderSteps ? brush : polish
      const k = (j + 1) % stride
      list.push(here + j, there + j, here + k, here + k, there + j, there + k)
    }
  }
  const shell = geometry(xyz, polish.concat(brush))
  shell.addGroup(0, polish.length, 0)
  shell.addGroup(polish.length, brush.length, 1)
  const body = new Mesh(shell, [mat.mirror, mat.linear])
  body.layers.enable(1)
  return body
}
