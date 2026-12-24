// The app's one look for something that is being read: rows the size of a list's own rows, so what arrives takes their place and nothing
// moves. `label` says what is being read to a screen reader. Words with a light on them (Shine) are for an action under way, never for this.
export function Skeleton({ rows = 3, label = 'Loading' }) {
  return <div className="co-skel" role="status">
    <span className="co-visually-hidden">{label}</span>
    {Array.from({ length: rows }, (_, index) => <div key={index} className="co-skel-row"><i /><span><b /><b /></span></div>)}
  </div>
}
