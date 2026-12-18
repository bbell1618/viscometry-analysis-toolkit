import { it, expect } from 'vitest'
import {
  generate,
  fit,
  models,
  defaults,
  viscosity,
  temperatureSeries,
  concentrationSeries,
  csv,
} from './rheology'
for (const model of models) {
  it('recovers noise-free ' + model, () => {
    const data = generate(model, defaults, 0, 17)
    const result = fit(data, model)
    expect(result.rmse).toBeLessThan(0.001)
    expect(result.params.low).toBeCloseTo(125, 2)
    if (model === 'Newtonian') expect(result.r2).toBeNull()
    else {
      expect(result.r2).toBeCloseTo(1)
      expect(result.params.index).toBeCloseTo(0.45, 3)
      if (model !== 'Power law') {
        expect(result.params.time).toBeCloseTo(0.8, 3)
        expect(result.params.high).toBeCloseTo(5, 2)
      }
    }
  })
}
it('uses bounded seeded noise and signed residuals', () => {
  const data = generate('Carreau', defaults, 5, 30)
  expect(data).toEqual(generate('Carreau', defaults, 5, 30))
  expect(data).not.toEqual(generate('Carreau', defaults, 5, 31))
  for (const point of fit(data, 'Newtonian').points) {
    expect(Math.abs(point.y / viscosity('Carreau', point.x, defaults) - 1)).toBeLessThan(0.051)
    expect(point.residual).toBeCloseTo(point.y - point.predicted)
  }
})
it('uses kelvin, kJ/mol conversion and an exponential protein series', () => {
  const t = temperatureSeries(10, 20)
  expect(t[10].y).toBe(10)
  expect(t[0].y).toBeCloseTo(17.86, 1)
  expect(t[25].y).toBeLessThan(10)
  expect(concentrationSeries(0.01)[10].y).toBeCloseTo(Math.E)
})
it('exports rows with CRLF', () =>
  expect(
    csv([
      ['a', 'b'],
      [1, 2],
    ]),
  ).toBe('a,b\r\n1,2\r\n'))
