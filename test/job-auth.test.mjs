import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const job = readFileSync(new URL('../job.sh', import.meta.url), 'utf8')
const preparedReconcile = readFileSync(
  new URL('../prepared_reconcile.py', import.meta.url),
  'utf8',
)

test('the scheduled job uses only its supervised app credential', () => {
  assert.match(job, /APP_TOKEN="\$\{APP_TOKEN:-\}"/)
  assert.match(job, /TOKEN = os\.environ\["APP_TOKEN"\]/)
  assert.match(job, /\/connect-app/)
  assert.match(preparedReconcile, /os\.environ\.get\("APP_TOKEN", ""\)/)
  assert.doesNotMatch(job, /service-token\.txt|SERVICE_TOKEN/)
  assert.doesNotMatch(preparedReconcile, /SERVICE_TOKEN/)
})

test('the job and the helpers it imports read GitHub only through Möbius read routes, never gh', () => {
  const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
  for (const name of ['job.sh', 'lifecycle_backfill.py', 'prepared_reconcile.py', 'review_again_alerts.py', 'news_alerts.py', 'scheduled_alerts.py', 'github_read.py']) {
    const source = read(name)
    assert.doesNotMatch(source, /\[\s*["']gh["']/, `${name} starts no gh`)
    assert.doesNotMatch(source, /GH_CONFIG_DIR|cli-auth|export HOME=/, `${name} pins no gh login or HOME`)
  }
  const reader = read('github_read.py')
  assert.match(reader, /"\/api\/github\/api\/"/)
  assert.match(reader, /"\/api\/github\/graphql"/)
  assert.match(reader, /"Bearer " \+ self\.token/)
  assert.match(job, /GITHUB = github_read\.start\(API, TOKEN\)/)
})
