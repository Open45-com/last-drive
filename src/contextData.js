export async function contextFor(invoke, job) {
  try {
    const data = await invoke('linked-defects', { issueId: job.issueId })
    if (data?.verifiedTitles?.length) {
      const items = (job.fallback || []).map((item) => ({
        ...item,
        verified: data.verifiedTitles.some(
          (v) => v.key === item.key && v.title === item.summary,
        ),
      }))
      if (items.some((item) => item.verified))
        return {
          source: 'jira',
          items,
          message: 'Jira REST links · Teamwork Graph title checks',
        }
    }
    if (
      data?.source === 'graph' &&
      Array.isArray(data.items) &&
      data.items.length
    )
      return {
        ...data,
        message:
          'Teamwork Graph links · Jira details' +
          (data.more ? ' · up to 5' : '') +
          (data.partial ? ' · partial results' : ''),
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

// Per-import only. Share in-flight work across the strip, risk list and editor.
export function linkedLookup(invoke) {
  const lookups = new Map()
  return (job) => {
    if (!lookups.has(job.issueId))
      lookups.set(job.issueId, contextFor(invoke, job))
    return lookups.get(job.issueId)
  }
}
