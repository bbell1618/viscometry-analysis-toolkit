import { useState, useRef, useEffect } from 'react'
import { scaleLinear, scaleLog } from 'd3-scale'
import { line, curveMonotoneX } from 'd3-shape'
import type { Point, Fit } from './rheology'

export function Plot({ data, fit, label }: { data: Point[]; fit?: Fit; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, width] = useState(680)
  const [cursor, select] = useState<number | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver((entries) => width(entries[0].contentRect.width))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const right = w - 20,
    left = w < 500 ? 48 : 65
  const x = (fit ? scaleLog() : scaleLinear())
    .domain([data[0].x, data[data.length - 1].x])
    .range([left, right])
  const values = fit ? fit.points.map((d) => ({ x: d.x, y: d.predicted })) : data
  const y = scaleLinear()
    .domain([0, Math.max(...[...values, ...data].map((d) => d.y)) * 1.04])
    .nice(5)
    .range([275, 20])
  const path = line<Point>()
    .x((d) => x(d.x))
    .y((d) => y(d.y))
    .curve(curveMonotoneX)
  const ticks = fit ? [0.1, 1, 10, 100, 1000] : x.ticks(w < 500 ? 4 : 8)
  const span = Math.max(0.001, ...(fit?.points.map((d) => Math.abs(d.residual)) ?? []))
  const r = scaleLinear().domain([-span, span]).nice(3).range([452, 356])
  const index = cursor ?? -1
  const current = data[index]
  return (
    <div ref={ref} className="relative mt-4">
      <svg
        width="100%"
        height={fit ? 475 : 340}
        role="img"
        aria-label={'Viscosity against ' + label + (fit ? ', followed by signed residuals' : '')}
        onPointerLeave={() => select(null)}
        onPointerMove={(event) => {
          const px = event.clientX - event.currentTarget.getBoundingClientRect().left
          select(
            data.reduce(
              (a, d, i) => (Math.abs(x(d.x) - px) < Math.abs(x(data[a].x) - px) ? i : a),
              0,
            ),
          )
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <path d={`M${x(t)} 20V275` + (fit ? `M${x(t)} 356V452` : '')} stroke="#e7ebf1" />
            <text x={x(t)} y={295} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        {y.ticks(5).map((t) => (
          <g key={t}>
            <path d={`M${left} ${y(t)}H${right}`} stroke="#dbe2eb" strokeDasharray="4 4" />
            <text x={left - 9} y={y(t) + 4} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        <text x={(right + left) / 2} y={320} textAnchor="middle">
          {label}
        </text>
        <path d={path(values) ?? ''} stroke="var(--accent)" fill="none" strokeWidth={2.7} />
        {data.map((d) => (
          <circle
            key={d.x}
            cx={x(d.x)}
            cy={y(d.y)}
            r={fit ? 3.9 : 4.7}
            fill={fit ? '#078c83' : 'var(--accent)'}
            stroke="white"
            strokeWidth={1.25}
          />
        ))}
        {fit && (
          <>
            <text x="0" y="344" fontWeight="600">
              Residuals (mPa·s)
            </text>
            {[-r.domain()[1], 0, r.domain()[1]].map((t) => (
              <g key={t}>
                <path
                  d={`M${left} ${r(t)}H${right}`}
                  stroke={t === 0 ? '#8997ab' : '#dbe2eb'}
                  strokeDasharray={t === 0 ? '' : '4 4'}
                />
                <text x={left - 7} y={r(t) + 4} textAnchor="end">
                  {+t.toPrecision(3)}
                </text>
              </g>
            ))}
            {fit.points.map((d) => (
              <g key={d.x}>
                <path d={`M${x(d.x)} ${r(0)}V${r(d.residual)}`} stroke="#98a2ec" strokeWidth="2" />
                <circle cx={x(d.x)} cy={r(d.residual)} r="3" fill="var(--accent)" />
              </g>
            ))}
          </>
        )}
        {current && (
          <path
            d={`M${x(current.x)} 20V${fit ? 452 : 275}`}
            stroke="#586981"
            strokeDasharray="3 4"
          />
        )}
      </svg>
      {current && (
        <div className="tip" style={x(current.x) > w / 2 ? { left: 12 } : { right: 12 }}>
          {+current.x.toPrecision(4)} {fit ? 's⁻¹' : label.includes('°') ? '°C' : 'mg/mL'}
          <br />
          {current.y.toFixed(2)} mPa·s
          {fit && (
            <>
              <br />
              Fit {fit.points[index].predicted.toFixed(2)} mPa·s
            </>
          )}
        </div>
      )}
    </div>
  )
}
