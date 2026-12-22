import { Euler, MathUtils, type Quaternion } from 'three'

const maxTilt = Math.PI / 2 - 0.005
const maxRoll = Math.PI / 3

export function turntable(rotation: Quaternion) {
  const pose = new Euler(0, 0, 0, 'ZXY')
  return {
    roll: () => pose.setFromQuaternion(rotation).z,
    turn(horizontal: number, vertical: number, roll?: number) {
      pose.setFromQuaternion(rotation)
      pose.x = MathUtils.clamp(pose.x + vertical, -maxTilt, maxTilt)
      pose.y += horizontal
      pose.z = MathUtils.clamp(roll ?? pose.z, -maxRoll, maxRoll)
      rotation.setFromEuler(pose)
    },
  }
}

export function alignUpright(angle: number) {
  return angle * MathUtils.smoothstep(Math.abs(angle), MathUtils.degToRad(2), 0.115)
}

type Point = readonly [number, number]

function frame(a: Point, b: Point) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  return {
    a,
    b,
    x: (a[0] + b[0]) / 2,
    y: (a[1] + b[1]) / 2,
    distance: Math.hypot(dx, dy),
    direction: Math.atan2(dy, dx),
  }
}

type Frame = ReturnType<typeof frame>

function intent(start: Frame, now: Frame, rotation: number) {
  if (Math.min(start.distance, now.distance) < 36) return 'move'
  const shift = Math.hypot(now.x - start.x, now.y - start.y)
  const stretch = Math.abs(now.distance - start.distance)
  const arc = Math.abs(rotation) * start.distance
  if (arc <= Math.max(shift * 1.5, stretch * 1.15)) return Math.max(shift, stretch) > 6 ? 'move' : undefined
  if (Math.abs(rotation) <= 0.126 || arc <= 10) return
  const first = Math.hypot(now.a[0] - start.a[0], now.a[1] - start.a[1])
  const second = Math.hypot(now.b[0] - start.b[0], now.b[1] - start.b[1])
  if (Math.min(first, second) < 2 && Math.max(first, second) < 36) return
  return 'twist'
}

export function twoFingerGesture(first: Point, second: Point, roll: number) {
  const start = frame(first, second)
  let previous = start
  let rotation = 0
  let action: 'move' | 'twist' | undefined
  return (a: Point, b: Point) => {
    const now = frame(a, b)
    if (action !== 'move') {
      const delta = now.direction - previous.direction
      const next = rotation + Math.atan2(Math.sin(delta), Math.cos(delta))
      action ??= intent(start, now, next)
      if (!action) return
      if (action === 'twist') {
        rotation = next
        previous = now
        const gain = MathUtils.smoothstep(Math.abs(rotation), 0.075, 0.295)
        return { kind: action, roll: alignUpright(roll - rotation * gain) } as const
      }
    }
    const from = previous
    previous = now
    return {
      kind: action,
      zoom: from.distance && now.distance ? now.distance / from.distance : 1,
      x: from.x,
      y: from.y,
      dx: now.x - from.x,
      dy: now.y - from.y,
    } as const
  }
}
