// The standard names: one name for one meaning, everywhere in Contribute.
// Every button, menu row, hint, pill and test reads its words from here, so a
// name cannot drift between screens. The rule behind them: a pill says what is
// true, a hint is one sentence, a button says what you do.
// Changing a name? Change it here only; the tests read this file too.

export const NAMES = Object.freeze({
  // Things
  pr: 'PR',
  preparedPr: 'Prepared PR',
  // The tab that lists prepared PRs, and the way back to it from one that is open.
  preparedPrs: 'Prepared PRs',
  localChanges: 'Local changes',
  // One name for the agent's work: an agent run. Not a job, workflow, cycle or progress. Activity is the view that lists runs beside everything else that happened.
  agentRun: 'Agent run',
  // A draft on GitHub that waits for you to open it for review, and a prepared PR that is not on GitHub yet.
  readyToOpen: 'Ready to open',
  readyToSend: 'Ready to send',
  // A reviewed prepared PR whose source check has not answered yet, or could not.
  waitingToSend: 'Waiting to send',
  // What a prepared PR waits for before it can be sent, and one whose last send did not go through.
  needsPrivateReview: 'Needs a private review',
  needsFixes: 'Needs fixes',
  notSent: 'Not sent',

  // Views in the side menu
  inbox: 'Inbox',
  pullRequests: 'Pull requests',
  activity: 'Activity',
  agentRuns: 'Agent runs',

  // Actions on a PR
  openForReview: 'Open for review',
  backToDraft: 'Back to draft',
  review: 'Review',
  reviewAgain: 'Review again',
  // A stopped fix job (Fix these findings, Finish it for me, Respond to feedback, Take over) starts
  // over under these words, the same words as the Agent did not finish hint.
  runAgain: 'Run it again',
  // Three agent jobs on your own PR, kept apart on purpose (owner's choice, 2026-11-05). Finish it for me is
  // offered only on a Möbius that cannot follow a PR after it was sent; elsewhere Follow this PR takes its place.
  fixFindings: 'Fix these findings',
  finishIt: 'Finish it for me',
  respond: 'Respond to feedback',
  takeOver: 'Take over',
  // Several PRs ticked at once: one new chat works on them until each is merged.
  reviewFixMerge: 'Review, fix and merge',
  // Following: an agent answers review activity on a PR you sent, until you pause it or the PR is merged or closed.
  // Follow this PR is the menu row that starts it, Follow the button that does; Following and Paused say what is true.
  followPr: 'Follow this PR',
  follow: 'Follow',
  following: 'Following',
  followPaused: 'Following paused',
  // The button that changes how a followed PR pushes its fixes.
  changeFollowing: 'Change',
  pause: 'Pause',
  resume: 'Resume',
  approve: 'Approve',
  requestChanges: 'Request changes',
  // Setting a review aside asks why first, so it ends in an ellipsis (the PR machine's own word for it).
  ignore: 'Set aside…',
  merge: 'Merge',
  // Where Möbius confirms Merge on its own sheet, the way it lands is chosen here first, only when the repository allows more than one.
  mergeOptions: 'Merge options…',
  // The word beside the chevron of that second choice on a phone; a screen reader still hears Merge options….
  options: 'Options',
  closePr: 'Close pull request',
  assign: 'Assign',
  // What a list row or the PR page says of a PR in plain words, where the PR machine's own label is a sentence about the owner. It is one
  // word for a PR of someone else's the owner has not reviewed, asked or not (owner's choice, 2026-12-25).
  doItYourself: 'Do it yourself',
  askAnAgent: 'Ask an agent',
  agentWaiting: 'Agent waiting',
  waitingForYourReview: 'Waiting for your review',
  noReviewer: 'No reviewer',
  askingMobius: 'Asking Möbius…',
  checking: 'Checking…',
  asking: 'Asking…',
  // The standing permission in Settings for the PRs the owner sends from now on: the name says what the agent answers.
  // The notifications Contribute sends about reviews, each a switch in Settings (storage.js NEWS_KINDS).
  notifications: 'Notify me when',
  news: Object.freeze({
    review_requested: 'Someone asks for my review',
    approved: 'My PR is approved',
    changes_requested: 'Someone asks for changes on my PR',
    ready_to_merge: 'My PR is ready to merge',
  }),
  // A PR of the owner's that nobody was asked to review: a section of the Inbox, and the button that asks.
  noReviewerYet: 'Nobody asked to review',
  followSentPrs: 'Agent answers reviews and checks on my PRs',
  requestReview: 'Request review',
  // From the PR page's status box to the comment it speaks of.
  readReview: 'Read review',
  // An agent's review that named an obstacle and decided nothing, wherever its pull request is listed: "Not finished" alone would read as
  // the pull request itself.
  reviewNotFinished: 'Review not finished',
  requestAnotherReview: 'Request another review',
  askRereview: 'Ask for re-review',
  // Posts a note naming the reviewers who commented but have not approved (the PR machine's ask_approval).
  askApproval: 'Ask for approval',
  postAnyway: 'Post it anyway',
  // The quiet button on a PR that has waited on its reviewers for days. It opens the Ask or Request review sheet the PR machine offers for that PR.
  askAgain: 'Ask again',
  // The quiet block under the Inbox: your own PRs that have waited on others for days. It is a reminder and counts in no badge.
  waitingOnOthers: 'Waiting on others',

  // What reaches GitHub
  sendToGitHub: 'Send to GitHub',
  // The same step on a list row, where there is room for one word, and the heading of work that is not ready to go out.
  send: 'Send',
  beingPrepared: 'Being prepared',
  postToGitHub: 'Post to GitHub',
  push: 'Push',

  // Other buttons
  // Sync reads everything again; Check again reads one thing (one PR, one connection, one verdict).
  sync: 'Sync with GitHub',
  syncShort: 'Sync',
  checkAgain: 'Check again',
  // One word for taking a proposal or draft away, whatever it was (a verdict, a pushed fix, a prepared PR).
  discard: 'Discard',
  openChat: 'Open chat',
  // The words beside the icons of the PR page's secondary buttons on a touch screen, where there is no hover to show a tooltip.
  // A button of one chat says Chat; one that holds several says Chats and how many.
  github: 'GitHub',
  chat: 'Chat',
  chats: 'Chats',
  answerInChat: 'Answer in chat',
  // A saved Respond to feedback answer on the Review tab: Post publishes it as you; Reply in chat opens its conversation to talk it
  // over first (answerInChat is for a question the agent asked); Send again re-sends an approved Post to the chat; Try again carries
  // on a post that stopped; Respond again starts a second pass that replaces the answer.
  postAnswer: 'Post',
  replyInChat: 'Reply in chat',
  sendAgain: 'Send again',
  tryAgain: 'Try again',
  respondAgain: 'Respond again',
  copyHash: 'Copy hash',
  cancel: 'Cancel',
  clearSearch: 'Clear search',
  search: 'Search',
  showFullMessage: 'Show the full message',
  seeChanges: 'See changes',
  viewOnGitHub: 'View on GitHub',
  settings: 'Settings',

  // The app's list of followed repositories. Say repository, not project or app: "Projects" is the Möbius shell's own word for something else.
  repositories: 'Repositories',
  workedWith: 'Worked with',
  otherRepositories: 'Other repositories',
  allRepositories: 'All repositories',
  // The side list: the fold under the repositories worked in, the search above them and the way to the full page.
  showFewerRepositories: 'Show fewer',
  searchRepositories: 'Search repositories',
  openDirectory: 'Open full directory',
  addRepository: 'Add repository',
  // The title of the window that button opens.
  addRepositoryTitle: 'Add a repository',
  // The same button on the list's heading, where there is room for one word.
  addRepositoryShort: 'Add',
  lookUpOnGitHub: 'Look it up on GitHub',
  // The switch on a repository's title that keeps its pull requests read in the background, so they are there when it is opened.
  // Named after Sync, because it is Sync done for the owner; its tooltip says what it does.
  autoSync: 'Auto-sync',
  autoSyncHint: 'Keeps this repository’s pull requests up to date in the background.',
})

// How long a PR has waited on others, as the block under the Inbox says it: "Waiting 3 days on Sam" ("reviewers" when no one is named).
export const showMoreRepositories = count => `Show ${count} more`
export const waitingWords = (days, who) => `Waiting ${days} days on ${who}`

const REVIEW_JOBS = new Set(['review', 'review_merge'])
// The words for starting a stopped agent job over: a review is reviewed again.
export const rerunName = kind => (REVIEW_JOBS.has(kind) ? NAMES.reviewAgain : NAMES.runAgain)

// The Checks tab. A state's name is the word of its group, its filter and the summary line ("1 running"); a row says GitHub's
// own result for that one check, so a state is never colour alone. A result GitHub has not settled, or one not listed here, reads Pending.
export const CHECK_STATE_WORDS = Object.freeze({ all: 'All', failing: 'Failing', running: 'Running', passed: 'Passed', skipped: 'Skipped' })
export const CHECK_RESULT_WORDS = Object.freeze({
  success: 'Passed', failure: 'Failed', error: 'Failed', startup_failure: 'Failed to start', timed_out: 'Timed out', cancelled: 'Cancelled',
  action_required: 'Needs action', stale: 'Stale', skipped: 'Skipped', neutral: 'Neutral', in_progress: 'Running', queued: 'Queued', waiting: 'Waiting',
  pending: 'Pending',
})

// A step's name on a list row, where a phone has room for one or two short words. The full name stays the button's label for a screen reader
// and its tooltip.
const ROW_WORDS = {
  [NAMES.respond]: 'Respond', 'See the review': 'See review', [NAMES.fixFindings]: 'Fix', [NAMES.finishIt]: 'Finish',
  [NAMES.requestReview]: 'Ask', [NAMES.askRereview]: 'Ask again', [NAMES.askApproval]: 'Ask', 'Re-run on GitHub': 'Re-run', 'See failing checks': 'See checks', 'Answer the agent': 'Answer',
  [NAMES.sendToGitHub]: NAMES.send,
}
export const rowWord = title => ROW_WORDS[title] || (/^Ask .+ to approve$/.test(title) ? 'Ask' : title)
