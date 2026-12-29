# Contributing: legacy `mobius-bot` records

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
Read this only for a record whose `submission_mode` is `"mobius-bot"`. New
contributions use the connected owner's GitHub account; never add this marker.

A bot record carries `relay_contribution_id`, `relay_revision`,
`relay_status` and `relay_publication_repo` beside the ordinary fields
([ledger.md](ledger.md)). It keeps the Möbius service identity and may continue
without a connected GitHub account. It is sent only from Contribute, always
with the co-author trailer, and never carries screenshots. Where Möbius
confirms publications itself, it finishes a send that already began but starts
no new one, a refresh included: prepare that change as an ordinary pull request
from the owner's account instead.

- **Refreshing** a bot record that already has a PR keeps its record id,
  `relay_contribution_id`, `relay_revision`, `relay_publication_repo` and PR
  URL and number. It is the one exception to staging: replace the plan and diff
  by CAS and invalidate the old `quality_review`; the instance assigns the next
  revision once it has built the new snapshot, so a refresh updates the same PR
  and its comments.
- **Stuck in `submitting`:** reconciled by its saved relay id and exact
  revision; never search GitHub and invent a new record.
- **Withdraw PR** is the partner's explicit action: it closes the PR and
  removes only its bot-owned branch, never an upstream branch or a merge.
