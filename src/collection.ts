import { options, original, restore, sequence } from './design.ts'
import type { Build, Part, Stage } from './design.ts'

export function buildHash(design: Build) {
  const parts = new URLSearchParams({ watch: '1' })
  if (design.stage !== 'complete') parts.set('stage', design.stage)
  for (const key of Object.keys(options) as Part[]) {
    if (
      design[key] !== original[key] ||
      ((key === 'emblem' || key === 'typeface') && (design.signature || design.logo))
    )
      parts.set(key, design[key])
  }
  if (design.bezelMinute) parts.set('minute', String(design.bezelMinute))
  if (design.logo) parts.set('logo', design.logo)
  if (design.signature) parts.set('signature', design.signature)
  return '#' + parts.toString()
}
export function fromHash(hash: string) {
  const parts = new URLSearchParams(hash.slice(1))
  if (parts.get('watch') !== '1') return
  const signature = parts.get('signature') ?? ''
  if (signature.length > 18) return
  const logo = parts.get('logo') ?? ''
  if (logo !== '' && !/^[a-f0-9]{1024}$/.test(logo)) return
  const minute = parts.get('minute') ?? '0'
  if (!/^(?:[0-9]|[1-5][0-9])$/.test(minute)) return
  const stage = parts.get('stage') ?? 'complete'
  if (!sequence.includes(stage as Stage)) return
  const design = { ...original, stage, signature, logo, bezelMinute: Number(minute) }
  for (const key of Object.keys(options) as Part[]) {
    const value = parts.get(key)
    if (key === 'emblem' && (value === null || value === 'unsigned')) {
      design.emblem = signature || logo ? 'bare' : 'house'
      if (design.emblem === 'bare' && !parts.has('typeface')) design.typeface = 'modern'
      continue
    }
    // Orange stitching is no longer offered, so older links that used it keep the default.
    if (value === null || (key === 'seam' && value === 'rust')) continue
    if (!Object.hasOwn(options[key], value)) return
    Object.assign(design, { [key]: value })
  }
  return restore(JSON.stringify(design))
}
