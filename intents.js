// Intents are destinations, never approval. A link that opens Contribute (an
// old chat link, a notification) navigates to an exact identity in the
// project workspace; nothing starts or is sent.
const REPOSITORY_PART = /^[A-Za-z0-9_.-]{1,100}$/
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/
export const validRecordId = id => typeof id === 'string' && RECORD_ID.test(id)

export function chatBlockTarget(intent) {
  // A review run opens in the full project workspace; opening never starts one.
  const run = /^review-run:([A-Za-z0-9_-]{8,64})$/.exec(String(intent || ''))
  if (run) return { kind: 'run', id: run[1] }
  // `pr:owner:repo:123` is the same destination in the spelling a notification
  // link may carry (its intents allow no "/" or "#"). `pr-review:` is that PR with the owner's agent review window open on it ("Have my agent
  // review", news_alerts.py): the owner still starts the review there.
  const text = String(intent || '')
  const pull = /^pull-request:([^/#\s]+)\/([^/#\s]+)#([1-9][0-9]{0,9})$/.exec(text)
    || /^pr(?:-review)?:([^:/#\s]+):([^:/#\s]+):([1-9][0-9]{0,9})$/.exec(text)
  if (!pull) return null
  const [, owner, name, number] = pull
  if (![owner, name].every(part => REPOSITORY_PART.test(part) && !/^\.+$/.test(part))) return null
  const value = Number(number)
  return Number.isSafeInteger(value) ? { kind: 'pull', repo: `${owner}/${name}`, number: value, ...(text.startsWith('pr-review:') ? { job: 'review' } : {}) } : null
}
