import type { DashboardSnapshot } from '@/api/dashboard'

function articleKey(href: string) {
  const url = new URL(href)
  for (const parameter of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$)/i.test(parameter)) url.searchParams.delete(parameter)
  }
  url.searchParams.sort()
  return `${url.host.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`
}

export function selectReportTopics({ marketDeepDive, reportTopicThemes }: Pick<DashboardSnapshot, 'marketDeepDive' | 'reportTopicThemes'>) {
  const candidates = reportTopicThemes.map(({ title, sources }) => ({
    title,
    articles: [...new Set(sources.map(source => articleKey(source.url)))],
  })).filter(candidate => candidate.articles.length >= 2)
  if (marketDeepDive) {
    candidates.unshift({
      title: marketDeepDive.headline,
      articles: marketDeepDive.sources.filter(source => source.kind === 'original').map(source => articleKey(source.url)),
    })
  }

  const topics: string[] = []
  const usedTitles = new Set<string>()
  const usedArticles = new Set<string>()
  for (const { title, articles } of candidates) {
    const topic = title.replace(/\s+/g, ' ').trim()
    const titleKey = topic.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ')
    if (!titleKey || usedTitles.has(titleKey) || articles.some(key => usedArticles.has(key))) continue

    topics.push(topic)
    usedTitles.add(titleKey)
    for (const article of articles) usedArticles.add(article)
    if (topics.length === 3) break
  }
  return topics
}
