import {
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import type { Scene, WebGLRenderer } from 'three'
import { depthMap, depthSpan, depthTransform } from './occlusion.ts'

const vertexShader = `
varying vec2 st;
void main(){
  st=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`

const silhouette = `
varying vec2 st;
uniform sampler2D source;
uniform vec2 stride;
uniform bool threshold;
void main(){
  float total=0.,weights=0.;
  for(int i=-20;i<=20;i++){
    float x=float(i)/20.;
    float weight=exp(-2.8*x*x);
    vec2 uv=st+stride*x;
    float value=texture2D(source,uv).r;
    total+=weight*(threshold?step(value,.9999):value);
    weights+=weight;
  }
  gl_FragColor=vec4(total/weights,0.,0.,1.);
}`

const catcher = `
varying vec3 place;
uniform sampler2D shade;
uniform mat4 depthTransform;
uniform vec3 light;
uniform vec3 center;
uniform vec3 axis;
uniform float strength;
void main(){
  float facing=dot(light,axis);
  vec3 onWatch=place+light*(dot(center-place,axis)/facing);
  vec2 uv=.5+.5*(depthTransform*vec4(onWatch,1.)).xy;
  vec2 edge=smoothstep(vec2(0.),vec2(.06),min(uv,1.-uv));
  float amount=texture2D(shade,uv).r*edge.x*edge.y*strength;
  gl_FragColor=vec4(vec3(.16,.125,.09),amount);
}`

export function backdropShadow(scene: Scene) {
  const size = new Vector2(104, 192)
  const targets = [0, 1].map(
    () => new WebGLRenderTarget(size.x, size.y, { depthBuffer: false, magFilter: LinearFilter }),
  ) as [WebGLRenderTarget, WebGLRenderTarget]
  const stride = new Vector2()
  const blur = new ShaderMaterial({
    vertexShader,
    fragmentShader: silhouette,
    depthTest: false,
    depthWrite: false,
    uniforms: { source: { value: null }, stride: { value: stride }, threshold: { value: true } },
  })
  const screen = new Mesh(new PlaneGeometry(2, 2), blur)
  screen.frustumCulled = false
  const flat = new OrthographicCamera()
  const uniforms = {
    shade: { value: targets[1].texture },
    depthTransform,
    light: { value: new Vector3() },
    center: { value: new Vector3() },
    axis: { value: new Vector3() },
    strength: { value: 0 },
  }
  const plane = new Mesh(
    new PlaneGeometry(400, 400),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
varying vec3 place;
void main(){
  place=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
}`,
      fragmentShader: catcher,
    }),
  )
  plane.position.z = -34
  plane.renderOrder = -1
  plane.visible = false
  scene.add(plane)
  let stale = true
  return {
    refresh() {
      stale = true
    },
    update(renderer: WebGLRenderer, strength: number, angle: number, axis: Vector3, center: Vector3) {
      const facing = Math.abs(axis.z)
      uniforms.strength.value = strength * Math.min(1, Math.max(0, (facing - 0.5) / 0.32))
      plane.visible = uniforms.strength.value > 0
      if (!plane.visible) return
      uniforms.light.value.set(-0.15, 0.23, 1).applyAxisAngle(new Vector3(0, 0, 1), angle)
      uniforms.axis.value.copy(axis)
      uniforms.center.value.copy(center)
      if (!stale) return
      stale = false
      const { source, threshold } = blur.uniforms
      if (!source || !threshold) return
      const radius = 8
      for (const [i, target] of targets.entries()) {
        source.value = i ? targets[0].texture : depthMap.value
        threshold.value = !i
        stride.set(i ? 0 : radius / depthSpan.x, i ? radius / depthSpan.y : 0)
        renderer.setRenderTarget(target)
        renderer.render(screen, flat)
      }
      renderer.setRenderTarget(null)
    },
  }
}
