import { CatmullRomCurve3, Vector3 } from 'three'
import type { Design } from '../design.ts'
import { dimensions, endScale, fitGroup, frameWidth } from '../sizing.ts'
import { springBarY } from './bracelet.ts'

export const curve = 47
export const foldRadius = 1.16
export const originY = 20.68
export const originZ = -2.64

const lengths = {
  classic: [115, 70],
  compact: [110, 70],
  petite: [105, 65],
} as const

function doubleTurn(offset: number) {
  const path = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0, 9, -0.88),
    new Vector3(3, 19, -5),
    new Vector3(offset * 0.56, 28, -22),
    new Vector3(offset, 22, -51),
    new Vector3(offset, -6, -62),
    new Vector3(offset, -42, -54),
    new Vector3(offset, -53, -25),
    new Vector3(offset, -33, -2),
    new Vector3(offset, 2, -1),
    new Vector3(offset, 33, -5),
    new Vector3(offset, 51, -32),
    new Vector3(offset, 37, -70),
  ])
  path.arcLengthDivisions = 1024
  return path
}

export function strapFit({
  caliber,
  size,
  shape,
  band,
}: Pick<Design, 'caliber' | 'size' | 'shape' | 'band'>) {
  const { pitch, depth } = dimensions(caliber)
  const scale = endScale(caliber, size, shape) * pitch
  const wrap = band === 'wrap'
  const [long, short] = lengths[fitGroup(caliber)]
  const bar = (springBarY - originY) * pitch
  const turn = wrap ? doubleTurn((frameWidth(caliber, size) * pitch) / 2 + 10 * scale + 6) : undefined
  return {
    pitch,
    depth,
    scale,
    turn,
    buckle: bar + (wrap ? 75 : short),
    tip: bar + (wrap ? 280 : long) - foldRadius * depth,
  }
}
export type StrapFit = ReturnType<typeof strapFit>

export function sectionAt(sign: 1 | -1, d: number, fit: StrapFit) {
  const { pitch, depth, scale, turn } = fit
  if (sign === -1 && turn && d > 0) {
    const t = d / turn.getLength()
    const center = turn.getPointAt(t)
    const axis = turn.getTangentAt(t)
    const up = new Vector3(0, -axis.z, axis.y).normalize()
    const right = new Vector3().crossVectors(axis, up)
    return (x: number, h: number) => {
      const v = center
        .clone()
        .addScaledVector(right, x * scale)
        .addScaledVector(up, h * depth)
      return v.set(v.x / scale, -originY - v.y / pitch, originZ + v.z / depth)
    }
  }
  const sin = Math.sin(d / curve)
  const cos = Math.cos(d / curve)
  return (x: number, h: number) =>
    new Vector3(
      x,
      sign * (originY + ((curve + h * depth) * sin) / pitch),
      originZ + ((curve + h * depth) * cos - curve) / depth,
    )
}
