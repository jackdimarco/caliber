import { centerSweep } from './sizing.ts'
import { hasRegister, type Design, type Stage, type Part } from './design.ts'

export const duration = { dial: 1080, hands: 1580, metal: 1640, strap: 1290 }
export type Installation = keyof typeof duration
export type Replacement = 'dial' | 'hands' | 'bezel' | 'glass' | 'band'

export function replacement(part: Part, stage: Stage): Replacement | undefined {
  if (part === 'band' && (stage === 'strap' || stage === 'complete')) return part
  if (
    (part === 'bezel' || part === 'glass') &&
    (stage === 'metal' || stage === 'strap' || stage === 'complete')
  )
    return part
  if (stage === 'dial' && part === 'dial') return part
  if (stage === 'hands' && (part === 'hands' || part === 'minutes' || part === 'pointer')) return 'hands'
  return undefined
}

export function installs(stage: Stage): stage is Installation {
  return Object.hasOwn(duration, stage)
}

function ease(t: number, from: number, to: number) {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return k * k * (3 - 2 * k)
}

function press(t: number, start: number, end: number, height: number, seat: number) {
  const travel = end - start
  return (
    (height - seat) * (1 - ease(t, start, start + travel * 0.69)) +
    seat * (1 - ease(t, start + travel * 0.78, end))
  )
}

export function refit(part: Replacement, t: number) {
  const result = separation('caliber', 0)
  const height = press(t, 0, 1, 1, 0.072)
  if (part === 'band') {
    result.upper = 4.25 * height
    result.lower = press(t, 0.085, 1, 4.25, 0.3)
  } else if (part === 'dial') {
    result.dial = 1.8 * height
    result.turn = 0.035 * (1 - ease(t, 0, 0.5))
  } else if (part === 'hands') {
    result.sub = 0.42 * height
    result.hour = height
    result.minute = 1.7 * height
    result.seconds = 2.3 * height
  }
  return {
    gap: result,
    rim: part === 'bezel' ? 2.45 * height : 0,
    lens: part === 'glass' ? 2.35 * height : 0,
  }
}

type Caliber = Design['caliber']

function handOrder(model: Caliber) {
  const lower = hasRegister(model) || model === 'world'
  const sweep = centerSweep(model)
  return { lower, sweep }
}

export function separation(stage: Stage, amount: number, model: Caliber = 'sweep') {
  const cased = stage === 'metal' || stage === 'strap' || stage === 'complete'
  const strapped = stage === 'strap' || stage === 'complete'
  const hands = stage === 'hands' || cased
  const strap = strapped ? 18 * ease(amount, 0, 0.32) : 0
  const stem = cased ? 12 * ease(amount, strapped ? 0.13 : 0, 0.32) : 0
  const casing = cased ? ease(amount, 0.32, 0.68) : 0
  const turn = hands ? ease(amount, cased ? 0.43 : 0, 0.94) : 0
  const face = stage === 'caliber' ? 0 : ease(amount, cased ? 0.53 : hands ? 0.28 : 0, 1)
  const dial = (cased ? 19 : hands ? 22 : 24) * face
  const { lower, sweep } = handOrder(model)
  const travel = (cased ? 26 : 30) * turn
  const pitch = travel / (2.6 + Number(lower) + Number(sweep))
  const sub = dial + (lower ? 1.6 * pitch : 0)
  const hour = sub + (lower ? pitch : 1.6 * pitch)
  const minute = hour + pitch
  const seconds = minute + (sweep ? pitch : 0)
  const shell = cased ? seconds + (strapped ? 20 : 17) * casing : 0
  const back = -(strapped ? 29 : 19) * casing
  return {
    dial,
    sub,
    hour,
    minute,
    seconds,
    shell,
    cover: back - shell,
    stem,
    upper: strap,
    lower: strap,
    center: ((cased ? shell : hands ? seconds : dial) + back) / 2,
    turn: 0,
    tilt: 0,
  }
}

export function seatTimes(part: Installation, model: Caliber) {
  if (part === 'dial') return [0.96]
  if (part === 'metal') return [0.56, 0.74, 0.97]
  if (part === 'strap') return [0.506, 0.971]
  const { lower, sweep } = handOrder(model)
  if (!lower && !sweep) return [0.48, 0.94]
  return lower && sweep ? [0.25, 0.48, 0.71, 0.94] : [0.36, 0.65, 0.94]
}

export function offsets(part: Installation, t: number, model: Caliber = 'sweep') {
  const shell = part === 'metal' ? press(t, 0.19, 0.56, 14, 0.58) : 0
  const cover = part === 'metal' ? -press(t, 0.75, 0.97, 11, 0.48) : 0
  const { lower, sweep } = handOrder(model)
  const seats = seatTimes('hands', model)
  function setHand(index: number, height: number) {
    const end = seats[index]
    if (part !== 'hands' || !end) return 0
    return press(t, (seats[index - 1] ?? 0.05) + 0.01, end, height, 0.39)
  }
  return {
    center: 0,
    dial: part === 'dial' ? 13 * (1 - ease(t, 0.39, 0.81)) + 0.57 * (1 - ease(t, 0.82, 0.96)) : 0,
    sub: lower ? setHand(0, 4.5) : 0,
    hour: setHand(Number(lower), 7),
    minute: setHand(Number(lower) + 1, 11),
    seconds: sweep ? setHand(Number(lower) + 2, 14) : 0,
    shell,
    cover: cover - shell,
    stem: part === 'metal' ? press(t, 0.57, 0.74, 12, 0.54) : 0,
    upper: part === 'strap' ? 16 * (1 - ease(t, 0.03, 0.425)) + 0.64 * (1 - ease(t, 0.43, 0.506)) : 0,
    lower: part === 'strap' ? 16 * (1 - ease(t, 0.51, 0.889)) + 0.64 * (1 - ease(t, 0.89, 0.971)) : 0,
    turn: part === 'dial' ? 0.152 * (1 - ease(t, 0.32, 0.65)) : 0,
    tilt:
      part === 'metal'
        ? 0.84 * ease(t, 0, 0.23) * (1 - ease(t, 0.76, 1))
        : part === 'hands'
          ? 0.69 * ease(t, 0, 0.18) * (1 - ease(t, 0.78, 1))
          : part === 'dial'
            ? 0.56 * ease(t, 0.18, 0.42) * (1 - ease(t, 0.78, 1))
            : 0.17 * Math.sin(t * Math.PI * 2) * (1 - ease(t, 0.87, 1)),
  }
}
