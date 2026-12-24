// One question of a window and its answers ([key, label]) side by side, centred under the window's title.
export function WindowChoice({ question, choices, value, disabled = false, onChange }) {
  return <div className="co-rw-choice">
    <h4 className="co-rw-label">{question}</h4>
    <div className="co-seg" role="radiogroup" aria-label={question.replace('?', '')}>
      {choices.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={value === key}
        className={value === key ? 'is-on' : ''} disabled={disabled} onClick={() => onChange(key)}>{label}</button>)}
    </div>
  </div>
}
