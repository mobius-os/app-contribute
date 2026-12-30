import { useState } from 'react'

// Two small charts, drawn with the page's own colours and no library: bars for what happened in each stretch of time, a line for how many
// there were. Pointing at a stretch (or tapping it) puts its figures in the heading's place; otherwise the heading says the whole.
const niceTop = value => {
  if (value <= 5) return 5
  const size = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 3, 4, 5, 6, 8, 10].map(step => step * size).find(step => step >= value)
}
const number = value => value.toLocaleString('en')

// `labels` name the stretches, `series` are { key, label, tone, values }, `summary` is what the heading says at rest.
function Chart({ title, summary, labels, series, foot, children }) {
  const [active, setActive] = useState(null)
  const legend = series.length > 1
  return <figure className="co-chart" aria-label={title}>
    <figcaption><h4>{title}</h4>
      <p aria-live="off">{active == null ? summary : <><b>{series.map(item => `${number(item.values[active])}${legend ? ` ${item.label.toLowerCase()}` : ''}`).join(', ')}</b> · {labels[active]}</>}</p></figcaption>
    <div className="co-chart-plot" onPointerLeave={() => setActive(null)}>
      {children(active)}
      <ul className="co-chart-stretches">{labels.map((label, index) => <li key={label} aria-label={`${label}: ${series.map(item => `${number(item.values[index])} ${item.label.toLowerCase()}`).join(', ')}`}
        className={active === index ? 'is-on' : undefined} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)} />)}</ul>
    </div>
    <div className="co-chart-foot"><span>{labels[0]}</span>{legend ? <span className="co-chart-legend">{series.map(item => <span key={item.key}><i className={`is-${item.tone}`} />{item.label}</span>)}</span> : foot || null}<span>{labels.at(-1)}</span></div>
  </figure>
}

function Scale({ top }) {
  return <span className="co-chart-scale" aria-hidden="true"><span>{number(top)}</span><span>{number(top / 2)}</span></span>
}

export function BarChart({ series, ...chart }) {
  const top = niceTop(Math.max(0, ...series.flatMap(item => item.values)))
  return <Chart {...chart} series={series}>{active => <>
    <Scale top={top} />
    <div className="co-chart-bars" aria-hidden="true">{chart.labels.map((label, index) => <span key={label} className={active != null && active !== index ? 'is-dim' : undefined}>
      {series.map(item => <i key={item.key} className={`is-${item.tone}`} style={{ height: `${item.values[index] / top * 100}%` }} />)}</span>)}</div>
  </>}</Chart>
}

// The line runs from the middle of the first stretch to the middle of the last, so its points stand where a finger looks for them. A count that
// hardly moves is drawn from near its own lowest, never from nought: the change is what is asked.
export function LineChart({ values, label, tone, ...chart }) {
  const least = Math.min(...values), most = Math.max(...values)
  const room = Math.max(1, (most - least) * 0.15)
  const low = Math.max(0, Math.floor(least - room)), high = Math.ceil(most + room)
  const x = index => (index + 0.5) / values.length * 100
  const y = value => 100 - (value - low) / (high - low || 1) * 100
  const line = values.map((value, index) => `${x(index)},${y(value)}`).join(' ')
  return <Chart {...chart} series={[{ key: 'line', label, tone, values }]}>{active => <>
    <span className="co-chart-scale" aria-hidden="true"><span>{number(high)}</span><span className="is-low">{number(low)}</span></span>
    <svg className={`co-chart-line is-${tone}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`${x(0)},100 ${line} ${x(values.length - 1)},100`} /><polyline points={line} vectorEffect="non-scaling-stroke" /></svg>
    <span className={`co-chart-point is-${tone}`} aria-hidden="true" style={{ left: `${x(active ?? values.length - 1)}%`, top: `${y(values[active ?? values.length - 1])}%` }} />
  </>}</Chart>
}
