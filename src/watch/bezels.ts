import type { Design } from '../design.ts'
import { Color, LinearSRGBColorSpace, Vector3 } from 'three'
import type { Group, Material } from 'three'
import { inserts } from '../inserts.ts'
import { fastener } from './fastener.ts'
import { fillet, formedMetal } from './edge.ts'
import { tau } from '../mechanics.ts'
import { group, facets, lathe, ring, print } from './geometry.ts'
import type { Vertex } from './geometry.ts'
import { luminousFill, metal, reflections, surface } from './surface.ts'
import type { CaseMaterials } from './surface.ts'

type Edge = readonly [number, number, number]

const glazed =
  reflections +
  `
uniform vec3 accent;
uniform bool quarter;
void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(eye);
  vec3 R=normalize(reflect(-V,N)-vec3(eye.xy*.013,0.));
  vec3 L=keyRay(normalize(vec3(-.48,.64,.78)));
  float split=quarter?min(p.x,p.y):-p.y;
  float width=max(.014,.55*fwidth(split));
  vec3 body=mix(tint,accent,smoothstep(-width,width,split));
  vec2 radial=normalize(p.xy);
  vec3 edge=normalize(right)*radial.x+normalize(up)*radial.y;
  vec3 glaze=normalize(R+.226*edge);
  float ambient=studio(glaze,.042);
  float beam=dot(roomRay(glaze).xy,vec2(.846,-.533));
  float strip=band(beam,-.56,.118,.131)+.45*band(beam,.424,.051,.085);
  float exposure=.384+.297*max(0.,dot(N,L))+.134*ambient+.119*strip;
  float grazing=pow(1.-clamp(dot(N,V),0.,1.),4.);
  float bevel=1.-abs(dot(N,normalize(cross(right,up))));
  float gloss=.033*ambient+.093*softbox(glaze,.023)+.062*strip+.073*pow(max(0.,dot(N,normalize(L+V))),190.);
  vec3 panel=roomRay(normalize(R+.021*(right*p.x+up*p.y)));
  float crossLight=panel.x-.43*panel.y;
  float silk=band(crossLight,-.636,.094,.178)+.28*band(crossLight,.249,.034,.092);
  gloss+=.093*silk*smoothstep(.05,.66,panel.z);
  exposure+=.084*dot(radial,normalize(vec2(dot(L,right),dot(L,up))+.001));
  exposure*=.86;
  vec3 color=mix(body*exposure,vec3(ambient),min(1.,.62*grazing+.53*bevel));
  color+=gloss*(1.-.62*body);
  vec3 lamp=roomRay(normalize(R+.44*edge-vec3(eye.xy*.006,0.)));
  float across=dot(lamp.xy,vec2(.809,-.588));
  float aa=min(.12,length(fwidth(lamp))*.5);
  float window=band(across,-.27,.062,.016+aa)+.55*band(across,-.165,.014,.011+aa);
  window+=.42*band(across,.285,.034,.024+aa);
  window*=smoothstep(.1,.5,lamp.z);
  color+=vec3(.93,.965,1.)*window*(.36+.3*grazing)*(1.-.45*body);
  gl_FragColor=vec4(color*(.28+.72*contact()),1.);
}`

function cut(
  parent: Group,
  material: Material,
  count: number,
  profile: Edge[],
  offset: (angle: number) => number,
) {
  function point(i: number, [r, z, weight]: Edge): Vertex {
    const a = (tau * i) / count
    const radius = r + weight * offset(a)
    return [radius * Math.cos(a), radius * Math.sin(a), z]
  }
  const faces: Vertex[][] = []
  for (let i = 0; i < count; i++) {
    for (const [j, end] of profile.entries()) {
      const start = profile[j - 1]
      if (start) faces.push([point(i, start), point(i + 1, start), point(i + 1, end), point(i, end)])
    }
  }
  facets(parent, material, faces)
}

function scallopedEdge(root: Group, mat: CaseMaterials) {
  const divisions = 48
  const sections = Array.from({ length: 12 * divisions }, (_, i) => {
    const t = Math.abs(((i % divisions) * 2) / divisions - 1)
    const crest = t < 0.8 ? t * t : 0.8 - 4 * (1 - t) ** 2
    const wall = 19.316 + 0.47 * crest
    return fillet(
      [
        [19.012, 0.408],
        [19.259, 0.413],
        [wall - 0.048, 0.58],
        [wall, 0.685],
        [wall, 1.837 - 0.27 * crest],
        [wall - 0.042, 1.913 - 0.27 * crest],
        [19.223, 2.09],
        [19.196, 2.126],
        [19.108, 2.126],
        [19.046, 1.951],
      ],
      0.034,
    )
  })
  root.add(
    formedMetal(
      sections,
      (i, [r, z]) => {
        const a = (tau * i) / sections.length
        return [r * Math.cos(a), r * Math.sin(a), z]
      },
      [
        mat.brushed,
        mat.mirror,
        mat.mirror,
        mat.brushed,
        mat.mirror,
        mat.mirror,
        mat.mirror,
        mat.mirror,
        mat.mirror,
      ],
      mat.mirror,
      true,
    ),
  )
}

function polygonRim(parent: Group, mat: CaseMaterials, sides: number, profile: Edge[], finish: Material[]) {
  const count = sides * 40
  const step = tau / sides
  const sections = Array.from({ length: count }, (_, i) => {
    const angle = (i * tau) / count
    const stretch = 1 / Math.cos(((angle + step / 2) % step) - step / 2) - 1
    return fillet(
      profile.map(([r, z, weight]) => [r * (1 + weight * stretch), z]),
      0.039,
    )
  })
  parent.add(
    formedMetal(
      sections,
      (i, [r, z]) => [r * Math.cos((i * tau) / count), r * Math.sin((i * tau) / count), z],
      finish,
      mat.mirror,
      true,
    ),
  )
}

function sculptedRim(
  parent: Group,
  mat: CaseMaterials,
  count: number,
  cutDepth: (angle: number) => number,
  terraced: boolean,
) {
  const sections = Array.from({ length: count }, (_, i) => {
    const depth = cutDepth((tau * i) / count)
    const wall = 19.467 - depth
    const shoulder = (terraced ? 1.38 : 1.16) + depth * 0.16
    return fillet(
      [
        [18.245, 0.39],
        [wall - 0.19, 0.51],
        [wall, 0.738],
        [wall, shoulder],
        [wall - 0.256, shoulder + 0.28],
        [wall - 0.33, shoulder + 0.303],
        [17.626, 1.971],
        [17.532, 2.064],
        [17.377, 2.124],
        [17.141, 2.124],
        [17.033, 2.04],
      ],
      0.04,
    )
  })
  const { mirror, brushed, linear } = mat
  parent.add(
    formedMetal(
      sections,
      (i, [r, z]) => [r * Math.cos((i * tau) / count), r * Math.sin((i * tau) / count), z],
      [
        brushed,
        mirror,
        terraced ? linear : mirror,
        mirror,
        mirror,
        terraced ? brushed : linear,
        mirror,
        mirror,
        brushed,
        mirror,
      ],
      mirror,
      true,
    ),
  )
}

export function specialBezels(root: Group, mat: CaseMaterials) {
  const coin = group(root),
    prism = group(root),
    scallop = group(root),
    bolted = group(root),
    bays = group(root),
    ceramic = group(root)
  for (const bezel of [coin, prism, scallop, ceramic, bolted, bays]) {
    bezel.visible = false
    lathe(
      bezel,
      mat.mirror,
      [
        [19.37, -0.09],
        [19.43, 0.38],
        [19.26, 0.59],
        [18.32, 0.6],
        [17.26, 1.88],
        [17.18, 2.098],
        [16.96, 2.098],
        [16.96, 1.88],
      ],
      256,
    )
  }
  cut(
    coin,
    mat.mirror,
    288,
    [
      [18.81, 0.45, 0],
      [19.21, 0.64, 1],
      [19.21, 1.44, 1],
      [19.03, 1.58, 0],
      [18.8, 1.58, 0],
    ],
    (a) => 0.184 * Math.cos(144 * a),
  )
  lathe(
    coin,
    mat.brushed,
    [
      [18.86, 1.52],
      [18.79, 1.695],
      [18.54, 1.849],
      [18.11, 1.964],
      [17.53, 2.05],
      [17.2, 2.1],
      [17.09, 2.07],
    ],
    256,
  )
  ring(coin, mat.mirror, 17.68, 17.36, 1.98, 0.124, 0.043, 256)
  ring(coin, mat.mirror, 19.028, 18.695, 1.532, 0.137, 0.054, 256)
  polygonRim(
    prism,
    mat,
    12,
    [
      [18.4, 0.42, 1],
      [18.8, 0.67, 1],
      [18.8, 1.08, 1],
      [18.5, 1.36, 1],
      [17.64, 1.98, 0.44],
      [17.35, 2.11, 0],
      [17.13, 2.11, 0],
      [17, 2.04, 0],
    ],
    [mat.mirror, mat.linear, mat.mirror, mat.brushed, mat.mirror, mat.mirror, mat.mirror],
  )
  sculptedRim(
    scallop,
    mat,
    360,
    (a) => {
      const hollow = 0.5 + 0.5 * Math.cos(10 * a)
      return 0.578 * hollow * (1.22 - 0.22 * hollow)
    },
    false,
  )
  polygonRim(
    bolted,
    mat,
    8,
    [
      [18.6, 0.39, 0],
      [19.25, 0.56, 1],
      [19.25, 1.29, 1],
      [19.192, 1.413, 1],
      [18.953, 1.844, 1],
      [18.89, 1.898, 1],
      [17.33, 1.898, 0],
    ],
    [mat.mirror, mat.brushed, mat.mirror, mat.mirror, mat.mirror, mat.linear],
  )
  ring(bolted, mat.mirror, 17.415, 17.01, 1.862, 0.207, 0.052, 256)
  const studs = Array.from({ length: 8 }, (_, i) => {
    const station = group(bolted)
    station.rotation.z = ((i + 0.5) * tau) / 8
    const holder = group(station, 0, 18.81, 1.899)
    ring(holder, mat.mirror, 0.623, 0.51, -0.012, 0.044, 0.018, 64)
    fastener(holder, holder, 0, 0, 0, 1, false, 0.63)
    return holder
  })
  sculptedRim(
    bays,
    mat,
    384,
    (a) => {
      const distance = Math.abs(((a + tau / 12) % (tau / 6)) - tau / 12)
      const t = Math.min(1, Math.max(0, (0.204 - distance) / 0.137))
      return 1.038 * t * t * (3 - 2 * t)
    },
    true,
  )
  const teeth = group(ceramic),
    indent = group(ceramic)
  scallopedEdge(indent, mat)
  cut(
    teeth,
    mat.linear,
    240,
    [
      [18.9, 0.36, 0],
      [19.32, 0.58, 1],
      [19.32, 1.72, 1],
      [19.1, 1.93, 0],
    ],
    (a) => 0.165 * Math.cos(120 * a),
  )
  ring(ceramic, mat.mirror, 19.18, 17.08, 1.72, 0.34, 0.077, 256)
  const insert = surface(glazed, [0, 0, 0])
  const accent = new Vector3()
  const quarter = { value: false }
  insert.mat.uniforms.accent = { value: accent }
  insert.mat.uniforms.quarter = quarter
  const pigment = new Color()
  ring(teeth, insert.mat, 19, 17.34, 2.04, 0.111, 0.044, 256)
  lathe(
    indent,
    insert.mat,
    [
      [19.127, 2.016],
      [19.127, 2.091],
      [19.091, 2.132],
      [19.039, 2.145],
      [18.795, 2.15],
      [17.53, 2.15],
      [17.294, 2.145],
      [17.243, 2.132],
      [17.208, 2.09],
      [17.208, 2.016],
      [19.127, 2.016],
    ],
    320,
    0.327,
  )
  ring(indent, mat.mirror, 17.207, 17.045, 1.924, 0.239, 0.032, 320)
  const numerals: ReturnType<typeof print>[] = []
  const scale: Vertex[][] = [],
    broad: Vertex[][] = []
  for (let i = 0; i < 60; i++) {
    if (i > 0 && i % 10 === 0 && typeof document !== 'undefined') {
      const axis = group(ceramic)
      axis.rotation.z = (-tau * i) / 60
      const number = print(axis, 3.2, 2.161, 192, 0xf5f2e8, (ctx) => {
        ctx.font = '610 1.214px Inter'
        ctx.fillText(String(i), 0, 0.02)
      })
      numerals.push(number)
      continue
    }
    const major = i % 5 === 0
    const tick = (x: number, r: number): Vertex => {
      const a = (tau * i) / 60
      return [x * Math.cos(a) + r * Math.sin(a), r * Math.cos(a) - x * Math.sin(a), 2.157]
    }
    const w = major ? 0.121 : 0.046
    const end = major ? 17.61 : 18.21
    const half = major ? 0.175 : 0.062
    const foot = major ? 17.498 : 18.194
    if (i !== 0) broad.push([tick(-half, 18.862), tick(-half, foot), tick(half, foot), tick(half, 18.862)])
    scale.push(
      i === 0
        ? [tick(-0.579, 18.74), tick(0, 17.56), tick(0.579, 18.74)]
        : [tick(-w, 18.74), tick(-w, end), tick(w, end), tick(w, 18.74)],
    )
  }
  const dayNumerals: ReturnType<typeof print>[] = []
  const dayScale: Vertex[][] = []
  for (let hour = 1; hour < 24; hour++) {
    if (hour % 2 === 0) {
      if (typeof document === 'undefined') continue
      const axis = group(ceramic)
      axis.rotation.z = (-tau * hour) / 24
      dayNumerals.push(
        print(axis, 3.2, 2.161, 192, 0xf5f2e8, (ctx) => {
          ctx.font = '610 1.214px Inter'
          ctx.fillText(String(hour), 0, 0.02)
        }),
      )
      continue
    }
    const a = (tau * hour) / 24
    const mark = (x: number, r: number): Vertex => [
      x * Math.cos(a) + r * Math.sin(a),
      r * Math.cos(a) - x * Math.sin(a),
      2.157,
    ]
    dayScale.push([mark(-0.12, 18.5), mark(-0.12, 17.9), mark(0.12, 17.9), mark(0.12, 18.5)])
  }
  const graduations = metal([1, 1, 1], 14)
  // The first facet is the zero triangle, which both scales share.
  facets(teeth, graduations.mat, scale.slice(0, 1))
  const minuteScales = [
    facets(teeth, graduations.mat, scale.slice(1)),
    facets(indent, graduations.mat, broad),
  ]
  const hourScale = facets(ceramic, graduations.mat, dayScale)
  facets(teeth, luminousFill, [
    [
      [-0.41, 18.67, 2.166],
      [0, 17.795, 2.166],
      [0.41, 18.67, 2.166],
    ],
  ])
  facets(indent, graduations.mat, [
    [
      [-1.32, 18.872, 2.159],
      [0, 17.44, 2.159],
      [1.32, 18.872, 2.159],
    ],
  ])
  const pip = group(indent, 0, 18.39, 2.16)
  ring(pip, mat.mirror, 0.638, 0.473, 0, 0.094, 0.029, 72)
  lathe(
    pip,
    luminousFill,
    [
      [0.477, 0.056],
      [0.459, 0.101],
      [0.373, 0.116],
      [0, 0.122],
    ],
    72,
    0.43,
  )
  return {
    coin,
    prism,
    scallop,
    bays,
    bolted,
    ceramic,
    tone: (key: Design['insert'], delta: number, bezel: Design['bezel'], day = false) => {
      for (const part of [...minuteScales, ...numerals]) part.visible = !day
      for (const part of [hourScale, ...dayNumerals]) part.visible = day
      indent.visible = bezel === 'inlet'
      teeth.visible = !indent.visible
      for (const stud of studs) {
        stud.position.y = 18.81 + delta * 0.711
        stud.scale.setScalar(1 + delta * 0.213)
      }
      const finish = inserts[key]
      insert.uniforms.tint.value.setFromColor(pigment.setStyle(finish.base, LinearSRGBColorSpace))
      accent.setFromColor(pigment.setStyle(finish.accent?.color ?? finish.base, LinearSRGBColorSpace))
      quarter.value = finish.accent?.arc === 'quarter'
      if (finish.darkScale) graduations.uniforms.tint.value.set(0.043, 0.064, 0.086)
      else graduations.uniforms.tint.value.set(1.16, 1.14, 1.058)
      const stretch = 1 + delta / 2.4
      pip.position.y = 17.1 + 1.29 * stretch
      pip.scale.setScalar(Math.min(1, stretch * 0.712))
      const width = Math.min(stretch, indent.visible ? 1.87 : 1.7)
      for (const numeral of [...numerals, ...dayNumerals]) {
        numeral.material.color.setHex(finish.darkScale ? 0x101620 : 0xf5f2e8)
        numeral.position.y = 17.1 + 1.068 * stretch
        numeral.scale.set(width, indent.visible ? 1.06 * stretch : stretch, 1)
      }
    },
  }
}
