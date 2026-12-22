import { leverEscapement, toothStep } from './escapement.ts'
export { escapeTeeth, balanceAmplitude } from './escapement.ts'

export const tau = 2 * Math.PI
export const beatsPerSecond = 6
export const secondsY = -9
export const plateDepth = 4.12
export const dialHeight = 2.2
export const backDepth = plateDepth + dialHeight
export const stemHeight = 0.81
export const automaticDepth = 2.2
export const secondsHeight = 0.24
export const hourHeight = 0.655
export const minuteHeight = 1.06
export const fourthTip = -backDepth - secondsHeight
export const aperture = 16.65
export const pivot = {
  barrel: [-5.68, 6.12],
  center: [0, 0],
  third: [-5.65, -4.48],
  fourth: [0, secondsY],
  escape: [6.22, -7.7],
  balance: [9, 1],
  lever: [7.39, -4.28],
} as const

type Arbor = Exclude<keyof typeof pivot, 'balance' | 'lever'>

function pair(driver: Arbor, driven: Exclude<Arbor, 'barrel'>, wheel: number, pinion: number) {
  const [x, y] = pivot[driver]
  const [u, v] = pivot[driven]
  const distance = Math.hypot(u - x, v - y)
  const pitch = distance / (wheel + pinion)
  const angle = Math.atan2(v - y, u - x)
  return {
    driver,
    driven,
    wheel,
    pinion,
    ratio: -wheel / pinion,
    wheelRadius: pitch * wheel,
    pinionRadius: pitch * pinion,
    wheelPhase: angle,
    pinionPhase: angle + Math.PI + Math.PI / pinion,
    loadOffset: ((driver === 'barrel' || driver === 'third' ? -1 : 1) * 0.084) / pinion,
  }
}

export const train = [
  pair('barrel', 'center', 80, 10),
  pair('center', 'third', 80, 10),
  pair('third', 'fourth', 75, 10),
  pair('fourth', 'escape', 96, 8),
] as const

export const escapement = leverEscapement(
  Math.hypot(pivot.balance[0] - pivot.lever[0], pivot.balance[1] - pivot.lever[1]),
  Math.hypot(pivot.escape[0] - pivot.lever[0], pivot.escape[1] - pivot.lever[1]),
)
export const springInner = 0.68
export const springOuter = 3.97
export function springPoint(t: number, angle: number) {
  const sweep = -9 * tau - angle
  const phase = angle + sweep * t
  const breathing = 3 * (springOuter + springInner) * (angle / sweep) * t * (1 - t)
  const radius = springInner + (springOuter - springInner) * t + breathing
  return { radius, cos: Math.cos(phase), sin: Math.sin(phase) }
}

export function motion(time: Date, amplitude?: (drum: number) => number) {
  const local =
    time.getHours() * 3600 + time.getMinutes() * 60 + time.getSeconds() + time.getMilliseconds() / 1000
  const beats = local * beatsPerSecond
  const position = trainPosition(Math.floor(beats))
  const oscillation = escapement.at(beats, amplitude?.(position.barrel))
  return {
    civilNoon: Date.UTC(time.getFullYear(), time.getMonth(), time.getDate(), 12),
    day: time.getDate(),
    local,
    balance: oscillation.balance,
    fork: oscillation.lever,
    impulse: oscillation.advance,
    ...position,
  }
}

function trainPosition(beats: number) {
  const escape = -beats * toothStep
  const fourth = escape / train[3].ratio
  const third = fourth / train[2].ratio
  const center = third / train[1].ratio
  const cannon = center
  const minuteWheel = (-cannon * 12) / 36
  const hourWheel = (-minuteWheel * 10) / 40
  return {
    hour: -hourWheel,
    hour24: -hourWheel / 2,
    minute: -cannon,
    minuteWheel: -minuteWheel,
    settingWheel: (minuteWheel * 36) / 20,
    second: -fourth,
    barrel: center / train[0].ratio,
    center,
    third,
    fourth,
    escape,
  }
}

export type Motion = ReturnType<typeof motion>
export function transmitted(time: Motion) {
  if (!time.impulse) return time
  const beats = Math.floor(time.local * beatsPerSecond) + time.impulse / toothStep
  return { ...time, ...trainPosition(beats) }
}
