import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { PICTURE_DATA_URL, repoImageSource } from '../image-source.js'
import { safeDetailLink } from '../pull-details.js'
import { Icon } from './Icons.jsx'

// The page's picture reader (image-source.js createImageReader). Without one, a picture that is a
// repository file stays the labelled link it starts as.
export const RepoImageContext = createContext(null)

// The tile becomes the picture, inside a button that opens it larger. `url` is only ever a data:
// address the reader made, checked again here, so no outside address can reach an <img>.
function showPicture(tile, url) {
  if (!PICTURE_DATA_URL.test(url)) return
  const alt = tile.getAttribute('data-alt') || ''
  const photo = document.createElement('button')
  photo.type = 'button'
  photo.className = 'co-md-photo'
  photo.setAttribute('data-source', tile.getAttribute('href'))
  photo.setAttribute('aria-label', `Open larger: ${alt || 'picture'}`)
  const image = document.createElement('img')
  image.src = url
  image.alt = alt
  photo.append(image)
  tile.replaceWith(photo)
}

// What a tap on a `.co-md-photo` may open: the button showPicture made, holding a checked data: picture and a
// source a browser may open. The class alone proves nothing, as the text of a description can carry it too.
export function pictureOf(photo) {
  const image = photo.querySelector('img')
  const src = image?.getAttribute('src') || ''
  const source = safeDetailLink(photo.getAttribute('data-source'))
  if (photo.tagName !== 'BUTTON' || !PICTURE_DATA_URL.test(src) || !source) return null
  return { src, alt: image.getAttribute('alt') || '', source }
}

// What the viewer opens for a tap on `photo`: every picture of the same text that pictureOf accepts, starting at that one; null when it is none.
export function viewOf(photo, box) {
  const shown = [...box.querySelectorAll('.co-md-photo')].map(node => ({ node, picture: pictureOf(node) })).filter(({ picture }) => picture)
  const start = shown.findIndex(({ node }) => node === photo)
  return start < 0 ? null : { pictures: shown.map(({ picture }) => picture), start }
}

// Turns the tiles under `box` that are repository files into pictures, each only once it scrolls into view.
// The page's reader caps how many it reads; a tile it refuses or cannot read is the link it started as. While it is read the tile keeps a
// picture's room and says only what the picture is.
export function useRepoPictures(box, html) {
  const read = useContext(RepoImageContext)
  useEffect(() => {
    const tiles = read && box.current ? [...box.current.querySelectorAll('a.co-md-image')].filter(tile => repoImageSource(tile.getAttribute('href'))) : []
    if (!tiles.length) return undefined
    let live = true
    tiles.forEach(tile => tile.classList.add('is-loading'))
    const load = tile => read(repoImageSource(tile.getAttribute('href'))).then(url => {
      if (!live || !tile.isConnected) return
      if (url) showPicture(tile, url)
      else tile.classList.remove('is-loading')
    })
    const watch = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { watch.unobserve(entry.target); load(entry.target) } }))
      : null
    tiles.forEach(tile => (watch ? watch.observe(tile) : load(tile)))
    return () => { live = false; watch?.disconnect(); tiles.forEach(tile => tile.classList.remove('is-loading')) }
  }, [html, read])
}

// The pictures of a text at the size of the screen, one at a time: Previous and Next (and the arrow keys) go through them, and a tap shows a
// picture at its own size and back. A native modal dialog keeps focus inside, closes on Escape, and gives focus back to what opened it.
export function PictureViewer({ pictures, start = 0, onClose }) {
  const dialog = useRef(null)
  const [at, setAt] = useState(start)
  const [full, setFull] = useState(false)
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal() }, [])
  const picture = pictures[at]
  const go = step => { setAt((at + step + pictures.length) % pictures.length); setFull(false) }
  function onKey(event) {
    if (pictures.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    go(event.key === 'ArrowLeft' ? -1 : 1)
  }
  return <dialog ref={dialog} className="co-picture-viewer" aria-label={picture.alt || 'Picture'} onClose={onClose} onKeyDown={onKey}>
    <div className="co-picture-tools">
      <p>{pictures.length > 1 ? <b>{at + 1} of {pictures.length}</b> : null}{pictures.length > 1 && picture.alt ? ' · ' : ''}{picture.alt}</p>
      {pictures.length > 1 ? <>
        <button type="button" className="co-btn co-btn-quiet co-btn-icon co-picture-back" aria-label="Previous picture" onClick={() => go(-1)}><Icon name="right" size={16} /></button>
        <button type="button" className="co-btn co-btn-quiet co-btn-icon" aria-label="Next picture" onClick={() => go(1)}><Icon name="right" size={16} /></button>
      </> : null}
      <a className="co-btn co-btn-quiet co-btn-icon" href={picture.source} target="_blank" rel="noopener noreferrer" aria-label="Open on GitHub"><Icon name="github" size={16} /></a>
      <button type="button" className="co-btn co-btn-icon" aria-label="Close" onClick={() => dialog.current.close()}><Icon name="close" size={16} /></button>
    </div>
    <div className={'co-picture-stage' + (full ? ' is-full' : '')} onClick={event => { if (event.target === event.currentTarget) dialog.current.close() }}>
      <button type="button" aria-label={full ? 'Fit the picture to the screen' : 'Show the picture at its own size'} onClick={() => setFull(value => !value)}><img src={picture.src} alt={picture.alt} /></button>
    </div>
  </dialog>
}
