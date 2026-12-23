# Contributing: the GitHub repository adapter

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
Use it for any GitHub repository that is not a Möbius target: the owner's own
project or third-party open source. Contribute Projects does not list these
repositories, but their records appear in Contribute.

## The five facts

- **Working source:** the owner's durable clone at `/data/worktrees/<name>`, a
  primary checkout directly under `/data/worktrees`, not a linked worktree.
  Send requires it as `plan.source_repo_path`; if the owner has none yet, clone
  the repository there (a read-only fetch). Each review is a linked, locked
  worktree of it at `/data/contrib/<record-id>/worktree`.
- **Shared source:** the fetched default branch. Discover it; never assume
  `main`:

  ```bash
  DEFAULT="$(gh repo view <owner>/<repo> --json defaultBranchRef --jq .defaultBranchRef.name)"
  git -C /data/worktrees/<name> fetch origin "$DEFAULT"
  BASE_SHA="$(git -C /data/worktrees/<name> rev-parse "origin/$DEFAULT")"
  ```

- **Publication:** **Send PR** ([publish.md](publish.md)), to the target itself
  when the owner can push there, otherwise to the owner's fork; the PR targets
  the default branch either way.
- **Local update path:** fetch only. `git fetch` the working source and report
  what landed; never pull, rebase, reset or switch the owner's checkout.
- **Private material:** nothing beyond the core allowlist. Untracked files,
  local configuration and anything outside the reviewed diff stay local.

## Build the review

The owner's change must be committed in the working source (`source_sha`; Send
verifies it contains the reviewed change). Produce `LOCAL_DIFF` from exactly
the attributable commits, then follow the recipe in [prepare.md](prepare.md)
with a generic `fix/<topic>` branch or the project's own convention:

```bash
SOURCE=/data/worktrees/<name>
FORK_POINT="$(git -C "$SOURCE" merge-base HEAD "origin/$DEFAULT")"
LOCAL_DIFF=/tmp/<record-id>.local.diff
git -C "$SOURCE" -c core.quotePath=false diff --no-ext-diff --no-color \
  --binary --full-index "$FORK_POINT..HEAD" > "$LOCAL_DIFF"
```

## Respect the target's rules

Before preparing, read the target's `CONTRIBUTING.md` (root, `.github/` or
`docs/`), PR template, code of conduct and any policy on AI-assisted
contributions. The project's rules win over Contribute defaults:

- **Issue first:** if it asks for an issue or discussion before a PR, prepare
  that instead.
- **Form:** follow its commit-message, branch-name and PR-template
  conventions; `body_draft` fills the template.
- **Sign-off (DCO):** if required, commit with `git commit -s` under the
  owner's identity, and name the sign-off in the approval summary: it is the
  owner's certification.
- **AI disclosure:** if asked, keep the co-author trailer and add what the
  policy asks to `body_draft`. If it forbids the trailer, set
  `coauthor_trailer: false` ([prepare.md](prepare.md)). If it forbids
  AI-assisted contributions, do not prepare one; tell the owner.
- **Labels:** propose only labels the repository has, and only when it expects
  contributors to label; otherwise omit them.
- **Checks:** run the project's documented test commands in the review
  checkout, keeping any install temporary; its required checks are the final
  gate.
