import {
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Matrix4,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three'
import { driveState, oscillate, turnCrown } from './drive.ts'
import { frameLoop, pixelBudget } from './rendering.ts'
import { photograph } from './photograph.ts'
import { alignUpright, turntable, twoFingerGesture } from './orbit.ts'
import { running } from './power.ts'
import { motion, tau, backDepth } from './mechanics.ts'
import { stopwatch } from './functions.ts'
import { diameters, dimensions, frameWidth } from './sizing.ts'
import { winding, fitted, original, buckleStyle } from './design.ts'
import type { Build, Stage, Design, Part } from './design.ts'
import { movement, movementMarkings } from './watch/caliber.ts'
import { behindPlate } from './watch/layers.ts'
import { gemstone } from './watch/gems.ts'
import { buildDial } from './watch/dial.ts'
import { buildCase } from './watch/case.ts'
import { buildStrap } from './watch/leather.ts'
import { projectedSpan } from './watch/framing.ts'
import {
  caseMaterials,
  dialMaterials,
  lift,
  rig,
  bounce,
  ruby,
  luminousFill,
  striped,
} from './watch/surface.ts'
import { occlusion, castShadows } from './watch/occlusion.ts'
import { backdropShadow } from './watch/backdrop.ts'
import { group } from './watch/geometry.ts'

import { duration, installs, offsets, separation, replacement, refit } from './assembly.ts'
import type { Installation, Replacement } from './assembly.ts'
import { lighting } from './environment.ts'
import type { Lighting } from './environment.ts'
import type { watchTicking } from './ticking.ts'

const front = new Quaternion().setFromEuler(new Euler(-0.21, -0.29, -0.38, 'ZXY'))
const flip = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)
const rear = front.clone().multiply(flip)
const forward = new Vector3(0, 0, 1)

const smallestClassic = diameters[dimensions('manual').sizes[0]]
const spreadSpan = { dial: 60, hands: 78, metal: 110, strap: 124, complete: 124 }
const fittingSpan = {
  dial: { width: 54, height: 62 },
  hands: { width: 58, height: 66 },
  metal: { width: 69, height: 71 },
  strap: { width: 56, height: 94 },
}

export function studio(
  canvas: HTMLCanvasElement,
  ticking: ReturnType<typeof watchTicking>,
  setLoading: (loading: boolean) => void,
) {
  let environment: Lighting = { surface: 'eclipse', angle: 0 }
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'default',
  })
  const scene = new Scene()
  const camera = new PerspectiveCamera(25, 1, 10, 340)
  camera.position.z = 182
  const pivot = new Group()
  const orbit = turntable(pivot.quaternion)
  pivot.quaternion.copy(rear)
  scene.add(pivot)
  const watch = group(pivot, 0, 0, 1.54)
  const materials = caseMaterials()
  const finishes = { ...dialMaterials(), stone: gemstone() }
  const gl = renderer.getContext() as WebGL2RenderingContext
  const compiling = renderer.compileAsync(
    new Mesh(undefined, [
      materials.mirror,
      striped.mat,
      finishes.seconds,
      finishes.polished.mat,
      ruby,
      luminousFill,
      materials.rehaut,
      finishes.stone.mat,
      ...finishes.variants,
    ]),
    camera,
    scene,
  )
  gl.flush()
  const housing = group(watch)
  const shell = buildCase(housing, materials)
  const mount = group(watch, 0, 0, -backDepth)
  mount.rotation.y = Math.PI
  const caliber = group(mount)
  const band = group(watch)
  const strap = buildStrap(band, materials)
  renderer.compile(watch, camera, scene)
  gl.flush()
  const { animate, arrange, layers, knob, optionalFinishes } = movement(caliber, materials)
  const mark = movementMarkings(layers, shell.back)
  const dial = buildDial(layers, finishes)
  const enclosed = behindPlate(caliber, layers)
  let model: Design['caliber'] = 'manual'
  let fittings: Design = original
  const drive = driveState(winding(model), dimensions(model).pitch)
  let timer = stopwatch()
  let extra = 0
  const inks = new Map<MeshBasicMaterial, number>()
  function nightInk() {
    for (const [ink, hex] of inks) {
      ink.color.setHex(hex)
      if (environment.surface === 'night') ink.color.multiplyScalar(0.056)
    }
  }
  const gravity = new Vector3(),
    inverse = new Quaternion()
  arrange(model, 0)
  let movementField = 0
  let exploded = 0
  let frameSpread = true
  let snapshot: ReturnType<typeof motion> | undefined
  let frozenTimer = timer.mechanism(0)
  let initialized = false
  let stage: Stage = 'caliber'
  let spanWidth = 39
  let previewScale = 1
  let placement: { part: Installation; start: number; framing: number } | undefined
  let swap: { part: Replacement; start: number } | undefined
  let withdrawal = 0
  function showParts(at: Stage, warmup = false) {
    housing.visible = fitted(at, 'metal') !== warmup
    band.visible = fitted(at, 'strap') !== warmup
    layers.dial.visible = fitted(at, 'dial') !== warmup
    for (const layer of [layers.lowerHands, layers.hoursHand, layers.minutesHand, layers.secondsHand])
      layer.visible = fitted(at, 'hands') !== warmup
  }
  function placePart(t: number) {
    if (!placement) return
    const settle = placement.part === 'strap' ? 0.62 : 0.46
    placement.framing = MathUtils.smootherstep(t, 0, 0.19) * (1 - MathUtils.smootherstep(t, settle, 1))
    position(offsets(placement.part, t, model))
  }
  function position(gap: ReturnType<typeof offsets>) {
    watch.position.z = (1.54 - gap.center) * dimensions(model).depth
    band.position.z = housing.position.z = gap.shell * dimensions(model).depth
    shell.cover.position.z = gap.cover
    layers.dial.position.z = -gap.dial
    layers.lowerHands.position.z = -gap.sub
    layers.hoursHand.position.z = -gap.hour
    layers.minutesHand.position.z = -gap.minute
    layers.secondsHand.position.z = -gap.seconds
    withdrawal = gap.stem
    const release = MathUtils.smoothstep(exploded, 0.28, 0.84)
    band.rotation.z = -0.68 * release * MathUtils.smoothstep(camera.aspect, 0.78, 1.3)
    strap.separate(gap.upper, gap.lower, MathUtils.smoothstep(exploded, 0.15, 0.75))
    layers.dial.rotation.z = gap.turn
    watch.rotation.y = -gap.tilt
    watch.rotation.x = -gap.tilt * 0.36
    lift.value = Math.min(1, Math.max(gap.shell, gap.dial, gap.minute, gap.seconds, -gap.cover) * 0.36)
  }
  function finishPlacement() {
    if (swap) {
      swap = undefined
      shell.adjustRim(0, 0)
      position(separation('caliber', 0))
      canvas.removeAttribute('data-refitting')
    }
    placePart(1)
    placement = undefined
    canvas.removeAttribute('data-installing')
  }
  function registerInks(root: Group) {
    root.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof MeshBasicMaterial && !inks.has(o.material))
        inks.set(o.material, o.material.color.getHex())
    })
  }
  registerInks(watch)
  const touch = matchMedia('(pointer: coarse)').matches
  const shadow = occlusion(renderer, scene, pivot, touch)
  const backdrop = backdropShadow(scene)
  const loop = frameLoop(draw)
  const budget = pixelBudget()
  let contextLost = false
  let prepared = false
  let continuous = false
  let dirty = true
  let changed = true
  function invalidate(parts = true) {
    dirty = true
    changed ||= parts
    if (prepared && !contextLost) loop.request()
  }
  let width = 1,
    height = 1
  let zoom = 1,
    targetZoom = 1
  const pan = new Vector2()
  const targetPan = new Vector2()
  let inspection: { part: Object3D; local: Vector3; offset: Vector2 } | undefined
  const subject = new Vector3()
  let bandField = 0
  function span() {
    const spread = frameSpread ? exploded : 0
    const lateral = spread ? Math.abs(forward.clone().applyQuaternion(pivot.quaternion).x) : 0
    if (stage === 'caliber') {
      return Math.max(Math.max(46, 40 / camera.aspect) * previewScale, movementField)
    }
    const angle = MathUtils.smoothstep(spread, 0, 0.88)
    const base = spanWidth / (fitted(stage, 'strap') ? 0.712 : 0.693)
    const open = spreadSpan[stage] + (spanWidth - 39) * 0.9
    const tilt = MathUtils.smoothstep(lateral, 0.32, 0.94)
    const narrowWatch = fitted(stage, 'strap')
      ? 103 + (spanWidth - 39) * 1.4 + 38 * tilt + 38 * MathUtils.smoothstep(camera.aspect, 0.78, 1.3)
      : stage === 'metal'
        ? 88 + 23 * tilt
        : MathUtils.lerp(54, open, tilt)
    const side = MathUtils.lerp(Math.max(49, spanWidth / 0.85), narrowWatch, angle)
    const field =
      Math.max(MathUtils.lerp(base, open, 0.65 * spread + 0.35 * angle), side / camera.aspect) * previewScale
    if (!placement) return Math.max(field, bandField)
    const fit = fittingSpan[placement.part]
    const travel = (Math.max(fit.height, fit.width / camera.aspect) + spanWidth - 39) * previewScale
    return MathUtils.lerp(field, Math.max(field, travel), placement.framing)
  }
  let animation: { from: Quaternion; to: Quaternion; start: number; reveal?: boolean } | undefined
  let showcase: { playing: boolean; pause(): void } | undefined
  function sizeBuffer(settled = false) {
    const scale = budget.scale(width, height, devicePixelRatio, touch, settled)
    const w = Math.max(1, Math.floor(width * scale)),
      h = Math.max(1, Math.floor(height * scale))
    if (w !== canvas.width || h !== canvas.height) renderer.setSize(w, h, false)
  }
  function resize() {
    invalidate()
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    if (!contextLost) sizeBuffer()
    camera.aspect = width / height
    if (inspection?.part === strap.buckle && wholeWatch) fitBuckle(wholeWatch.folding)
    if (exploded && fitted(stage, 'strap')) position(separation(stage, exploded, model))
  }
  resize()
  new ResizeObserver(resize).observe(canvas)

  function isFront() {
    return forward.clone().applyQuaternion(pivot.quaternion).z >= 0
  }
  function project() {
    const center = fitted(stage, 'strap') ? -0.04 : 0
    const offset = frameSpread ? MathUtils.lerp(0.01, center, exploded) : 0.01
    movementField =
      stage === 'caliber' && frameSpread && exploded
        ? MathUtils.smoothstep(exploded, 0, 0.27) *
          1.055 *
          projectedSpan(caliber, pivot.position, camera.position.z, camera.aspect, offset)
        : 0
    bandField =
      band.visible && frameSpread && exploded
        ? MathUtils.smoothstep(exploded, 0, 0.78) *
          projectedSpan(band, pivot.position, camera.position.z, camera.aspect, offset)
        : 0
    const field = span() / zoom
    camera.fov = MathUtils.radToDeg(2 * Math.atan(field / (2 * camera.position.z)))
    camera.updateProjectionMatrix()
    camera.position.x = -pan.x
    camera.position.y = -pan.y - field * offset
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function orient(to: Quaternion) {
    invalidate(false)
    if (reduced.matches) pivot.quaternion.copy(to)
    animation = pivot.quaternion.equals(to)
      ? undefined
      : { from: pivot.quaternion.clone(), to, start: performance.now() }
  }
  function preset(face: boolean) {
    inspection = undefined
    orient(face ? front : rear)
    canvas.removeAttribute('data-orbit')
    targetZoom = 1
    canvas.removeAttribute('data-close')
    targetPan.set(0, 0)
  }
  let wholeWatch:
    | { rotation: Quaternion; pan: Vector2; zoom: number; inspection: typeof inspection; folding: boolean }
    | undefined
  function fitBuckle(folding: boolean) {
    targetZoom =
      span() / (Math.max(folding ? 68 : 49, (folding ? 56 : 46) / camera.aspect) * dimensions(model).depth)
    canvas.toggleAttribute('data-close', targetZoom > 1.38)
  }
  function showBuckle(active: boolean, design: Design) {
    if (!active) {
      if (!wholeWatch) return
      orient(wholeWatch.rotation)
      inspection = wholeWatch.inspection
      targetPan.copy(wholeWatch.pan)
      targetZoom = wholeWatch.zoom
      wholeWatch = undefined
      canvas.toggleAttribute('data-close', targetZoom > 1.38)
    } else {
      const folding = buckleStyle(design) === 'deployant'
      if (wholeWatch?.folding === folding || exploded) return
      if (!wholeWatch) {
        wholeWatch = {
          rotation: (animation?.to ?? pivot.quaternion).clone(),
          pan: targetPan.clone(),
          zoom: targetZoom,
          inspection,
          folding,
        }
        orient(new Quaternion().setFromEuler(new Euler(1.13, -0.6, -0.15, 'ZYX')))
      }
      wholeWatch.folding = folding
      inspection = { part: strap.buckle, local: new Vector3(0, folding ? 17.5 : 1, 0), offset: new Vector2() }
      fitBuckle(folding)
    }
    invalidate()
  }
  function reveal() {
    if (stage !== 'complete' || reduced.matches) return
    preset(true)
    animation = { from: pivot.quaternion.clone(), to: front, start: performance.now(), reveal: true }
  }
  function explode(amount: number) {
    if (amount === exploded) return
    finishPlacement()
    if (animation) {
      animation = undefined
      targetZoom = zoom
      targetPan.copy(pan)
    }
    if (!exploded) frameSpread = inspection?.part !== strap.buckle && Math.abs(targetZoom - 1) < 0.001
    if (amount) control = undefined
    exploded = amount
    if (stage === 'caliber') {
      lift.value = Math.min(amount * 5, 1)
      arrange(model, amount)
    } else position(separation(stage, amount, model))
    if (amount > 0 && !snapshot) {
      ticking.pause()
      snapshot = running(new Date(), drive, model)
      frozenTimer = timer.mechanism(performance.now(), reduced.matches)
    } else if (!amount) snapshot = undefined
    invalidate()
  }
  function build(design: Build, step: Stage, focus: boolean) {
    canvas.style.cursor = ''
    control = undefined
    const next = step === 'caliber' ? 'caliber' : design.stage
    const entering = next !== stage || !initialized
    const changing = model !== design.caliber
    if (entering || changing || focus) {
      finishPlacement()
      if (changing) {
        Object.assign(drive, driveState(winding(design.caliber), dimensions(design.caliber).pitch))
        timer = stopwatch()
      }
      model = design.caliber
      if (entering || focus) {
        exploded = lift.value = 0
        snapshot = undefined
      }
      arrange(model, next === 'caliber' ? exploded : 0)
      if (changing) {
        castShadows(caliber)
        registerInks(caliber)
        nightInk()
      }
      showParts(next)
      watch.position.z = (next === 'caliber' ? backDepth - 2.85 : 1.54) * dimensions(model).depth
      if (
        initialized &&
        entering &&
        next === step &&
        installs(next) &&
        !reduced.matches &&
        !fitted(stage, next)
      ) {
        placement = { part: next, start: performance.now(), framing: 0 }
        canvas.dataset.installing = next
      }
      stage = next
    }
    spanWidth =
      design.shape === 'oval'
        ? 51
        : design.shape === 'silkSquare'
          ? 42
          : design.shape === 'gallery'
            ? 50
            : design.shape === 'portico' || design.shape === 'arcade'
              ? 46
              : design.shape === 'plaza'
                ? 43
                : design.shape === 'tonneau'
                  ? 42
                  : design.shape === 'cushion'
                    ? 40
                    : 39
    mark(model, design.size)
    const { pitch, depth } = dimensions(model)
    const relativeWidth = next === 'caliber' ? pitch : diameters[design.size] / smallestClassic
    previewScale = Math.sqrt(Math.min(1, relativeWidth))
    housing.scale.set(pitch, pitch, depth)
    band.scale.copy(housing.scale)
    mount.position.z = -backDepth * depth
    extra = (frameWidth(model, design.size) - 39) / 2
    if (focus) {
      if (!initialized) pivot.quaternion.copy(step === 'caliber' ? rear : front)
      preset(step !== 'caliber')
    }
    initialized = true
    invalidate()
  }
  let applied: Build | undefined
  function apply(design: Build) {
    const changed = (...fields: (keyof Build)[]) => fields.some((key) => applied?.[key] !== design[key])
    const resized = changed('caliber', 'shape', 'size')
    const opening = resized || changed('bezel', 'dateAt', 'gem')
    if (
      opening ||
      changed(
        'dial',
        'track',
        'hands',
        'minutes',
        'pointer',
        'accentHand',
        'indices',
        'handMetal',
        'register',
        'emblem',
        'typeface',
        'signature',
        'logo',
      )
    ) {
      for (const [ink, hex] of inks) ink.color.setHex(hex)
      dial.change(design)
      for (const ink of inks.keys()) inks.set(ink, ink.color.getHex())
      nightInk()
    }
    if (opening || changed('glass', 'insert')) fitShell(design)
    if (changed('metal', 'bridge', 'accent', 'machining', 'screw', 'rotor', 'dial')) materials.change(design)
    if (resized || changed('band', 'strap', 'hide', 'seam', 'buckle')) {
      if (inspection && inspection.part !== strap.buckle) {
        inspection = undefined
        targetPan.set(0, 0)
        magnify(1)
      }
      strap.change(design)
    }
    applied = { ...design }
    fittings = applied
    invalidate()
  }
  function replace(key: Part) {
    if (placement || exploded || reduced.matches) return
    const part = replacement(key, stage)
    if (!part) return
    finishPlacement()
    swap = { part, start: performance.now() }
    canvas.dataset.refitting = part
    invalidate()
  }
  function fitShell(design: Build) {
    shell.fit(
      winding(design.caliber) !== 'manual',
      design.shape,
      design.bezel,
      design.glass,
      design.size,
      design.caliber,
      design.insert,
      design.dateAt,
      design.gem,
    )
  }
  function limitPan() {
    targetPan.clampLength(0, Math.min(23, Math.max(0, (targetZoom - 1) * 32)))
  }
  function magnify(next: number, x = 0, y = 0) {
    showcase?.pause()
    invalidate(false)
    if (animation?.reveal) animation = undefined
    const old = targetZoom
    const wide =
      band.visible && !exploded && next < 0.58
        ? (0.87 * span()) / projectedSpan(band, pivot.position, camera.position.z, camera.aspect, 0.01)
        : 0.58
    targetZoom = MathUtils.clamp(next, Math.min(0.58, wide), 4.5)
    if (targetZoom <= 1 && inspection?.part !== strap.buckle) inspection = undefined
    canvas.toggleAttribute('data-close', targetZoom > 1.38)
    const delta = ((1 / targetZoom - 1 / old) * span()) / height
    targetPan.x += x * delta
    targetPan.y -= y * delta
    limitPan()
  }
  function moveView(dx: number, dy: number) {
    showcase?.pause()
    const scale = span() / (height * targetZoom)
    const offset = inspection?.offset ?? targetPan
    offset.x += dx * scale
    offset.y -= dy * scale
    if (inspection) offset.clampLength(0, 18)
    else limitPan()
    invalidate(false)
  }
  function rotate(dx: number, dy: number, roll?: number) {
    showcase?.pause()
    invalidate(false)
    animation = undefined
    canvas.toggleAttribute('data-orbit', true)
    orbit.turn(dx, dy, roll)
  }
  let bezelMinute = 0
  let turnBezel: ((n: number) => void) | undefined
  let reportTimer: (() => void) | undefined
  function toggleTimer() {
    timer.toggle(performance.now())
    invalidate()
    reportTimer?.()
  }
  function resetTimer() {
    if (!timer.running()) {
      timer.reset(performance.now())
      invalidate()
      reportTimer?.()
    }
  }
  const caster = new Raycaster()
  const pointer = new Vector2()
  const local = new Matrix4()
  function wind(turn: number) {
    if (exploded || placement || swap) return
    turnCrown(drive, turn, motion(new Date()).barrel)
    invalidate()
  }
  const crownCenter = new Vector3()
  type Control =
    | { kind: 'roll'; x: number; start: number }
    | { kind: 'pair'; move: ReturnType<typeof twoFingerGesture> }
    | { kind: 'crown' }
    | { kind: 'pusher'; index: number; x: number; y: number }
    | { kind: 'bezel'; minute: number; angle: number }
  let control: Control | undefined
  type Press = Pick<PointerEvent, 'offsetX' | 'offsetY' | 'clientX' | 'clientY' | 'button' | 'shiftKey'>
  function point(event: Press) {
    pointer.set((event.offsetX / width) * 2 - 1, 1 - (event.offsetY / height) * 2)
    caster.setFromCamera(pointer, camera)
  }
  function angle(event: Press) {
    point(event)
    const ray = caster.ray.applyMatrix4(local.copy(housing.matrixWorld).invert())
    if (Math.abs(ray.direction.z) < 0.12) return
    const p = ray.at((2 - ray.origin.z) / ray.direction.z, new Vector3())
    return Math.atan2(p.x, p.y)
  }
  function hit(event: Press): Control | undefined {
    if (showcase || exploded || placement || swap || event.button > 0 || event.shiftKey) return
    point(event)
    if (layers.stem.visible && Math.abs(forward.clone().applyQuaternion(pivot.quaternion).z) > 0.32) {
      knob.getWorldPosition(crownCenter)
      if (caster.ray.distanceSqToPoint(crownCenter) < 22) {
        if (caster.intersectObject(knob).some(({ object }) => object.visible && object.parent?.visible))
          return { kind: 'crown' }
      }
    }
    if (!housing.visible || !isFront()) return
    if (model === 'chronograph')
      for (const [index, pusher] of shell.pushers.entries()) {
        if (caster.intersectObject(pusher).length)
          return { kind: 'pusher', index, x: event.clientX, y: event.clientY }
      }
    if (shell.bezel.visible && caster.intersectObject(shell.bezel).length) {
      const a = angle(event)
      if (a !== undefined) return { kind: 'bezel', minute: bezelMinute, angle: a }
    }
    return
  }
  const points = new Map<number, [number, number]>()
  let touchAnchor: [number, number] | undefined
  canvas.onpointerdown = (event) => {
    if (points.size >= 2) return
    canvas.setPointerCapture(event.pointerId)
    points.set(event.pointerId, [event.clientX, event.clientY])
    touchAnchor = event.pointerType === 'touch' && points.size === 1 ? points.get(event.pointerId) : undefined
    const [a, b] = points.values()
    if (a && b) control = { kind: 'pair', move: twoFingerGesture(a, b, orbit.roll()) }
    else if (event.altKey && event.button === 0)
      control = { kind: 'roll', x: event.clientX, start: orbit.roll() }
    else control = hit(event)
    animation = undefined
  }
  canvas.oncontextmenu = (event) => {
    event.preventDefault()
  }
  canvas.ondblclick = (event) => {
    if (event.altKey) return
    if (inspection?.part === strap.buckle && wholeWatch && targetZoom > 1.38) {
      inspection.offset.set(0, 0)
      fitBuckle(wholeWatch.folding)
      invalidate(false)
    } else if (targetZoom > 1.38) magnify(1)
    else {
      if (band.visible && zoom < 0.58 && !exploded) {
        point(event)
        const visible: Object3D[] = []
        band.traverseVisible((part) => {
          if (part instanceof Mesh) visible.push(part)
        })
        const pick = caster.intersectObjects(visible, false)[0]
        if (pick && Math.abs(band.worldToLocal(pick.point.clone()).y) > 26)
          inspection = {
            part: pick.object,
            local: pick.object.worldToLocal(pick.point),
            offset: new Vector2(),
          }
      }
      targetPan.set(
        ((width / 2 - event.offsetX) * span()) / height / zoom,
        ((event.offsetY - height / 2) * span()) / height / zoom,
      )
      magnify(2.65)
    }
  }
  canvas.onpointerup = (event) => {
    if (control?.kind === 'pusher' && Math.hypot(event.clientX - control.x, event.clientY - control.y) < 6) {
      if (control.index === 0) toggleTimer()
      else resetTimer()
    }
    control = undefined
  }
  let hovered: Press | undefined
  let hoverFrame = 0
  function hover() {
    hoverFrame = 0
    if (!hovered || points.size) return
    const on = hit(hovered)
    canvas.style.cursor =
      on?.kind === 'crown' ? 'ns-resize' : on?.kind === 'pusher' ? 'pointer' : on ? 'ew-resize' : ''
  }
  canvas.onpointermove = (event) => {
    const old = points.get(event.pointerId)
    if (!old) {
      if (event.pointerType === 'mouse') {
        const { offsetX, offsetY, clientX, clientY, button, shiftKey } = event
        hovered = { offsetX, offsetY, clientX, clientY, button, shiftKey }
        hoverFrame ||= requestAnimationFrame(hover)
      }
      return
    }
    if (touchAnchor && points.size === 1) {
      if (Math.hypot(event.clientX - touchAnchor[0], event.clientY - touchAnchor[1]) < 4) return
      touchAnchor = undefined
    }
    points.set(event.pointerId, [event.clientX, event.clientY])
    if (points.size === 2) {
      const [a, b] = points.values()
      if (!a || !b || control?.kind !== 'pair') return
      const gesture = control.move(a, b)
      if (!gesture) return
      if (gesture.kind === 'twist') rotate(0, 0, gesture.roll)
      else {
        const box = canvas.getBoundingClientRect()
        magnify(targetZoom * gesture.zoom, gesture.x - width / 2 - box.left, gesture.y - height / 2 - box.top)
        moveView(gesture.dx, gesture.dy)
      }
      return
    }
    if (control?.kind === 'roll') {
      const delta = (2.35 * (event.clientX - control.x)) / Math.min(width, height)
      rotate(0, 0, alignUpright(control.start - delta))
      return
    }
    if (control?.kind === 'crown') {
      wind(((old[1] - event.clientY) * tau) / 155)
      return
    }
    if (control?.kind === 'bezel') {
      const a = angle(event)
      if (a !== undefined)
        turnBezel?.((control.minute + Math.round(((a - control.angle) * 60) / tau) + 60) % 60)
      return
    }
    if (control?.kind === 'pusher') {
      if (Math.hypot(event.clientX - control.x, event.clientY - control.y) < 6) return
      control = undefined
    }
    const dx = event.clientX - old[0]
    const dy = event.clientY - old[1]
    if (event.shiftKey || event.buttons === 2) moveView(dx, dy)
    else {
      const scale = 3.4 / Math.min(width, height) / Math.sqrt(Math.max(1, zoom))
      rotate(dx * scale, dy * scale)
    }
  }
  function releasePointer(event: PointerEvent) {
    if (!points.delete(event.pointerId)) return
    touchAnchor = event.pointerType === 'touch' ? points.values().next().value : undefined
    control = undefined
    canvas.style.cursor = ''
  }
  canvas.onlostpointercapture = canvas.onpointercancel = releasePointer
  canvas.onwheel = (event) => {
    event.preventDefault()
    magnify(
      targetZoom * Math.exp(-event.deltaY * (event.deltaMode ? 0.04 : 0.0014)),
      event.offsetX - width / 2,
      event.offsetY - height / 2,
    )
  }
  canvas.onkeydown = (event) => {
    switch (event.key) {
      case 'W':
      case 'w':
        if (event.ctrlKey || event.metaKey || event.altKey) return
        wind(event.shiftKey ? -tau / 5 : tau / 5)
        break
      case '[':
      case ']':
        if (event.ctrlKey || event.metaKey || event.altKey) return
        rotate(0, 0, orbit.roll() + MathUtils.degToRad(event.key === '[' ? 2 : -2))
        break
      case 'ArrowLeft':
        rotate(-0.11, 0)
        break
      case 'ArrowRight':
        rotate(0.11, 0)
        break
      case 'ArrowDown':
        rotate(0, 0.11)
        break
      case 'ArrowUp':
        rotate(0, -0.11)
        break
      case '=':
      case '+':
        magnify(targetZoom * 1.16)
        break
      case '-':
        magnify(targetZoom / 1.16)
        break
      default:
        return
    }
    event.preventDefault()
  }
  function bendBracelet() {
    const down = gravity.set(0, -1, 0).applyQuaternion(inverse.copy(pivot.quaternion).invert())
    return strap.bend(0.062 * down.z)
  }
  let previous = performance.now()
  let lastInput = previous
  let ready = false
  let revealFrame = 0
  function present() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    function check() {
      if (contextLost || gl.isContextLost()) return
      if (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        revealFrame = requestAnimationFrame(check)
        return
      }
      gl.deleteSync(fence)
      revealFrame = 0
      if (renderer.extensions.has('KHR_parallel_shader_compile'))
        renderer.compile(new Mesh(undefined, optionalFinishes), camera, scene)
      ready = true
      setLoading(false)
      canvas.setAttribute('aria-busy', 'false')
      performance.mark('watch-ready')
      invalidate()
    }
    revealFrame = requestAnimationFrame(check)
  }
  const smooth = () => Math.abs(zoom - targetZoom) > 0.0001 || pan.distanceTo(targetPan) > 0.001
  function draw(now: number) {
    if (contextLost || document.hidden || revealFrame) return 'still'
    const indicators = snapshot ? frozenTimer : timer.mechanism(now, reduced.matches)
    const press = !snapshot && !reduced.matches && timer.actuating(now)
    const spinning = showcase?.playing
    if (dirty || animation || placement || swap || press || smooth()) lastInput = now
    const resting = touch && now - lastInput > 1250 && !snapshot
    if (!resting && continuous) budget.sample(now - previous)
    const time = snapshot ?? running(new Date(), drive, model)
    const updateShadows =
      dirty || !!spinning || !!animation || !!placement || !!swap || press || timer.running()
    if (placement) {
      const t = MathUtils.clamp((now - placement.start) / duration[placement.part], 0, 1)
      placePart(t)
      if (t === 1) finishPlacement()
    }
    if (swap) {
      const length = swap.part === 'band' ? 340 : 270
      const t = MathUtils.clamp((now - swap.start) / length, 0, 1)
      const { gap, rim, lens } = refit(swap.part, t)
      shell.adjustRim(rim, lens)
      position(gap)
      if (t === 1) finishPlacement()
    }
    if (animation) {
      const t = animation.reveal
        ? MathUtils.clamp((now - animation.start) / 4560, 0, 1)
        : reduced.matches
          ? 1
          : MathUtils.clamp((now - animation.start) / 620, 0, 1)
      const smooth = t * t * (3 - 2 * t)
      pivot.quaternion.slerpQuaternions(animation.from, animation.to, smooth)
      if (animation.reveal) {
        const arc = Math.sin(t * Math.PI)
        const spin = tau * (smooth + 0.059 * Math.sin(t * tau) * arc ** 2)
        pivot.quaternion.multiply(
          new Quaternion().setFromEuler(
            new Euler(-0.195 * arc ** 2, spin, 0.18 * arc * Math.sin(t * tau), 'YXZ'),
          ),
        )
        targetZoom = 1 - 0.214 * arc ** 2 + 0.193 * arc ** 6
      }
      if (t === 1) animation = undefined
    }
    const dt = MathUtils.clamp((now - previous) / 1000, 0, 0.05)
    if (spinning) {
      const facing = forward.clone().applyQuaternion(pivot.quaternion).z
      orbit.turn(dt * (0.44 - 0.28 * facing * facing), 0)
    }
    zoom = reduced.matches ? targetZoom : MathUtils.damp(zoom, targetZoom, 12, dt)
    if (winding(model) !== 'manual' && !snapshot) {
      gravity.set(0, -1, 0).applyQuaternion(inverse.copy(pivot.quaternion).invert())
      oscillate(drive, Math.max(0, now - previous) / 1000, -gravity.x, gravity.y)
    }
    if (model === 'chronograph') shell.push(indicators.stroke, indicators.hammer, withdrawal)
    const bent = band.visible && bendBracelet()
    if (inspection) {
      inspection.part.localToWorld(subject.copy(inspection.local)).sub(pivot.position)
      targetPan
        .set(-subject.x, -subject.y)
        .add(inspection.offset)
        .multiplyScalar(inspection.part === strap.buckle ? 1 : MathUtils.smoothstep(zoom, 1, 1.72))
    }
    pan.lerp(targetPan, reduced.matches ? 1 : 1 - Math.exp(-15 * dt))
    previous = now
    if (!smooth()) {
      zoom = targetZoom
      pan.copy(targetPan)
    }
    dial.update(time, indicators)
    const normal = forward.clone().applyQuaternion(pivot.quaternion)
    const facing = normal.z
    if (ready && !snapshot) ticking.update(time.local, zoom, facing)
    continuous = !!(
      press ||
      spinning ||
      animation ||
      placement ||
      swap ||
      smooth() ||
      (points.size && (!touch || now - lastInput < 90)) ||
      (!snapshot && (!layers.dial.visible || facing < 0.15 || timer.running()))
    )
    sizeBuffer(!continuous)
    const covered = enclosed.visible
    enclosed.visible = !housing.visible || facing < 0.72 || exploded > 0 || placement?.part === 'metal'
    animate(time, drive, housing.visible, withdrawal, extra, indicators, fittings)
    project()
    shell.face(facing, exploded > 0 || placement?.part === 'metal')
    const updateDepth =
      changed || bent || covered !== enclosed.visible || !!placement || !!swap || press || timer.running()
    const depth = {
      turned: updateShadows,
      moved: updateDepth || snapshot !== undefined,
      ticking: facing <= 0 || !layers.dial.visible,
    }
    const detail = inspection ? subject : undefined
    if (shadow(facing > 0, time.second, rig.value.x, depth, detail)) backdrop.refresh()
    const castStrength = !detail && environment.surface === 'linen' ? 0.42 * (1 - 0.4 * lift.value) : 0
    backdrop.update(renderer, castStrength, rig.value.x, normal, pivot.position)
    const side = facing >= 0 ? 'front' : 'back'
    if (canvas.dataset.side !== side) canvas.dataset.side = side
    renderer.render(scene, camera)
    if (!ready) {
      present()
      return 'still'
    }
    dirty = changed = false
    if (continuous) return resting ? 'resting' : 'continuous'
    budget.reset()
    return snapshot ? 'still' : 'clock'
  }
  function suspend() {
    ticking.pause()
    loop.cancel()
    points.clear()
    touchAnchor = undefined
    control = undefined
    continuous = false
    budget.reset()
  }
  function resume() {
    previous = performance.now()
    resize()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend()
    else resume()
  })
  window.addEventListener('pagehide', suspend)
  window.addEventListener('pageshow', resume)
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    contextLost = true
    cancelAnimationFrame(revealFrame)
    revealFrame = 0
    setLoading(true)
    canvas.setAttribute('aria-busy', 'true')
    ready = false
    suspend()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false
    resume()
  })
  return {
    showcase(next: typeof showcase) {
      if (showcase === next) {
        invalidate(false)
        return
      }
      showcase = next
      animation = undefined
      canvas.style.cursor = ''
      control = undefined
      resize()
      project()
    },
    photograph() {
      if (!showcase || !ready || contextLost) throw new Error('The watch is not ready')
      return photograph(renderer, scene, camera, environment, touch)
    },
    preset,
    showBuckle,
    replace,
    reveal,
    showMovement(face: boolean) {
      if (
        stage === 'caliber' &&
        !exploded &&
        targetZoom === 1 &&
        !canvas.hasAttribute('data-orbit') &&
        face !== (animation ? forward.clone().applyQuaternion(animation.to).z > 0 : isFront())
      )
        preset(face)
    },
    interact(change: (minute: number) => void, status: () => void) {
      turnBezel = change
      reportTimer = status
    },
    turn(n: number) {
      bezelMinute = n
      shell.turn(n)
      invalidate()
    },
    running: () => timer.running(),
    toggleTimer,
    resetTimer,
    clearTimer() {
      Object.assign(drive, driveState(winding(model), dimensions(model).pitch))
      timer = stopwatch()
      invalidate()
    },
    explode,
    build,
    prepare() {
      return Promise.all([compiling, renderer.compileAsync(scene, camera)])
    },
    start() {
      const viewport = renderer.getViewport(new Vector4())
      renderer.setViewport(0, 0, 2, 2)
      enclosed.visible = housing.visible
      showParts(stage, true)
      shell.face(1, false)
      const fullLength = new PerspectiveCamera(90, 1, 1, 440)
      fullLength.position.z = 220
      renderer.render(scene, fullLength)
      showParts(stage)
      renderer.setViewport(viewport)
      prepared = true
      invalidate()
    },
    illuminate(view: Lighting) {
      environment = view
      nightInk()
      const { radians, light, fill, bounce: reflected } = lighting(view)
      bounce.value.fromArray(reflected)
      rig.value.set(radians, light, fill)
      invalidate()
    },
    flip() {
      orient((animation?.to ?? pivot.quaternion).clone().multiply(flip))
    },
    apply,
  }
}
