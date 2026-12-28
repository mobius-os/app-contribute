import { useLayoutEffect, useRef } from 'react'

// Light dismiss (a press outside the card) is the browser's own where `closedby` exists; Safari has none, so the same press is caught here.
const nativeLightDismiss = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype
const outsideCard = (event, card) => {
  const box = card.getBoundingClientRect()
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
}

// A window opens in the middle and then stays where it is: when its content grows (the Agent list, points that arrive) it grows downward, so
// what the owner is looking at never moves, and only gives way upward when it would leave the screen. A phone's window sits on the bottom
// edge instead (workspace-theme.js), so its buttons are what stays.
const EDGE = 40
const onPhone = () => window.matchMedia('(max-width:680px)').matches
function keepPlace(dialog) {
  if (typeof ResizeObserver !== 'function') return () => {}
  const middle = () => (window.innerHeight - dialog.offsetHeight) / 2
  let top = middle()
  const place = () => { dialog.style.marginTop = onPhone() ? '' : `${Math.max(EDGE, Math.min(top, window.innerHeight - dialog.offsetHeight - EDGE))}px` }
  const recentre = () => { top = middle(); place() }
  const grown = new ResizeObserver(place)
  grown.observe(dialog)
  window.addEventListener('resize', recentre)
  return () => { grown.disconnect(); window.removeEventListener('resize', recentre) }
}

// Asked to close twice with nothing pressed in between, a browser stops waiting for the page and closes the window itself. When React still
// shows it (it asks about unsaved text first), it is put back as it was, with the focus where it was; or it could never be opened again.
function keepOpen(dialog) {
  let focused = null
  const remember = event => { focused = event.target }
  const reopen = () => {
    const before = focused
    dialog.style.animation = 'none'
    dialog.showModal() // moves the focus to the first button
    before?.focus()
  }
  dialog.addEventListener('focusin', remember)
  dialog.addEventListener('close', reopen)
  return () => { dialog.removeEventListener('focusin', remember); dialog.removeEventListener('close', reopen) }
}

// The one window over the page (DESIGN.md, The Window Rule), on the browser's own modal <dialog>: the page behind is inert, Tab stays
// inside, Escape (and in Chrome the Android Back gesture) closes it, and focus returns to what opened it. React still owns whether it is
// open: a close request only calls `onClose`, and the window goes when it stops being rendered. `role` is "alertdialog" for a question
// that must be answered (Withdraw, Discard). `bare` holds the page with a line on the backdrop and no card.
export function ReviewDialog({ onClose, label = 'Agent workflow', role, bare = false, children }) {
  const card = useRef(null)
  const pressedOutside = useRef(false)
  // Opened in the layout phase, before the window's own effects run, so what they focus (Keep, in a question) is already on screen.
  // Removing an open dialog from the page gives focus back to nothing, so it is closed first: that is what returns focus to the opener.
  useLayoutEffect(() => {
    const dialog = card.current
    dialog.showModal()
    const release = keepPlace(dialog)
    const unkept = keepOpen(dialog)
    return () => { release(); unkept(); dialog.close() }
  }, [])
  const outsidePress = nativeLightDismiss ? {} : {
    onPointerDown: event => { pressedOutside.current = outsideCard(event, card.current) },
    onPointerUp: event => { if (pressedOutside.current && outsideCard(event, card.current)) onClose() },
  }
  return <dialog ref={card} className={'co-dialog' + (bare ? ' is-bare' : '')} role={role} aria-label={label} closedby="any" onCancel={event => { event.preventDefault(); onClose() }} {...outsidePress}>{children}</dialog>
}
