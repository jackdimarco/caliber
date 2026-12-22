import type { BufferGeometry } from 'three'
import type { Outline } from '../design.ts'

export const profiles = {
  oval: { power: 2.16, rise: 5.4 },
  silkSquare: { power: 3.7, rise: 0.88 },
  linea: { power: 9, rise: 6.6 },
  circle: { power: 2, rise: 0 },
  plaza: { power: 5.8, rise: 0 },
  portico: { power: 8.6, rise: 3 },
  gallery: { power: 13, rise: 5.45 },
} as const

export function reach(form: Outline, a: number, r = 16.96) {
  if (form === 'circle') return r
  const { power, rise } = profiles[form]
  return (
    ((Math.abs(Math.cos(a)) / r) ** power + (Math.abs(Math.sin(a)) / (r + rise)) ** power) ** (-1 / power)
  )
}

export function offset(form: Outline, angleFromTwelve: number) {
  return reach(form, angleFromTwelve - Math.PI / 2) - 16.96
}

export function reshape(geo: BufferGeometry, minRadius = 0, constantInset = false) {
  const positions = geo.getAttribute('position'),
    normals = geo.getAttribute('normal')
  const points = new Float32Array(positions.array),
    directions = new Float32Array(normals.array)
  let current: Outline = 'circle'
  let magnification = 1
  return (form: Outline, enlargement = 1) => {
    if (form === current && enlargement === magnification) return
    magnification = enlargement
    current = form
    const { power, rise } = profiles[form]
    const ratio = 1 + rise / 16.96
    positions.array.set(points)
    normals.array.set(directions)
    if (form !== 'circle' || enlargement !== 1)
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i),
          y = positions.getY(i),
          r = Math.hypot(x, y)
        if (r <= minRadius) continue
        const outer = reach(form, Math.atan2(y, x)) * enlargement
        const scale = 1 + (outer - 16.96) / (constantInset ? r : 16.96)
        positions.setXY(i, x * scale, y * scale)
        const radial = (x * normals.getX(i) + y * normals.getY(i)) / r
        const nx = radial * Math.sign(x) * Math.abs((x * scale) / r) ** (power - 1)
        const ny = (radial * Math.sign(y) * Math.abs((y * scale) / (r * ratio)) ** (power - 1)) / ratio
        const nz = normals.getZ(i),
          length = Math.hypot(nx, ny, nz) || 1
        normals.setXYZ(i, nx / length, ny / length, nz / length)
      }
    positions.needsUpdate = normals.needsUpdate = true
    geo.computeBoundingSphere()
    geo.computeBoundingBox()
  }
}

export const outlineMetric = `
uniform vec2 form;
float dialRadius(vec2 position){
  if(form.x<=2.)return length(position);
  vec2 unit=abs(position)/vec2(16.96,16.96+form.y);
  return 16.96*pow(pow(unit.x,form.x)+pow(unit.y,form.x),1./form.x);
}
`
