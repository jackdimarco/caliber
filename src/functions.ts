import { tau, beatsPerSecond, type Motion } from './mechanics.ts'

const newMoon = Date.UTC(2000, 0, 6, 18, 14)
export const lunation = 29.530588853 * 86400000
export function moonAngle(ms: number) {
  return (Math.PI * ((ms - newMoon) / lunation - 0.5)) % tau
}

export function calendarAngle(day: number) {
  return (-tau * (day - 1)) / 31
}

function ramp(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

export function dailyIndex(time: Motion) {
  const snap = ramp((time.local - 86399.62) / 0.38)
  const preload = ramp((time.local - 82800) / 3580)
  const teeth = 59
  const step = tau / teeth
  const today = Math.round(moonAngle(time.civilNoon) / step)
  const tomorrow = Math.round(moonAngle(time.civilNoon + 86400000) / step)
  const carry = (tomorrow - today + 2 * teeth) % teeth
  const leap = carry === 1 ? snap : 0
  const jumper = (turn: number) => Math.sin(Math.PI * turn) ** 2
  return {
    snap,
    preload,
    date: calendarAngle(time.day + snap),
    dateJumper: jumper(snap),
    lunar: (today + leap) * step,
    moonJumper: jumper(leap),
    moonStroke: carry === 1 ? preload - snap : 0,
  }
}

export function gmtTransfer(hours: number) {
  const intermediate = (-hours * 20) / 40
  return { intermediate, output: (-intermediate * 30) / 30 }
}

const strokeDuration = 232
const resetDuration = 230

export function stopwatch() {
  let start: number | undefined
  let held = 0
  let clicks = 0
  let switched = -Infinity
  let resetAt = -Infinity
  let returning = elapsedAngles(0)
  const read = (now: number) => held + (start === undefined ? 0 : Math.max(0, now - start))
  const seconds = (now: number) => Math.floor((read(now) * beatsPerSecond) / 1000) / beatsPerSecond
  return {
    running: () => start !== undefined,
    actuating: (now: number) => now < switched + strokeDuration || now < resetAt + resetDuration,
    toggle(now: number) {
      resetAt = -Infinity
      clicks++
      switched = now
      if (start === undefined) start = now
      else {
        held = read(now)
        start = undefined
      }
    },
    reset(now = Infinity) {
      if (start !== undefined) return
      if (!held && now < resetAt + resetDuration) return
      switched = -Infinity
      returning = elapsedAngles(seconds(now))
      held = 0
      resetAt = Number.isFinite(now) ? now : -Infinity
    },
    seconds,
    mechanism(now: number, immediate = false) {
      const elapsed = seconds(now)
      const t = immediate ? 1 : Math.max(0, (now - resetAt) / resetDuration)
      const running = start !== undefined
      const column = clicks - (immediate ? 0 : 1 - ramp((now - switched) / 101))
      const hammer = t < 0.6 ? ramp(t / 0.6) : 1 - ramp((t - 0.6) / 0.4)
      const stroke = immediate
        ? 0
        : Math.sin(Math.PI * Math.min(1, Math.max(0, (now - switched) / strokeDuration)))
      const state = { running, selector: (column * tau) / 12, hammer, stroke: stroke < 1e-8 ? 0 : stroke }
      if (t >= 0.6) return { ...state, ...elapsedAngles(elapsed) }
      const home = (angle: number) =>
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - ramp((t - 0.09) / 0.51))
      return {
        ...state,
        seconds: home(returning.seconds),
        minutes: home(returning.minutes),
        hours: home(returning.hours),
      }
    },
  }
}

export type Chronograph = ReturnType<ReturnType<typeof stopwatch>['mechanism']>
export const stopped: Chronograph = { ...elapsedAngles(0), running: false, selector: 0, hammer: 0, stroke: 0 }

export const centralTransfer = { driver: 36, idler: 24, output: 36, pitch: 0.075 } as const
export function sweepAngles(second: number) {
  const { driver, idler, output } = centralTransfer
  const intermediate = (-second * driver) / idler
  return { driver: second, idler: intermediate, output: (-intermediate * idler) / output }
}
export function elapsedAngles(elapsed: number) {
  const seconds = (-tau * elapsed) / 60
  const intermediate = (-seconds * 20) / 80
  return { seconds, minutes: (-intermediate * 8) / 60, hours: seconds / 720 }
}
