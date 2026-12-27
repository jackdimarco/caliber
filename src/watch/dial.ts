import { architecture, centerSweep } from '../sizing.ts'
import { wordmarkArt } from '../wordmark.ts'
import { MeshBasicMaterial, Path, Shape, TubeGeometry, CatmullRomCurve3, Vector3, Mesh } from 'three'
import type { Group, Material } from 'three'
import { offset, reshape } from './outline.ts'
import {
  outline,
  openingScale,
  dateAtSix,
  reference,
  type Outline,
  inscription,
  wordmark,
  hasRegister,
  minuteShape,
  lightDial,
} from '../design.ts'
import type { Build, Design } from '../design.ts'
import { aperture, secondsY, secondsHeight, hourHeight, minuteHeight, tau, backDepth } from '../mechanics.ts'
import type { Layers } from './layers.ts'
import type { Motion } from '../mechanics.ts'
import {
  appliedMark,
  pivotHead,
  disk,
  extrude,
  group,
  lathe,
  polygon,
  polishedEdge,
  ring,
  signature,
} from './geometry.ts'
import { barMarker, roundMarker, cutIndex, handFill } from './markers.ts'
import { gmtTransfer, type Chronograph } from '../functions.ts'
import { padPrint } from './printing.ts'
import type { gemstone } from './gems.ts'
import { raisedMarkers } from './indices.ts'
import { dateX, counterX, moonCenter } from './modules.ts'
import { centralHands, fittedHand, handLengths, handWidths, secondsPointers } from './hands.ts'
import { alloys, type dialMaterials, luminousFill as lume, metal } from './surface.ts'
import { chapterEdge } from './chapter.ts'

const standardMark = { baseline: 6.63, height: 1.62, star: 8.87, scale: 1 }
const gmtMark = { baseline: 5.86, height: 1.49, star: 7.82, scale: 0.84 }

function markings(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: Design['indices'],
  track: Design['track'],
  model: Design['caliber'],
  type: Design['typeface'],
  emblem: Design['emblem'],
  logo: string,
  form: Outline,
  bottom = false,
  fit = 1,
) {
  const extra = (angle: number) => offset(form, angle) * 0.79
  const six = hasRegister(model) || bottom
  const nine = model === 'chronograph'
  const three = (architecture(model) === 'calendar' && !bottom) || nine
  const circle = (radius: number, weight: number, border = false) => {
    ctx.beginPath()
    if (border && form !== 'circle') {
      for (let i = 0; i < 360; i++) {
        const a = (tau * i) / 360
        const d = radius + offset(form, a)
        ctx.lineTo(d * Math.sin(a), -d * Math.cos(a))
      }
      ctx.closePath()
    } else ctx.arc(0, 0, radius, 0, tau)
    ctx.lineWidth = weight
    ctx.stroke()
  }
  ctx.save()
  if (style === 'instrument') {
    ctx.font = '675 3.1px Inter'
    for (let hour = 0; hour < 12; hour += 3) {
      if ((hour === 6 && six) || (hour === 3 && three) || (hour === 9 && nine)) continue
      const angle = (hour * tau) / 12
      const r = 13.384 + extra(angle)
      ctx.fillText(String(hour || 12), Math.sin(angle) * r, -Math.cos(angle) * r)
    }
  }
  if (style === 'pilot' || style === 'modernist') {
    const pilot = style === 'pilot'
    for (let hour = 0; hour < 12; hour++) {
      if ((hour === 6 && six) || (hour === 3 && three) || (hour === 9 && nine)) continue
      const angle = (tau * hour) / 12
      const r = (pilot ? 13.37 : 13.313) + extra(angle)
      if (pilot && hour === 0) continue
      if (pilot ? hour % 2 === 0 : hour % 3 === 0) {
        ctx.save()
        ctx.translate(r * Math.sin(angle), -r * Math.cos(angle))
        ctx.scale(pilot ? 0.887 : 0.731, 1)
        ctx.font = pilot ? '710 3.121px Inter' : '340 3.81px Inter'
        ctx.fillText(String(hour || 12), 0, 0)
        ctx.restore()
      } else if (!pilot) {
        ctx.save()
        ctx.rotate(angle)
        ctx.fillRect(-0.042, -r - 1.41, 0.084, 2.61)
        ctx.fillRect(-0.192, -r - 1.437, 0.384, 0.269)
        ctx.restore()
      }
    }
  }
  if (style === 'summit') {
    ctx.font = '670 3.35px Inter, sans-serif'
    ctx.fillText('12', 0, -13.36 - extra(0))
    if (!three) ctx.fillText('3', 13.374, 0)
    if (!six) ctx.fillText('6', 0, 13.35 + extra(0))
    if (!nine) ctx.fillText('9', -13.374, 0)
  }
  if (style === 'marine' || style === 'field') {
    const field = style === 'field'
    for (let i = 0; i < 12; i++) {
      if ((i === 6 && six) || (i === 3 && three) || (i === 9 && nine)) continue
      const a = (tau * i) / 12
      const x = Math.sin(a),
        y = -Math.cos(a)
      ctx.font = field ? '650 3.1px Inter, sans-serif' : '500 4.2px Cormorant, serif'
      const hour = String(i || 12)
      ctx.fillText(hour, (13.32 + extra(a)) * x, (13.32 + extra(a)) * y)
      if (field && model !== 'world') {
        ctx.font = '490 1.152px Inter, sans-serif'
        const inner = (six && (i === 5 || i === 7) ? 11.28 : 10.945) + extra(a)
        ctx.fillText(String(i === 0 ? 24 : i + 12), inner * x, inner * y)
      } else {
        ctx.lineWidth = 0.031
        ctx.strokeText(hour, (13.32 + extra(a)) * x, (13.32 + extra(a)) * y)
      }
    }
  }
  if (style === 'arabic' || style === 'navigator') {
    const bold = style === 'navigator'
    ctx.font = bold ? '720 2.98px Inter' : '540 3px Inter, sans-serif'
    for (let hour = 1; hour <= 12; hour++) {
      if ((hour === 6 && six) || (hour === 3 && three) || (hour === 9 && nine)) continue
      const a = (tau * hour) / 12
      const r = (bold ? 12.32 : 13.3) + extra(a)
      ctx.fillText(String(hour), r * Math.sin(a), -r * Math.cos(a))
    }
  }
  if (style === 'roman') {
    ctx.font = '500 3.47px Cormorant, serif'
    ctx.lineWidth = 0.033
    for (const [i, hour] of [
      'XII',
      'I',
      'II',
      three ? '' : 'III',
      'IIII',
      'V',
      six ? '' : 'VI',
      'VII',
      'VIII',
      nine ? '' : 'IX',
      'X',
      'XI',
    ].entries()) {
      ctx.save()
      ctx.translate(0, form === 'circle' ? -13.27 : -13.08 - 0.84 * extra((tau * i) / 12))
      ctx.scale(form === 'circle' ? 0.88 : 0.747, form === 'circle' ? 1.3 : 1.025)
      ctx.fillText(hour, 0, 0, 4.86)
      ctx.strokeText(hour, 0, 0, 4.86)
      ctx.restore()
      ctx.rotate(tau / 12)
    }
  }
  if (style === 'sector') {
    if (!three && !six) circle(11.64, 0.055)
    ctx.font = '440 2.9px Inter, sans-serif'
    for (let i = 0; i < 12; i++) {
      if (!((i === 3 && three) || (i === 6 && six) || (i === 9 && nine)))
        ctx.fillRect(-0.032, -11.64, 0.064, i === 0 ? 0.38 : i % 3 === 0 ? 1.16 : 0.46)
      if (i % 3 !== 0 || (i === 6 && hasRegister(model)))
        ctx.fillRect(
          -0.088,
          -15.09 - extra((tau * i) / 12),
          0.176,
          i === 6 ? 1.19 : 3.45 + extra((tau * i) / 12),
        )
      ctx.rotate(tau / 12)
    }
    ctx.fillText('12', 0, -13.31 - extra(0))
    if (!three) ctx.fillText('3', 13.36, 0)
    if (!six) ctx.fillText('6', 0, 13.31 + extra(0))
    if (!nine) ctx.fillText('9', -13.36, 0)
  }
  ctx.restore()
  const rail = track === 'railway' || track === 'blocks'
  const precise = track === 'precision'
  if (precise && !hasRegister(model) && architecture(model) !== 'lunar' && model !== 'world') {
    signature(
      ctx,
      model === 'micro' ? 'MICRO-ROTOR' : architecture(model) === 'twoHand' ? 'HAND-WOUND' : 'AUTOMATIC',
      6.37,
      0.946,
      0.137,
    )
    signature(ctx, reference[model], 7.73, 0.811, 0.125)
  }
  if (track !== 'clear' && track !== 'beads') {
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0
      ctx.save()
      ctx.translate(0, -offset(form, (i * tau) / 60))
      const w = precise
        ? major
          ? 0.26
          : 0.12
        : track === 'blocks'
          ? major
            ? 0.672
            : 0.086
          : major
            ? rail
              ? 0.22
              : 0.2
            : 0.095
      ctx.fillRect(-w / 2, -16.07, w, rail ? 0.98 : major ? 0.82 : precise ? 0.687 : 0.48)
      ctx.restore()
      ctx.rotate(tau / 60)
    }
    if (rail) circle(15.09, 0.075, true)
    if (!precise) circle(rail ? 16.07 : 16.19, rail ? 0.085 : 0.03, true)
  }
  if (architecture(model) === 'calendar' && fit < 0.95) {
    // The date window interrupts the minute track where a wide bezel narrows the dial.
    const along = bottom ? 1.62 : 1.35
    const [x, y] = bottom ? [0, dateX] : [dateX, 0]
    const [w, h] = bottom ? [along, 4] : [4, along]
    ctx.clearRect(x / fit - w / fit, y / fit - h / fit, (2 * w) / fit, (2 * h) / fit)
  }
  if (model === 'world') {
    ctx.save()
    ctx.font = '610 1.09px Inter'
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      const x = Math.sin(a) * 9.97,
        y = -Math.cos(a) * 9.97
      if (i % 2 === 0) ctx.fillText(String(i || 24), x, y)
      else {
        ctx.beginPath()
        ctx.arc(x, y, 0.106, 0, tau)
        ctx.fill()
      }
    }
    circle(9.129, 0.034)
    ctx.restore()
  }
  ctx.save()
  const mark = model === 'world' ? gmtMark : standardMark
  ctx.translate(0, -mark.baseline)
  if (logo) {
    ctx.save()
    ctx.translate(0, -2.118)
    ctx.scale(3 / 64, 3 / 64)
    for (let i = 0; i < logo.length; i++) {
      const bits = parseInt(logo.charAt(i), 16)
      for (let j = 0; j < 4; j++)
        if (bits & (8 >> j)) ctx.fillRect((i % 16) * 4 + j - 32, Math.floor(i / 16) - 32, 1.12, 1.12)
    }
    ctx.restore()
  } else if (emblem !== 'bare' && emblem !== 'house') {
    ctx.save()
    ctx.translate(0, text ? -1.82 : 0)
    ctx.lineWidth = 0.112
    if (emblem === 'monogram') {
      ctx.font = '500 2.07px Cormorant'
      const words = text.trim().split(/\s+/)
      const initials =
        words.length > 1
          ? words
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
          : text.slice(0, 2)
      ctx.fillText(initials.toUpperCase() || 'CB', 0, 0, 2.44)
    } else if (emblem === 'north') {
      circle(0.769, 0.081)
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(0, -1.21)
        ctx.lineTo(0.22, 0)
        ctx.lineTo(-0.22, 0)
        ctx.fill()
        ctx.rotate(tau / 4)
      }
    } else if (emblem === 'crest') {
      ctx.beginPath()
      ctx.moveTo(-0.88, -0.76)
      ctx.lineTo(0.88, -0.76)
      ctx.quadraticCurveTo(0.91, 0.47, 0, 0.987)
      ctx.quadraticCurveTo(-0.91, 0.47, -0.88, -0.76)
      ctx.stroke()
      ctx.fillRect(-0.083, -0.76, 0.166, 1.71)
    } else {
      ctx.beginPath()
      ctx.moveTo(-1.52, 0.56)
      ctx.lineTo(-0.44, -0.692)
      ctx.lineTo(0.556, 0.56)
      ctx.lineTo(-0.52, 0.56)
      ctx.lineTo(0.46, -0.692)
      ctx.lineTo(1.52, 0.56)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (text) {
    if (type === 'classicType' && emblem === 'house' && text === wordmark) {
      const scale = mark.height / wordmarkArt.height
      ctx.scale(scale, scale)
      ctx.translate(-wordmarkArt.width / 2, -wordmarkArt.height / 2)
      ctx.fill(new Path2D(wordmarkArt.path), 'evenodd')
    } else if (type === 'classicType' || type === 'script') {
      if (type === 'script') ctx.transform(1, 0, -0.28, 1, 0, 0)
      ctx.font = '500 1.63px Cormorant'
      ctx.fillText(text, 0, 0, 10.7)
    } else {
      const label = type === 'spaced' ? text.toUpperCase() : text
      const space = type === 'spaced' ? 0.345 : 0.193
      ctx.font = '500 1.035px Inter, sans-serif'
      const factor = Math.min(1, 11.17 / (ctx.measureText(label).width + label.length * space))
      signature(ctx, label, 0, 1.035 * factor, space * factor)
    }
  }
  ctx.restore()
}

function subdial(ctx: CanvasRenderingContext2D) {
  ctx.font = '.77px Inter'
  for (let i = 0; i < 60; i++) {
    const w = i % 5 ? 0.04 : 0.085
    ctx.fillRect(-w / 2, -4.16, w, i % 5 ? 0.16 : 0.41)
    ctx.rotate(tau / 60)
  }
}

const registerSize = 4.52
const tightRegister = 0.82
const registerHeight = -0.136

function moonWindow() {
  const edge = new Shape()
  edge.absarc(0, moonCenter, 5.142, 0.246, Math.PI - 0.246, false)
  edge.bezierCurveTo(-3.51, -6.26, -0.87, -6.54, 0, -8.791)
  edge.bezierCurveTo(0.87, -6.54, 3.51, -6.26, 4.987, -7.908)
  return edge
}
function dateWindow(x: number, y: number, bottom: boolean) {
  const cx = bottom ? 0 : dateX
  const cy = bottom ? -dateX : 0
  const width = bottom ? x * 0.86 : x
  return polygon([
    [cx - width, cy - y],
    [cx + width, cy - y],
    [cx + width, cy + y],
    [cx - width, cy + y],
  ])
}
export function dialBlank(
  root: Group,
  mat: Material,
  register: Material = mat,
  model: Design['caliber'] = 'manual',
  bottom = false,
  tight = false,
) {
  const registerRadius = registerSize * (tight ? tightRegister : 1)
  const plate = new Shape()
  plate.absarc(0, 0, aperture + 0.24, 0, tau, false)
  const hole = new Path()
  hole.absarc(0, secondsY, registerRadius, 0, tau, true)
  if (hasRegister(model)) plate.holes.push(hole)
  if (architecture(model) === 'lunar') plate.holes.push(moonWindow())
  if (architecture(model) === 'calendar') plate.holes.push(dateWindow(1.618, 1.106, bottom))
  if (model === 'chronograph')
    for (const x of [counterX, -counterX]) {
      const counter = new Path()
      counter.absarc(x, 0, 3.692, 0, tau, true)
      plate.holes.push(counter)
    }
  const bore = new Path()
  bore.absarc(0, 0, 0.803, 0, tau, true)
  plate.holes.push(bore)
  const blank = extrude(root, mat, plate, -0.32, 0.31, 0.01, 128)
  if (!hasRegister(model)) return blank
  const floor = lathe(
    blank,
    register,
    [
      [registerRadius, 0],
      [registerRadius, 0.32 + registerHeight],
      [0.257, 0.32 + registerHeight],
      [0.236, 0.16],
      [0.236, 0],
      [registerRadius, 0],
    ],
    192,
  )
  floor.position.y = secondsY
  return blank
}

export function buildDial(
  layers: Layers,
  dial: ReturnType<typeof dialMaterials> & { stone: ReturnType<typeof gemstone> },
) {
  function mount(parent: Group) {
    const face = group(parent, 0, 0, -backDepth)
    face.rotation.y = Math.PI
    return face
  }
  const root = mount(layers.dial)
  const polished = dial.polished
  const rhodium = polished.mat
  const deep = new MeshBasicMaterial({ color: 0x151a22 })
  const plates = (
    [
      ['manual'],
      ['sweep'],
      ['lunar'],
      ['calendar'],
      ['dateSix'],
      ['manual', true],
      ['chronograph', true],
    ] as const
  ).map(([model, tight = false]) => {
    const bottom = model === 'dateSix'
    const plate = dialBlank(root, dial.main, dial.seconds, bottom ? 'calendar' : model, bottom, tight)
    if (model === 'calendar' || bottom) {
      const surround = dateWindow(1.762, 1.231, bottom)
      surround.holes.push(dateWindow(1.582, 1.075, bottom))
      const frame = polishedEdge(extrude(plate, rhodium, surround, 0.042, 0.102, 0.042, 12, 5))
      frame.position.z -= plate.position.z
    }
    return { model, tight, plate, adjust: reshape(plate.geometry, aperture) }
  })
  const chapter = group(root)
  const fitChapter = chapterEdge(chapter, rhodium)
  const star = appliedMark(chapter, rhodium, 1.066, 0.157)
  const markers = raisedMarkers(chapter, rhodium, lume, dial.stone)
  const moonFrame = group(root)
  const crescent = moonWindow()
  const edge = new CatmullRomCurve3(
    crescent.getPoints(64).map((p) => new Vector3(p.x, p.y, 0.042)),
    true,
  )
  moonFrame.add(new Mesh(new TubeGeometry(edge, 288, 0.074, 12, true), rhodium))
  const counter = group(root, -counterX)
  ring(counter, dial.seconds, 3.709, 0.233, -0.317, 0.181, 0.022, 144)
  ring(counter, rhodium, 3.737, 3.545, -0.137, 0.169, 0.036, 144)
  const hoursCounter = counter.clone()
  root.add(hoursCounter)
  hoursCounter.position.x = counterX
  const hoursPrint = padPrint(hoursCounter, 7.15, -0.123, 768, (ctx) => {
    ctx.font = '580 1.08px Inter'
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(-0.038, -3.372, 0.076, i % 2 === 0 ? 0.398 : 0.164)
      ctx.rotate(tau / 24)
    }
    for (const i of [0, 3, 6, 9])
      ctx.fillText(String(i || 12), 2.2 * Math.sin((i * tau) / 12), -2.2 * Math.cos((i * tau) / 12))
  })
  const counterPrint = padPrint(counter, 7.15, -0.123, 768, (ctx) => {
    ctx.font = '580 1.08px Inter'
    for (let i = 0; i < 30; i++) {
      ctx.fillRect(-0.033, -3.372, 0.066, i % 5 === 0 ? 0.401 : 0.233)
      ctx.rotate(tau / 30)
    }
    for (const i of [0, 10, 20])
      ctx.fillText(String(i || 30), 2.2 * Math.sin((i * tau) / 30), -2.2 * Math.cos((i * tau) / 30))
  })
  let model: Design['caliber'] = 'manual'
  let type: Design['typeface'] = 'classicType',
    emblem: Design['emblem'] = 'house',
    logo = ''
  let form: Outline = 'circle'
  let lastPrint = ''
  let brand = ''
  let rail: Design['track'] = 'fine'
  let layout: Design['indices'] = 'batons'
  const bars = group(chapter)
  const dots = group(chapter)
  const accents = {
    silver: alloys.steel,
    gold: alloys.yellow,
    ink: [0.11, 0.12, 0.148],
    blued: [0.11, 0.28, 0.605],
    pink: alloys.rose,
  }
  const paleMetal = {
    ...accents,
    silver: [0.48, 0.54, 0.6],
    gold: alloys.yellow.map((v) => v * 0.83),
    pink: alloys.rose.map((v) => v * 0.83),
  }
  const lettering = padPrint(chapter, 52, 0.009, 3072, (ctx) => {
    markings(ctx, brand, layout, rail, model, type, emblem, logo, form)
  })
  for (let i = 0; i < 12; i++) {
    const mount = group(bars)
    mount.rotation.z = (i * tau) / 12
    if (i === 0) {
      cutIndex(mount, rhodium, -0.42, 11.68, 0.29)
      cutIndex(mount, rhodium, 0.42, 11.68, 0.29)
    } else cutIndex(mount, rhodium, 0, i === 6 ? 13.91 : 11.87, i % 3 ? 0.369 : 0.49)
  }
  for (let i = 0; i < 12; i++) {
    const angle = (tau * i) / 12
    const radius = i === 6 ? 0.58 : i % 3 === 0 ? 1.24 : 1.05
    const r = i === 6 ? 14.31 : 13.6
    const dot = group(dots, r * Math.sin(angle), r * Math.cos(angle))
    roundMarker(dot, rhodium, lume, radius, 0.192)
  }
  const summits = group(chapter),
    wedges = group(chapter),
    sticks = group(chapter)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const wedge = group(wedges)
    wedge.rotation.z = a
    const stick = group(sticks)
    stick.rotation.z = a
    cutIndex(wedge, rhodium, 0, i === 6 ? 13.944 : i % 3 ? 11.624 : 10.814, i % 3 ? 0.484 : 0.596, 0.065)
    if (i === 0) {
      cutIndex(stick, rhodium, -0.38, 11.642, 0.21, 1)
      cutIndex(stick, rhodium, 0.38, 11.642, 0.21, 1)
    } else cutIndex(stick, rhodium, 0, i === 6 ? 13.947 : 11.84, 0.24, 1)
    if (i % 3 === 0 && i !== 6) continue
    const marker = group(summits)
    marker.rotation.z = a
    const foot = i === 6 ? 13.898 : 12.291
    barMarker(marker, rhodium, lume, foot - 0.062, 14.881, 0.58, 0.164)
  }
  const shortSix = [bars, dots, wedges, sticks, summits].map(
    (part) => part.children[part === summits ? 4 : 6],
  )
  const longSix = [bars, dots, wedges, sticks].map((part) => {
    const full = part.children[3]?.clone()
    if (full) {
      full.rotateZ(tau / 4)
      if (part === dots) {
        full.position.set(0, -13.6, 0)
      }
      part.add(full)
    }
    return full
  })
  const markersToFit = [bars, dots, wedges, sticks, summits].flatMap((set) =>
    set.children.map((marker) => {
      const angle = set === dots ? Math.atan2(-marker.position.x, marker.position.y) : marker.rotation.z
      return { marker, angle, start: marker.position.clone() }
    }),
  )
  const sub = group(root, 0, secondsY)
  lathe(
    sub,
    rhodium,
    [
      [4.56, -0.012],
      [4.512, 0.012],
      [4.474, 0.012],
      [4.421, -0.026],
      [4.414, -0.102],
      [4.383, registerHeight],
      [registerSize, registerHeight],
    ],
    192,
  )
  const scale = padPrint(sub, 8.78, registerHeight + 0.008, 1024, subdial)
  const needle = metal()
  const lowerHands = mount(layers.lowerHands)
  const seconds = group(lowerHands, 0, secondsY, secondsHeight)
  const pivot = metal([0.942, 0.958, 0.987]).mat
  const center = centralHands(mount(layers.secondsHand), needle.mat, lume, pivot, rhodium)
  const registerNeedle = metal()
  const counterHand = group(lowerHands, -counterX, 0, secondsHeight)
  disk(counterHand, registerNeedle.mat, 0.246, -0.092, 0.177, 0.029, 48)
  extrude(
    counterHand,
    registerNeedle.mat,
    polygon([
      [-0.137, -0.76],
      [0.137, -0.76],
      [0.05, 3.22],
      [-0.05, 3.22],
    ]),
    0,
    0.042,
    0.012,
  )
  const totalizer = counterHand.clone()
  totalizer.position.x = counterX
  lowerHands.add(totalizer)
  const gmt = group(lowerHands, 0, 0, 0.381)
  const gmtMetal = metal([1.285, 0.492, 0.142], 1).mat
  ring(gmt, gmtMetal, 0.948, 0.671, -0.064, 0.102, 0.017)
  extrude(
    gmt,
    gmtMetal,
    polygon([
      [-0.125, -1.54],
      [0.125, -1.54],
      [0.125, 7.25],
      [0.761, 7.03],
      [0, 9.229],
      [-0.761, 7.03],
      [-0.125, 7.25],
    ]),
    -0.052,
    0.087,
    0.015,
  )
  handFill(
    gmt,
    lume,
    [
      [-0.434, 7.47],
      [0.434, 7.47],
      [0, 8.724],
    ],
    0.05,
  )
  ring(seconds, registerNeedle.mat, 0.205, 0.134, -0.155, 0.155, 0.012, 40)
  const setPointer = secondsPointers(seconds, registerNeedle.mat, lume)
  disk(seconds, registerNeedle.mat, 0.29, 0.046, 0.12, 0.04, 48)
  pivotHead(seconds, pivot, 0.117, 0.159, 0.044)
  const hours = mount(layers.hoursHand)
  const minutes = mount(layers.minutesHand)
  const hourHand = fittedHand(hours, rhodium, lume, handWidths.hour, hourHeight)
  const minuteHand = fittedHand(minutes, rhodium, lume, handWidths.minute, minuteHeight)
  const collet = group(hours, 0, 0, hourHeight)
  const cap = group(minutes, 0, 0, minuteHeight)
  ring(collet, rhodium, 0.817, 0.477, -0.162, 0.328, 0.038, 80)
  lathe(
    cap,
    rhodium,
    [
      [0.645, -0.127],
      [0.645, 0.217],
      [0.638, 0.236],
      [0.584, 0.293],
      [0.561, 0.308],
      [0.518, 0.311],
      [0.497, 0.298],
      [0.472, 0.299],
      [0.461, 0.311],
      [0.342, 0.311],
      [0.304, 0.265],
      [0.304, -0.127],
      [0.645, -0.127],
    ],
    96,
    0.62,
  )
  const capPlug = group(cap)
  disk(capPlug, deep, 0.309, 0.27, 0.051, 0.012, 48)
  pivotHead(capPlug, rhodium, 0.234, 0.313, 0.056)
  return {
    change(design: Build) {
      const { dial: finish, hands, indices, handMetal, register, track, pointer, accentHand } = design
      model = design.caliber
      type = design.typeface
      emblem = design.emblem
      logo = design.logo
      const small = hasRegister(model)
      const chrono = model === 'chronograph'
      const day = architecture(model) === 'calendar'
      const bottom = day && dateAtSix(design.dateAt)
      const kind = bottom
        ? 'dateSix'
        : architecture(model) === 'lunar' || day || chrono
          ? architecture(model)
          : small
            ? 'manual'
            : 'sweep'
      form = outline(design.shape)
      const fit = openingScale(design.shape, design.size, model, design.bezel, design.dateAt)
      const narrow = fit < 0.95
      const tight = small && (chrono || narrow)
      sub.scale.setScalar(tight ? tightRegister : 1)
      seconds.scale.set(sub.scale.x, sub.scale.y, 1)
      for (const layer of [chapter, hours, minutes, center.hub, gmt]) layer.scale.set(fit, fit, 1)
      for (const blank of plates) {
        blank.plate.visible = blank.model === kind && blank.tight === tight
        if (blank.plate.visible) blank.adjust(form, Math.max(1, fit))
      }
      totalizer.visible = hoursCounter.visible = counter.visible = counterHand.visible = chrono
      moonFrame.visible = architecture(model) === 'lunar'
      gmt.visible = model === 'world'
      sub.visible = seconds.visible = small
      markers(model, indices, form, bottom, design.gem)
      for (const marker of shortSix) if (marker) marker.visible = small && !narrow
      for (const marker of longSix) if (marker) marker.visible = !small && !bottom
      for (const set of [bars, dots, wedges, sticks]) {
        const three = set.children[set === dots ? 3 : 9]
        if (three) three.visible = (!day || bottom) && !chrono
        const nine = set.children[set === dots ? 9 : 3]
        if (nine) nine.visible = !chrono
      }
      center.hub.visible = centerSweep(model)
      capPlug.visible = !center.hub.visible
      center.choose(pointer)
      const reach = handLengths(design)
      hourHand.fit(hands, reach.hour)
      minuteHand.fit(minuteShape(design), reach.minute)
      setPointer(chrono ? 'needle' : pointer)
      const label = inscription(design)
      star.visible = emblem === 'house' && !logo
      const mark = model === 'world' ? gmtMark : standardMark
      star.position.set(0, mark.star, 0.003)
      star.scale.set(mark.scale, mark.scale, 1)
      summits.visible = indices === 'summit'
      wedges.visible = indices === 'wedges'
      sticks.visible = indices === 'sticks'
      bars.visible = indices === 'batons'
      dots.visible = indices === 'dots'
      const printKey = [label, indices, track, model, type, emblem, logo, form, bottom, fit].join('|')
      if (lastPrint !== printKey) {
        lastPrint = printKey
        for (const { marker, angle, start } of markersToFit) {
          const d = 0.89 * offset(form, angle)
          marker.position.set(start.x - d * Math.sin(angle), start.y + d * Math.cos(angle), start.z)
        }
        rail = track
        layout = indices
        brand = label
        const map = lettering.map
        if (map.image instanceof HTMLCanvasElement) {
          const ctx = map.image.getContext('2d')
          if (ctx) {
            ctx.save()
            ctx.clearRect(-26, -26, 52, 52)
            markings(ctx, brand, layout, rail, model, type, emblem, logo, form, bottom, fit)
            ctx.restore()
            map.needsUpdate = true
          }
        }
      }
      const light = lightDial(finish)
      const subFinish = register === 'tonal' ? finish : light ? 'onyx' : 'ivory'
      const subLight = lightDial(subFinish)
      fitChapter(form, track, day && fit < 0.95 ? (bottom ? 30 : 15) : undefined)
      dial.change(finish, subFinish, form, fit, track)
      lettering.setDark(light)
      for (const ink of [scale, counterPrint, hoursPrint]) ink.setDark(subLight)
      polished.uniforms.tint.value.fromArray((light ? paleMetal : accents)[handMetal])
      registerNeedle.uniforms.style.value = 2
      if (register === 'tonal') registerNeedle.uniforms.tint.value.copy(polished.uniforms.tint.value)
      else registerNeedle.uniforms.tint.value.fromArray(subLight ? accents.ink : accents.silver)
      if (accentHand !== 'plainTip') {
        const tones = (pale: boolean) => ({
          iceTip: pale ? [0.047, 0.245, 0.72] : [0.196, 0.592, 1.14],
          orangeTip: pale ? [1.04, 0.268, 0.027] : [1.311, 0.421, 0.039],
          redTip: pale ? [0.88, 0.039, 0.031] : [1.29, 0.105, 0.072],
          lemonTip: pale ? [1.024, 0.68, 0.009] : [1.337, 1.086, 0.11],
        })
        needle.uniforms.tint.value.fromArray(tones(light)[accentHand])
        needle.uniforms.style.value = 14
        if (!chrono) {
          registerNeedle.uniforms.tint.value.fromArray(tones(subLight)[accentHand])
          registerNeedle.uniforms.style.value = 14
        }
        return
      }
      needle.uniforms.style.value = 2
      needle.uniforms.tint.value.copy(polished.uniforms.tint.value)
    },
    update(time: Motion, timer: Chronograph) {
      hourHand.axis.rotation.z = time.hour
      minuteHand.axis.rotation.z = time.minute
      seconds.rotation.z = time.second
      center.hub.rotation.z = model === 'chronograph' ? timer.seconds : time.second
      counterHand.rotation.z = timer.minutes
      totalizer.rotation.z = timer.hours
      if (gmt.visible) gmt.rotation.z = gmtTransfer(time.hour).output
    },
  }
}
