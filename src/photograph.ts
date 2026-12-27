import type { Camera, Scene, WebGLRenderer } from 'three'
import { paintBackdrop, type Lighting } from './environment.ts'

export function photograph(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  light: Lighting,
  mobile: boolean,
) {
  const canvas = renderer.domElement
  const { width, height, clientWidth, clientHeight } = canvas
  const longest = Math.min(renderer.capabilities.maxTextureSize, mobile ? 2560 : 3200)
  const scale = Math.min(
    longest / Math.max(clientWidth, clientHeight),
    Math.sqrt((mobile ? 3200000 : 6400000) / (clientWidth * clientHeight)),
  )
  const photo = document.createElement('canvas')
  photo.width = Math.round(clientWidth * scale)
  photo.height = Math.round(clientHeight * scale)
  const context = photo.getContext('2d', { alpha: false })
  if (!context) throw new Error('Photo buffer unavailable')
  paintBackdrop(context, light)
  const gl = renderer.getContext()
  try {
    renderer.setSize(photo.width, photo.height, false)
    renderer.render(scene, camera)
    if (
      gl.isContextLost() ||
      gl.drawingBufferWidth !== photo.width ||
      gl.drawingBufferHeight !== photo.height
    )
      throw new Error('Photo render unavailable')
    context.drawImage(canvas, 0, 0)
  } finally {
    renderer.setSize(width, height, false)
    if (!gl.isContextLost()) renderer.render(scene, camera)
  }
  return new Promise<Blob>((resolve, reject) => {
    photo.toBlob((file) => {
      if (file) resolve(file)
      else reject(new Error('Photo encoding failed'))
    }, 'image/png')
  })
}
