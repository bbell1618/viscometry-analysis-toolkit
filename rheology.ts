import { randomStream } from './random'

export const models = ['Newtonian', 'Power law', 'Carreau', 'Cross'] as const
export type Model = (typeof models)[number]
export type Params = { low: number; high: number; time: number; index: number }
export const defaults: Params = { low: 125, high: 5, time: 0.8, index: 0.45 }

export type Point = { x: number; y: number }
function shape(model: Model, x: number, time: number, index: number) {
  switch (model) {
    case 'Newtonian':
      return 1
    case 'Power law':
      return x ** (index - 1)
    case 'Carreau':
      return (1 + (time * x) ** 2) ** ((index - 1) / 2)
    case 'Cross':
      return 1 / (1 + (time * x) ** index)
  }
}
export function viscosity(model: Model, x: number, p: Params) {
  const offset = model === 'Carreau' || model === 'Cross' ? p.high : 0
  return offset + (p.low - offset) * shape(model, x, p.time, p.index)
}

export function generate(model: Model, p: Params, noise: number, seed: number) {
  const draw = randomStream(seed)
  return Array.from({ length: 49 }, (_, i) => {
    const x = 10 ** (i / 12 - 1)
    return { x, y: viscosity(model, x, p) * (1 + (noise / 100) * (2 * draw() - 1)) }
  })
}

export function fit(data: Point[], model: Model) {
  const mean = data.reduce((s, d) => s + d.y, 0) / data.length
  const total = data.reduce((s, d) => s + (d.y - mean) ** 2, 0)
  const plateau = model === 'Carreau' || model === 'Cross'
  let best = { sse: Infinity, p: { low: mean, high: 0, time: 1, index: 1 } }
  // Variable projection: solve the linear coefficients at each candidate shape.
  function evaluate(logTime: number, index: number) {
    const time = 10 ** logTime
    const basis = data.map((d) => shape(model, d.x, time, index))
    let xx = 0,
      xy = 0,
      sx = 0
    basis.forEach((v, i) => {
      xx += v * v
      xy += v * data[i].y
      sx += v
    })
    let scale = xy / xx,
      offset = 0
    if (plateau) {
      const variance = xx - (sx * sx) / data.length
      const slope = variance < 1e-12 ? 0 : Math.max(0, (xy - sx * mean) / variance)
      const intercept = mean - (slope * sx) / data.length
      // When the intercept would be negative, use the origin-constrained solution.
      if (intercept >= 0) {
        scale = slope
        offset = intercept
      }
    }
    const sse = basis.reduce((s, v, i) => s + (data[i].y - offset - scale * v) ** 2, 0)
    if (sse < best.sse) best = { sse, p: { low: scale + offset, high: offset, time, index } }
  }
  if (model === 'Newtonian') evaluate(0, 1)
  else {
    let dt = plateau ? 0.25 : 0,
      di = 0.05
    const upper = model === 'Cross' ? 2 : 1
    for (let t = plateau ? -12 : 0; t <= (plateau ? 8 : 0); t++) {
      for (let i = 1; i <= upper * 20; i++) evaluate(t * dt, i * di)
    }
    for (let step = 0; step < 24; step++) {
      dt *= 0.65
      di *= 0.65
      for (let pass = 0; pass < 8; pass++) {
        const previous = best.sse
        const center = Math.log10(best.p.time),
          index = best.p.index
        const radius = plateau ? 2 : 0
        for (let a = -radius; a <= radius; a++)
          for (let b = -2; b <= 2; b++) {
            const t = center + a * dt,
              n = index + b * di
            if (t >= -3 && t <= 2 && n >= 0.05 && n <= upper) evaluate(t, n)
          }
        if (best.sse === previous) break
      }
    }
  }
  const points = data.map(({ x, y }) => {
    const predicted = viscosity(model, x, best.p)
    return { x, y, predicted, residual: y - predicted }
  })
  const sse = points.reduce((s, d) => s + d.residual ** 2, 0)
  return {
    model,
    params: best.p,
    points,
    rmse: Math.sqrt(sse / data.length),
    r2: total < 1e-16 ? null : 1 - sse / total,
  }
}
export type Fit = ReturnType<typeof fit>
export function temperatureSeries(reference: number, energy: number) {
  return Array.from({ length: 26 }, (_, i) => {
    const x = 5 + 2 * i
    return {
      x,
      y: reference * Math.exp(((energy * 1000) / 8.314) * (1 / (273.15 + x) - 1 / 298.15)),
    }
  })
}
export function concentrationSeries(coefficient: number) {
  return Array.from({ length: 21 }, (_, i) => ({ x: 10 * i, y: Math.exp(coefficient * 10 * i) }))
}
export function csv(rows: (string | number)[][]) {
  return rows.map((row) => row.join(',')).join('\r\n') + '\r\n'
}
