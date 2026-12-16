export async function contextFor(invoke, job) {
  try {
    const data = await invoke('linked-defects', { issueId: job.issueId })
    if (
      data?.source === 'graph' &&
      Array.isArray(data.items) &&
      data.items.length
    )
      return {
        ...data,
        message:
          'Teamwork Graph · linked work' + (data.more ? ' · first 5' : ''),
      }
    if (data?.source === 'graph' && !job.fallback?.length)
      return {
        source: 'graph',
        items: [],
        message: 'Teamwork Graph · no visible linked work',
      }
    return fallback(
      job,
      data?.source === 'graph'
        ? 'No visible Graph links'
        : 'Teamwork Graph unavailable',
    )
  } catch {
    return fallback(job, 'Teamwork Graph unavailable')
  }
}
function fallback(job, reason) {
  return {
    source: 'jira',
    items: job.fallback || [],
    message: reason + ' · Jira REST links from import',
  }
}
