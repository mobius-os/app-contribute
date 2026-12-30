// The Commits tab's rows: what GitHub shows for each commit, plus the two things only Contribute
// knows: which commit the last review covered, and which commits an agent helped write.
// Pure, so every edge state is tested without a browser.

// Co-authors come from the commit itself. The agent's own account and display name both count. The agent has a mark of its own beside the
// names, so it is not one of them.
const AGENT = /^m[oö]bius[- ]agent$/i
const isAgent = author => AGENT.test(author?.user?.login || '') || AGENT.test(author?.name || '')
const authorsOf = commit => (commit?.authors?.nodes || []).filter(Boolean)
export const authorNames = commit => authorsOf(commit).filter(author => !isAgent(author)).map(author => author.user?.login || author.name).filter(Boolean)
// The GitHub account whose picture stands for the commit: its first author who is a person with one.
export const authorLogin = commit => authorsOf(commit).filter(author => !isAgent(author)).find(author => author.user?.login)?.user.login || ''
export const madeWithAgent = commit => authorsOf(commit).some(isAgent)

// GitHub cuts a long title at a fixed length, even inside a word or "(#2957)": the title ends in "…" and the message starts with "…" and the
// rest of it. The two halves are put back together exactly as they were cut.
function wholeTitle(headline, lines) {
  if (!headline.endsWith('…') || !lines[0].startsWith('…')) return { title: headline, lines }
  return { title: headline.slice(0, -1) + lines[0].slice(1).trimEnd(), lines: lines.slice(1) }
}

// A message is wrapped by hand for a terminal, so its prose flows to the width it has here. A line joins the one before it only inside one
// paragraph or list item, and only when its first word had no room left there; every other line break was meant and stays. A quote, a
// heading, a table row, a trailer ("Refs: x"), a closed issue and an address start their own line, and so does an indented line outside a
// list (a command). A message with a ``` block is left whole.
const FULL_LINE = 60
const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s/
const BLOCK_START = /\n(?=[ \t]*(?:\n|(?:[-*+•]|\d+[.)])\s))/
const OWN_LINE = /^(?:[>#|]|https?:\/\/|[A-Z][\w-]*: |(?:[Ff]ix|[Cc]los|[Rr]esolv)\w* \S*#\d)/
function flowedBlock(block) {
  const inList = LIST_ITEM.test(block)
  const isWrap = (before, line) => before.trim() && !OWN_LINE.test(line.trim()) && (inList || !/^\s/.test(line))
    && `${before.trimEnd()} ${line.trim().split(/\s/)[0]}`.length > FULL_LINE
  return block.split('\n').reduce((text, line, index, lines) => text + (isWrap(lines[index - 1], line) ? ` ${line.trim()}` : `\n${line}`))
}
const flowed = message => (message.includes('```') ? message : message.split(BLOCK_START).map(flowedBlock).join('\n'))

// The commit's title and message as the page words them. "Co-authored-by" lines are left out, with the rule GitHub draws above them in a
// squashed commit: the row already says who wrote it.
export function commitWords(commit) {
  const { title, lines } = wholeTitle(commit?.messageHeadline || '', (commit?.messageBody || '').split(/\r?\n/))
  const own = lines.filter(line => !/^co-authored-by:/i.test(line.trim()))
  const message = own.join('\n').trimEnd()
  return { title, message: flowed(own.length < lines.length ? message.replace(/(?:^|\n)-{3,}$/, '') : message).trim() }
}

// Put text on the clipboard. True only once the write succeeded: a missing clipboard (an old or
// insecure page) or a write the browser refuses (denied permission, unfocused page) is false, so
// the button never says "Copied" for something that was not copied.
export async function copyText(text, clipboard = globalThis.navigator?.clipboard) {
  if (typeof clipboard?.writeText !== 'function') return false
  try {
    await clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// "A", "A and B", "A, B and C": the way GitHub words it.
export const authorLine = names => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

// The checks' overall result in words, never only a tick. A commit GitHub has no result for
// (an old commit, a repository without checks) says nothing: absence is not a failure.
const CHECK_WORDS = { SUCCESS: ['checks pass', 'ok'], FAILURE: ['checks fail', 'bad'], ERROR: ['checks fail', 'bad'], PENDING: ['checks running', 'warn'], EXPECTED: ['checks running', 'warn'] }
export const checkWords = commit => {
  const [text, tone] = CHECK_WORDS[commit?.statusCheckRollup?.state] || []
  return text ? { text, tone } : null
}

// What the commit changed, for the row before it is opened. GitHub leaves the file count out for a commit it
// cannot count (an old or huge one): the row then says nothing rather than "0 files".
export function commitStats(commit) {
  const whole = value => Number.isInteger(value) && value >= 0
  if (!whole(commit?.changedFilesIfAvailable) || !whole(commit.additions) || !whole(commit.deletions)) return null
  return { files: commit.changedFilesIfAvailable, additions: commit.additions, deletions: commit.deletions }
}

const dayOf = value => (Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '')

// Rows grouped by the day they were committed, in the order GitHub lists them (oldest first).
export function commitGroups(commits) {
  const groups = []
  for (const commit of commits || []) {
    const day = dayOf(commit.committedDate)
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, commits: [] })
    groups[groups.length - 1].commits.push(commit)
  }
  return groups
}

// Where the last review stops: the index of the commit it covered, or -1 when it is not in this
// list (the branch was rewritten, or the page is not loaded). Commits after it are new since the review.
export function reviewMarker(commits, reviewedHead) {
  const at = reviewedHead ? (commits || []).findIndex(commit => commit.oid === reviewedHead) : -1
  return { at, newCount: at < 0 ? 0 : commits.length - at - 1 }
}
