import { DeskRow, DotLine } from './DeskRow.jsx'
import { PullStateIcon } from './GithubParts.jsx'
import { PullFacts, RowButton, repositoryLabel } from './DeskPullRow.jsx'
import { StepSection } from './Envelope.jsx'
import { askAgainIntent } from '../next-step.js'
import { NAMES, waitingWords } from '../names.js'

// The quiet block that ends the Inbox: your own PRs that have waited on their reviewers for days (desk.js waitingOnOthers), each with
// the one ask the PR machine offers for it. A reminder, not a task: it adds to no badge or sentence. `rows` are { project, pr, decision, days }.
export function WaitingOnOthers({ rows, capabilities, onOpenPull }) {
  if (!rows.length) return null
  return <StepSection label={NAMES.waitingOnOthers} count={rows.length} isQuiet>{rows.map(({ project, pr, decision, days }) => {
    const ask = askAgainIntent(decision, { capabilities })
    return <DeskRow project={project} key={`${project.key}#${pr.number}`}
      icon={<PullStateIcon pr={pr} size={14} />}
      over={<DotLine parts={[repositoryLabel(project), `#${pr.number}`, waitingWords(days, decision.waitingOn)]} />}
      title={pr.title}
      facts={<PullFacts pr={pr} />}
      action={ask ? <RowButton step={{ label: NAMES.askAgain, run: () => onOpenPull(project, pr, 'conversation', ask) }} of={pr.title} /> : null}
      onOpen={() => onOpenPull(project, pr)} />
  })}</StepSection>
}
