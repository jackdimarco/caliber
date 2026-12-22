import { architecture } from '../sizing.ts'
import { type gemstone, settings } from './gems.ts'
import { offset } from './outline.ts'
import type { Outline } from '../design.ts'
import { Path, Shape } from 'three'
import type { Group, Material } from 'three'
import { tau } from '../mechanics.ts'
import { barMarker, roundMarker, triangleMarker, cutIndex } from './markers.ts'
import { disk, extrude, group, polygon, polishedEdge } from './geometry.ts'
import type { Design } from '../design.ts'
import { hasRegister } from '../design.ts'

function arabic(parent: Group, metal: Material, hour: number, lume?: Material) {
  const angle = (hour * tau) / 12
  const axis = group(parent, 13.39 * Math.sin(angle), 13.39 * Math.cos(angle))
  const plate = new Shape()
  if (hour === 0) {
    extrude(
      axis,
      metal,
      polygon([
        [-1.87, 0.84],
        [-1.19, 1.34],
        [-0.84, 1.34],
        [-0.84, -1.33],
        [-1.27, -1.33],
        [-1.27, 0.84],
        [-1.87, 0.46],
      ]),
      0.039,
      0.169,
      0.039,
      12,
      4,
    )
    plate.moveTo(-0.25, 0.56)
    plate.bezierCurveTo(-0.24, 1.81, 1.76, 1.57, 1.68, 0.58)
    plate.bezierCurveTo(1.68, 0.03, 1.11, -0.31, 0.39, -0.96)
    plate.lineTo(1.72, -0.96)
    plate.lineTo(1.72, -1.34)
    plate.lineTo(-0.23, -1.34)
    plate.lineTo(-0.23, -0.99)
    plate.bezierCurveTo(0.25, -0.47, 1.27, 0.25, 1.24, 0.58)
    plate.bezierCurveTo(1.21, 1.14, 0.27, 1.14, 0.19, 0.56)
  } else if (hour === 3) {
    plate.moveTo(-0.95, 0.61)
    plate.bezierCurveTo(-0.78, 1.9, 1.64, 1.36, 0.65, 0.028)
    plate.bezierCurveTo(1.84, -1.16, -0.77, -1.99, -0.99, -0.63)
    plate.lineTo(-0.55, -0.63)
    plate.bezierCurveTo(-0.36, -1.39, 1.38, -0.45, 0.024, -0.19)
    plate.lineTo(-0.241, -0.19)
    plate.lineTo(-0.241, 0.18)
    plate.bezierCurveTo(1.18, 0.21, -0.24, 1.61, -0.51, 0.61)
  } else {
    if (hour === 9) axis.rotation.z = Math.PI
    plate.moveTo(0.91, 0.64)
    plate.bezierCurveTo(0.69, 1.84, -1.19, 1.69, -1.01, -0.29)
    plate.bezierCurveTo(-0.87, -1.98, 1.31, -1.49, 0.95, -0.19)
    plate.bezierCurveTo(0.78, 0.47, -0.084, 0.66, -0.56, 0.18)
    plate.bezierCurveTo(-0.52, 1.16, 0.31, 1.16, 0.48, 0.64)
    const hole = new Path()
    hole.absarc(-0.017, -0.46, 0.502, 0, tau, true)
    plate.holes.push(hole)
  }
  plate.closePath()
  polishedEdge(
    extrude(axis, metal, plate, lume ? 0.089 : 0.042, lume ? 0.107 : 0.153, lume ? 0.089 : 0.042, 22, 5),
  )
  if (lume) {
    const fill = extrude(axis, lume, plate, 0.284, 0.023, 0.011, 22, 2)
    fill.geometry.deleteAttribute('uv')
    axis.scale.set(1.157, 1.094, 1)
  }
}
function roman(parent: Group, mat: Material, hour: number) {
  const letters = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][hour] ?? ''
  const widths = Array.from(letters, (c) => (c === 'I' ? 0.56 : 1.53))
  let x = -widths.reduce((a, b) => a + b, 0) / 2
  for (const [j, char] of Array.from(letters).entries()) {
    const width = widths[j] ?? 0
    const base = group(parent, x + width / 2, 13.28)
    x += width
    const strokes = char === 'I' ? [0] : [-1, 1]
    for (const sign of strokes) {
      const top = 0.586 * sign
      const bottom = char === 'X' ? -top : 0
      const half = sign === 1 ? 0.047 : 0.115
      extrude(
        base,
        mat,
        polygon([
          [bottom - half, -1.459],
          [bottom + half, -1.459],
          [top + half, 1.459],
          [top - half, 1.459],
        ]),
        0.026,
        sign === 1 ? 0.144 : 0.179,
        0.026,
        12,
        4,
      )
    }
    for (const s of [-1, 1]) {
      const w = char === 'V' && s === -1 ? 0.21 : width * 0.452
      extrude(
        base,
        mat,
        polygon([
          [-w, -0.057],
          [w, -0.057],
          [w, 0.057],
          [-w, 0.057],
        ]),
        0.025,
        0.148,
        0.025,
        12,
        4,
      ).position.y = 1.42 * s
    }
  }
}
export function raisedMarkers(
  parent: Group,
  mat: Material,
  lume: Material,
  stone: ReturnType<typeof gemstone>,
) {
  const marks = Array.from({ length: 12 }, (_, hour) => {
    const base = group(parent)
    const position = group(base)
    position.rotation.z = (-tau * hour) / 12
    const applied = group(base),
      classicRoman = group(position),
      diver = group(position),
      pilot = group(position)
    if (hour === 0) {
      for (const side of [-1, 1]) {
        const dot = group(pilot, side * 1.734, 13.97)
        roundMarker(dot, mat, lume, 0.343, 0.086)
      }
      triangleMarker(pilot, mat, lume, 12.047, 14.928, 1.204)
    } else if (hour % 2 === 1) {
      barMarker(pilot, mat, lume, 12.09, 14.739, 0.497, 0.178)
    }
    const chisel = group(position),
      instrument = group(position)
    if (hour % 3 === 0) {
      for (const sign of [-1, 1]) cutIndex(chisel, mat, sign * 0.413, 11.81, 0.302, 0.83)
    } else cutIndex(chisel, mat, 0, 12.16, 0.38, 0.74)
    if (hour % 3 !== 0) barMarker(instrument, mat, lume, 12.61, 14.62, 0.357, 0.117)
    roman(classicRoman, mat, hour)
    if (hour % 3 === 0) arabic(applied, mat, hour)
    else {
      const tick = group(applied)
      tick.rotation.z = position.rotation.z
      cutIndex(tick, mat, 0, 12.695, 0.307, 0.69)
    }
    if (hour === 0) triangleMarker(diver, mat, lume, 14.805, 11.806, 1.514)
    else if (hour % 3 === 0) barMarker(diver, mat, lume, 11.901, 14.8, 0.741, 0.209)
    else roundMarker(group(diver, 0, 13.8), mat, lume, 0.861, 0.186)
    const summitLume = group(base)
    if (hour === 0) triangleMarker(summitLume, mat, lume, 14.87, 11.29, 1.66)
    else if (hour % 3 === 0) arabic(summitLume, mat, hour, lume)
    else {
      summitLume.rotation.z = position.rotation.z
      barMarker(summitLume, mat, lume, 11.75, 14.9, 0.612, 0.158)
    }
    const twinBars = group(position),
      beacon = group(position),
      navigator = group(position)
    const pinDot = group(position, 0, 13.84)
    disk(pinDot, mat, hour % 3 === 0 ? 0.536 : 0.369, 0.025, 0.164, 0.075, 36)
    const brilliant = group(position, 0, 13.84, 0.024),
      baguette = group(position, 0, 13.57, 0.024)
    const radius = hour % 3 === 0 ? 0.763 : 0.58
    settings(brilliant, stone.mat, mat, [{ x: 0, y: 0, angle: 0, rx: radius, ry: radius }], false, 0.293)
    settings(
      baguette,
      stone.mat,
      mat,
      [{ x: 0, y: 0, angle: 0, rx: hour % 3 === 0 ? 0.54 : 0.39, ry: 1.143 }],
      true,
      0.29,
    )
    if (hour === 0) {
      for (const side of [-1, 1]) {
        barMarker(group(twinBars, side * 0.72), mat, lume, 11.57, 14.94, 0.572, 0.147)
        barMarker(group(beacon, side * 0.51), mat, lume, 11.33, 14.86, 0.405, 0.133)
      }
    } else {
      barMarker(beacon, mat, lume, 11.57, 14.86, 0.49, 0.153)
      if (hour % 3 === 0) barMarker(twinBars, mat, lume, 11.64, 14.93, 0.714, 0.163)
      else roundMarker(group(twinBars, 0, 13.53), mat, lume, 1.099, 0.165)
    }
    barMarker(navigator, mat, lume, 13.943, 14.92, 0.484, 0.121)
    return {
      base,
      hour,
      variants: {
        applied,
        classicRoman,
        diver,
        pilot,
        chisel,
        instrument,
        summitLume,
        twinBars,
        beacon,
        navigator,
        pinDot,
        brilliant,
        baguette,
      },
    }
  })
  return (
    model: Design['caliber'],
    style: Design['indices'],
    form: Outline,
    bottom = false,
    gem: Design['gem'] = 'diamond',
  ) => {
    stone.select(gem)
    for (const { base, hour, variants } of marks) {
      const angle = (hour * tau) / 12
      const d =
        style === 'classicRoman' && form !== 'circle'
          ? 0.65 * offset(form, angle) - 0.18
          : 0.79 * offset(form, angle)
      base.position.set(d * Math.sin(angle), d * Math.cos(angle), 0)
      base.visible = !(
        (hour === 6 && (hasRegister(model) || bottom)) ||
        (hour === 3 && ((architecture(model) === 'calendar' && !bottom) || model === 'chronograph')) ||
        (hour === 9 && model === 'chronograph')
      )
      for (const [name, variant] of Object.entries(variants)) variant.visible = name === style
    }
  }
}
