import { beatsPerSecond } from './mechanics.ts'
import recording from './ticking.wav'

const preference = 'caliber.ticking.v1'
const contacts = 8
const lockOffset = 0.02

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } }

function setAudioSession(type: 'playback' | 'auto') {
  const session = (navigator as AudioSessionNavigator).audioSession
  if (!session) return
  try {
    session.type = type
  } catch {
    return
  }
}

function resumeContext(audio: AudioContext) {
  void audio.resume().catch(() => undefined)
}

async function loadTicks(context: AudioContext) {
  const response = await fetch(recording)
  if (!response.ok) throw new Error('Watch recording unavailable')
  const samples = await context.decodeAudioData(await response.arrayBuffer())
  const rate = samples.sampleRate
  const loop = context.createBuffer(1, Math.round((contacts * rate) / beatsPerSecond), rate)
  const channel = samples.getChannelData(0)
  const length = samples.length / contacts
  for (let i = 0; i < contacts; i++) {
    const tick = channel.subarray(Math.round(i * length), Math.round((i + 1) * length))
    loop.copyToChannel(tick, 0, Math.round((i * rate) / beatsPerSecond))
  }
  return loop
}

export function watchTicking(button: HTMLElement) {
  let enabled = false
  let active = false
  let context: AudioContext | undefined
  let loop: AudioBuffer | undefined
  let source: AudioBufferSourceNode | undefined
  let gain: GainNode | undefined
  let level = 0
  let clockOffset = 0
  let outputLatency = 0
  try {
    enabled = localStorage.getItem(preference) === 'on'
  } catch {
    enabled = false
  }
  button.hidden = typeof AudioContext === 'undefined'
  button.setAttribute('aria-checked', String(enabled))

  function stop() {
    source?.stop()
    source?.disconnect()
    source = undefined
  }

  function toggle(on: boolean) {
    enabled = on
    button.setAttribute('aria-checked', String(on))
    if (on) activate()
    else {
      stop()
      void context?.close()
      context = gain = undefined
      outputLatency = 0
      setAudioSession('auto')
    }
    try {
      localStorage.setItem(preference, enabled ? 'on' : 'off')
    } catch {
      return
    }
  }

  function activate() {
    if (!enabled || button.hidden) return
    setAudioSession('playback')
    if (context) {
      if (active && context.state !== 'running') resumeContext(context)
      return
    }
    try {
      const audio = new AudioContext({ latencyHint: 'interactive' })
      context = audio
      gain = audio.createGain()
      gain.connect(audio.destination)
      if (active) {
        const unlock = audio.createBufferSource()
        unlock.buffer = audio.createBuffer(1, 1, audio.sampleRate)
        unlock.connect(audio.destination)
        unlock.start(0)
        resumeContext(audio)
      } else {
        void audio.suspend().catch(() => undefined)
      }
      if (!loop)
        void loadTicks(audio).then(
          (buffer) => {
            if (context === audio) loop = buffer
          },
          () => {
            if (context === audio) toggle(false)
          },
        )
    } catch {
      toggle(false)
    }
  }

  button.onclick = () => {
    toggle(!enabled)
  }
  window.addEventListener('pointerup', activate)
  window.addEventListener('touchend', activate)
  window.addEventListener('click', activate)
  window.addEventListener('keydown', activate)
  return {
    pause() {
      if (!active) return
      active = false
      stop()
      void context?.suspend().catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'InvalidStateError')) throw error
      })
    },
    update(local: number, zoom: number, facing: number) {
      if (!active) {
        active = true
        if (context) resumeContext(context)
      }
      if (!context || !gain || !loop || context.state !== 'running') return
      const now = context.currentTime
      if (!now) return
      const volume = 0.17 + 0.07 * (1 - facing) + 0.1 * Math.min(1.5, Math.max(0, zoom - 1))
      if (context.outputLatency) outputLatency = context.outputLatency
      const audibleAt = local + (context.baseLatency || 0) + outputLatency
      const offset = audibleAt - now
      if (source && Math.abs(offset - clockOffset) > 0.05) stop()
      if (!source) {
        clockOffset = offset
        source = context.createBufferSource()
        source.buffer = loop
        source.loop = true
        source.connect(gain)
        gain.gain.value = level = volume
        const beat = Math.ceil((audibleAt + lockOffset + 0.01) * beatsPerSecond)
        const delay = beat / beatsPerSecond - lockOffset - audibleAt
        source.start(now + delay, (beat % contacts) / beatsPerSecond)
      } else if (Math.abs(volume - level) > 0.001) {
        level = volume
        gain.gain.setTargetAtTime(volume, now, 0.045)
      }
    },
  }
}
