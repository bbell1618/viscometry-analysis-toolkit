import { useMemo, useState } from 'react'
import {
  ChartSpline,
  Download,
  FlaskConical,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Thermometer,
} from 'lucide-react'
import { Layout } from './Layout'
import { Plot } from './Plot'
import {
  models,
  generate,
  fit,
  defaults,
  temperatureSeries,
  concentrationSeries,
  csv,
  type Model,
  type Fit,
} from './rheology'

const guide = (
  <>
    <h3>Flow curves</h3>
    <p>
      Choose the true fluid model and adjust its parameters. Each of 49 log-spaced shear rates
      receives seeded uniform relative noise. The same seed retains the same perturbations.
    </p>
    <h3>Fit quality</h3>
    <p>
      All four models minimize squared viscosity errors with bounded parameters. Choose a fit to
      inspect residuals (measured minus fitted). Smaller RMSE means closer agreement. R² is
      undefined for constant data. A flexible model can fit noise, so check for residual patterns.
    </p>
    <h3>Temperature</h3>
    <p>
      An Arrhenius sweep uses a reference viscosity at 25 °C. Positive activation energy lowers
      viscosity as the sample warms. The calculation uses absolute temperature.
    </p>
    <h3>Concentration</h3>
    <p>
      At fixed temperature and shear rate, an illustrative protein solution starts at 1 mPa·s and
      thickens exponentially with concentration. Both sweeps are independent, noise-free
      illustrations.
    </p>
  </>
)
const tabs = ['Flow curves', 'Temperature', 'Concentration']
const labels = ['Shear rate (s⁻¹) · log scale', 'Temperature (°C)', 'Protein concentration (mg/mL)']
const equations = [
  'η = μ',
  'η = K γ̇ⁿ⁻¹',
  'η = η∞ + (η₀ − η∞) [1 + (λγ̇)²]⁽ⁿ⁻¹⁾⁄²',
  'η = η∞ + (η₀ − η∞) / [1 + (λγ̇)ᵐ]',
]
function Slider({
  name,
  value,
  min,
  max,
  step = 1,
  unit = '',
  change,
}: {
  name: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  change: (v: number) => void
}) {
  return (
    <label>
      <span className="flex justify-between gap-2">
        {name}
        <strong>
          {value} {unit}
        </strong>
      </span>
      <input
        type="range"
        aria-label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  )
}
function parameters(f: Fit) {
  const { low, high, index, time } = f.params
  const fmt = (n: number) => Number(n.toPrecision(4))
  if (f.model === 'Newtonian') return 'μ = ' + fmt(low) + ' mPa·s'
  if (f.model === 'Power law') return 'K = ' + fmt(low) + ' mPa·sⁿ  ·  n = ' + fmt(index)
  return (
    'η₀ = ' +
    fmt(low) +
    '  ·  η∞ = ' +
    fmt(high) +
    ' mPa·s  ·  λ = ' +
    fmt(time) +
    ' s  ·  ' +
    (f.model === 'Cross' ? 'm' : 'n') +
    ' = ' +
    fmt(index)
  )
}
function score(f: Fit) {
  return f.r2 === null ? 'N/A' : f.r2.toFixed(4)
}

export default function App() {
  const [tab, view] = useState(0)
  const [model, source] = useState<Model>('Carreau')
  const [selected, inspect] = useState<Model>('Carreau')
  const [params, set] = useState(defaults)
  const [noise, level] = useState(4)
  const [seed, reseed] = useState(42)
  const [energy, heat] = useState(22)
  const [reference, ref] = useState(40)
  const [coefficient, thicken] = useState(0.02)
  function choose(m: Model) {
    source(m)
    inspect(m)
  }
  const flow = useMemo(() => generate(model, params, noise, seed), [model, params, noise, seed])
  const fits = useMemo(() => models.map((m) => fit(flow, m)), [flow])
  const active = tab === 0 ? fits[models.indexOf(selected)] : undefined
  const data =
    tab === 0
      ? flow
      : tab === 1
        ? temperatureSeries(reference, energy)
        : concentrationSeries(coefficient)
  const rows = active
    ? [
        ['shear_rate_s^-1', 'observed_mPa_s', selected + '_mPa_s', 'residual_mPa_s'],
        ...active.points.map((d) => [d.x, d.y, d.predicted, d.residual]),
      ]
    : [
        [tab === 1 ? 'temperature_C' : 'protein_mg_mL', 'viscosity_mPa_s'],
        ...data.map((d) => [d.x, d.y]),
      ]
  const plateau = model === 'Carreau' || model === 'Cross'
  function reset() {
    if (tab === 0) {
      set(defaults)
      level(4)
      reseed(42)
      choose('Carreau')
    } else if (tab === 1) {
      heat(22)
      ref(40)
    } else thicken(0.02)
  }
  return (
    <Layout
      guide={guide}
      nav={
        <>
          {[ChartSpline, Thermometer, FlaskConical].map((Icon, i) => (
            <button key={i} aria-pressed={i === tab} onClick={() => view(i)}>
              <Icon />
              {tabs[i]}
            </button>
          ))}
        </>
      }
    >
      <div className="intro">
        <div>
          <h1>
            {['Viscosity explorer', 'Temperature sweep', 'Protein concentration series'][tab]}
          </h1>
          <p>
            {
              [
                'Generate a shear-rate sweep and compare four viscosity models.',
                'Explore how activation energy changes viscosity from 5 to 55 °C.',
                'See how a synthetic protein solution thickens at 25 °C.',
              ][tab]
            }
          </p>
        </div>
        <div className="flex gap-3">
          <button className="secondary" onClick={reset}>
            <RotateCcw />
            Reset
          </button>
          <a
            className="primary"
            href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv(rows))}
            download={['flow', 'temperature', 'protein'][tab] + '.csv'}
          >
            <Download />
            Export CSV
          </a>
        </div>
      </div>
      <div className="workspace">
        <section className="panel controls">
          <h2 className="flex items-center gap-3">
            <SlidersHorizontal size={18} />
            {tab ? 'Sweep settings' : 'Sample settings'}
          </h2>
          {tab === 0 ? (
            <>
              <label>
                Fluid model
                <select value={model} onChange={(e) => choose(e.target.value as Model)}>
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <div className="formula">{equations[models.indexOf(model)]}</div>
              <Slider
                name={
                  plateau
                    ? 'Zero-shear viscosity · η₀'
                    : model === 'Newtonian'
                      ? 'Viscosity · μ'
                      : 'Consistency · K'
                }
                min={30}
                max={300}
                value={params.low}
                change={(low) => set({ ...params, low })}
                unit={model === 'Power law' ? 'mPa·sⁿ' : 'mPa·s'}
              />
              {plateau && (
                <>
                  <Slider
                    name="High-shear limit · η∞"
                    min={1}
                    max={25}
                    value={params.high}
                    change={(high) => set({ ...params, high })}
                    unit="mPa·s"
                  />
                  <Slider
                    name="Relaxation time · λ"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={params.time}
                    change={(time) => set({ ...params, time })}
                    unit="s"
                  />
                </>
              )}
              {model !== 'Newtonian' && (
                <Slider
                  name={model === 'Cross' ? 'Cross exponent · m' : 'Flow index · n'}
                  min={0.1}
                  max={0.95}
                  step={0.01}
                  value={params.index}
                  change={(index) => set({ ...params, index })}
                />
              )}
              <div className="border-t border-slate-200 pt-5">
                <Slider
                  name="Noise amplitude"
                  min={0}
                  max={20}
                  value={noise}
                  change={level}
                  unit="%"
                />
              </div>
              <div className="flex items-center justify-between">
                <p>Seed {seed}</p>
                <button className="secondary" onClick={() => reseed(seed + 1)}>
                  <Shuffle />
                  New sample
                </button>
              </div>
            </>
          ) : tab === 1 ? (
            <>
              <div className="formula">η = ηᵣ exp[(Eₐ/R)(1/T − 1/Tᵣ)]</div>
              <Slider
                name="Viscosity at 25 °C"
                min={1}
                max={120}
                value={reference}
                change={ref}
                unit="mPa·s"
              />
              <Slider
                name="Activation energy"
                min={5}
                max={60}
                value={energy}
                change={heat}
                unit="kJ/mol"
              />
              <p>Shear rate held at 10 s⁻¹. The reference temperature is 298.15 K.</p>
            </>
          ) : (
            <>
              <div className="formula">η = ηₛ exp(kc)</div>
              <Slider
                name="Coefficient · k"
                min={0.005}
                max={0.03}
                step={0.001}
                value={coefficient}
                change={thicken}
                unit="mL/mg"
              />
              <p>
                At 10 s⁻¹, the solvent viscosity is 1 mPa·s. Each 10 mg/mL step multiplies viscosity
                by {Math.exp(10 * coefficient).toFixed(3)}.
              </p>
            </>
          )}
        </section>
        <section className="panel chart">
          <div className="flex items-center flex-wrap justify-between gap-3">
            <h2>{['Flow curve', 'Arrhenius curve', 'Protein solution'][tab]}</h2>
            {active && (
              <label className="flex items-center gap-3 whitespace-nowrap">
                Fit model
                <select value={selected} onChange={(e) => inspect(e.target.value as Model)}>
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="legend">
            <span>Viscosity (mPa·s)</span>
            {active && (
              <>
                <span className="samples">Samples (49)</span>
                <span className="fit">{selected} fit</span>
              </>
            )}
          </div>
          <Plot key={tab} data={data} fit={active} label={labels[tab]} />
          {active && (
            <div className="summary" aria-live="polite">
              <span>
                <b>R²</b> {score(active)}
              </span>
              <span>
                <b>RMSE</b> {active.rmse.toFixed(3)} mPa·s
              </span>
            </div>
          )}
        </section>
      </div>
      {active && (
        <section className="panel mt-5">
          <h2>Model comparison</h2>
          <div className="fits">
            {fits.map((f) => (
              <button
                key={f.model}
                aria-pressed={selected === f.model}
                onClick={() => inspect(f.model)}
              >
                <strong>{f.model}</strong>
                <span>
                  R² {score(f)} · RMSE {f.rmse.toFixed(2)} mPa·s
                </span>
                <span>{parameters(f)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <details className="panel mt-5">
        <summary>Data table · {data.length} points</summary>
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                {rows[0].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <td key={j}>{+Number(v).toPrecision(6)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Layout>
  )
}
