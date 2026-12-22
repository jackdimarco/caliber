import { fixture, inspect } from './fit.ts'
import { models, catalog, type Caliber } from './catalog.ts'
import { reference } from '../src/design.ts'
import { writeFile } from 'node:fs/promises'

const format = (v: number) => v.toFixed(4)
function table(rows: string[][]) {
  const header = rows[0]
  if (!header || new Set(header).size !== header.length) throw new Error('Expected distinct register columns')
  return (
    rows
      .map((fields) => fields.map((value) => '"' + value.replaceAll('"', '""') + '"').join(','))
      .join('\n') + '\n'
  )
}
export function register(model: Caliber = 'manual', cache = new Map<string, number>()) {
  const { pose } = fixture(model)
  const { parts } = catalog(model)
  const { records, measured, faults } = inspect(pose(), model, cache)
  if (faults.length) throw new Error(reference[model] + '\n' + faults.join('\n'))
  const inventory = [
    [
      'ID',
      'Component',
      'Material',
      'Function',
      'X min (mm)',
      'Y min (mm)',
      'Z min (mm)',
      'X max (mm)',
      'Y max (mm)',
      'Z max (mm)',
    ],
  ]
  const keys = new Map<string, string>()
  for (const [i, [id, spec]] of [...parts].entries()) {
    const item = records.find((r) => r.id === id)
    if (!item) throw new Error('Missing ' + id)
    const code = reference[model].replace('–', '') + '-' + String(i + 1).padStart(3, '0')
    keys.set(id, code)
    inventory.push([
      code,
      id,
      spec.stock,
      spec.role,
      ...item.bounds.min.toArray().map(format),
      ...item.bounds.max.toArray().map(format),
    ])
  }
  const interfaces = [
    [
      'Part',
      'Component',
      'Mate',
      'Mating component',
      'Connection',
      'Nearest surfaces (mm)',
      'Max gap at reference pose (mm)',
      'Triangle contact',
    ],
  ]
  for (const { a, b, kind, distance, limit, overlap } of measured) {
    const from = keys.get(a),
      to = keys.get(b)
    if (!from || !to) throw new Error('Missing components')
    interfaces.push([from, a, to, b, kind, format(distance), format(limit), overlap ? 'yes' : 'no'])
  }
  return { inventory: table(inventory), interfaces: table(interfaces) }
}

export function paths(model: Caliber) {
  const ref = reference[model].toLowerCase().replace('–', '-')
  return {
    inventoryPath: new URL('../docs/' + ref + '-parts.csv', import.meta.url),
    interfacesPath: new URL('../docs/' + ref + '-connections.csv', import.meta.url),
  }
}
if (import.meta.main) {
  const cache = new Map<string, number>()
  const results = models.map((model) => ({ model, ...register(model, cache) }))
  for (const { model, inventory, interfaces } of results) {
    const { inventoryPath, interfacesPath } = paths(model)
    await writeFile(inventoryPath, inventory)
    await writeFile(interfacesPath, interfaces)
    console.log(
      reference[model],
      catalog(model).parts.size,
      'parts',
      catalog(model).connections.length,
      'connections',
    )
  }
}
