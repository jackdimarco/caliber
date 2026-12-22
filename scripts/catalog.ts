import { architecture, centerSweep, complication, dimensions } from '../src/sizing.ts'
import { parts as base, connections as original, type Joint, type Stock } from './cb-01.ts'
import { winding, reference, type Design } from '../src/design.ts'

export type Caliber = Design['caliber']
export const models = Object.keys(reference) as Caliber[]
const moduleClearance = [
  'minute bridge',
  'minute cap',
  'setting cap',
  'north stand',
  'north screw',
  'south stand',
  'south screw',
  'dial washer',
  'wave spring',
]

export function catalog(model: Caliber) {
  const parts = new Map(base)
  const mode = winding(model)
  const central = centerSweep(model)
  if (complication(model)) for (const item of moduleClearance) parts.delete(item)
  if (mode !== 'manual') parts.delete('drum hook')
  const connections = original.filter((c) => parts.has(c.a) && parts.has(c.b))
  function join(a: string, b: string, kind: Joint = 'seat', limit = 0.035) {
    connections.push({ a, b, kind, limit })
  }
  function add(name: string, stock: Stock, role: string, mate: string, kind: Joint = 'seat', limit = 0.035) {
    if (parts.has(name)) throw new Error('Duplicate ' + name)
    parts.set(name, { stock, role })
    join(name, mate, kind, limit)
  }
  function screw(name: string, clamp: string, anchor: string) {
    add(name, 'steel', 'Clamp ' + clamp, anchor, 'thread')
    join(name, clamp)
  }
  const spec = { add, join, screw }
  if (mode !== 'manual') {
    add('slipping bridle', 'spring steel', 'Slip at full wind', 'barrel drum', 'flexure')
    join('slipping bridle', 'mainspring', 'flexure')
  }
  if (mode === 'rotor') centralRotor(spec)
  if (mode === 'micro') microRotor(spec)
  if (central) {
    transfer(spec)
    parts.set('fourth wheel', {
      stock: 'brass',
      role: 'Drive the escape pinion and the center seconds transfer',
    })
  }
  if (model === 'world') world(spec)
  if (architecture(model) === 'calendar') calendar(spec)
  if (architecture(model) === 'lunar') lunar(spec)
  if (model === 'chronograph') chronograph(spec)
  const { pitch, depth } = dimensions(model)
  if (pitch === 1) return { parts, connections }
  if (architecture(model) === 'twoHand')
    parts.set('fourth wheel', {
      stock: 'brass',
      role: 'Transmit torque from the third wheel to the escape pinion without a seconds display',
    })
  for (const end of ['north', 'south']) {
    if (model === 'formManual') {
      const name = end + ' brace'
      add(name, 'brass', 'Stiffen the pierced end of the rectangular plate', 'mainplate')
      for (const side of [' east', ' west']) screw(name + side + ' screw', name, 'mainplate')
    }
    add(end + ' locator', 'steel', 'Register the dial seat to the compact plate', 'mainplate')
    add(end + ' socket', 'bronze', 'Permit axial removal without losing alignment', 'dial seat')
    join(end + ' locator', end + ' socket', 'slide', 0.034)
  }
  return { parts, connections: connections.map((c) => ({ ...c, limit: c.limit * Math.max(depth, pitch) })) }
}
type Spec = {
  add: (name: string, stock: Stock, role: string, mate: string, kind?: Joint, limit?: number) => void
  join: (a: string, b: string, kind?: Joint, limit?: number) => void
  screw: (name: string, clamp: string, anchor: string) => void
}
function rolling({ add, join }: Spec, prefix: string, count: number) {
  const cage = prefix + 'cage'
  add(cage, 'brass', 'Keep rolling elements evenly spaced', prefix + 'ball 1', 'journal')
  for (let i = 1; i <= count; i++) {
    const ball = prefix + 'ball ' + String(i)
    add(ball, 'steel', 'Roll between both races', prefix + 'inner race', 'journal', 0.012)
    join(ball, prefix + 'outer race', 'journal', 0.012)
    if (i > 1) join(ball, cage, 'journal')
  }
}
function centralRotor({ add, join, screw }: Spec) {
  add('automatic plate', 'brass', 'Locate the reversing train', 'automatic foot 1')
  add('automatic bridge', 'brass', 'Retain the four upper journals', 'automatic pillar 1')
  for (let n = 1; n <= 3; n++) {
    const pillar = 'automatic pillar ' + String(n)
    const foot = 'automatic foot ' + String(n)
    const anchor = n === 3 ? 'train bridge' : 'barrel bridge'
    add(foot, 'steel', 'Space the plate over the train', anchor)
    if (n > 1) join(foot, 'automatic plate')
    add(pillar, 'steel', 'Support the automatic bridge', 'automatic plate')
    if (n > 1) join(pillar, 'automatic bridge')
    screw('carrier screw ' + String(n), 'automatic bridge', pillar)
    screw('plate screw ' + String(n), 'automatic plate', anchor)
    join('plate screw ' + String(n), foot, 'seat')
  }
  for (const id of ['forward', 'reverse', 'output', 'reduction']) {
    add(id + ' chaton', 'brass', 'Seat the ' + id + ' bearing', 'automatic bridge')
    add(id + ' ruby', 'ruby', 'Limit radial play of the ' + id + ' axle', id + ' chaton')
    add(id + ' axle', 'steel', 'Locate the ' + id + ' gear', id + ' ruby', 'journal')
    if (id !== 'output') join(id + ' axle', 'automatic plate')
  }
  add('rotor stud', 'steel', 'Support the inner race on the plate', 'automatic plate')
  add('rotor cap', 'steel', 'Clamp the inner race to the stud', 'rotor stud')
  screw('rotor screw', 'rotor cap', 'rotor stud')
  add('rotor pinion', 'steel', 'Transmit rotor travel to both inputs', 'rotor stud', 'journal', 0.065)
  add('rotor inner race', 'steel', 'Guide the balls on the stationary stud', 'rotor cap')
  add('rotor outer race', 'steel', 'Transmit rotation to the pinion flange', 'rotor pinion')
  add('rotor arm', 'steel', 'Connect the outer race to the rim', 'rotor outer race')
  add('rotor rim', 'tungsten alloy', 'Shift the center of mass off the rotor axis', 'rotor arm')
  for (let i = 1; i <= 4; i++) screw('rim screw ' + String(i), 'rotor rim', 'rotor arm')
  rolling({ add, join, screw }, 'rotor ', 13)
  for (const id of ['forward', 'reverse']) {
    const input = id + ' input'
    const output = id + ' reverser'
    add(input, 'steel', 'Drive one side of the automatic clutch', 'rotor pinion', 'mesh', 0.014)
    add(output, 'brass', 'Rectify the ' + id + ' stroke', id + ' axle', 'journal')
    join(input, id + ' axle', 'journal')
    for (let n = 1; n <= 2; n++) {
      const tag = id + ' ' + String(n)
      add(tag + ' rivet', 'steel', 'Pivot the pawl under the input wheel', input)
      add(
        tag + ' pawl',
        'steel',
        'Lock one direction against the internal ratchet',
        tag + ' rivet',
        'journal',
      )
      add(tag + ' spring', 'spring steel', 'Return the pawl after overrun', tag + ' pawl', 'flexure')
      join(tag + ' spring', input, 'seat', 0.055)
      join(tag + ' pawl', output, 'stop', 0.16)
    }
  }
  join('forward reverser', 'reverse reverser', 'mesh', 0.015)
  add('reverser pinion', 'steel', 'Send rectified turns to the first reduction', 'forward reverser')
  join('reverser pinion', 'forward axle', 'journal')
  add('reduction wheel', 'brass', 'First reduction from the winding pair', 'reverser pinion', 'mesh', 0.014)
  add('reduction pinion', 'steel', 'Drive the second reduction', 'reduction wheel')
  for (const part of ['reduction wheel', 'reduction pinion']) join(part, 'reduction axle', 'journal')
  add('output wheel', 'brass', 'Drive the winding arbor', 'reduction pinion', 'mesh', 0.014)
  join('output wheel', 'output axle', 'journal')
  join('output wheel', 'ratchet screw', 'drive')
}
function microRotor({ add, join, screw }: Spec) {
  add('offset bridge', 'brass', 'Carry the offset winding assembly', 'offset foot 1')
  for (let i = 1; i <= 2; i++) {
    const n = String(i)
    add('offset foot ' + n, 'steel', 'Support the micro-rotor bridge', 'barrel bridge')
    if (i === 2) join('offset bridge', 'offset foot ' + n)
    screw('offset clamp ' + n, 'offset bridge', 'barrel bridge')
    join('offset clamp ' + n, 'offset foot ' + n)
    add('offset pivot ' + n, 'steel', 'Locate a winding finger on the race', 'offset carrier')
    add('offset pawl ' + n, 'spring steel', 'Deflect on the return stroke', 'offset pivot ' + n, 'flexure')
    join('offset pawl ' + n, 'offset ratchet', 'stop', 0.095)
  }
  for (const end of ['barrel', 'idler']) {
    const post = 'offset ' + end + ' post'
    add(post, 'steel', 'Guide the ' + end + ' wheel', 'offset bridge')
    add('offset ' + end + ' screw', 'steel', 'Retain the ' + end + ' pivot', post, 'thread')
  }
  add('offset mass post', 'steel', 'Locate the stationary race', 'barrel bridge')
  add('offset inner race', 'steel', 'Restrain the balls at the stud', 'offset mass post')
  screw('offset bearing screw', 'offset inner race', 'offset mass post')
  add('offset outer race', 'steel', 'Carry the offset mass', 'offset mass')
  add('offset mass', 'tungsten alloy', 'Gather motion about the offset pivot', 'offset bridge', 'stop', 0.19)
  rolling({ add, join, screw }, 'offset ', 12)
  add('offset carrier', 'steel', 'Carry the winding fingers below the rolling row', 'offset outer race')
  add('offset ratchet', 'steel', 'Transmit motion to the driver sleeve', 'offset driver', 'drive')
  add('offset driver', 'steel', 'Receive the two winding fingers', 'offset mass post', 'journal')
  add('offset wheel', 'brass', 'First reduction through 74 teeth', 'offset driver', 'mesh', 0.014)
  add('offset pinion', 'steel', 'Transmit rotation to the output wheel', 'offset wheel')
  for (const id of ['offset wheel', 'offset pinion']) join(id, 'offset idler post', 'journal')
  add('offset output', 'brass', 'Turn the ratchet hub through 72 teeth', 'offset pinion', 'mesh', 0.015)
  join('offset output', 'offset barrel post', 'journal')
  join('offset output', 'ratchet screw', 'drive')
}
function transfer({ add, join, screw }: Spec) {
  add('seconds input', 'brass', 'Pick up rotation from the fourth arbor', 'fourth arbor', 'drive', 0.009)
  add('seconds idler', 'steel', 'Reverse the input rotation', 'seconds input', 'mesh', 0.012)
  add('seconds wheel', 'brass', 'Restore the direction at the dial center', 'seconds idler', 'mesh', 0.012)
  add('seconds clutch', 'steel', 'Couple the transfer to the seconds shaft', 'seconds wheel', 'drive', 0.098)
  add('sweep shaft', 'steel', 'Carry the central seconds hand', 'seconds clutch')
  join('sweep shaft', 'seconds wheel', 'journal')
  join('sweep shaft', 'center arbor', 'journal')
  add('seconds pillar', 'steel', 'Stand the transfer bridge off the train', 'train bridge', 'seat', 0.055)
  add('seconds bridge', 'steel', 'Locate the upper transfer bearings', 'seconds pillar')
  screw('seconds screw', 'seconds bridge', 'seconds pillar')
  add('seconds bush', 'bronze', 'Support the extended fourth arbor', 'seconds bridge')
  add('idler bush', 'bronze', 'Seat the idler pivot', 'seconds bridge')
  add('idler pivot', 'steel', 'Locate the idler under the bridge', 'idler bush')
  join('idler pivot', 'seconds idler', 'journal')
  join('seconds bush', 'fourth arbor', 'journal')
}
function world({ add, join, screw }: Spec) {
  add('day input', 'steel', 'Take a 12-hour rotation from the hour pipe', 'hour wheel', 'drive', 0.012)
  add('day reduction', 'brass', 'Halve speed at the 40-tooth wheel', 'day input', 'mesh', 0.012)
  add('day pinion', 'steel', 'Relay the 24-hour rotation', 'day reduction', 'drive', 0.012)
  add('day wheel', 'brass', 'Carry the 24-hour hand', 'day pinion', 'mesh', 0.012)
  join('day wheel', 'hour wheel', 'journal')
  add('day axle', 'steel', 'Support the paired intermediate wheels', 'mainplate')
  for (const id of ['day reduction', 'day pinion']) join(id, 'day axle', 'journal', 0.017)
  add('day cap', 'bronze', 'Retain the intermediate stack', 'day axle')
  join('day cap', 'day pinion', 'stop', 0.018)
  screw('day screw', 'day cap', 'day axle')
}
function jumper({ add, join, screw }: Spec, disc: string) {
  add('jumper post', 'steel', 'Anchor the indexing spring', 'mainplate')
  add('index spring', 'spring steel', 'Return the indexing roller to the tooth gap', 'jumper post')
  add('index roller', 'ruby', 'Locate the display between advances', 'index spring', 'flexure')
  join('index roller', disc, 'stop', 0.032)
  screw('jumper screw', 'index spring', 'jumper post')
}
function calendar({ add, join, screw }: Spec) {
  add('calendar guide', 'steel', 'Locate the date ring at its outer rim', 'mainplate')
  add('date ring', 'brass', 'Present one of 31 dates', 'calendar guide', 'journal', 0.041)
  add('calendar input', 'steel', 'Drive the calendar from the hour pipe', 'hour wheel', 'drive', 0.012)
  add('calendar pivot', 'steel', 'Carry the daily wheel and rocking lever', 'mainplate')
  add('date wheel', 'brass', 'Reduce the hour rotation to one turn per day', 'calendar input', 'mesh', 0.015)
  join('date wheel', 'calendar pivot', 'journal')
  add('date cam', 'steel', 'Preload the date spring during the day', 'date wheel')
  add('date lever', 'steel', 'Release the date finger at midnight', 'calendar pivot', 'journal')
  join('date lever', 'date wheel', 'stop', 0.019)
  add('date spring', 'spring steel', 'Maintain pressure on the heart of the cam', 'date lever', 'flexure')
  add('cam follower', 'ruby', 'Track the date cam profile', 'date spring', 'flexure')
  join('cam follower', 'date cam', 'stop', 0.04)
  add('date finger', 'steel', 'Advance the ring one tooth before withdrawal', 'date lever', 'slide', 0.011)
  join('date finger', 'date ring', 'impulse', 0.71)
  add('calendar cap', 'bronze', 'Retain the date lever', 'calendar pivot')
  join('calendar cap', 'date lever', 'stop')
  screw('calendar screw', 'calendar cap', 'calendar pivot')
  jumper({ add, join, screw }, 'date ring')
}
function lunar({ add, join, screw }: Spec) {
  add('lunar input', 'steel', 'Couple the moon drive to the hour wheel', 'hour wheel', 'drive', 0.012)
  add('lunar driver', 'brass', 'Reduce two hour turns into a daily stroke', 'lunar input', 'mesh', 0.014)
  add('lunar pivot', 'steel', 'Locate the daily wheel and lever', 'mainplate')
  join('lunar pivot', 'lunar driver', 'journal')
  add('moon lever', 'brass', 'Follow the daily drive', 'lunar pivot', 'journal')
  join('moon lever', 'lunar driver', 'drive')
  add('lunar finger', 'steel', 'Index the 59-tooth wheel', 'moon lever', 'flexure')
  add('lunar cap', 'bronze', 'Limit the lever end travel', 'lunar pivot')
  join('lunar cap', 'moon lever', 'stop')
  join('lunar cap', 'lunar screw')
  add('lunar screw', 'steel', 'Retain the oscillating lever', 'lunar pivot', 'thread')
  add('lunar axle', 'steel', 'Carry the display over the fourth jewel', 'mainplate')
  add('moon wheel', 'brass', 'Advance one step per lunar indexing stroke', 'lunar axle', 'journal')
  join('moon wheel', 'lunar finger', 'impulse', 0.36)
  add('moon disc', 'brass', 'Carry the two moon reliefs', 'moon wheel')
  add('moon cap', 'brass', 'Hold the display on the axle', 'moon disc', 'stop')
  screw('moon screw', 'moon cap', 'lunar axle')
  for (const s of ['north', 'south'])
    add(s + ' moon', 'gold', 'Show one lunation through the dial aperture', 'moon disc')
  jumper({ add, join, screw }, 'moon wheel')
}
function chronograph({ add, join, screw }: Spec) {
  for (const side of ['east', 'west']) {
    const id = side + ' guide'
    add(id, 'steel', 'Align the start slide', 'mainplate')
    add(id + ' cap', 'bronze', 'Keep the slide on its guide', id)
    screw(id + ' screw', id + ' cap', 'mainplate')
    join(id + ' screw', id, 'thread')
    join(id, 'start slide', 'slide', 0.055)
    join(id + ' cap', 'start slide', 'stop', 0.055)
  }
  add('start slide', 'steel', 'Transfer pusher travel', 'slide pin', 'slide', 0.137)
  add('start button', 'steel', 'Receive the upper pusher', 'start slide')
  add('slide pin', 'brass', 'Convert the slide stroke into lever motion', 'operating lever')
  add('gate pin', 'brass', 'Push the selector finger', 'operating lever')
  add('operating post', 'steel', 'Locate the start lever', 'mainplate')
  add('operating lever', 'steel', 'Index the selector on each press', 'operating post', 'journal', 0.06)
  screw('operating screw', 'operating post', 'mainplate')
  join('operating screw', 'operating lever', 'stop', 0.047)
  add('spring anchor', 'steel', 'Locate the pusher spring', 'mainplate')
  add('pusher spring', 'spring steel', 'Return the operating lever', 'spring anchor')
  join('pusher spring', 'slide pin', 'stop', 0.084)
  screw('spring screw', 'pusher spring', 'spring anchor')
  add('reset pivot', 'steel', 'Locate the lower pusher lever', 'setting bridge')
  add('reset lever', 'steel', 'Translate the lower pusher stroke', 'reset pivot', 'journal', 0.049)
  add('reset button', 'steel', 'Receive the lower pusher', 'reset lever')
  add('hammer pin', 'brass', 'Push the return hammer', 'reset lever')
  screw('reset screw', 'reset pivot', 'setting bridge')
  join('reset screw', 'reset lever', 'stop', 0.05)
  add('elapsed clutch', 'steel', 'Take running seconds from the fourth arbor', 'fourth arbor', 'drive', 0.009)
  add('elapsed pickup', 'steel', 'Engage the register train on start', 'elapsed clutch', 'drive', 0.102)
  join('elapsed pickup', 'fourth arbor', 'journal')
  add(
    'elapsed idler',
    'brass',
    'Transfer the pickup rotation to the central wheel',
    'elapsed pickup',
    'mesh',
    0.014,
  )
  add('elapsed post', 'steel', 'Locate the elapsed idler', 'mainplate')
  join('elapsed post', 'elapsed idler', 'journal')
  add('elapsed cap', 'bronze', 'Retain the elapsed idler', 'elapsed post')
  join('elapsed cap', 'elapsed idler', 'stop')
  screw('elapsed screw', 'elapsed cap', 'elapsed post')
  join('elapsed idler', 'chrono input', 'mesh', 0.014)
  add('chrono input', 'steel', 'Drive the elapsed seconds reduction', 'hour wheel', 'journal')
  add('counter reduction', 'brass', 'First 4 to 1 reduction', 'chrono input', 'mesh', 0.014)
  add('counter post', 'steel', 'Support the counter compound wheel', 'mainplate')
  join('counter post', 'counter reduction', 'journal')
  add('counter pinion', 'steel', 'Drive the 30-minute register', 'counter reduction')
  join('counter pinion', 'counter post', 'journal', 0.045)
  add('minute counter', 'brass', 'Produce one turn in 30 minutes', 'counter pinion', 'mesh', 0.016)
  add('minute register shaft', 'steel', 'Carry the elapsed minutes hand', 'minute counter', 'drive')
  add('minute register bush', 'bronze', 'Support the minute register', 'mainplate')
  join('minute register shaft', 'minute register bush', 'journal')
  add('register bridge', 'steel', 'Support the hour register and idler', 'minute post')
  join('register bridge', 'setting post')
  add('hour counter post', 'steel', 'Support the 28-tooth relay', 'register bridge')
  add('hour register bush', 'bronze', 'Support the hour counter shaft', 'register bridge')
  add('hour register shaft', 'steel', 'Carry the elapsed hours hand', 'hour register bush', 'journal')
  add('hour counter input', 'steel', 'Take the 12-hour rate from the hour tube', 'hour wheel', 'drive', 0.078)
  add(
    'hour counter idler',
    'brass',
    'Reverse rotation between 24-tooth wheels',
    'hour counter input',
    'mesh',
    0.015,
  )
  join('hour counter idler', 'hour counter post', 'journal')
  add('hour counter', 'steel', 'Deliver the rate to the hour clutch', 'hour counter idler', 'mesh', 0.015)
  join('hour counter', 'hour register shaft', 'journal', 0.058)
  add('hour clutch', 'brass', 'Engage the hour counter', 'hour register shaft')
  join('hour clutch', 'hour counter', 'drive', 0.08)
  add('column post', 'steel', 'Center the selector wheel', 'mainplate')
  add('column wheel', 'steel', 'Alternate between stopped and running', 'column post', 'journal')
  add('column cap', 'steel', 'Seat the column screw', 'column post')
  screw('column screw', 'column cap', 'mainplate')
  join('column screw', 'column post', 'thread')
  add('brake pivot', 'steel', 'Locate the brake', 'mainplate')
  add('brake', 'steel', 'Hold elapsed seconds during a stop', 'brake pivot', 'journal', 0.05)
  join('brake', 'seconds heart', 'stop', 0.018)
  join('brake', 'column wheel', 'stop', 0.09)
  add('brake screw', 'steel', 'Retain the brake', 'brake pivot', 'thread')
  join('brake screw', 'brake', 'stop', 0.05)
  add('selector bridge', 'steel', 'Support the selector over the operating lever', 'mainplate')
  add('selector post', 'steel', 'Locate the selector', 'selector bridge')
  add('selector', 'spring steel', 'Step the column wheel on a press', 'selector post', 'journal')
  join('selector', 'gate pin', 'stop', 0.136)
  join('selector', 'column wheel', 'stop', 0.14)
  screw('selector screw', 'selector bridge', 'selector post')
  join('selector screw', 'selector', 'stop', 0.055)
  add('reset hammer', 'steel', 'Return all three hearts together', 'hammer pin', 'stop', 0.06)
  add('hammer guide', 'steel', 'Keep the hammer stroke parallel to the dial', 'mainplate')
  join('hammer guide', 'reset hammer', 'slide', 0.05)
  add('hammer cap', 'bronze', 'Retain the hammer on its guide', 'hammer guide')
  join('hammer cap', 'reset hammer', 'stop')
  for (const [id, axis] of [
    ['seconds', 'chrono input'],
    ['minutes', 'minute register shaft'],
    ['hours', 'hour register shaft'],
  ] as const) {
    add(id + ' heart', 'steel', 'Return elapsed ' + id + ' to zero', axis, 'drive', 0.029)
    add(id + ' pad', 'steel', 'Press the ' + id + ' heart during reset', 'reset hammer')
    join(id + ' pad', id + ' heart', 'stop', 0.46)
  }
}
