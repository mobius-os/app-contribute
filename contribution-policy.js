function repositorySlug(record) {
  const value = record?.plan?.repo || record?.repo || ''
  return typeof value === 'string' ? value.trim() : ''
}

export function isMobiusRepository(record) {
  const [owner, name, ...extra] = repositorySlug(record).split('/')
  return extra.length === 0 && !!name && owner?.toLowerCase() === 'mobius-os'
}

export function contributionPath(record, preference, githubState) {
  if (record?.submission_mode === 'mobius-bot') return 'mobius'
  if (!isMobiusRepository(record)) return 'github'
  return 'github'
}

// Möbius asks the owner to confirm what goes out as them, and nothing asks for a send from Möbius's own account. Only the first may be
// sent by one press; the other keeps the app's own window.
export const sendIsConfirmedByMobius = record => contributionPath(record) === 'github'

export function contributionPathDecision(record, preference, githubState) {
  const method = contributionPath(record, preference, githubState)
  if (method === 'github' && githubState !== 'connected') {
    return {
      method,
      error: 'Connect GitHub in Möbius Settings → Accounts to contribute as your account.',
    }
  }
  return { method, error: '' }
}
