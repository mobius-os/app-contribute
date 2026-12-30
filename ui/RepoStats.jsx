import { useEffect, useRef, useState } from 'react'
import { PERIODS, bucketWords, durationWords, loadRepoStats } from '../repo-stats.js'
import { BarChart, LineChart } from './Charts.jsx'
import { FilterLine } from './FilterLine.jsx'
import { Avatar } from './GithubParts.jsx'
import { Skeleton } from './Skeleton.jsx'
import { NAMES } from '../names.js'

const number = value => value.toLocaleString('en')
const sum = values => values.reduce((total, value) => total + value, 0)
const count = (value, one, many = `${one}s`) => `${number(value)} ${value === 1 ? one : many}`

function Tile({ value, label, note = '' }) {
  return <div className="co-stat"><dt>{label}</dt><dd>{value}{note ? <small>{note}</small> : null}</dd></div>
}

// The last seven days beside the seven before them.
function againstBefore(values) {
  if (values.length < 2) return ''
  const change = values.at(-1) - values.at(-2)
  return change ? `${number(Math.abs(change))} ${change > 0 ? 'more' : 'fewer'} than last week` : 'as many as last week'
}

// The Stats tab of a repository (owner's request, 2026-12-30): what merges, what comes in and how the repository grows, over a quarter or a
// year. A period once read stays while the page is open; Sync (`refreshKey`) reads it again.
export function RepoStats({ repo, token, refreshKey = 0 }) {
  const [period, setPeriod] = useState('quarter')
  const [read, setRead] = useState({})
  const [again, setAgain] = useState(0)
  const heldFrom = useRef({}) // period -> the Sync or Try again it was read for
  useEffect(() => {
    const asked = `${refreshKey}|${again}`
    if (heldFrom.current[period] === asked) return undefined
    let live = true
    void loadRepoStats(token, repo, period).catch(() => null).then(stats => {
      if (!live) return
      if (stats) heldFrom.current[period] = asked
      setRead(old => ({ ...old, [period]: stats || old[period] || { failed: true } }))
    })
    return () => { live = false }
  }, [repo, token, period, refreshKey, again])
  const stats = read[period]
  const words = `the last ${PERIODS[period].label.replace(/^1 /, '')}`
  const labels = stats?.buckets?.map(bucketWords)
  const { unit } = PERIODS[period]
  return <section className="co-stats" aria-label={`Stats of ${repo}`}>
    <FilterLine label="Period" items={Object.entries(PERIODS).map(([key, { label }]) => ({ key, label }))} active={period} onPick={setPeriod} />
    {!stats ? <Skeleton rows={5} label="Reading how this repository grows" /> : stats.failed ? <div className="co-alert" role="alert"><p className="co-alert-text">GitHub did not answer. Nothing is wrong with the repository.</p>
      <button type="button" className="co-btn" onClick={() => { setRead(({ [period]: failed, ...others }) => others); setAgain(times => times + 1) }}>{NAMES.tryAgain}</button></div> : <>
      <dl className="co-stat-tiles">
        <Tile label={unit === 'week' ? 'Merged in 7 days' : 'Merged this month'} value={number(stats.merged.at(-1))} note={unit === 'week' ? againstBefore(stats.merged) : `${number(stats.totals.merged)} in all`} />
        <Tile label="Time to merge" value={durationWords(stats.timeToMerge) || 'None yet'} note={stats.recentCount ? `middle of the last ${stats.recentCount}` : ''} />
        <Tile label="Stars" value={number(stats.totals.stars)} note={!stats.stars ? '' : stats.newStars ? `${number(stats.newStars)} new in ${words}` : `none new in ${words}`} />
        <Tile label="Open now" value={count(stats.totals.openPulls, 'PR')} note={`${count(stats.totals.openIssues, 'issue')}, ${count(stats.totals.forks, 'fork')}`} />
      </dl>
      <div className="co-charts">
        <BarChart title="PRs merged" summary={`${number(sum(stats.merged))} in ${words}`} labels={labels} series={[{ key: 'merged', label: 'Merged', tone: 'merged', values: stats.merged }]} />
        {stats.stars ? <LineChart title="Stars" summary={`${number(stats.totals.stars)} now`} labels={labels} label="Stars" tone="star" values={stats.stars} /> : null}
        <BarChart title="Issues" summary={`${number(sum(stats.opened))} opened, ${number(sum(stats.closed))} closed`} labels={labels}
          series={[{ key: 'opened', label: 'Opened', tone: 'opened', values: stats.opened }, { key: 'closed', label: 'Closed', tone: 'closed', values: stats.closed }]} />
        <LineChart title="Open issues" summary={`${number(stats.totals.openIssues)} now`} labels={labels} label="Open issues" tone="opened" values={stats.openIssues} />
      </div>
      {stats.mergers.length ? <figure className="co-chart co-mergers" aria-label="Whose PRs merged">
        <figcaption><h4>Whose PRs merged</h4><p>the last {stats.recentCount}</p></figcaption>
        <ol>{stats.mergers.map(person => <li key={person.login}><Avatar login={person.login} size={24} /><span className="co-merger-name">{person.login}</span><b>{person.count}</b>
          <i aria-hidden="true"><i style={{ width: `${person.count / stats.mergers[0].count * 100}%` }} /></i></li>)}</ol>
      </figure> : null}
    </>}
  </section>
}
