// The one row of filters, wherever a list has them: the word first and its count after it, the chosen one filled. A `count` may be left off;
// a zero is shown, because "0 behind GitHub" is an answer, and steps back so the filters with something in them stand out.
export function FilterLine({ label, items, active, onPick }) {
  return (
    <div className="co-pr-filters" role="group" aria-label={label}>
      {items.map(item => (
        <button key={item.key} type="button" className={item.count === 0 ? 'is-empty' : undefined} aria-pressed={active === item.key} onClick={() => onPick(item.key)}>
          {item.label}{item.count == null ? null : <span className="co-pr-filter-count">{item.count}</span>}
        </button>
      ))}
    </div>
  )
}
