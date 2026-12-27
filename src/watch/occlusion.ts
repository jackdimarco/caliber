import {
  DepthTexture,
  DoubleSide,
  Matrix4,
  LinearFilter,
  MathUtils,
  LessEqualCompare,
  Vector3,
  Vector2,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  OrthographicCamera,
  WebGLRenderTarget,
} from 'three'
import type { Group, Material, Object3D, Scene, Texture, WebGLRenderer } from 'three'

export const depthSpan = new Vector2(52, 96)
export const depthMap = { value: new DepthTexture(1536, 2560) }
export const finishMap: { value: Texture | null } = { value: null }
export const reflectances = new WeakMap<Material, Vector3>()
export const depthTransform = { value: new Matrix4() }

export const keyTransform = { value: new Matrix4() }
export const keyDepth = { value: new DepthTexture(1536, 1536) }
export const keyStrength = { value: 0 }
export const localLight = { value: false }
keyDepth.value.compareFunction = LessEqualCompare
keyDepth.value.minFilter = keyDepth.value.magFilter = LinearFilter

function isMesh(object: Object3D): object is Mesh {
  return object instanceof Mesh
}

export function reflectedFinish(object: Object3D, group: unknown) {
  if (!isMesh(object)) return
  const index =
    group && typeof group === 'object' && 'materialIndex' in group && typeof group.materialIndex === 'number'
      ? group.materialIndex
      : 0
  const material: Material | undefined = Array.isArray(object.material)
    ? object.material[index]
    : object.material
  if (!material) return
  return reflectances.get(material)
}

function finishCapture() {
  const neutral = new Vector3(0.22, 0.22, 0.22)
  const paint = { value: neutral }
  const capture = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { paint },
    vertexShader: `
varying vec3 face;
void main(){
  face=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
    fragmentShader: `
varying vec3 face;
uniform vec3 paint;
void main(){
  vec3 N=normalize(face);
  vec2 normal=N.xy*sign(N.z)/(1.+abs(N.z));
  vec3 code=floor(clamp(paint/1.29,0.,1.)*vec3(31.,63.,31.)+.5);
  vec2 rgb565=vec2(code.r*8.+floor(code.g/8.),mod(code.g,8.)*32.+code.b);
  gl_FragColor=vec4(.5+.5*normal,rgb565/255.);
}`,
  })
  capture.onBeforeRender = (_renderer, _scene, _camera, _geometry, object, group) => {
    paint.value = reflectedFinish(object, group) ?? neutral
    capture.uniformsNeedUpdate = true
  }
  return capture
}

export function castShadows(root: Object3D) {
  root.traverse((object) => {
    if (!isMesh(object)) return
    const { material } = object
    const opaque = Array.isArray(material)
      ? material.every((surface) => !surface.transparent)
      : !material.transparent
    if (opaque) object.layers.enable(1)
  })
}

export function occlusion(renderer: WebGLRenderer, scene: Scene, pivot: Group, touch: boolean) {
  const width = touch ? 960 : 1536
  const target = new WebGLRenderTarget(width, (width * 5) / 3, { depthTexture: depthMap.value })
  finishMap.value = target.texture
  const capture = finishCapture()
  const keySize = touch ? 1024 : 1536
  const keyTarget = new WebGLRenderTarget(keySize, keySize, { depthTexture: keyDepth.value })
  const light = new OrthographicCamera(-21, 21, 21, -21, 1, 141)
  light.layers.set(1)
  const key = new Vector3(-0.72, 0.81, 0.86).normalize()
  const axis = new Vector3()
  const center = new Vector3()
  const forward = new Vector3(0, 0, 1)
  renderer.setRenderTarget(keyTarget)
  renderer.clear()
  renderer.setRenderTarget(null)
  const depth = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide })
  const camera = new OrthographicCamera(
    -depthSpan.x / 2,
    depthSpan.x / 2,
    depthSpan.y / 2,
    -depthSpan.y / 2,
    1,
    141,
  )
  camera.layers.set(1)
  castShadows(scene)
  pivot.add(camera)
  let lastBeat = -1
  let lastFront = true
  let even = false
  return (
    front: boolean,
    beat: number,
    angle: number,
    { turned, moved, ticking }: { turned: boolean; moved: boolean; ticking: boolean },
    focus?: Vector3,
  ) => {
    const switchView = localLight.value !== !!focus
    localLight.value = !!focus
    center.copy(pivot.position)
    if (focus) {
      center.add(focus)
      axis.copy(forward)
    } else axis.set(0, 0, front ? 1 : -1).applyQuaternion(pivot.quaternion)
    keyStrength.value = MathUtils.smoothstep(axis.z, 0, 0.32)
    const whole =
      switchView || moved || (focus ? turned : lastFront !== front || (!ticking && lastBeat !== beat))
    even = !even
    const refresh = whole || (!focus && ticking && even)
    const relight = whole || turned || (!focus && ticking && !even)
    if (refresh) {
      lastBeat = ticking ? -1 : beat
      lastFront = front
      if (focus) {
        camera.quaternion.copy(pivot.quaternion).invert()
        camera.position.copy(focus).addScaledVector(forward, 70).applyQuaternion(camera.quaternion)
      } else {
        camera.position.set(0, 0, front ? 70 : -70)
        camera.rotation.set(0, front ? 0 : Math.PI, 0)
      }
    }
    scene.matrixWorldAutoUpdate = false
    scene.traverseVisible((part) => {
      part.updateWorldMatrix(false, false)
    })
    if (refresh) {
      scene.overrideMaterial = capture
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    }
    if (relight && keyStrength.value > 0) {
      light.position
        .copy(key)
        .applyAxisAngle(forward, angle)
        .addScaledVector(axis, 0.51 * keyStrength.value)
        .setLength(70)
        .add(center)
      light.lookAt(center)
      scene.overrideMaterial = depth
      renderer.setRenderTarget(keyTarget)
      renderer.render(scene, light)
      keyTransform.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    }
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
    depthTransform.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    return refresh
  }
}
