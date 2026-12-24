// The app's one switch: its name, then the switch at the end of its line. The whole line is its label.
export function Switch({ label, checked, disabled = false, title, className = '', onChange }) {
  return <label className={('co-switch-line ' + className + (disabled ? ' is-off' : '')).replace(/ +/g, ' ').trim()} title={title}>
    <strong>{label}</strong>
    <input type="checkbox" role="switch" className="co-switch" checked={checked} disabled={disabled} aria-checked={checked} onChange={event => onChange(event.target.checked)} />
  </label>
}
