import { BufferGeometry, Group, Mesh, Shape, Vector4, type Material } from 'three'
import { buckleStyle, type Design } from '../design.ts'
import { disk, extrude, group, polygon, polishedEdge, ring, roundedFrame, starShape } from './geometry.ts'
import { pin, plate, pushers } from './clasp.ts'
import { curve, sectionAt, type StrapFit } from './strap-path.ts'
import type { CaseMaterials } from './surface.ts'

type Style = ReturnType<typeof buckleStyle>

function mount(parent: Group, fit: StrapFit, d: number) {
  const carrier = group(parent)
  carrier.position.copy(sectionAt(1, d, fit)(0, 0))
  carrier.scale.y = fit.depth / fit.pitch
  const joint = group(carrier)
  joint.rotation.x = -d / curve
  return joint
}

function crownFinish(mesh: Mesh, across: number, along: number, center: number) {
  const geometry = mesh.geometry
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  for (let i = 0; i < position.count; i++) {
    const face = normal.getZ(i)
    const x = normal.getX(i) + face * across * (position.getX(i) + mesh.position.x)
    const y = normal.getY(i) + face * along * (position.getY(i) + mesh.position.y - center)
    normal.setXYZ(i, x, y, face)
  }
  geometry.normalizeNormals()
}

function signedPlate(
  root: Group,
  mat: CaseMaterials,
  finish: Material,
  outline: Shape,
  half: number,
  bevel: number,
  x: number,
  y: number,
  r: number,
) {
  const face = half - bevel
  const shape = (mesh: Mesh) => {
    crownFinish(mesh, finish === mat.mirror ? 0.021 : 0.013, finish === mat.mirror ? 0.033 : 0.019, y - 2.23)
  }
  shape(polishedEdge(extrude(root, [finish, mat.mirror], outline, -face, 2 * face, bevel, 16, 7)))
  const star = starShape(r)
  const shift = (path: Shape['holes'][number]) => path.getPoints().map((p) => p.set(x + p.x, y + p.y))
  const cap = outline.clone()
  cap.holes.push(new Shape(shift(star)))
  shape(extrude(root, finish, cap, half, 0.038, 0, 16))
  const engraving = extrude(root, mat.etch, star, half, 0.012, 0)
  engraving.position.set(x, y, half)
  const center = star.holes[0]
  if (center) shape(extrude(root, finish, new Shape(shift(center)), half, 0.038, 0))
}

function frame(root: Group, mat: CaseMaterials, style: Exclude<Style, 'deployant'>) {
  const sport = style === 'sport',
    heritage = style === 'heritage'
  const w = sport ? 11.18 : heritage ? 10.8 : 10
  const half = sport ? 1.16 : heritage ? 1.02 : 0.8
  const bevel = heritage ? 0.33 : sport ? 0.22 : 0.19
  const inner = 8.62 + bevel
  const arch = new Shape()
  arch.moveTo(-inner, 0)
  arch.lineTo(-inner, 7.4)
  arch.quadraticCurveTo(-inner, 8.75, -7.16, 8.99)
  arch.quadraticCurveTo(0, 9.62, 7.16, 8.99)
  arch.quadraticCurveTo(inner, 8.75, inner, 7.4)
  arch.lineTo(inner, 0)
  arch.quadraticCurveTo(inner, -0.72, (inner + w) / 2, -0.72)
  arch.quadraticCurveTo(w, -0.72, w, 0)
  if (sport) {
    arch.lineTo(w, 10.18)
    arch.lineTo(8.56, 12.96)
    arch.lineTo(2.14, 13.44)
    arch.lineTo(1.65, 12.99)
    arch.lineTo(-1.65, 12.99)
    arch.lineTo(-2.14, 13.44)
    arch.lineTo(-8.56, 12.96)
    arch.lineTo(-w, 10.18)
  } else if (heritage) {
    arch.lineTo(w, 7.34)
    arch.bezierCurveTo(w, 13.28, 8.32, 13.37, 0, 13.37)
    arch.bezierCurveTo(-8.32, 13.37, -w, 13.28, -w, 7.34)
  } else {
    arch.lineTo(w, 8.12)
    arch.quadraticCurveTo(w, 10.68, 7.78, 10.99)
    arch.quadraticCurveTo(0, 12.79, -7.78, 10.99)
    arch.quadraticCurveTo(-w, 10.68, -w, 8.12)
  }
  arch.lineTo(-w, 0)
  arch.quadraticCurveTo(-w, -0.72, -(inner + w) / 2, -0.72)
  arch.quadraticCurveTo(-inner, -0.72, -inner, 0)
  const body = group(root)
  body.name = 'buckle frame'
  signedPlate(
    body,
    mat,
    sport ? mat.linear : heritage ? mat.brushed : mat.mirror,
    arch,
    half,
    bevel,
    4.24,
    sport ? 11.21 : heritage ? 11.23 : 10.35,
    sport || heritage ? 1.17 : 0.79,
  )
  pin(root, mat, 2 * (w + bevel), 0, 0, 0.49)
  const tang = group(root)
  tang.name = 'tongue'
  ring(tang, mat.mirror, 0.92, 0.54, -0.92, 1.84, 0.07, 40).rotation.y = Math.PI / 2
  const length = sport ? 12.16 : heritage ? 12.29 : 11.03
  const blade = new Shape()
  const width = sport ? 0.69 : 0.53
  blade.moveTo(-width, 0.75)
  blade.lineTo(-0.34, length - 0.33)
  blade.quadraticCurveTo(0, length + 0.32, 0.34, length - 0.33)
  blade.lineTo(width, 0.75)
  blade.closePath()
  const prong = polishedEdge(extrude(tang, [mat.brushed, mat.mirror], blade, -0.26, 0.52, 0.134, 14, 4))
  crownFinish(prong, 0.47, 0.018, 6)
  prong.rotation.x = Math.atan((half + 0.54) / 8.96)
}

function deployant(root: Group, mat: CaseMaterials) {
  const finish = [mat.linear, mat.mirror]
  pin(root, mat, 20.56, 0, 0, 0.49)
  for (const side of [-1, 1]) {
    const cheek = group(root, side * 9.34, 0)
    plate(cheek, finish, 1.46, -0.91, 5.21, -0.92, 1.84, 0.53, 0.16)
  }
  plate(root, finish, 18.68, 2.49, 5.19, -0.83, 1.66, 0.45, 0.16)
  const leaf = polygon(roundedFrame(7.44, 4.6, 20.23, 1.58))
  leaf.holes.push(polygon(roundedFrame(5.68, 6, 18.28, 0.97).reverse()))
  crownFinish(polishedEdge(extrude(root, finish, leaf, -0.42, 0.84, 0.13, 12, 5)), 0.009, 0.015, 12)
  pin(root, mat, 15.24, 20.32, 0, 0.58)
  const hinge = group(root, 0, 20.32, 0)
  for (const side of [-1, 1]) {
    const rail = group(hinge, side * 5.72)
    plate(rail, finish, 1.73, -0.38, 13.38, -0.58, 1.16, 0.59, 0.13)
    const barrel = group(hinge, side * 5.72)
    barrel.rotation.y = Math.PI / 2
    ring(barrel, mat.mirror, 0.94, 0.59, -1.04, 2.08, 0.09, 36)
  }
  pin(hinge, mat, 16.61, 13, 0, 0.59)
  const lock = group(hinge, 0, 13)
  lock.rotation.x = 0.36
  const cover = polygon(roundedFrame(9.57, -0.22, 10.57, 1.45))
  signedPlate(lock, mat, mat.linear, cover, 0.83, 0.21, 0, 5.16, 2.37)
  pushers(lock, mat, 5.31, 19.38)
  for (const side of [-1, 1]) {
    const jaw = group(lock, side * 9.12)
    plate(jaw, finish, 1.14, 1.37, 9.17, -4.74, 4.07, 0.32, 0.13)
  }
  const gate = polygon(roundedFrame(9.38, 1.75, 9.12, 1.14))
  gate.holes.push(polygon(roundedFrame(6.61, 3.19, 7.68, 0.88).reverse()))
  polishedEdge(extrude(lock, finish, gate, -5.19, 0.68, 0.13, 12, 4))
  disk(lock, mat.mirror, 0.72, -3.82, 3.07, 0.12, 36).position.y = 5.44
  disk(lock, mat.brushed, 0.89, -4.25, 0.54, 0.12, 36).position.y = 5.44
  return (amount: number) => {
    hinge.rotation.x = -0.81 - 0.42 * amount
  }
}

function keepers(root: Group, fit: StrapFit, style: Design['band'], mat: Material, bounds: Vector4) {
  const rubber = style === 'tide' || style === 'reef' || style === 'rubber'
  const cloth = style === 'textile' || style === 'sail'
  const silk = style === 'silk'
  const gauge = rubber ? 1.08 : cloth ? 0.86 : silk ? 0.56 : 0.73
  const top = rubber ? 5.32 : 4.29
  function sleeveProfile(extra: number) {
    const contour = roundedFrame(8.86 + extra, -1.98 - extra, top + extra, 1.18 + extra)
    if (!rubber) {
      const crown = Array.from({ length: 23 }, (_, i) => {
        const f = 1 - (i + 1) / 12
        return [7.68 * f, top + extra + (0.34 + 0.14 * extra) * (1 - f * f)] as [number, number]
      })
      contour.splice(7, 0, ...crown)
    }
    return contour
  }
  const loops = [
    [7.1, rubber ? 5.56 : 4.3],
    [16, rubber ? 4.42 : silk ? 2.82 : 3.61],
  ] as const
  for (const [index, [offset, width]] of loops.entries()) {
    const at = fit.buckle - offset * fit.depth
    bounds.setComponent(index, at)
    bounds.setComponent(index + 2, (width * fit.depth) / 2)
    const loop = mount(root, fit, at)
    loop.name = 'keeper'
    const profile = polygon(sleeveProfile(gauge))
    profile.holes.push(polygon(sleeveProfile(0).reverse()))
    const sleeve = polishedEdge(extrude(loop, mat, profile, 0, width, rubber ? 0.185 : 0.215, 12, 6))
    sleeve.rotation.x = Math.PI / 2
    sleeve.geometry.translate(0, 0, -width / 2)
    const uv = sleeve.geometry.getAttribute('uv')
    const points = sleeve.geometry.getAttribute('position')
    for (let i = 0; i < uv.count; i++) {
      const x = points.getX(i)
      const run = Math.max(0, top - 0.41 - points.getY(i))
      uv.setXY(i, width / 2, x + Math.sign(x) * run)
    }
    if (rubber)
      for (const side of [-1, 1]) {
        const ridge = plate(loop, mat, 15.44, -0.27, 0.27, top + gauge + 0.1, 0.26, 0.14, 0.07)
        ridge.position.y = side * width * 0.29
      }
  }
}

export function strapHardware(parent: Group, mat: CaseMaterials, keeper: Material) {
  const hardware = group(parent)
  const bounds = new Vector4()
  const buckle = new Group()
  buckle.name = 'buckle'
  let key = ''
  let articulate: ((amount: number) => void) | undefined
  let opening = 0
  return {
    buckle,
    bounds,
    separate(gap: number) {
      opening = Math.min(1, gap / 12)
      articulate?.(opening)
    },
    change(design: Design, fit: StrapFit) {
      const style = buckleStyle(design)
      const next = [fit.pitch, fit.depth, fit.buckle, design.band, style].join('-')
      if (next === key) return
      key = next
      hardware.traverse((obj) => {
        if (obj instanceof Mesh && obj.geometry instanceof BufferGeometry) obj.geometry.dispose()
      })
      hardware.clear()
      buckle.clear()
      const joint = mount(hardware, fit, fit.buckle)
      joint.add(buckle)
      buckle.rotation.x = style === 'deployant' ? 0.51 : 0
      articulate = undefined
      if (style === 'deployant') {
        articulate = deployant(buckle, mat)
        articulate(opening)
      } else frame(buckle, mat, style)
      keepers(hardware, fit, design.band, keeper, bounds)
      hardware.traverse((obj) => {
        if (obj instanceof Mesh) obj.layers.enable(1)
      })
    },
  }
}
