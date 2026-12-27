const lightProfiles = {
  eclipse: {
    name: 'Dark',
    center: '#191918',
    edge: '#020202',
    glow: '#a69f8e24',
    bounce: [0.88, 0.91, 0.98],
    light: 1.09,
    fill: 0.29,
  },
  linen: {
    name: 'Light',
    center: '#f9f6ee',
    edge: '#c7bfb2',
    glow: '#ffffff5c',
    bounce: [1.09, 1.045, 0.94],
    light: 0.98,
    fill: 1,
  },
  night: {
    name: 'Lume',
    center: '#0c151e',
    edge: '#010204',
    glow: '#487f9921',
    bounce: [0.48, 0.78, 1.16],
    light: 0.215,
    fill: 0.12,
  },
}
export type Surface = keyof typeof lightProfiles
export const surfaces = Object.keys(lightProfiles) as Surface[]
export type Lighting = { surface: Surface; angle: number }
export const lightingKey = 'caliber.lighting.v1'
export function readLight(raw: string | null): Lighting {
  try {
    const saved: unknown = raw && JSON.parse(raw)
    if (
      saved &&
      typeof saved === 'object' &&
      'surface' in saved &&
      typeof saved.surface === 'string' &&
      Object.hasOwn(lightProfiles, saved.surface) &&
      'angle' in saved &&
      typeof saved.angle === 'number' &&
      Math.abs(saved.angle) <= 130
    )
      return { surface: saved.surface as Surface, angle: saved.angle }
  } catch {
    return { surface: 'eclipse', angle: 0 }
  }
  return { surface: 'eclipse', angle: 0 }
}
export function lighting({ surface, angle }: Lighting) {
  const radians = (angle * Math.PI) / 180
  return {
    ...lightProfiles[surface],
    radians,
    x: 0.5 + 0.3 * Math.cos(radians + 2.27),
    y: 0.5 - 0.42 * Math.sin(radians + 2.27),
  }
}
function backdrop(view: Lighting) {
  const { x, y, glow, center, edge } = lighting(view)
  return [
    { x, y, radius: 0.55, from: glow, to: glow.slice(0, 7) + '00' },
    { x: 0.5, y: 0.46, radius: 0.68, from: center, to: edge },
  ]
}

export function paintBackdrop(ctx: CanvasRenderingContext2D, view: Lighting) {
  ctx.save()
  ctx.scale(ctx.canvas.width, ctx.canvas.height)
  for (const { x, y, radius, from, to } of backdrop(view).reverse()) {
    const color = ctx.createRadialGradient(x, y, 0, x, y, radius)
    color.addColorStop(0, from)
    color.addColorStop(1, to)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
  }
  ctx.restore()
}

function percent(value: number) {
  return String(value * 100) + '%'
}

export function studioLighting(
  container: HTMLElement,
  controls: HTMLElement,
  update: (value: Lighting) => void,
) {
  let view: Lighting
  try {
    view = readLight(localStorage.getItem(lightingKey))
  } catch {
    view = readLight(null)
  }
  const buttons = surfaces.map((surface) => {
    const button = document.createElement('button')
    button.textContent = lightProfiles[surface].name
    button.dataset.lighting = surface
    button.onclick = () => {
      if (view.surface === surface) return
      view = { ...view, surface }
      apply()
      try {
        localStorage.setItem(lightingKey, JSON.stringify(view))
      } catch {
        return
      }
    }
    controls.append(button)
    return button
  })
  function apply() {
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(button.dataset.lighting === view.surface))
    document.body.dataset.surface = view.surface
    container.style.background = backdrop(view)
      .map(
        ({ x, y, radius, from, to }) =>
          `radial-gradient(${percent(radius)} ${percent(radius)} at ${percent(x)} ${percent(y)}, ${from}, ${to})`,
      )
      .join(', ')
    update(view)
  }
  apply()
}
