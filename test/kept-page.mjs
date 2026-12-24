// The page of a PR as the app keeps it (pull-parts.js), with these parts read for this version of the PR.
import { createPullPage } from '../pull-parts.js'

export async function keptPage(pr, entries) {
  const page = createPullPage()
  await Promise.all(Object.entries(entries).map(([key, { data }]) => page.read(key, pr, async () => data)))
  return page
}
