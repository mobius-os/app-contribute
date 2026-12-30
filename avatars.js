// People's pictures. The app's frame may show no picture of another host, so each is fetched through Möbius's own proxy, checked to be a
// picture by its first bytes and kept as an address the frame made itself. Only a login leaves for GitHub's public avatar host, and no key
// goes with it. A login that has no picture, or could not be read, keeps its letter for as long as the app is open.
import { sniffImageType } from './image-source.js'

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/
const PIXELS = 64
const MAX_BYTES = 256 * 1024
const AT_ONCE = 6

// GitHub names an app's account "name[bot]" in some answers and "name" in others.
const plainLogin = login => String(login || '').replace(/\[bot\]$/, '')
export const avatarAddress = login => (LOGIN.test(plainLogin(login)) ? `https://avatars.githubusercontent.com/${plainLogin(login)}?s=${PIXELS}` : '')

export function createAvatars({ fetchPicture, makeUrl = blob => URL.createObjectURL(blob) }) {
  const known = new Map() // login -> address, or '' while it is read and when there is none
  const listeners = new Set()
  const waiting = []
  let reading = 0
  async function read(login) {
    let url = ''
    try {
      const bytes = await fetchPicture(avatarAddress(login))
      const type = bytes?.length && bytes.length <= MAX_BYTES ? sniffImageType(bytes) : null
      if (type) url = makeUrl(new Blob([bytes], { type }))
    } catch { /* the letter stays */ }
    if (!url) return
    known.set(login, url)
    listeners.forEach(tell => tell())
  }
  function next() {
    while (reading < AT_ONCE && waiting.length) {
      reading += 1
      void read(waiting.shift()).finally(() => { reading -= 1; next() })
    }
  }
  return {
    get: login => known.get(plainLogin(login).toLowerCase()) || '',
    want(login) {
      const key = plainLogin(login).toLowerCase()
      if (known.has(key) || !avatarAddress(key)) return
      known.set(key, '')
      waiting.push(key)
      next()
    },
    subscribe(tell) { listeners.add(tell); return () => listeners.delete(tell) },
  }
}

// One picture's bytes through the proxy, which this app's own key opens.
export async function fetchAvatar(token, address) {
  const response = await fetch(`/api/proxy?url=${encodeURIComponent(address)}`, { headers: { Authorization: `Bearer ${token}` } })
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null
}
