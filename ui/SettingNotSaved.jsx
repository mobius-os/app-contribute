// Under the setting that did not save: that it did not, and what it still is. The control has already gone back to it (storage.js settingSaver).
export function SettingNotSaved({ children }) {
  const reason = window.mobius?.online === false ? 'You’re offline, so this was not saved.' : 'Couldn’t save this.'
  return <p className="co-set-failed" role="alert">{reason} {children}</p>
}
