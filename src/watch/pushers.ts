import { component, identify } from './component.ts'
import { Shape, type Group } from 'three'
import { disk, extrude, group, polishedEdge, ring } from './geometry.ts'
import { bore, gilt, satin, silver, tempered } from './transmission.ts'
import { fastener } from './fastener.ts'

export const plungerFit = { x: 13.43, y: 7.21, height: 0.43, radius: 0.156, travel: 0.324 } as const

export function pusherLinkage(base: Group, top: Group, posts: Group, bolts: Group) {
  const upper = component(base, 'start slide')
  const button = component(upper, 'start button', plungerFit.x - 0.242, plungerFit.y)
  disk(button, silver, 0.242, 0.212, 0.543, 0.029, 40)
  const arm = new Shape()
  arm.moveTo(13.23, 6.986)
  arm.bezierCurveTo(8.56, 6.925, 6.18, 5.626, 3.54, 5.495)
  arm.bezierCurveTo(-2.584, 5.197, -5.748, 6.329, -9.207, 6.755)
  arm.quadraticCurveTo(-10.023, 7.12, -9.38, 7.559)
  arm.bezierCurveTo(-4.768, 7.104, -2.399, 6.22, 3.471, 6.406)
  arm.bezierCurveTo(7.185, 6.46, 8.237, 7.534, 13.186, 7.447)
  arm.closePath()
  bore(arm, [-9.389, 7.166], 0.267)
  for (const [x, y] of [
    [4.752, 6.039],
    [-4.695, 6.511],
  ] as const) {
    const slot = new Shape()
    slot.absarc(x - 0.049, y, 0.176, Math.PI / 2, Math.PI * 1.5, false)
    slot.absarc(x + 0.381, y, 0.176, -Math.PI / 2, Math.PI / 2, false)
    slot.closePath()
    arm.holes.push(slot)
    const id = x > 0 ? 'east guide' : 'west guide'
    const guide = component(posts, id, x, y)
    ring(guide, satin, 0.143, 0.093, -0.062, 0.929, 0.009, 40)
    ring(guide, silver, 0.273, 0.123, 0.024, 0.578, 0.018, 48)
    const cap = component(top, id + ' cap', x, y)
    ring(cap, gilt, 0.377, 0.118, 0.858, 0.079, 0.018, 48)
    identify(fastener(cap, group(bolts, x, y), 0, 0, 0.94, 0.334, true, 1.637), id + ' screw')
  }
  polishedEdge(extrude(upper, [satin, silver], arm, 0.662, 0.136, 0.027, 36, 3))
  const lever = component(base, 'operating lever', -12.613, 0.525)
  const crank = new Shape()
  crank.moveTo(3.37, 6.226)
  crank.bezierCurveTo(0.762, 4.651, 1.181, 0.646, 0.978, -0.184)
  crank.bezierCurveTo(0.494, -3.283, 3.423, -5.226, 5.917, -6.21)
  crank.quadraticCurveTo(6.855, -6.618, 6.134, -6.946)
  crank.bezierCurveTo(1.591, -5.483, -0.633, -3.71, -0.687, -0.192)
  crank.bezierCurveTo(-0.632, 3.393, 0.851, 5.625, 2.96, 6.886)
  crank.quadraticCurveTo(3.691, 6.945, 3.37, 6.226)
  crank.closePath()
  bore(crank, [0, 0], 0.328)
  polishedEdge(extrude(lever, [satin, silver], crank, 0.938, 0.178, 0.035, 36, 3))
  ring(lever, gilt, 0.542, 0.267, 1.145, 0.06, 0.015, 48)
  const fulcrum = component(posts, 'operating post', -12.613, 0.525)
  ring(fulcrum, silver, 0.248, 0.191, -0.036, 1.231, 0.011, 48)
  ring(fulcrum, gilt, 0.449, 0.221, 0.012, 0.861, 0.017, 48)
  identify(fastener(lever, group(bolts, -12.613, 0.525), 0, 0, 1.231, 0.661, true, 1.048), 'operating screw')
  identify(disk(lever, gilt, 0.136, 0.624, 0.608, 0.021, 32), 'slide pin').position.set(3.224, 6.571, 0)
  identify(disk(lever, gilt, 0.133, 1.103, 0.546, 0.02, 36), 'gate pin').position.set(5.699, -6.834, 0)
  const spring = new Shape()
  spring.moveTo(-9.867, 8.404)
  spring.bezierCurveTo(-7.518, 10.903, -1.17, 9.534, 1.253, 10.387)
  spring.lineTo(1.407, 10.093)
  spring.bezierCurveTo(-2.89, 9.127, -8.621, 10.588, -9.594, 7.067)
  spring.quadraticCurveTo(-10.272, 7.464, -9.867, 8.404)
  const leaf = component(base, 'pusher spring')
  extrude(leaf, tempered, spring, 1.189, 0.092, 0.016, 32)
  ring(component(posts, 'spring anchor'), satin, 0.314, 0.153, -0.03, 1.202, 0.016, 48).position.set(
    1.234,
    10.227,
    0,
  )
  identify(fastener(component(base, 'pusher spring'), bolts, 1.234, 10.227, 1.296, 0.527), 'spring screw')
  const release = component(top, 'reset lever', 11.81, -4.837)
  const bar = new Shape()
  bar.moveTo(-3.34, 1.644)
  bar.bezierCurveTo(-1.106, 2.081, 1.064, 0.121, 1.612, -2.2)
  bar.quadraticCurveTo(1.623, -2.812, 0.919, -2.493)
  bar.bezierCurveTo(0.243, -0.522, -0.257, 0.509, -3.308, 0.472)
  bar.quadraticCurveTo(-3.721, 1.44, -3.34, 1.644)
  bar.closePath()
  bore(bar, [0, 0], 0.247)
  polishedEdge(extrude(release, [satin, silver], bar, 1.756, 0.031, 0.014, 32, 3))
  ring(release, gilt, 0.452, 0.216, 1.798, 0.027, 0.009, 48)
  const arbor = component(top, 'reset pivot', 11.81, -4.837)
  ring(arbor, gilt, 0.201, 0.146, 1.601, 0.207, 0.013, 44)
  identify(fastener(arbor, group(bolts, 11.81, -4.837), 0, 0, 1.838, 0.507, true, 0.232), 'reset screw')
  identify(disk(release, silver, 0.25, 0.212, 1.562, 0.027, 40), 'reset button').position.set(
    plungerFit.x - 11.81 - 0.25,
    4.837 - plungerFit.y,
    0,
  )
  identify(disk(release, gilt, 0.12, 1.686, 0.139, 0.016, 36), 'hammer pin').position.set(-3.18, 0.639, 0)
  return (stroke: number, hammer: number) => {
    upper.position.x = -stroke * plungerFit.travel
    lever.rotation.z = Math.asin((stroke * plungerFit.travel) / 6.571)
    leaf.scale.x = 1 + (stroke * plungerFit.travel) / 8.15
    leaf.position.x = 1.234 * (1 - leaf.scale.x)
    release.rotation.z = -Math.asin((hammer * plungerFit.travel) / 2.373)
    return lever.rotation.z
  }
}
