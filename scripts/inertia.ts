import { Vector3, type Group, type Mesh } from 'three'
import { dimensions } from '../src/sizing.ts'
import type { Caliber } from './catalog.ts'
import { pivot } from '../src/mechanics.ts'
import { collect } from './fit.ts'
import { parts, type Stock } from './cb-01.ts'
import { catalog } from './catalog.ts'
import { microCenter } from '../src/watch/micro.ts'

const density: Partial<Record<Stock, number>> = {
  'balance alloy': 4500,
  'tungsten alloy': 18000,
  'spring steel': 7800,
  steel: 7800,
  brass: 8500,
  ruby: 4000,
}

function moments(mesh: Mesh, origin: Vector3) {
  const points = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.index
  const vertex = (i: number, v: Vector3) =>
    v
      .fromBufferAttribute(points, index ? index.getX(i) : i)
      .applyMatrix4(mesh.matrixWorld)
      .sub(origin)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    cross = new Vector3()
  const integral = (x: number, y: number, z: number) => x * x + y * y + z * z + x * y + x * z + y * z
  let total = 0,
    volumeSum = 0,
    first = 0
  for (let n = 0; n < (index?.count ?? points.count); n += 3) {
    vertex(n, a)
    vertex(n + 1, b)
    vertex(n + 2, c)
    const volume = a.dot(cross.crossVectors(b, c)) / 6
    volumeSum += volume
    first += (volume * (a.y + b.y + c.y)) / 4
    total += (volume * (integral(a.x, b.x, c.x) + integral(a.y, b.y, c.y))) / 10
  }
  return { polar: Math.abs(total), volume: Math.abs(volumeSum), first: first * Math.sign(volumeSum) }
}

export function rotorProperties(root: Group, model: Caliber) {
  const offset = model === 'micro'
  const origin = offset ? new Vector3(...microCenter, 0.9) : new Vector3(0, 0, 1.45 * dimensions(model).depth)
  const { parts } = catalog(model)
  let mass = 0,
    moment = 0,
    first = 0
  for (const [id, meshes] of collect(root)) {
    const rotates = offset
      ? /^offset (mass$|outer race|carrier|pawl |pivot )/
      : /^(rotor (rim|arm|pinion|outer race)|rim screw )/
    if (!rotates.test(id)) continue
    const stock = parts.get(id)?.stock
    const rho = stock && density[stock]
    if (!rho) throw new Error('Missing density for ' + id)
    for (const mesh of meshes) {
      const sums = moments(mesh, origin)
      mass += rho * sums.volume * 1e-9
      moment += rho * sums.polar * 1e-15
      first += rho * sums.first * 1e-12
    }
  }
  if (mass <= 0 || moment <= 0) throw new Error('Missing rotating mass for ' + model)
  return { mass, moment, eccentricity: -first / mass }
}

export function inertia(root: Group, model: Caliber = 'manual') {
  const { pitch, depth } = dimensions(model)
  const origin = new Vector3(pivot.balance[0] * pitch, pivot.balance[1] * pitch, -2 * depth)
  let moment = 0
  const names = ['balance rim', 'balance staff', 'impulse jewel', 'impulse table', 'safety table', 'collet']
  for (const [name, meshes] of collect(root)) {
    if (!names.includes(name) && !name.startsWith('poise ')) continue
    const stock = parts.get(name)?.stock
    const rho = stock && density[stock]
    if (!rho) throw new Error('Missing density for ' + name)
    for (const mesh of meshes) moment += moments(mesh, origin).polar * rho * 1e-15
  }
  return moment
}
