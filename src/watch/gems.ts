import type { Group, Material } from 'three'
import type { Design, Outline } from '../design.ts'
import { tau } from '../mechanics.ts'
import { facets, type Vertex } from './geometry.ts'
import { reach } from './outline.ts'
import { reflections, surface } from './surface.ts'

const tints = {
  diamond: [0.975, 0.99, 1],
  sapphire: [0.086, 0.242, 0.734],
  ruby: [0.819, 0.047, 0.173],
  emerald: [0.042, 0.641, 0.439],
}
export function gemstone() {
  const { mat, uniforms } = surface(
    reflections +
      `
 void main(){
   vec3 V=normalize(eye);
   vec3 N=normalize(n);
   vec3 axis=normalize(cross(right,up));
   vec3 R=reflect(-V,N);
   vec3 T=refract(-V,N,.473);
   vec3 base=normalize(N-1.92*axis);
   vec3 path=reflect(T,base);
   float flash=studio(R,.016);
   vec3 bend=normalize(cross(base,vec3(.003,.764,.642)))*.037;
   vec3 fire=vec3(studio(normalize(path+bend),.013),studio(path,.013),studio(normalize(path-bend),.013));
   float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
   float source=softbox(R,.032);
   float plate=smoothstep(.99,.999,dot(axis,N));
   float ripple=pow(.5+.5*cos(16.*atan(dot(R,up),dot(R,right))),3.);
   vec3 body=tint*(.091+1.16*fire+.46*plate*ripple);
   vec3 reflected=vec3(flash*(.24+.57*edge)+source*.81);
   gl_FragColor=vec4((body+reflected)*contact(),1.);
 }`,
    tints.diamond,
  )
  return { mat, select: (key: Design['gem']) => uniforms.tint.value.fromArray(tints[key]) }
}

export type Setting = { x: number; y: number; angle: number; rx: number; ry: number }
export function settingPath(form: Outline, delta: number, channel: boolean) {
  const size = 19.5 + delta
  const radius = Math.min(0.98, (size - 17.48) * 0.417)
  const samples = 1024
  const at = (a: number) => {
    const r = (reach(form, a) + reach(form, a, 19.5) + delta) / 2
    return { x: r * Math.cos(a), y: r * Math.sin(a) }
  }
  const length = [0]
  let perimeter = 0
  for (let i = 1; i <= samples; i++) {
    const p = at(((i - 1) * tau) / samples),
      q = at((i * tau) / samples)
    perimeter += Math.hypot(q.x - p.x, q.y - p.y)
    length.push(perimeter)
  }
  const count = 4 * Math.max(8, Math.floor(perimeter / (4 * radius * (channel ? 1.37 : 2.25))))
  let j = 1
  return Array.from({ length: count }, (_, i): Setting => {
    const distance = (perimeter * (i + 0.5)) / count
    while ((length[j] ?? perimeter) < distance) j++
    const start = length[j - 1] ?? 0
    const a = ((j - 1 + (distance - start) / ((length[j] ?? perimeter) - start)) * tau) / samples
    const p = at(a - 0.008),
      q = at(a + 0.008)
    const angle = Math.atan2(q.y - p.y, q.x - p.x)
    const curvature = Math.abs(Math.sin(Math.atan2(q.y + p.y, q.x + p.x) - angle))
    return {
      ...at(a),
      angle,
      rx: channel ? radius * 0.536 : radius,
      ry: channel ? radius * Math.max(0.73, curvature) : radius,
    }
  })
}

export function settings(
  root: Group,
  stone: Material,
  metal: Material,
  placements: Setting[],
  baguette: boolean,
  height: number,
) {
  const gems: Vertex[][] = [],
    mounts: Vertex[][] = []
  for (const { x, y, angle, rx, ry } of placements) {
    const cosine = Math.cos(angle),
      sine = Math.sin(angle)
    const point = (a: number, b: number, z: number): Vertex => [
      x + a * rx * cosine - b * ry * sine,
      y + a * rx * sine + b * ry * cosine,
      z * height,
    ]
    const cut = (r: number, z: number, phase = 0) => {
      if (baguette)
        return [
          [1, 0.79],
          [0.7, 1],
          [-0.7, 1],
          [-1, 0.79],
          [-1, -0.79],
          [-0.7, -1],
          [0.7, -1],
          [1, -0.79],
        ].map(([a = 0, b = 0]) => point(a * r, b * r, z))
      return Array.from({ length: 16 }, (_, i) =>
        point(r * Math.cos((tau * (i + phase)) / 16), r * Math.sin((tau * (i + phase)) / 16), z),
      )
    }
    function band(out: Vertex[][], a: Vertex[], b: Vertex[], triangles = false) {
      a.forEach((v, i) => {
        const u = a[(i + 1) % a.length],
          w = b[(i + 1) % a.length],
          t = b[i]
        if (!u || !w || !t) throw Error('Open setting')
        if (triangles) out.push([v, u, t], [u, w, t])
        else out.push([v, u, w, t])
      })
    }
    const skirt = cut(0.96, 0.47),
      girdle = cut(0.96, 0.55),
      stars = cut(0.796, 0.789, 0.5),
      table = cut(baguette ? 0.605 : 0.461, 1)
    const keel = cut(0.15, 0.022)
    band(gems, keel, skirt)
    gems.push([...keel].reverse())
    band(gems, skirt, girdle)
    band(gems, girdle, stars, !baguette)
    band(gems, stars, table, !baguette)
    gems.push(table)
    const foot = cut(1.016, 0),
      lip = cut(1.073, 0.416),
      edge = cut(1.02, 0.543),
      set = cut(0.963, 0.55)
    band(mounts, foot, lip)
    band(mounts, lip, edge)
    band(mounts, edge, set)
    band(mounts, set, cut(0.963, 0))
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const prong = (r: number, z: number) =>
          Array.from({ length: 8 }, (_, i) =>
            point(
              s * (baguette ? 0.85 : 0.705) + r * Math.cos((i * tau) / 8),
              t * (baguette ? 0.89 : 0.705) + r * Math.sin((i * tau) / 8),
              z,
            ),
          )
        const pin = prong(0.135, 0.68),
          cap = prong(0.085, 0.768)
        band(mounts, prong(0.13, 0.12), pin)
        band(mounts, pin, cap)
        mounts.push(cap)
      }
  }
  facets(root, metal, mounts)
  facets(root, stone, gems)
}
