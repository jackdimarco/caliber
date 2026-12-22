const pi = Math.PI
export const escapeTeeth = 15
export const balanceAmplitude = (255 * pi) / 180
export const rollerRadius = 1.17
export const bank = 0.103
export const toothStep = pi / escapeTeeth
export const lockingRadius = 2.94
export const lockLine = pi / 2 - 3.5 * toothStep
const unlock = 0.17
const impulse = 0.9
const recoil = 0.006
const drop = 0.036

function advance(travel: number) {
  if (travel < unlock) return (-recoil * travel) / unlock
  if (travel < impulse)
    return -recoil + ((toothStep - drop + recoil) * (travel - unlock)) / (impulse - unlock)
  return toothStep - (drop * (1 - travel)) / (1 - impulse)
}

export function leverEscapement(staffSpacing: number, escapeSpacing: number) {
  const lift = Math.asin((staffSpacing * Math.sin(bank)) / rollerRadius) - bank
  function at(beats: number, amplitude = balanceAmplitude) {
    const arc = Math.asin(lift / amplitude) / pi
    const beat = Math.floor(beats)
    const section = beats - beat
    const side = beat % 2 === 0 ? 1 : -1
    const balance = side * Math.sin(pi * (section + arc)) * amplitude
    const inFork = section >= 1 - 2 * arc
    const lever = inFork
      ? -Math.atan2(rollerRadius * Math.sin(balance), staffSpacing - rollerRadius * Math.cos(balance))
      : -side * bank
    const travel = inFork ? Math.min(1, Math.max(0, (1 + (lever * side) / bank) * 0.5)) : 0
    const phase = !inFork ? 'lock' : travel < unlock ? 'unlock' : travel < impulse ? 'impulse' : 'drop'
    return { balance, lever, phase, side, advance: advance(travel) }
  }
  function stone(side: 1 | -1) {
    const face: [number, number][] = []
    for (let i = 0; i <= 32; i++) {
      const travel = i <= 8 ? (unlock * i) / 8 : unlock + ((impulse - unlock) * (i - 8)) / 24
      const a = pi / 2 - side * 3.5 * toothStep - advance(travel)
      const phi = side * bank * (2 * travel - 1)
      const x = lockingRadius * Math.cos(a)
      const y = lockingRadius * Math.sin(a) - escapeSpacing
      face.push([
        x * Math.cos(phi) + y * Math.sin(phi) + 0.00025,
        y * Math.cos(phi) - x * Math.sin(phi) + 0.00025,
      ])
    }
    if (side === 1) face.push([2.617, -1.727], [2.506, -0.815])
    else face.push([-1.652, -0.776], [-2.273, -0.762])
    return face
  }
  return { at, stone, lift }
}
