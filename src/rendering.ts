import { beatsPerSecond } from './mechanics.ts'

export function pixelBudget() {
  let level = 0
  let slow = 0
  let fast = 0
  function reset() {
    slow = fast = 0
  }
  return {
    reset,
    scale(width: number, height: number, dpr: number, touch: boolean, settled = false) {
      const density = Math.min(touch ? 2.25 : 2.5, Math.max(1.5, dpr))
      const limit = Math.min(
        2900 / Math.max(width, height),
        Math.sqrt((touch ? 1500000 : 5000000) / (width * height)),
      )
      const full = Math.min(limit, density)
      return settled ? full : Math.max(Math.min(1, full), full * 0.8 ** level)
    },
    sample(ms: number) {
      if (ms <= 0 || ms > 250) {
        reset()
        return false
      }
      slow = Math.max(0, slow + (ms > 25 ? 1 : -1))
      fast = ms < 18.5 ? fast + 1 : 0
      if (slow >= 10 && level < 3) level++
      else if (fast >= 180 && level > 0) level--
      else return false
      reset()
      return true
    },
  }
}

export function frameLoop(draw: (time: number) => 'continuous' | 'resting' | 'clock' | 'still') {
  let frame = 0
  let alarm = 0
  let nextRestFrame = 0
  function cancel() {
    cancelAnimationFrame(frame)
    clearTimeout(alarm)
    frame = alarm = nextRestFrame = 0
  }
  function request() {
    if (frame || document.hidden) return
    clearTimeout(alarm)
    alarm = 0
    frame = requestAnimationFrame((time) => {
      frame = 0
      const mode = draw(time)
      if (mode === 'resting') {
        const interval = 1000 / 30
        if (!nextRestFrame || time - nextRestFrame >= interval) nextRestFrame = time
        nextRestFrame += interval
        alarm = window.setTimeout(request, Math.max(1, nextRestFrame - performance.now() - 5))
        return
      }
      nextRestFrame = 0
      if (mode === 'continuous') request()
      if (mode === 'clock') {
        const beat = 1000 / beatsPerSecond
        const phase = Date.now() % 1000
        alarm = window.setTimeout(
          request,
          Math.max(1, Math.ceil(beat * (1 + Math.floor(phase / beat)) - phase)),
        )
      }
    })
  }
  return { request, cancel }
}
