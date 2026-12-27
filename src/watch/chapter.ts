import { Mesh, type Group, type Material } from 'three'
import type { Design, Outline } from '../design.ts'
import { tau } from '../mechanics.ts'
import { geometry, lathe, place } from './geometry.ts'
import { offset, reshape } from './outline.ts'

function beadTrack(form: Outline, omit?: number) {
  const positions: number[] = [],
    normals: number[] = [],
    triangles: number[] = []
  const sides = 16
  for (let minute = 0; minute < 60; minute++) {
    if (minute === omit) continue
    const a = (tau * minute) / 60
    const distance = 15.676 + offset(form, a)
    const x = distance * Math.sin(a),
      y = distance * Math.cos(a)
    const radius = minute % 5 === 0 ? 0.231 : 0.118
    const start = positions.length / 3
    positions.push(x, y, radius * 0.74)
    normals.push(0, 0, 1)
    for (let row = 1; row <= 5; row++) {
      const tilt = (row * Math.PI) / 10
      const base = positions.length / 3
      for (let i = 0; i < sides; i++) {
        const u = Math.sin(tilt) * Math.cos((tau * i) / sides)
        const v = Math.sin(tilt) * Math.sin((tau * i) / sides)
        const h = Math.cos(tilt)
        positions.push(x + radius * u, y + radius * v, radius * 0.74 * h)
        normals.push(u, v, h / 0.74)
        const j = base + i,
          k = base + ((i + 1) % sides)
        if (row === 1) triangles.push(start, j, k)
        else triangles.push(j - sides, j, k, k, k - sides, j - sides)
      }
    }
  }
  const body = geometry(positions, triangles, normals)
  body.normalizeNormals()
  return body
}

export function chapterEdge(parent: Group, metal: Material) {
  const lip = lathe(
    parent,
    metal,
    [
      [16.619, 0],
      [16.619, 0.111],
      [16.581, 0.145],
      [16.502, 0.145],
      [16.441, 0.119],
      [16.35, 0.027],
      [16.35, 0],
    ],
    320,
    0.43,
  )
  const adjust = reshape(lip.geometry, 0, true)
  const dots = place(parent, new Mesh(beadTrack('circle'), metal))
  let last = 'circle'
  return (form: Outline, track: Design['track'], omit?: number) => {
    lip.visible = track !== 'clear'
    adjust(form)
    dots.visible = track === 'beads'
    const key = form + (omit === undefined ? '' : String(omit))
    if (dots.visible && last !== key) {
      dots.geometry.dispose()
      dots.geometry = beadTrack(form, omit)
      last = key
    }
  }
}
