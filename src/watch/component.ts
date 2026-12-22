import type { Object3D } from 'three'
import { group } from './geometry.ts'

export function identify<T extends Object3D>(part: T, id: string) {
  part.name = id
  return part
}

export function component(parent: Object3D, id: string, x = 0, y = 0, z = 0) {
  return identify(group(parent, x, y, z), id)
}
