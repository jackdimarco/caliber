import type { Installation, Replacement } from './assembly.ts'

type Fitting = Installation | Replacement
const pitches: Record<Fitting, number> = {
  dial: 1320,
  hands: 2620,
  metal: 860,
  strap: 1860,
  band: 1860,
  glass: 2060,
  bezel: 1170,
}

export function assemblySound() {
  let context: AudioContext | undefined
  let enabled = false
  function play(part: Fitting) {
    if (!enabled || context?.state !== 'running' || document.hidden) return
    const rate = context.sampleRate
    const buffer = context.createBuffer(1, Math.ceil(rate * 0.085), rate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate
      const a = pitches[part] * 2 * Math.PI * t
      const impact = (Math.random() - 0.5) * Math.exp(-t * 870)
      const ring = Math.sin(a) * Math.exp(-t * 118) + 0.63 * Math.sin(a * 2.31) * Math.exp(-t * 235)
      samples[i] = (0.097 * impact + 0.038 * ring) * Math.min(1, t * 4500)
    }
    const click = context.createBufferSource()
    click.buffer = buffer
    click.connect(context.destination)
    click.start()
  }
  return {
    available: typeof AudioContext !== 'undefined',
    play,
    async toggle() {
      try {
        context ??= new AudioContext()
        enabled = !enabled
        if (enabled) {
          await context.resume()
          play('strap')
        } else await context.suspend()
      } catch {
        enabled = false
      }
      return enabled
    },
  }
}
