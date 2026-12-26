# Contributing: the Möbius adapter

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
Use it for the Möbius platform (`/data/platform`, including the shell) and for
installed apps shown in Contribute Projects. It supplies the facts and values
the review-checkout recipe in [prepare.md](prepare.md) asks for.

## The five facts

- **Working source:** the live platform checkout `/data/platform`, or the
  installed app's source directory `/data/apps/<slug>`.
- **Shared source:** the platform's configured canonical branch, or the app's
  release marker (the `upstream` branch inside `/data/apps/<slug>`).
- **Publication:** **Send PR** ([publish.md](publish.md)) to `mobius-os/mobius`
  or the app's canonical repository.
- **Local update path:** platform work returns through the reviewed Möbius
  update flow, tracked apps through App Store's reviewed **Update all**.
  Overlaps go to the existing resolver, never a reset, and platform activation
  keeps its separately confirmed restart gate. **Align this Möbius with
  upstream** is this adapter's name for **align my projects with upstream**
  ([cycle.md](cycle.md)).
- **Private material:** private or local-only apps and genuine local overlays
  are preserved.

Contributable source is exactly: app source (`/data/apps/<slug>/` — the code,
not the data), the platform (`/data/platform/`), and the shell. Numeric
`/data/apps/<id>/` directories are runtime data and never contributable. To see
everything local in an installed app, `git -C /data/apps/<slug> diff
upstream...HEAD` (a scratch clone has no `upstream` branch: diff against the
fetched `origin/<default branch>`).

## Review checkout values

**An app with a real origin** (`git -C /data/apps/<slug> remote get-url origin`
succeeds): the base is the merge base with the release marker, and the change
is everything on `main` since then. Use branch `fix/<slug>-<short>`; the live
app stays on `main`, so watcher edits and store updates never land on the
review.

```bash
SOURCE=/data/apps/<slug>
BASE_SHA="$(git -C "$SOURCE" merge-base main upstream)"
LOCAL_DIFF=/tmp/<record-id>.local.diff
git -C "$SOURCE" -c core.quotePath=false diff --no-ext-diff --no-color \
  --binary --full-index --src-prefix=a/ --dst-prefix=b/ \
  "$BASE_SHA..main" > "$LOCAL_DIFF"
```

**An app with no origin** (installed from a manifest): the repository comes
from `manifest_url` (`.../<org>/<repo>/<ref>/mobius.json` →
`github.com/<org>/<repo>`). Clone it into `/data/contrib/<record-id>/worktree`
with `--separate-git-dir=/data/contrib/<record-id>/git` (named `git`, never
`.git`), `checkout -b fix/…`, copy the changed source over (re-read against
the source roots), and commit with the co-author trailer. Pass the app's live
source path as `source_repo_path` when staging, since the clone is not a
linked worktree.

**Platform or shell**, only when `/data/platform` has a real origin: fetch the
canonical branch and use `SOURCE=/data/platform`, the fetched tip as
`BASE_SHA`, and the reviewed source diff as `LOCAL_DIFF`. Stage with
`repo: "mobius-os/mobius"` and `source_repo_path: "/data/platform"`;
`/data/platform` stays on its live branch. Without an origin, platform
contributions are unavailable — say so; app contributions still work.

## Checks

Run platform checks with `scripts/wt-pytest.sh` and `scripts/wt-npm.sh` from
the staged checkout. The Python wrapper uses the shared test runtime; the npm
wrapper borrows the primary checkout's dependency tree only when
`package-lock.json` matches exactly and the checkout is a registered worktree
of the live source (a standalone scratch clone exits 2, "no registered worktree
has a verified matching install"). Do not run a direct `npm ci` or create a
checkout-local `.venv` when either wrapper can supply the exact environment.

For `mobius-os/mobius` PRs, upstream CI (`.github/workflows/test.yml`) runs
the required `privacy`, `backend` (pytest), `frontend-unit` (`npm test` plus
the packager and browser-harness unit tests) and `upgrade-path` jobs. No PR or
merge group runs the Playwright suite: `browser-tests.yml` runs it once a day on
`main`. When a change edits a browser test or could break one, suggest starting
that workflow on the PR's branch before merging. It runs only for branches in
`mobius-os/mobius`, not in a fork.

Do not run Playwright locally by default: this container has no Docker, so
diagnose browser failures from the hosted CI report. On a Docker-capable host,
commit the exact revision, then run the narrowest spec or grep with the
disposable runner, which builds an isolated backend, database, credentials and
browser from that commit and refuses uncommitted tracked edits:

```bash
scripts/playwright-local.sh --allow-local-e2e <spec or --grep arguments>
```

Never point Playwright, `auth.setup.mjs` or a preview proxy at the live
backend; localhost alone does not prove isolation.

## Labels

`plan.labels` is exactly one of `bug`, `enhancement`, `documentation` or
`maintenance`, plus at most one of `area: ui`, `area: backend`, `area: apps` or
`area: infrastructure`, chosen by where the changed behavior lives: `area: ui`
for the shell and frontend, `area: backend` for server behavior, `area: apps`
for a mini-app's source, `area: infrastructure` for CI, the image, build and
test tooling. A visual defect is `bug` + `area: ui`; a new interface is
`enhancement` + `area: ui`. A PR changing only tests or CI is `maintenance` +
`area: infrastructure`, whatever code the tests cover. A dependency update is
`maintenance` with its lockfile's area. A revert is `bug` when it backs out a regression, otherwise
`maintenance`, with the area of the code it removes. When a change spans
layers, pick the one a reviewer must understand; if none leads, omit the area.

## Screenshots

An `area: ui` PR or an app PR that changes what people see carries the
before/after screenshots described in [prepare.md](prepare.md), at a desktop
width and at 390 px wide. A change with no visible effect needs neither
screenshots nor a reason for their absence. The `screenshot` tool captures only
at the owner's viewport, so use the capture helper, which takes the viewport
from the environment:

```bash
VIEWPORT_WIDTH=1280 VIEWPORT_HEIGHT=800 \
  bash "$SCRIPTS_DIR/agent-screenshot.sh" <route> "$TMPDIR/after-desktop.png"
VIEWPORT_WIDTH=390 VIEWPORT_HEIGHT=844 \
  bash "$SCRIPTS_DIR/agent-screenshot.sh" <route> "$TMPDIR/after-phone.png"
```

Crop a copy to the change if needed and attach that screenshot when you stage
([ledger.md](ledger.md) "Screenshots").

## A new app: check the Store first

Before building a new app, check whether the App Store already has it;
installing beats rebuilding. Publishing a local app into its own
`mobius-os/app-<id>` repository is maintainer work
([maintainer.md](maintainer.md)).

```bash
mapi "/api/community/apps?limit=20&q=habit" | python3 -c "import json, sys
for app in json.load(sys.stdin)['items']: print(app['manifest']['name'], '|', app['repository'], '|', app['manifest']['description'])"
```

The search covers official and community apps. Try one or two plain words at a
time; an empty result is normal.
