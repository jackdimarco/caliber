import {
  architecture,
  caseLabel,
  complication,
  dimensions,
  fits,
  fitGroup,
  widthRange,
  type Fit,
} from './sizing.ts'
import { extension } from './watch/case.ts'
import {
  movementSelection,
  minuteShape,
  buckleStyle,
  hasRegister,
  hasInsert,
  winding,
  isBracelet,
  hasStitching,
  outline,
  reachable,
  choose,
  compatible,
  fitted,
  options,
  original,
  reference,
  sequence,
  storageKey,
  legacyKey,
} from './design.ts'
import { buildHash, fromHash } from './collection.ts'
import type { Build, Design, Part, Stage, Step } from './design.ts'
import { insertSample } from './inserts.ts'
import positions from './samples.json'
import type { studio } from './studio.ts'

const titles = { caliber: 'Movement', metal: 'Case', dial: 'Dial', hands: 'Hands', strap: 'Strap' }
const groups = {
  caliber: ['caliber', 'bridge', 'machining', 'screw', 'rotor'],
  metal: ['metal', 'shape', 'size', 'bezel', 'insert', 'crown', 'gem', 'glass'],
  dial: ['dial', 'indices', 'track', 'dateAt'],
  hands: ['hands', 'minutes', 'handMetal', 'register', 'pointer', 'accentHand'],
  strap: ['band', 'strap', 'hide', 'seam', 'buckle', 'accent'],
} as const satisfies Record<Step, readonly Part[]>
const captions: Record<Part, string> = {
  caliber: 'Caliber',
  size: 'Diameter',
  typeface: 'Lettering',
  emblem: 'Emblem',
  insert: 'Bezel insert',
  minutes: 'Minute hand',
  machining: 'Decoration',
  screw: 'Screws',
  rotor: 'Rotor rim',
  glass: 'Crystal',
  crown: 'Crown',
  gem: 'Gemstones',
  dateAt: 'Date window',
  track: 'Minute track',
  pointer: 'Seconds hand',
  accentHand: 'Seconds color',
  seam: 'Stitching',
  bridge: 'Bridge finish',
  shape: 'Profile',
  metal: 'Metal',
  bezel: 'Bezel',
  dial: 'Finish',
  indices: 'Hour markers',
  hands: 'Hour hand',
  handMetal: 'Hands & markers',
  band: 'Style',
  buckle: 'Buckle',
  strap: 'Leather color',
  register: 'Small seconds',
  hide: 'Leather finish',
  accent: 'Center links',
}
const short: Record<Part, string> = {
  ...captions,
  size: 'Size',
  minutes: 'Minute',
  hands: 'Hour',
  insert: 'Insert',
  machining: 'Finish',
  bridge: 'Bridges',
  rotor: 'Rotor',
  strap: 'Color',
  hide: 'Grain',
  gem: 'Gems',
  indices: 'Markers',
  dateAt: 'Date',
  track: 'Track',
  handMetal: 'Metal',
  pointer: 'Seconds',
  accentHand: 'Accent',
  register: 'Subdial',
  seam: 'Stitch',
  accent: 'Links',
}

const kinds: Record<Part, string> = {
  caliber: 'cards',
  size: 'segments',
  typeface: 'segments',
  emblem: 'segments',
  insert: 'samples',
  minutes: 'cards',
  machining: 'segments',
  screw: 'samples',
  rotor: 'samples',
  glass: 'segments',
  crown: 'segments',
  gem: 'segments',
  dateAt: 'segments',
  track: 'segments',
  pointer: 'segments',
  accentHand: 'samples',
  seam: 'segments',
  shape: 'cards',
  hands: 'cards',
  bridge: 'samples',
  metal: 'samples',
  dial: 'samples',
  handMetal: 'samples',
  strap: 'samples',
  hide: 'segments',
  register: 'segments',
  accent: 'samples',
  indices: 'segments',
  bezel: 'segments',
  band: 'cards',
  buckle: 'segments',
}

function persist(design: Build) {
  const linked = fromHash(location.hash)
  let saved: boolean
  try {
    saved = !linked || (localStorage.getItem(storageKey) ?? localStorage.getItem(legacyKey)) === null
    if (saved) localStorage.setItem(storageKey, JSON.stringify(design))
  } catch {
    saved = false
  }
  if (saved && !linked && !location.hash.startsWith('#watch=')) return
  const hash = saved ? '' : buildHash(design)
  if (hash === location.hash) return
  try {
    history.replaceState(null, '', location.pathname + location.search + hash)
  } catch {
    return
  }
}

export function builder(
  design: Build,
  watch: ReturnType<typeof studio>,
  el: (selector: string) => HTMLElement,
) {
  const selections: Design = design
  let partInView: Part | undefined = design.stage === 'complete' ? undefined : groups[design.stage][0]
  function available(part: Part) {
    if (part === 'register') return hasRegister(design.caliber)
    if (part === 'gem')
      return (
        design.bezel === 'pave' ||
        design.bezel === 'channel' ||
        design.crown === 'cabochon' ||
        design.indices === 'brilliant' ||
        design.indices === 'baguette'
      )
    if (part === 'insert') return hasInsert(design.bezel)
    if (part === 'pointer' || part === 'accentHand') return architecture(design.caliber) !== 'twoHand'
    if (part === 'dateAt') return architecture(design.caliber) === 'calendar'
    if (part === 'rotor') return winding(design.caliber) !== 'manual'
    if (part === 'strap' || part === 'buckle') return !isBracelet(design.band)
    if (part === 'hide') return design.band === 'leather' || design.band === 'wrap'
    if (part === 'seam') return hasStitching(design.band)
    if (part === 'accent') return isBracelet(design.band) && design.band !== 'milanese'
    return true
  }
  el('#choices').style.setProperty(
    '--sheet',
    String(Math.ceil(Math.sqrt(Object.keys(positions).length)) * 100) + '%',
  )
  const samples: Record<Design['dial' | 'hands' | 'band' | 'shape' | 'metal'] | 'ink' | 'blued', string> =
    positions
  for (const finish of [...(Object.keys(options.metal) as Design['metal'][]), 'blued', 'ink'] as const)
    el('#choices').style.setProperty('--chip-' + finish, samples[finish])
  let active = design.stage
  const refresh: (() => void)[] = []
  const fitControls = el('#fits')
  const context = el('#fit-context')
  let movements = movementSelection(design)
  const next = el('#next')
  const back = el('#back')
  const backLabel = el('#back span')
  const nextLabel = el('#next span')
  const progress = el('#progress')
  const steps = sequence.filter((step) => step !== 'complete')
  progress.setAttribute('aria-valuemax', String(steps.length))
  const stageButton = el('#stage')
  const menu = el('#steps')
  const range = el('#explode')
  if (!(range instanceof HTMLInputElement)) throw new Error('Missing separation slider')
  const slider = range
  function spread(value: number) {
    slider.style.setProperty('--spread', String(value) + '%')
    slider.setAttribute('aria-valuetext', value === 0 ? 'Assembled' : String(value) + '% separated')
    slider.value = String(value)
    watch.explode(value / 100)
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let closing = 0
  function cancelClose() {
    cancelAnimationFrame(closing)
    closing = 0
  }
  slider.onpointerdown = cancelClose
  slider.oninput = () => {
    cancelClose()
    spread(slider.valueAsNumber)
  }
  function center() {
    cancelClose()
    spread(0)
    watch.preset(active !== 'caliber')
  }
  function positionMenu() {
    if (!menu.matches(':popover-open')) return
    const box = stageButton.getBoundingClientRect()
    const above = box.top > menu.offsetHeight + 12
    const left = active === 'complete' ? (innerWidth - menu.offsetWidth) / 2 : box.left
    menu.style.left = String(Math.max(10, Math.min(left, innerWidth - menu.offsetWidth - 10))) + 'px'
    menu.style.top =
      String(
        Math.max(
          8,
          above
            ? box.top - menu.offsetHeight - 5
            : Math.min(box.bottom + 5, innerHeight - menu.offsetHeight - 8),
        ),
      ) + 'px'
  }
  menu.ontoggle = positionMenu
  window.addEventListener('resize', positionMenu)
  window.addEventListener('scroll', positionMenu)
  const start = el('#start')
  const zero = el('#zero')
  function timer() {
    const active = watch.running()
    start.textContent = active ? 'Stop' : 'Start'
    zero.toggleAttribute('disabled', active)
  }
  start.onclick = () => {
    watch.toggleTimer()
  }
  zero.onclick = () => {
    watch.resetTimer()
  }
  watch.interact((n) => {
    if (design.bezelMinute === n) return
    design.bezelMinute = n
    watch.turn(n)
    persist(design)
  }, timer)
  const categories = el('#categories')
  const navigation = el('nav')
  function categoryEdges() {
    categories.toggleAttribute('data-before', categories.scrollLeft > 1)
    categories.toggleAttribute(
      'data-after',
      categories.scrollWidth - categories.clientWidth - categories.scrollLeft > 1,
    )
  }
  function showPosition(row: HTMLElement) {
    const width = row.clientWidth
    if (!width) return
    const total = row.scrollWidth
    const left = Math.max(0, Math.min(row.scrollLeft, total - width))
    navigation.style.setProperty(
      '--choice-position',
      total > width + 1
        ? 'translateX(' + String((100 * left) / total) + '%) scaleX(' + String(width / total) + ')'
        : 'scaleX(0)',
    )
  }
  function revealSelection(row: HTMLElement) {
    const current = row.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!current || row.clientWidth === 0) return
    const panel = el('#choices')
    if (panel.contains(row) && panel.scrollHeight > panel.clientHeight) {
      const bounds = panel.getBoundingClientRect(),
        button = current.getBoundingClientRect()
      if (button.top < bounds.top || button.bottom > bounds.bottom)
        panel.scrollTop += button.top - bounds.top - (bounds.height - button.height) / 2
    }
    const left = current.offsetLeft - row.scrollLeft
    const margin = row === categories ? 22 : 4
    if (left < margin || left + current.offsetWidth > row.clientWidth - margin)
      row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2
  }
  function alignRows() {
    if (!partInView) return
    const row = el('#' + partInView + '-options')
    revealSelection(categories)
    revealSelection(row)
    categoryEdges()
    showPosition(row)
  }
  categories.onscroll = categoryEdges
  let panelWidth = 0
  new ResizeObserver(([entry]) => {
    if (!entry || entry.contentRect.width === panelWidth) return
    panelWidth = entry.contentRect.width
    alignRows()
  }).observe(el('#choices'))
  function caseDimensions(size = design.size) {
    return caseLabel(design.caliber, size, extension(design.shape), outline(design.shape) !== 'circle')
  }
  function installed(step: Step) {
    switch (step) {
      case 'caliber':
        return reference[design.caliber] + ' · ' + options.caliber[design.caliber]
      case 'dial':
        return options.dial[design.dial]
      case 'hands': {
        const hour = options.hands[design.hands]
        const minute = options.hands[minuteShape(design)]
        return hour === minute ? hour : hour + ' / ' + minute
      }
      case 'metal':
        return options.shape[design.shape] + ' · ' + caseDimensions()
      case 'strap':
        return isBracelet(design.band)
          ? options.band[design.band]
          : options.strap[design.strap] +
              ' · ' +
              (design.band === 'leather' ? options.hide[design.hide] : options.band[design.band])
    }
  }
  function showNavigation() {
    if (active === 'complete') return
    const index = steps.indexOf(active)
    const previous = steps[index - 1]
    const forward = steps[index + 1]
    const editing = design.stage === 'complete'
    progress.setAttribute('aria-valuenow', String(index + 1))
    back.toggleAttribute('disabled', !previous)
    backLabel.textContent = previous ? titles[previous] : ''
    back.ariaLabel = previous ? 'Back to ' + titles[previous] : null
    back.onclick = () => {
      if (previous) select(previous)
    }
    nextLabel.textContent = editing ? 'Done' : forward ? titles[forward] : 'Finish'
    next.onclick = () => {
      select(editing ? 'complete' : (forward ?? 'complete'))
    }
  }
  function render(change: 'view' | 'material' | 'stage') {
    const focus = change === 'stage'
    document.body.dataset.stage = active
    document.body.dataset.metal = design.metal
    document.body.dataset.hands = design.handMetal
    document.body.dataset.skin = design.strap
    if (active !== 'complete' && (!partInView || !available(partInView))) partInView = groups[active][0]
    el('#stage span').textContent = active === 'complete' ? 'Edit watch' : titles[active]
    if (focus) showNavigation()
    fitControls.hidden = partInView !== 'caliber'
    const group = fits[fitGroup(design.caliber)].label
    const info = active === 'caliber' ? reference[design.caliber] : group
    context.textContent =
      partInView === 'size'
        ? group + ' · ' + reference[design.caliber]
        : info + ' · ' + caseDimensions() + ' case'
    if (focus) spread(0)
    for (const update of refresh) update()
    alignRows()
    watch.showBuckle(partInView === 'buckle' && active === 'strap', design)
    if (change === 'view') return
    watch.apply(design)
    watch.build(design, active, focus)
    watch.turn(design.bezelMinute)
    timer()
    el('#timer').hidden =
      design.caliber !== 'chronograph' || !fitted(design.stage, 'hands') || active === 'caliber'
  }
  function select(step: Stage) {
    if (!reachable(design.stage, step)) return
    menu.hidePopover()
    cancelClose()
    const value = slider.valueAsNumber
    if (value && !reduced.matches) {
      const start = performance.now()
      const duration = 155 + value * 2.25
      function seat(now: number) {
        const t = Math.min(1, Math.max(0, (now - start) / duration))
        spread(Math.round(value * (1 - t * t * (3 - 2 * t))))
        if (t < 1) closing = requestAnimationFrame(seat)
        else {
          closing = 0
          select(step)
        }
      }
      closing = requestAnimationFrame(seat)
      return
    }
    const moveFocus =
      (step === 'complete' && document.activeElement === next) ||
      (step === 'caliber' && document.activeElement === back)
    const finish = step === 'complete' && design.stage !== 'complete'
    active = step
    partInView = step === 'complete' ? undefined : groups[step][0]
    if (sequence.indexOf(step) > sequence.indexOf(design.stage)) {
      design.stage = step
      persist(design)
    }
    render('stage')
    if (moveFocus) stageButton.focus({ preventScroll: true })
    if (finish) watch.reveal()

    if (window.scrollY > 0) window.scrollTo(0, 0)
  }

  function updatePart(part: Part) {
    render('material')
    watch.replace(part)
    if (part === 'caliber') watch.showMovement(complication(design.caliber))
    persist(design)
  }
  for (const fit of Object.keys(fits) as Fit[]) {
    const button = document.createElement('button')
    const range = document.createElement('small')
    button.append(fits[fit].label, range)
    button.dataset.fit = fit
    button.onclick = () => {
      cancelClose()
      if (fitGroup(design.caliber) === fit) return
      movements.switchTo(fit)
      updatePart('caliber')
    }
    fitControls.append(button)
    refresh.push(() => {
      range.textContent = widthRange(dimensions(movements.preview(fit)).sizes)
      button.setAttribute('aria-pressed', String(fitGroup(design.caliber) === fit))
    })
  }

  function controls<T extends Part>(step: Step, part: T, choices: (typeof options)[T]) {
    const category = document.createElement('button')
    category.textContent = short[part]
    category.dataset.category = part
    category.onclick = () => {
      cancelClose()
      partInView = part
      render('view')
      if (active === 'caliber' && part !== 'caliber') watch.showMovement(false)
    }
    categories.append(category)
    const section = document.createElement('div')
    section.dataset.part = part
    const row = document.createElement('div')
    row.id = part + '-options'
    row.setAttribute('role', 'group')
    row.className = kinds[part]
    row.onscroll = () => {
      showPosition(row)
    }
    const caption = document.createElement('div')
    const output = document.createElement('output')
    const label = document.createTextNode(captions[part])
    caption.append(label, output)
    caption.className = 'sr'
    section.append(caption, row)
    el('#choices').append(section)
    refresh.push(() => {
      category.hidden = active !== step || !available(part)
      category.setAttribute('aria-pressed', String(partInView === part))
      section.hidden = category.hidden || partInView !== part
      if (category.hidden) return
      if (part === 'size') label.data = outline(design.shape) === 'circle' ? 'Diameter' : 'Case width'
      if (part === 'strap') label.data = options.band[design.band] + ' color'
      if (part === 'handMetal')
        label.data = [
          'batons',
          'wedges',
          'dots',
          'sticks',
          'summit',
          'summitLume',
          'twinBars',
          'beacon',
          'navigator',
          'applied',
          'diver',
          'classicRoman',
          'pilot',
          'instrument',
          'chisel',
          'pinDot',
          'brilliant',
          'baguette',
        ].includes(design.indices)
          ? 'Hands & markers'
          : 'Hand finish'
      category.title = label.data
      row.setAttribute('aria-label', label.data)
      output.value =
        part === 'size'
          ? caseDimensions()
          : part === 'buckle'
            ? options.buckle[buckleStyle(design)]
            : String(choices[selections[part]])
      if (!section.hidden) el('#name').textContent = output.value
    })
    for (const k of Object.keys(choices)) {
      const key = k as Design[T]
      const button = document.createElement('button')
      const name = String(choices[key])
      button.dataset.key = k
      if (part === 'band' && isBracelet(key as Design['band'])) button.dataset.bracelet = ''
      button.setAttribute('aria-label', name)
      button.title = name
      if (part === 'insert') button.style.setProperty('--texture', insertSample(key as Design['insert']))
      if (part === 'dial' || part === 'hands' || part === 'band' || part === 'shape')
        button.style.setProperty('--sample', samples[key as Design['dial' | 'hands' | 'band' | 'shape']])
      if (part === 'minutes') {
        const showBlade = () => {
          const style = minuteShape({ hands: design.hands, minutes: key as Design['minutes'] })
          button.style.setProperty('--sample', positions[`minute-${style}`])
        }
        if (key === 'pair') refresh.push(showBlade)
        else showBlade()
      }
      if (part === 'caliber') {
        const model = k as Design['caliber']
        const label = document.createElement('span')
        label.textContent = model === 'sweep' ? 'Center sec.' : name
        const code = document.createElement('small')
        code.textContent = reference[model]
        button.append(label, code)
        const widths = widthRange(dimensions(model).sizes)
        button.setAttribute('aria-label', name + ' · ' + reference[model] + ' · ' + widths)
        button.title =
          name +
          ' · ' +
          dimensions(model)
            .sizes.map((s) => options.size[s])
            .join(', ')
        if (fitGroup(model) === 'petite') {
          const range = document.createElement('small')
          range.className = 'caliber-sizes'
          range.textContent = widths
          button.append(range)
        }
      } else if (part === 'hands' || part === 'minutes' || part === 'band' || part === 'shape')
        button.append(document.createElement('span'), name)
      else if (row.className === 'segments' || part === 'metal' || part === 'handMetal')
        button.textContent = name
      button.onclick = () => {
        cancelClose()
        if (design[part] === key) return
        if (part === 'caliber') movements.pick(key as Design['caliber'])
        else choose(design, part, key)
        updatePart(part)
      }
      row.append(button)
      refresh.push(() => {
        if (section.hidden) return
        if (part === 'size') {
          const detail = caseDimensions(key as Design['size'])
          if (button.textContent !== detail) {
            button.textContent = button.title = detail
            button.setAttribute('aria-label', detail)
          }
        }
        button.hidden =
          part === 'caliber'
            ? fitGroup(key as Design['caliber']) !== fitGroup(design.caliber)
            : design[part] !== key && !compatible(design, part, key)
        button.setAttribute('aria-pressed', String(design[part] === key))
      })
    }
  }
  for (const step of steps) {
    const tab = document.createElement('button')
    const detail = document.createElement('small')
    tab.append(titles[step], detail)
    tab.onclick = () => {
      select(step)
    }
    menu.append(tab)
    tab.dataset.step = step
    const dot = document.createElement('i')
    progress.append(dot)
    refresh.push(() => {
      tab.disabled = !reachable(design.stage, step)
      detail.hidden = active !== 'complete'
      if (!detail.hidden) detail.textContent = installed(step)
      if (active === step) tab.setAttribute('aria-current', 'step')
      else tab.removeAttribute('aria-current')
      dot.classList.toggle('current', active === step)
    })
    for (const part of groups[step]) controls(step, part, options[part])
  }
  const open = (saved: Build) => {
    cancelClose()
    spread(0)
    Object.assign(design, saved)
    movements = movementSelection(design)
    watch.clearTimer()
    select(design.stage)
  }
  render('stage')
  return {
    center,
    open,
    reset() {
      open(original)
      persist(design)
    },
  }
}
