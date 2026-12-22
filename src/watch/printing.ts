import { Mesh, PlaneGeometry } from 'three'
import type { Group } from 'three'
import { surface } from './surface.ts'
import { artwork, place } from './geometry.ts'

const ink = `
uniform sampler2D transfer;
uniform float span;
void main(){
  vec2 gradX=dFdx(st),gradY=dFdy(st);
  float density=textureGrad(transfer,st,gradX,gradY).a;
  float grit=noiseAt(p.xy*.117);
  if(density<.002)discard;
  vec3 L=keyRay(normalize(vec3(-.65,.74,.72)));
  vec3 N=normalize(n);
  vec2 direction=vec2(dot(normalize(right),L),dot(normalize(up),L));
  vec2 offset=direction*.023/span;
  float inkEdge=textureGrad(transfer,st-offset,gradX,gradY).a-textureGrad(transfer,st+offset,gradX,gradY).a;
  vec3 facet=normalize(N+.41*inkEdge*L);
  float sheen=pow(max(.0,dot(normalize(L+normalize(eye)),facet)),22.);
  float relief=max(.0,inkEdge);
  float light=.917+.1*dot(N,L)+.042*grit+.136*inkEdge;
  vec3 pigment=tint*light+.079*relief+(.043+.155*relief)*sheen;
  pigment*=visibility(.91,12)/mix(1.,illuminance(lampPosition()),.72);
  gl_FragColor=vec4(pigment,density);
}`

export function padPrint(
  parent: Group,
  width: number,
  z: number,
  size: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const map = artwork(size, width, draw)
  const layer = surface(ink, [1, 1, 1])
  const { mat } = layer
  mat.uniforms.transfer = { value: map }
  mat.uniforms.span = { value: width }
  mat.transparent = true
  mat.depthWrite = false
  mat.forceSinglePass = true
  place(parent, new Mesh(new PlaneGeometry(width, width), mat), 0, 0, z)
  return {
    map,
    setDark(dark: boolean) {
      const tone = layer.uniforms.tint.value
      if (dark) tone.set(0.072, 0.081, 0.123)
      else tone.set(0.963, 0.959, 0.916)
    },
  }
}
