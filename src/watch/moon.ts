import { identify } from './component.ts'
import { Mesh } from 'three'
import type { Group } from 'three'
import { tau } from '../mechanics.ts'
import { geometry, place } from './geometry.ts'
import { alloys, surface, reflections } from './surface.ts'

export const moonGold = surface(
  reflections +
    `
void main(){
  vec3 N=normalize(n),V=normalize(eye);
  vec3 X=normalize(right),Y=normalize(up);
  vec2 pit=vec2(noiseAt(p.xy*.014),noiseAt(p.xy*.016+.27));
  vec2 grain=vec2(noiseAt(p.xy*.074),noiseAt(p.xy*.091-.23));
  vec2 grainSlope=.096*pit+.137*grain;
  N=normalize(N+X*grainSlope.x+Y*grainSlope.y);
  vec3 L=keyRay(normalize(vec3(-.62,.71,.41)));
  vec3 R=reflect(-V,N);
  float r=length(p.xy);
  float face=smoothstep(1.73,1.806,r);
  float hammer=studio(R,.235-.19*face);
  float cut=.388+.334*dot(N,L)+.357*hammer;
  float frost=.064*noiseAt(p.xy*.166)+.046*noiseAt(p.xy*.038);
  float patina=noiseAt(p.xy*.0037)+.38*noiseAt(p.xy*.008);
  float glint=pow(max(.0,dot(normalize(L+V),N)),42.);
  vec3 gold=tint*(cut+frost+.112*patina)+vec3(.337,.284,.196)*glint;
  gold=mix(gold,tint*(.324+.712*hammer),face);
  gl_FragColor=vec4(gold*(.3+.7*contact()),1.);
}`,
  alloys.yellow,
).mat

const craters = [
  [0.76, 0.29, 0.288],
  [-0.97, -0.33, 0.232],
  [0.59, -0.13, 0.114],
  [-0.54, 0.86, 0.395],
  [-0.2, 0.458, 0.104],
  [0.42, -1.16, 0.15],
  [-0.446, -0.822, 0.106],
  [0.194, 0.016, 0.14],
  [0.03, 0.167, 0.057],
  [1.143, -0.342, 0.157],
  [-1.322, 0.32, 0.102],
  [0.624, 0.869, 0.078],
  [0.079, -0.484, 0.073],
  [-0.877, -0.738, 0.082],
  [-0.21, 1.344, 0.075],
  [0.88, -0.97, 0.061],
  [-0.334, -0.684, 0.048],
  [-0.46, -0.739, 0.041],
  [0.074, 1.172, 0.045],
  [-1.107, 0.224, 0.043],
] as const

function relief(x: number, y: number) {
  let offset = 0
  for (const [u, v, r] of craters) {
    const dx = x - u,
      dy = y - v
    if (Math.abs(dx) > 1.36 * r || Math.abs(dy) > 1.36 * r) continue
    const d =
      Math.hypot(dx, dy * (1 + 0.045 * Math.sin(u * 19))) / r +
      0.021 * Math.sin(x * 39 + y * 12) +
      0.036 * Math.sin(y * 32 - x * 16)
    const lip = 0.176 * Math.exp(-(((d - 0.969) * 6.7) ** 2))
    const bowl = Math.max(0, 1 - d * d) ** 1.34
    offset += Math.min(0.054, r * 0.236) * (lip - bowl)
  }
  return offset
}

export function moonRelief() {
  const count = 160,
    rows = 76
  const vertices = [0, 0, 1.833 + relief(0, 0)],
    triangles: number[] = []
  const ring = (r: number, z: number, carve = false) => {
    const start = vertices.length / 3
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count,
        x = r * Math.cos(a),
        y = r * Math.sin(a)
      vertices.push(x, y, z + (carve ? relief(x, y) : 0))
      const j = start + i,
        k = start + ((i + 1) % count)
      if (start === 1) triangles.push(0, j, k)
      else triangles.push(j - count, j, k, k, k - count, j - count)
    }
  }
  for (let i = 1; i <= rows; i++) {
    const t = i / rows
    ring(1.742 * t, 1.833 - 0.057 * t * t, true)
  }
  ring(1.765, 1.773)
  ring(1.79, 1.763)
  ring(1.803, 1.748)
  ring(1.807, 1.733)
  ring(1.807, 1.711)
  const base = vertices.length / 3
  vertices.push(0, 0, 1.711)
  for (let i = 0; i < count; i++) triangles.push(base, base - count + ((i + 1) % count), base - count + i)
  return geometry(vertices, triangles)
}

export function moonPair(wheel: Group) {
  const disc = moonRelief()
  for (const sign of [-1, 1]) {
    const moon = place(wheel, new Mesh(disc, moonGold), 0, sign * 2.99)
    identify(moon, sign < 0 ? 'south moon' : 'north moon')
    if (sign < 0) moon.rotation.z = Math.PI
  }
}
