import { useSyncExternalStore } from 'react'

// Whether the screen is a phone's, where a popup is a sheet on the bottom edge: the sheet breakpoint in workspace-theme.js.
const phoneSheet = () => window.matchMedia('(max-width:680px)')
const subscribe = notify => {
  const query = phoneSheet()
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
export const usePhoneSheet = () => useSyncExternalStore(subscribe, () => phoneSheet().matches, () => false)
