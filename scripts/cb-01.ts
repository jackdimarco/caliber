export type Joint =
  'seat' | 'thread' | 'journal' | 'drive' | 'mesh' | 'flexure' | 'stop' | 'impulse' | 'slide'
export type Stock =
  'steel' | 'spring steel' | 'brass' | 'ruby' | 'bronze' | 'balance alloy' | 'tungsten alloy' | 'gold'
export const parts = new Map<string, { stock: Stock; role: string }>()
export const connections: { a: string; b: string; kind: Joint; limit: number }[] = []
function join(a: string, b: string, kind: Joint = 'seat', limit = 0.035) {
  connections.push({ a, b, kind, limit })
}
function add(name: string, stock: Stock, role: string, mate: string, kind: Joint = 'seat', limit = 0.035) {
  if (parts.has(name)) throw new Error('Repeated part ' + name)
  parts.set(name, { stock, role })
  join(name, mate, kind, limit)
}
function screw(name: string, clamp: string, anchor: string) {
  add(name, 'steel', 'Clamp ' + clamp, anchor, 'thread')
  join(name, clamp, 'seat')
}
parts.set('mainplate', { stock: 'brass', role: 'Locate the train and support the dial side' })
add('dial seat', 'brass', 'Set the dial height', 'mainplate', 'seat', 0.036)
for (let i = 1; i <= 4; i++) screw('seat screw ' + String(i), 'dial seat', 'mainplate')
const platforms = [
  ['barrel bridge', 'barrel and center', 3],
  ['train bridge', 'third and fourth wheels', 2],
  ['escape bridge', 'escape wheel', 1],
  ['fork bridge', 'lever', 1],
  ['balance cock', 'balance staff', 1],
] as const
let pillar = 0
for (const [name, use, count] of platforms) {
  parts.set(name, { stock: 'brass', role: 'Carry the upper support for the ' + use })
  for (let i = 1; i <= count; i++) {
    const support = 'pillar ' + String(++pillar)
    add(support, 'steel', 'Set the height of the ' + name, 'mainplate')
    join(name, support)
    screw(name + ' screw ' + String(i), name, support)
  }
}
const stations = [
  ['barrel', 'barrel arbor', 'barrel bridge'],
  ['center', 'center arbor', 'barrel bridge'],
  ['third', 'third arbor', 'train bridge'],
  ['fourth', 'fourth arbor', 'train bridge'],
  ['escape', 'escape arbor', 'escape bridge'],
  ['lever', 'fork staff', 'fork bridge'],
  ['balance', 'balance staff', 'balance cock'],
] as const
for (const [name, axis, support] of stations) {
  for (const end of ['lower', 'upper']) {
    if (name === 'barrel' && end === 'upper') {
      add('barrel bush', 'bronze', 'Support the keyed end of the barrel arbor', support)
      join(axis, 'barrel bush', 'journal')
      continue
    }
    const id = name + ' ' + end
    add(id + ' setting', 'brass', 'Locate the ' + id + ' jewel', end === 'upper' ? support : 'mainplate')
    add(id + ' jewel', 'ruby', 'Guide the ' + axis, id + ' setting')
    join(axis, id + ' jewel', 'journal')
  }
}
add('barrel arbor', 'steel', 'Wind the spring at the inner hook', 'ratchet', 'drive')
add('barrel drum', 'brass', 'Transmit spring torque through the 80 tooth rim', 'barrel arbor', 'journal')
add('drum hook', 'steel', 'Anchor the outer end of the spring', 'barrel drum')
add('mainspring', 'spring steel', 'Store winding work', 'barrel arbor', 'flexure')
join('mainspring', 'drum hook', 'flexure')
add('barrel lid', 'brass', 'Retain the spring between the walls', 'barrel drum')
join('barrel lid', 'barrel arbor', 'journal', 0.045)
const train = [
  ['center', 'barrel drum', 'Drive the minute indication'],
  ['third', 'center wheel', 'Multiply the center speed'],
  ['fourth', 'third wheel', 'Carry running seconds at six'],
  ['escape', 'fourth wheel', 'Release one half tooth at each impulse'],
] as const
for (const [id, source, job] of train) {
  parts.set(id + ' arbor', { stock: 'steel', role: 'Locate the ' + id + ' wheel between its pivots' })
  add(id + ' pinion', 'steel', 'Receive rotation from the ' + source, id + ' arbor')
  add(id + ' wheel', id === 'escape' ? 'steel' : 'brass', job, id + ' arbor')
  join(id + ' pinion', source, 'mesh', 0.004)
}
parts.set('fork staff', { stock: 'steel', role: 'Pivot the fork between banks' })
add('pallet fork', 'steel', 'Convey impulse to the roller', 'fork staff')
for (const side of ['entry', 'exit']) {
  add(side + ' pallet', 'ruby', 'Lock and release the escape wheel on ' + side, 'pallet fork')
  join(side + ' pallet', 'escape wheel', 'impulse', 0.41)
}
for (const side of ['left', 'right']) {
  add(side + ' bank', 'steel', 'Limit the fork swing on the ' + side, 'mainplate')
  join(side + ' bank', 'pallet fork', 'stop', 0.36)
}
add('guard dart', 'steel', 'Limit unlocked travel outside the roller notch', 'pallet fork')
parts.set('balance staff', { stock: 'steel', role: 'Concentrically locate oscillator and double roller' })
add('balance rim', 'balance alloy', 'Provide oscillator inertia', 'balance staff')
for (let i = 1; i <= 16; i++)
  add('poise ' + String(i), 'brass', 'Trim the distribution of rim mass', 'balance rim', 'thread')
add('impulse table', 'steel', 'Carry the roller pin at its lift radius', 'balance staff')
add('impulse jewel', 'ruby', 'Receive impulse between the fork horns', 'impulse table')
join('impulse jewel', 'pallet fork', 'impulse', 2.2)
add('safety table', 'steel', 'Let the dart pass during lift', 'balance staff')
join('safety table', 'impulse table')
join('guard dart', 'safety table', 'stop', 0.36)
add('collet', 'brass', 'Anchor the inner turn', 'balance staff')
add('hairspring', 'spring steel', 'Return the oscillator to center', 'collet', 'flexure')
add('spring stud', 'steel', 'Fix the terminal of the outer coil', 'balance cock')
join('spring stud', 'hairspring', 'flexure')
add('stud clamp', 'steel', 'Secure the outer stud', 'spring stud')
join('stud clamp', 'balance cock')
add('regulator seat', 'brass', 'Locate the adjustable index', 'balance cock')
join('regulator seat', 'balance upper setting')
add('regulator', 'steel', 'Carry the index and curb pair', 'regulator seat', 'journal')
for (const side of ['inner', 'outer']) {
  add('curb ' + side, 'steel', 'Bound outer coil motion on the ' + side + ' face', 'regulator')
  join('curb ' + side, 'hairspring', 'stop', 0.187)
}
for (const end of ['upper', 'lower']) {
  const mount = end + ' cap setting'
  add(mount, 'brass', 'Locate the ' + end + ' endstone', 'balance ' + end + ' setting')
  add(end + ' cap', 'ruby', 'Limit axial travel at the ' + end + ' pivot', mount)
  join(end + ' cap', 'balance staff', 'stop', 0.015)
  add(end + ' lyre', 'spring steel', 'Retain the ' + end + ' cap jewel', end + ' cap', 'flexure')
}
join('lower cap setting', 'mainplate')
join('lower lyre', 'lower cap setting', 'flexure')
for (let i = 1; i <= 3; i++) {
  const lug = 'lyre stud ' + String(i)
  add(lug, 'steel', 'Latch the balance cap spring', 'balance upper setting')
  join(lug, 'upper cap setting')
  join(lug, 'upper lyre', 'flexure')
}
add('crown', 'steel', 'Apply winding torque', 'stem', 'thread')
add('stem', 'steel', 'Locate the winding and sliding pinions', 'winding pinion', 'journal')
add('sliding pinion', 'steel', 'Transmit torque on the square stem', 'stem', 'slide')
join('sliding pinion', 'winding pinion', 'drive', 0.012)
add('winding pinion', 'steel', 'Turn longitudinal rotation through the face teeth', 'face wheel', 'mesh')
add('face wheel', 'steel', 'Reduce winding speed at the stem', 'face post', 'journal')
add('transfer wheel', 'brass', 'Connect the face drive to the rear crown wheel', 'face wheel', 'mesh', 0.013)
add('transfer bush', 'bronze', 'Guide the through shaft', 'mainplate')
join('transfer wheel', 'transfer bush', 'journal')
add('crown wheel', 'steel', 'Drive the barrel ratchet', 'transfer wheel', 'drive')
screw('crown wheel screw', 'crown wheel', 'transfer wheel')
add('ratchet', 'steel', 'Turn the square arbor boss', 'crown wheel', 'mesh', 0.014)
screw('ratchet screw', 'ratchet', 'barrel arbor')
add('click', 'steel', 'Prevent reversal of the ratchet', 'click screw', 'journal', 0.1)
join('click screw', 'barrel bridge', 'thread')
parts.set('click screw', { stock: 'steel', role: 'Retain the click pivot' })
join('click', 'ratchet', 'stop', 0.02)
add('click spring', 'spring steel', 'Return the click to the ratchet', 'click', 'flexure', 0.02)
screw('click spring screw', 'click spring', 'barrel bridge')
for (const id of ['minute', 'setting', 'face', 'yoke', 'lever'])
  add(id + ' post', 'steel', 'Locate the ' + id + ' pivot', 'mainplate')
add('setting bridge', 'steel', 'Capture stem and keyless levers', 'setting pillar 1')
for (let i = 1; i <= 3; i++) {
  const id = 'setting pillar ' + String(i)
  add(id, 'steel', 'Support the keyless cover', 'mainplate')
  if (i !== 1) join(id, 'setting bridge')
  screw('setting bridge screw ' + String(i), 'setting bridge', id)
}
add('setting lever', 'steel', 'Retain the engaged stem', 'lever post', 'journal')
add('lever pin', 'steel', 'Follow the groove of the stem', 'setting lever')
join('lever pin', 'stem', 'slide')
add('jumper pin', 'steel', 'Register the lever in its detent', 'setting lever')
add('lever spring', 'spring steel', 'Hold the detent', 'setting pillar 1')
join('lever spring', 'jumper pin', 'flexure')
add('yoke', 'steel', 'Seat the sliding clutch', 'yoke post', 'journal')
join('yoke', 'sliding pinion', 'slide', 0.048)
join('yoke', 'setting lever', 'stop')
add('yoke spring', 'spring steel', 'Keep the wolf teeth engaged', 'setting pillar 3')
join('yoke spring', 'yoke', 'flexure', 0.086)
add('setting wheel', 'steel', 'Relay hand setting to the minute wheel', 'setting post', 'journal')
join('setting wheel', 'minute wheel', 'mesh', 0.012)
add('cannon', 'steel', 'Carry the minute hand by friction', 'center arbor', 'drive')
add('minute wheel', 'brass', 'Reduce the cannon rotation threefold', 'minute post', 'journal')
join('minute wheel', 'cannon', 'mesh', 0.012)
add('minute pinion', 'steel', 'Drive the hour reduction', 'minute wheel')
join('minute pinion', 'minute post', 'journal')
add('hour wheel', 'brass', 'Carry the hour hand on a coaxial tube', 'cannon', 'journal')
join('hour wheel', 'minute pinion', 'mesh', 0.012)
add('dial washer', 'brass', 'Transfer spring load to the hour wheel', 'hour wheel', 'journal')
add('wave spring', 'spring steel', 'Take up play under the dial', 'dial washer', 'flexure')
parts.set('minute bridge', { stock: 'steel', role: 'Keep the minute and setting wheels captive' })
for (const side of ['north', 'south']) {
  add(side + ' stand', 'steel', 'Set the minute bridge height', 'mainplate')
  join('minute bridge', side + ' stand')
  screw(side + ' screw', 'minute bridge', side + ' stand')
}
for (const k of ['minute', 'setting']) {
  add(k + ' cap', 'bronze', 'Limit end travel of the ' + k + ' train', 'minute bridge')
  join(k + ' cap', k + ' post', 'journal')
  join(k + ' cap', k === 'minute' ? 'minute pinion' : 'setting wheel', 'stop', 0.04)
}
for (const end of ['pilot', 'entry']) {
  add(end + ' bush', 'bronze', 'Guide the stem at the ' + end + ' end', 'mainplate', 'seat', 0.006)
  join(end + ' bush', 'stem', 'journal', 0.016)
}
