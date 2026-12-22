import { architecture } from '../sizing.ts'
import { component, identify } from './component.ts'
import { detent, dateTooth, contactRadius, followerRadius } from './indexing.ts'
import { Shape } from 'three'
import type { Group } from 'three'
import { plateDepth, secondsY, tau } from '../mechanics.ts'
import type { Motion } from '../mechanics.ts'
import { dateAtSix, lightDial, type Design } from '../design.ts'
import { finishes } from './dial-finish.ts'
import { dailyIndex, centralTransfer, gmtTransfer, sweepAngles, type Chronograph } from '../functions.ts'
import { disk, extrude, group, ring, print, polygon } from './geometry.ts'
import { gear, brass, silver, gilt, satin, tempered, bore } from './transmission.ts'
import { pusherLinkage } from './pushers.ts'
import { fastener } from './fastener.ts'
import { moonGold, moonPair } from './moon.ts'
import { padPrint } from './printing.ts'
import { striped, metal, surface } from './surface.ts'
import type { Layers } from './layers.ts'

type Deck = { base: Group; top: Group; controls: Group; posts: Group; bolts: Group }
function face(layer: Group) {
  const root = group(layer, 0, 0, -plateDepth)
  root.rotation.y = Math.PI
  return root
}
function centerSeconds(layers: Layers) {
  const train = group(layers.sweep),
    bridge = component(layers.sweepBridge, 'seconds bridge')
  const { driver, idler, output, pitch } = centralTransfer
  const input = component(train, 'seconds input', 0, secondsY),
    idle = component(train, 'seconds idler', 0, secondsY / 2),
    sweep = component(train, 'seconds wheel')
  gear(input, brass, driver, driver * pitch, -0.754, 0.113, 0.191, 5)
  gear(idle, satin, idler, idler * pitch, -0.754, 0.113, 0.147, 5).rotation.z = Math.PI / idler
  gear(sweep, brass, output, output * pitch, -0.754, 0.113, 0.164, 6)
  ring(input, gilt, 0.424, 0.138, -0.835, 0.186, 0.019, 56)
  ring(sweep, silver, 0.73, 0.135, -0.639, 0.049, 0.007, 64)
  ring(sweep, gilt, 0.672, 0.305, -0.593, 0.014, 0.006, 64)
  ring(idle, gilt, 0.36, 0.144, -0.783, 0.172, 0.014, 48)
  const clutch = component(layers.sweepClutch, 'seconds clutch')
  const arbor = component(clutch, 'sweep shaft')
  ring(clutch, satin, 0.668, 0.119, -0.576, 0.043, 0.009, 64)
  ring(clutch, tempered, 0.49, 0.159, -0.535, 0.041, 0.008, 56)
  disk(arbor, silver, 0.121, -0.855, 0.412, 0.019, 48)
  disk(arbor, silver, 0.083, -7.91, 7.165, 0.012, 48)
  const cock = new Shape()
  cock.moveTo(-3.43, -10.96)
  cock.bezierCurveTo(-3.247, -12.382, -1.69, -11.716, -1.71, -10.929)
  cock.bezierCurveTo(-1.71, -10.198, -0.647, -9.811, 0.23, -9.71)
  cock.bezierCurveTo(1.6, -9.03, -0.27, -7.7, 0.65, -4.83)
  cock.bezierCurveTo(1.11, -3.74, -0.82, -3.29, -1.24, -4.42)
  cock.lineTo(-1.12, -7.59)
  cock.bezierCurveTo(-1.41, -8.61, -3.76, -9.237, -3.43, -10.96)
  for (const y of [secondsY, secondsY / 2]) {
    bore(cock, [0, y], 0.302)
    const seat = component(layers.sweepBearings, y === secondsY ? 'seconds bush' : 'idler bush', 0, y)
    ring(seat, gilt, 0.424, 0.143, -0.389, 0.047, 0.013, 48)
    ring(seat, satin, 0.256, 0.138, -0.548, 0.159, 0.018, 48)
    if (y !== secondsY) identify(disk(seat, tempered, 0.128, -0.959, 0.639, 0.017, 32), 'idler pivot')
  }
  bore(cock, [-2.63, -10.871], 0.285)
  ring(component(bridge, 'seconds pillar'), satin, 0.352, 0.166, -0.994, 0.45, 0.022, 48).position.set(
    -2.63,
    -10.871,
    0,
  )
  extrude(bridge, silver, cock, -0.521, 0.099, 0.023, 24, 3)
  extrude(bridge, striped.mat, cock, -0.401, 0.009, 0.005, 24)
  const screw = identify(
    fastener(bridge, layers.screws, -2.63, -10.871, -0.393, 0.594, true, 0.49),
    'seconds screw',
  )
  return (running: number, output: number | undefined, engaged: boolean) => {
    screw.visible = layers.sweep.visible
    const angles = sweepAngles(running)
    input.rotation.z = -angles.driver
    idle.rotation.z = -angles.idler
    sweep.rotation.z = -angles.output
    clutch.rotation.z = -(output ?? angles.output)
    clutch.position.z = output === undefined || engaged ? 0 : 0.089
  }
}

export const dateX = 12.66
function datePaper() {
  return surface(
    `
void main(){
  vec3 L=keyRay(normalize(vec3(-.62,.65,.51)));
  float paper=.919+.117*dot(L,normalize(n))+.038*noiseAt(p.xy*.121)+.026*noiseAt(p.xy*.06);
  float shade=.42+.58*contact();
  gl_FragColor=vec4(tint*paper*shade/mix(1.,illuminance(lampPosition()),.52),1.);
}`,
    [1, 0.981, 0.898],
  )
}

function calendar({ base, top, posts, controls, bolts }: Deck, face: ReturnType<typeof datePaper>) {
  const date = component(top, 'date ring')
  const guides = component(posts, 'calendar guide')
  for (const [outer, inner, z, h, finish] of [
    [15.388, 15.28, 0.012, 1.79, silver],
    [15.298, 15.075, 1.617, 0.06, gilt],
  ] as const) {
    const track = new Shape()
    track.absarc(0, 0, outer, 0.516, tau - 0.516, false)
    track.absarc(0, 0, inner, tau - 0.516, 0.516, true)
    track.closePath()
    extrude(guides, finish, track, z, h, 0.009, 128, 2, -0.009)
  }
  const pivot = component(posts, 'calendar pivot', 0, 6.9)
  ring(pivot, silver, 0.279, 0.152, -0.09, 1.809, 0.021, 48)
  ring(pivot, brass, 0.49, 0.245, 0.026, 1.29, 0.024, 56)
  identify(
    fastener(component(controls, 'calendar cap'), bolts, 0, 6.9, 1.744, 0.515, true, 0.76),
    'calendar screw',
  )
  ring(component(controls, 'calendar cap'), gilt, 0.534, 0.164, 1.69, 0.048, 0.015, 56).position.y = 6.9
  ring(date, silver, 15.24, 10.89, 1.721, 0.078, 0.028, 192)
  ring(date, face.mat, 15.15, 11.023, 1.801, 0.021, 0.009, 192)
  for (let i = 0; i < 31; i++) {
    const tooth = group(date)
    tooth.rotation.z = Math.PI / 2 + (tau * (i + 0.5)) / 31
    extrude(tooth, silver, polygon(dateTooth), 1.731, 0.093, 0.016)
  }
  let bottom = false
  let tint: Design['dial'] | undefined
  function printDays(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.clearRect(-16, -16, 32, 32)
    ctx.font = bottom ? '610 1.54px Inter' : '610 1.65px Inter'
    for (let day = 1; day <= 31; day++) {
      ctx.fillText(String(day), bottom ? 0 : dateX, (bottom ? dateX : 0) + 0.039)
      ctx.rotate(-tau / 31)
    }
    ctx.restore()
  }
  const print = typeof document === 'undefined' ? undefined : padPrint(date, 30.8, 1.834, 2048, printDays)
  print?.setDark(true)
  const finger = component(base, 'date wheel', 0, 6.9)
  const arbor = component(base, 'calendar input')
  ring(arbor, gilt, 0.835, 0.662, 0.924, 0.416, 0.027, 64)
  gear(arbor, satin, 24, 2.3, 1.332, 0.142, 0.75, 5)
  gear(finger, brass, 48, 4.6, 1.332, 0.142, 0.299, 6).rotation.z = Math.PI / 48
  ring(finger, silver, 0.344, 0.293, 1.321, 0.275, 0.011, 48)
  ring(finger, gilt, 0.668, 0.282, 1.491, 0.103, 0.026)
  const indexing = component(controls, 'date lever', 0, 6.9)
  const jumper = detent(posts, controls, bolts, 0)
  ring(indexing, satin, 0.563, 0.291, 1.607, 0.068, 0.019, 64)
  const camGroup = component(finger, 'date cam')
  const cam = new Shape()
  for (let j = 0; j < 80; j++) {
    const a = (j * tau) / 80
    const r = 1.03 + (0.713 * j) / 79
    if (!j) cam.moveTo(r, 0)
    else cam.lineTo(r * Math.cos(a), r * Math.sin(a))
  }
  cam.closePath()
  bore(cam, [0, 0], 0.7)
  extrude(camGroup, satin, cam, 1.488, 0.079, 0.011)
  ring(camGroup, gilt, 0.724, 0.678, 1.505, 0.048, 0.008, 48)
  const spring = new Shape()
  spring.moveTo(-0.435, 0.19)
  spring.bezierCurveTo(-1.009, 0.005, -1.437, 0.246, -1.746, 0.011)
  spring.quadraticCurveTo(-2.736, -0.936, -1.281, -1.89)
  spring.quadraticCurveTo(-2.4, -1.06, -1.688, -0.128)
  spring.lineTo(-0.432, 0.048)
  spring.closePath()
  const blade = component(indexing, 'date spring')
  extrude(blade, tempered, spring, 1.616, 0.047, 0.008)
  const roller = component(blade, 'cam follower')
  disk(roller, silver, 0.123, 1.517, 0.148, 0.019, 36)
  extrude(
    indexing,
    tempered,
    polygon([
      [-0.38, 0.33],
      [0.38, 0.33],
      [0.18, 3.22],
      [-0.18, 3.22],
    ]),
    1.618,
    0.041,
    0.012,
  )
  const tip = component(indexing, 'date finger')
  disk(tip, silver, 0.101, 1.678, 0.14, 0.016, 36)
  extrude(
    tip,
    satin,
    polygon([
      [-0.105, -0.856],
      [0.105, -0.856],
      [0.107, 0.049],
      [-0.107, 0.049],
    ]),
    1.679,
    0.026,
    0.006,
  )
  const profile = cam.getPoints()
  return (time: Motion, _timer: Chronograph, { dateAt, dial }: Design) => {
    const tone = dateAt === 'tonalThree' || dateAt === 'tonalSix' ? dial : undefined
    if (tint !== tone) {
      tint = tone
      if (tone) face.uniforms.tint.value.fromArray(finishes[tone].rgb)
      else face.uniforms.tint.value.set(1, 0.981, 0.898)
      print?.setDark(!tone || lightDial(tone))
    }
    if (bottom !== dateAtSix(dateAt) && print && print.map.image instanceof HTMLCanvasElement) {
      bottom = dateAtSix(dateAt)
      const ctx = print.map.image.getContext('2d')
      if (ctx) printDays(ctx)
      print.map.needsUpdate = true
    }
    arbor.rotation.z = time.hour
    const cycle = dailyIndex(time)
    date.rotation.z = cycle.date
    const phase = ((cycle.preload - cycle.snap - 0.5) * tau) / 31 + 0.051
    const x = -10.49 * Math.sin(phase),
      y = 10.49 * Math.cos(phase) - 6.9
    indexing.rotation.z = Math.atan2(-x, y)
    const lift = Math.min(1, Math.max(0, (cycle.preload - 0.986) / 0.014))
    tip.position.y = 3.012 + (Math.hypot(x, y) - 3.012) * lift
    jumper(cycle.date)
    finger.rotation.z = -time.hour24
    const reach = contactRadius(profile, finger.rotation.z - indexing.rotation.z + Math.PI, 0.142)
    blade.scale.x = reach / 1.53
    roller.position.x = -1.53
    roller.scale.x = 1 / blade.scale.x
  }
}

export const moonCenter = -9.16
function moonphase({ base, top, posts, controls, bolts }: Deck) {
  const wheel = component(top, 'moon wheel', 0, moonCenter)
  const disc = component(top, 'moon disc', 0, moonCenter)
  const shaft = component(posts, 'lunar axle', 0, moonCenter)
  ring(shaft, silver, 0.262, 0.137, 0.23, 1.448, 0.021, 52)
  ring(shaft, silver, 1.134, 0.891, 0.001, 0.213, 0.023, 72)
  ring(shaft, silver, 1.117, 0.184, 0.199, 0.096, 0.028, 72)
  ring(shaft, gilt, 0.524, 0.224, 0.29, 1.214, 0.031, 64)
  gear(wheel, brass, 59, 5.646, 1.528, 0.084, 0.289)
  ring(disc, metal([0.038, 0.094, 0.241]).mat, 5.41, 0.283, 1.624, 0.087, 0.024, 160)
  moonPair(disc)
  if (typeof document !== 'undefined')
    print(disc, 10.76, 1.787, 512, 0xffe6ba, (ctx) => {
      for (let i = 0; i < 134; i++) {
        const a = i * 2.39996,
          r = 5.28 * Math.sqrt(i / 134)
        const x = r * Math.cos(a),
          y = r * Math.sin(a)
        if (Math.hypot(x, Math.abs(y) - 2.99) < 2.05 || r < 0.54) continue
        const s = i % 8 === 0 ? 0.189 : 0.064
        ctx.beginPath()
        for (let j = 0; j < 8; j++) {
          const b = (tau * j) / 8,
            rr = j % 2 ? s * 0.33 : s
          ctx.lineTo(x + rr * Math.cos(b), y + rr * Math.sin(b))
        }
        ctx.fill()
      }
    })
  const keeper = component(top, 'moon cap', 0, moonCenter)
  ring(keeper, gilt, 0.427, 0.146, 1.725, 0.035, 0.012, 56)
  identify(fastener(keeper, group(bolts, 0, moonCenter), 0, 0, 1.762, 0.429, true, 0.758), 'moon screw')
  const lock = detent(posts, controls, bolts, moonCenter)
  const lever = component(controls, 'moon lever', 3.56, -3.56)
  const direction = Math.atan2(moonCenter + 3.56, -3.56)
  const beak = group(lever)
  beak.rotation.z = direction
  extrude(
    beak,
    tempered,
    polygon([
      [0.351, -0.11],
      [0.938, -0.166],
      [1.15, -0.028],
      [1.023, 0.081],
      [0.351, 0.144],
    ]),
    1.452,
    0.041,
    0.009,
  )
  const pearl = identify(disk(beak, gilt, 0.077, 1.486, 0.106, 0.012, 32), 'lunar finger')
  const driver = component(base, 'lunar driver', 3.56, -3.56)
  const arbor = component(base, 'lunar input')
  ring(arbor, gilt, 0.793, 0.662, 0.923, 0.334, 0.025, 64)
  const pitch = Math.hypot(3.56, 3.56) / 60
  gear(arbor, satin, 20, pitch * 20, 1.232, 0.137, 0.721, 4).rotation.z = Math.PI / 20
  gear(driver, brass, 40, pitch * 40, 1.232, 0.137, 0.264, 5).rotation.z = Math.PI / 40
  const pivot = component(posts, 'lunar pivot', 3.56, -3.56)
  ring(pivot, silver, 0.224, 0.131, -0.052, 1.675, 0.012, 48)
  ring(pivot, brass, 0.439, 0.217, 0.014, 1.193, 0.027, 48)
  const cap = component(top, 'lunar cap', 3.56, -3.56)
  ring(cap, gilt, 0.473, 0.158, 1.609, 0.057, 0.012, 48)
  identify(fastener(cap, group(bolts, 3.56, -3.56), 0, 0, 1.665, 0.438, true, 0.714), 'lunar screw')
  ring(driver, gilt, 3.146, 3.029, 1.383, 0.014, 0.004, 96)
  ring(driver, silver, 0.795, 0.247, 1.375, 0.058, 0.015, 48)
  ring(lever, gilt, 0.558, 0.237, 1.438, 0.117, 0.023, 48)
  ring(lever, tempered, 0.439, 0.249, 1.552, 0.035, 0.013, 48)
  return (time: Motion) => {
    arbor.rotation.z = time.hour
    driver.rotation.z = -time.hour24
    const drive = dailyIndex(time)
    disc.rotation.z = wheel.rotation.z = drive.lunar
    const step = tau / 59
    const theta = step * (9.5 - drive.moonStroke)
    const r = followerRadius(false, drive.lunar - theta) + 0.362 * (1 - drive.moonJumper)
    const dx = r * Math.cos(theta) - 3.56,
      dy = moonCenter + r * Math.sin(theta) + 3.56
    lever.rotation.z = Math.atan2(dy, dx) - direction
    pearl.position.x = Math.hypot(dx, dy)
    lock(drive.lunar)
  }
}

function gmt({ base, top, posts, controls, bolts }: Deck) {
  const input = component(base, 'day input')
  const wheels = component(base, 'day reduction', -4.5, 0)
  const pinion = component(controls, 'day pinion', -4.5, 0)
  const output = component(top, 'day wheel')
  const post = component(posts, 'day axle', -4.5)
  ring(post, silver, 0.222, 0.169, -0.072, 1.76, 0.019, 48)
  ring(post, brass, 0.515, 0.206, 0.019, 1.213, 0.026, 56)
  ring(post, gilt, 0.632, 0.241, 1.193, 0.053, 0.012, 56)
  const cap = component(top, 'day cap', -4.5)
  ring(cap, gilt, 0.58, 0.245, 1.657, 0.052, 0.014, 56)
  identify(fastener(component(top, 'day cap'), bolts, -4.5, 0, 1.717, 0.599, true, 0.79), 'day screw')
  ring(wheels, brass, 0.356, 0.233, 1.247, 0.168, 0.012, 48)
  gear(input, satin, 20, 1.5, 1.26, 0.147, 0.735)
  gear(wheels, brass, 40, 3, 1.26, 0.147, 0.26, 6).rotation.z = Math.PI / 40
  gear(pinion, satin, 30, 2.25, 1.506, 0.139, 0.26, 5)
  gear(output, brass, 30, 2.25, 1.506, 0.139, 0.746, 5).rotation.z = Math.PI / 30
  ring(output, silver, 0.78, 0.697, 1.66, 0.94, 0.021, 72)
  ring(pinion, silver, 0.465, 0.233, 1.419, 0.097, 0.023, 56)
  ring(input, gilt, 0.789, 0.662, 0.922, 0.346, 0.028, 64)
  ring(output, gilt, 1.17, 0.747, 1.643, 0.031, 0.011, 72)
  ring(output, satin, 0.746, 0.684, 1.498, 0.169, 0.019, 64)
  ring(pinion, silver, 0.358, 0.233, 1.501, 0.148, 0.013, 48)
  return (time: Motion) => {
    input.rotation.z = time.hour
    const gmt = gmtTransfer(time.hour)
    wheels.rotation.z = pinion.rotation.z = gmt.intermediate
    output.rotation.z = gmt.output
  }
}

export const counterX = 8.32
function returnCam(parent: Group, x: number, z: number, size: number, hole: number) {
  const cam = component(parent, x === 0 ? 'seconds heart' : x > 0 ? 'hours heart' : 'minutes heart', x, 0, z)
  const heart = new Shape()
  for (let i = 0; i < 80; i++) {
    const a = (i * tau) / 80
    const r = size * (1 + 0.344 * Math.sin(0.5 * a))
    if (!i) heart.moveTo(0, -r)
    else heart.lineTo(r * Math.sin(a), -r * Math.cos(a))
  }
  heart.closePath()
  bore(heart, [0, 0], hole)
  extrude(cam, satin, heart, 0, 0.047, 0.009, 24, 2)
  ring(cam, gilt, size * 0.927, hole, 0.057, 0.019, 0.008, 48)
  const outline = heart.getPoints()
  return { cam, clearance: () => contactRadius(outline, cam.rotation.z + Math.PI / 2, 0.132) - size - 0.123 }
}
function elapsedDrive({ base, controls, posts, bolts }: Deck) {
  const teeth = 101
  const radius = counterX / 10
  const pitch = radius / 20
  const y = secondsY / 2
  const x = Math.sqrt(((teeth + 20) * pitch) ** 2 - y * y)
  const phase = ((teeth + 20) * Math.atan2(y, x) + (teeth - 1) * Math.PI) / teeth
  const angle = ((teeth + 20) * Math.atan2(y, -x) + 19 * Math.PI - teeth * phase) / 20
  const pickup = component(base, 'elapsed pickup', 0, secondsY)
  gear(pickup, satin, 20, radius, 1.132, 0.097, 0.191).rotation.z = angle
  ring(pickup, brass, 0.637, 0.154, 1.23, 0.035, 0.011, 48)
  ring(pickup, gilt, 0.37, 0.154, 1.069, 0.091, 0.018, 48)
  const clutch = component(controls, 'elapsed clutch', 0, secondsY)
  ring(clutch, silver, 0.625, 0.137, 1.27, 0.055, 0.014, 56)
  ring(clutch, gilt, 0.333, 0.137, 1.321, 0.102, 0.018, 48)
  const wheel = component(base, 'elapsed idler', x, y)
  gear(wheel, brass, teeth, pitch * teeth, 1.171, 0.073, 0.203, 7).rotation.z = phase
  ring(wheel, gilt, 0.409, 0.197, 1.121, 0.166, 0.014, 48)
  const axle = component(posts, 'elapsed post', x, y)
  ring(axle, silver, 0.179, 0.111, -0.046, 1.381, 0.013, 44)
  ring(axle, brass, 0.358, 0.166, 0.014, 1.101, 0.019, 48)
  const cap = component(controls, 'elapsed cap', x, y)
  ring(cap, gilt, 0.392, 0.124, 1.305, 0.06, 0.012, 40)
  identify(fastener(cap, group(bolts, x, y), 0, 0, 1.364, 0.383, true, 1.007), 'elapsed screw')
  return (time: Motion, timer: Chronograph) => {
    pickup.rotation.z = timer.seconds
    wheel.rotation.z = (-timer.seconds * 20) / teeth
    clutch.rotation.z = time.second
    clutch.position.z = timer.running ? 0 : 0.094
  }
}
function counters(deck: Deck) {
  const { base, top, posts, controls, bolts } = deck
  const transfer = elapsedDrive(deck)
  const actuate = pusherLinkage(base, top, posts, bolts)
  const input = component(base, 'chrono input')
  gear(input, satin, 20, counterX / 10, 1.132, 0.097, 0.68)
  ring(input, silver, 0.732, 0.672, 1.235, 0.262, 0.023, 72)
  const middle = component(base, 'counter reduction', -counterX / 2, 0)
  gear(middle, brass, 80, counterX * 0.4, 1.132, 0.097, 0.216, 6).rotation.z = Math.PI / 80
  ring(middle, gilt, 0.303, 0.177, 1.231, 0.226, 0.027, 48)
  const west = component(posts, 'counter post', -counterX / 2)
  disk(west, silver, 0.168, -0.051, 1.674, 0.018, 44)
  ring(west, brass, 0.387, 0.154, 0.015, 1.09, 0.012, 48)
  const relay = component(middle, 'counter pinion')
  gear(relay, silver, 8, counterX / 17, 1.456, 0.087, 0.205)
  const counter = component(base, 'minute counter', -counterX)
  gear(counter, brass, 60, (30 * counterX) / 68, 1.456, 0.087, 0.209, 6).rotation.z = Math.PI / 60
  ring(counter, gilt, 0.397, 0.182, 1.438, 0.124, 0.016, 56)
  const minuteShaft = component(controls, 'minute register shaft', -counterX)
  disk(minuteShaft, silver, 0.169, 0.19, 2.31, 0.019, 40)
  ring(component(posts, 'minute register bush'), silver, 0.331, 0.182, -0.044, 1.463, 0.014, 52).position.x =
    -counterX
  const rate = component(top, 'hour counter input')
  const reduction = component(top, 'hour counter idler', counterX / 2, 0)
  const totalizer = component(controls, 'hour register shaft', counterX)
  const driven = component(top, 'hour counter', counterX)
  ring(component(base, 'hour register bush'), silver, 0.327, 0.176, 1.078, 0.301, 0.017, 52).position.x =
    counterX
  const support = component(base, 'register bridge')
  const span = new Shape()
  span.absarc(3.61, 0, 0.754, Math.PI / 2, 1.5 * Math.PI, false)
  span.absarc(counterX, 0, 0.613, -Math.PI / 2, Math.PI / 2, false)
  span.closePath()
  bore(span, [3.6, 0], 0.207)
  bore(span, [counterX, 0], 0.315)
  bore(span, [counterX / 2, 0], 0.183)
  extrude(support, [satin, silver], span, 1.024, 0.112, 0.019, 40, 2, -0.019)
  ring(support, brass, 0.268, 0.23, 0.508, 0.534, 0.012, 48).position.x = 7.8
  const east = component(base, 'hour counter post', counterX / 2)
  disk(east, silver, 0.187, 1.042, 0.797, 0.021, 40)
  ring(east, gilt, 0.38, 0.179, 1.629, 0.093, 0.016, 48)
  const pitch = counterX / 104
  gear(rate, satin, 24, 24 * pitch, 1.746, 0.077, 0.724, 4)
  gear(reduction, brass, 28, 28 * pitch, 1.746, 0.077, 0.204, 5).rotation.z = Math.PI / 28
  gear(driven, satin, 24, 24 * pitch, 1.746, 0.077, 0.214, 4)
  ring(driven, satin, 0.618, 0.209, 1.648, 0.098, 0.015, 56)
  const coupling = identify(ring(totalizer, gilt, 0.726, 0.171, 1.592, 0.051, 0.014, 56), 'hour clutch')
  ring(totalizer, tempered, 0.256, 0.164, 1.497, 0.125, 0.022, 48)
  disk(totalizer, silver, 0.163, 1.287, 1.201, 0.027, 40)
  ring(reduction, gilt, 0.411, 0.217, 1.822, 0.037, 0.014, 40)
  const clutch = component(base, 'column wheel', -4.59, -4.864)
  gear(clutch, satin, 12, 1.43, 1.277, 0.112, 0.264)
  ring(clutch, tempered, 1.36, 0.43, 1.401, 0.167, 0.039)
  for (let i = 0; i < 6; i++) {
    const column = group(clutch)
    column.rotation.z = (tau * i) / 6
    disk(column, silver, 0.324, 1.496, 0.179, 0.032, 28).position.x = 0.931
  }
  const axis = component(posts, 'column post', -4.59, -4.864)
  ring(axis, silver, 0.241, 0.179, -0.077, 1.668, 0.016, 48)
  ring(axis, gilt, 0.486, 0.239, 0.021, 1.235, 0.019, 48)
  identify(
    fastener(component(controls, 'column cap'), bolts, -4.59, -4.864, 1.591, 0.64, true, 1.352),
    'column screw',
  )
  const brake = component(controls, 'brake', -2.76, -3.506)
  const shoe = polygon([
    [-0.574, -0.691],
    [-0.343, -0.849],
    [0.321, -0.159],
    [1.509, 1.18],
    [2.024, 2.192],
    [1.996, 3.039],
    [1.946, 3.244],
    [1.705, 3.209],
    [1.651, 2.348],
    [1.181, 1.559],
    [-0.14, 0.312],
  ])
  bore(shoe, [0, 0], 0.238)
  extrude(brake, silver, shoe, 1.581, 0.076, 0.013)
  const pivot = component(posts, 'brake pivot', -2.76, -3.506)
  ring(pivot, gilt, 0.197, 0.151, -0.038, 1.702, 0.019, 44)
  identify(fastener(brake, group(bolts, -2.76, -3.506), 0, 0, 1.691, 0.511, true, 0.338), 'brake screw')
  const seconds = returnCam(controls, 0, 1.453, 0.986, 0.746)
  ring(seconds.cam, tempered, 0.924, 0.714, 0.081, 0.106, 0.016, 72)
  ring(input, silver, 0.706, 0.672, 1.487, 0.142, 0.009, 64)
  const minutes = returnCam(controls, -counterX, 1.572, 0.733, 0.186)
  const hours = returnCam(controls, counterX, 1.395, 0.756, 0.182)
  const reset = component(controls, 'reset hammer')
  for (const [x, h, z] of [
    [-counterX, 0.733, 1.574],
    [0, 0.986, 1.456],
    [counterX, 0.756, 1.398],
  ] as const) {
    const pad = component(
      reset,
      x === 0 ? 'seconds pad' : x > 0 ? 'hours pad' : 'minutes pad',
      x,
      -h - 0.123,
      z,
    )
    disk(pad, satin, 0.117, 0, 1.702 - z, 0.019, 32)
    ring(pad, gilt, 0.218, 0.115, 1.676 - z, 0.031, 0.009, 36)
  }
  const hammer = new Shape()
  hammer.moveTo(-8.571, -0.756)
  hammer.lineTo(-8.697, -3.63)
  hammer.lineTo(-3.87, -2.448)
  hammer.lineTo(-1.958, -2.414)
  hammer.lineTo(0, -2.755)
  hammer.lineTo(6.43, -3.51)
  hammer.lineTo(7.32, -3.51)
  hammer.lineTo(9.012, -3.63)
  hammer.lineTo(8.574, -0.782)
  hammer.lineTo(8.078, -0.782)
  hammer.lineTo(8.064, -2.95)
  hammer.lineTo(7.32, -2.477)
  hammer.lineTo(6.43, -2.477)
  hammer.lineTo(0.383, -2.116)
  hammer.lineTo(0.199, -1.043)
  hammer.lineTo(-0.199, -1.043)
  hammer.lineTo(-0.383, -2.116)
  hammer.lineTo(-2.361, -1.863)
  hammer.lineTo(-4.15, -1.989)
  hammer.lineTo(-8.064, -2.95)
  hammer.lineTo(-8.078, -0.756)
  hammer.closePath()
  const slot = new Shape()
  slot.absarc(6.89, -3.226, 0.147, Math.PI, tau, false)
  slot.absarc(6.89, -2.729, 0.147, 0, Math.PI, false)
  slot.closePath()
  hammer.holes.push(slot)
  const guide = component(posts, 'hammer guide', 6.89, -3.194)
  disk(guide, silver, 0.12, -0.046, 1.823, 0.015, 44)
  ring(guide, gilt, 0.253, 0.113, 0.011, 1.642, 0.018, 44)
  ring(component(top, 'hammer cap', 6.89, -3.194), gilt, 0.269, 0.114, 1.732, 0.059, 0.012, 48)
  extrude(reset, satin, hammer, 1.681, 0.033, 0.006, 24)
  const gate = component(controls, 'selector', -6.227, -6.003)
  const finger = polygon([
    [-0.718, -0.115],
    [-0.169, -0.115],
    [-0.026, -0.219],
    [0.684, 0.115],
    [0.559, 0.338],
    [0.248, 0.318],
    [-0.698, 0.13],
  ])
  bore(finger, [0, 0], 0.158)
  extrude(gate, tempered, finger, 1.594, 0.074, 0.009)
  const gatePost = component(controls, 'selector post', -6.227, -6.003)
  ring(gatePost, brass, 0.138, 0.103, 1.224, 0.451, 0.014, 48)
  const supportArm = component(controls, 'selector bridge')
  const bearingPlate = polygon([
    [-6.49, -5.729],
    [-5.987, -5.88],
    [-4.547, -7.982],
    [-5.156, -8.064],
  ])
  bore(bearingPlate, [-6.227, -6.003], 0.142)
  extrude(supportArm, [satin, silver], bearingPlate, 1.249, 0.069, 0.015, 32)
  ring(supportArm, silver, 0.281, 0.136, -0.034, 1.289, 0.012, 44).position.set(-5.09, -7.757, 0)
  identify(fastener(gatePost, group(bolts, -6.227, -6.003), 0, 0, 1.689, 0.365, true, 0.68), 'selector screw')
  return (time: Motion, timer: Chronograph) => {
    transfer(time, timer)
    input.rotation.z = seconds.cam.rotation.z = timer.seconds
    middle.rotation.z = -timer.seconds / 4
    counter.rotation.z = timer.seconds / 30
    minuteShaft.rotation.z = minutes.cam.rotation.z = timer.minutes
    rate.rotation.z = driven.rotation.z = time.hour
    reduction.rotation.z = (-time.hour * 24) / 28
    totalizer.rotation.z = hours.cam.rotation.z = timer.hours
    coupling.position.z = timer.running ? 0 : -0.069
    brake.rotation.z = timer.running || timer.hammer > 0 ? 0.185 : 0.035
    clutch.rotation.z = timer.selector
    reset.position.y = -Math.max(
      0.435 * (1 - timer.hammer),
      seconds.clearance(),
      minutes.clearance(),
      hours.clearance(),
    )
    const angle = actuate(timer.stroke, Math.max(0, 1 + reset.position.y / 0.435))
    const dx = 6.386 - 5.699 * Math.cos(angle) - 6.834 * Math.sin(angle)
    const dy = 6.834 * Math.cos(angle) - 5.699 * Math.sin(angle) - 6.528
    gate.rotation.z = Math.min(0, Math.atan2(dy, dx) - Math.asin(0.269 / Math.hypot(dx, dy)))
  }
}
export function displayModules(layers: Layers) {
  const sweep = centerSeconds(layers)
  const paper = datePaper()
  const modules = {
    calendar: (deck: Deck) => calendar(deck, paper),
    world: gmt,
    lunar: moonphase,
    chronograph: counters,
  }
  type Key = keyof typeof modules
  function create(key: Key) {
    const deck = {
      base: face(layers.mechanism),
      top: face(layers.indication),
      posts: face(layers.modulePosts),
      controls: face(layers.controls),
      bolts: face(layers.moduleBolts),
    }
    const update = modules[key](deck)
    return { levels: Object.values(deck), update }
  }
  const units = new Map<Key, ReturnType<typeof create>>()
  let current: ReturnType<typeof create> | undefined
  return {
    finishes: [paper.mat, moonGold],
    mount(model: Design['caliber']) {
      const key = architecture(model)
      if (current) for (const layer of current.levels) layer.visible = false
      current = undefined
      if (key !== 'calendar' && key !== 'world' && key !== 'lunar' && key !== 'chronograph') return false
      const existing = units.get(key)
      current = existing ?? create(key)
      units.set(key, current)
      for (const layer of current.levels) layer.visible = true
      return !existing
    },
    animate(model: Design['caliber'], time: Motion, timer: Chronograph, design: Design) {
      sweep(time.second, model === 'chronograph' ? timer.seconds : undefined, timer.running)
      current?.update(time, timer, design)
    },
  }
}
