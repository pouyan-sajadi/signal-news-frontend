import type { ReactNode } from 'react'
import { ArrowUpRight, ChevronDown, Radio } from 'lucide-react'
import type { DashboardSnapshot, NewsBriefStory } from '@/api/dashboard'
import { GitHubTrending } from '@/components/dashboard/GitHubTrending'
import { MarketDeepDiveCard } from '@/components/dashboard/MarketDeepDiveCard'
import { MarketMap } from '@/components/dashboard/MarketMap'
import { MarketPredictions } from '@/components/dashboard/MarketPredictions'
import { ProductHuntInsights, ProductHuntTopLaunches } from '@/components/dashboard/ProductHuntInsights'

function DashboardPanel({ title, hint, className = '', children }: { title: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`scan-module ${className}`}>
      <header className="module-head">
        <h3>{title}</h3>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </section>
  )
}

function StorySources({ sources }: { sources: NewsBriefStory['sources'] }) {
  if (!sources.length) return null
  return (
    <div className="source-row">
      {sources.map(source => (
        <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" aria-label={source.title}>
          {source.source || new URL(source.url).hostname}<ArrowUpRight size={13} aria-hidden="true" />
        </a>
      ))}
    </div>
  )
}

function LeadHeadline({ story }: { story: NewsBriefStory }) {
  return (
    <article className="market-card">
      <header>
        <p className="flex items-center gap-2 font-semibold">
          <Radio className="h-4 w-4" aria-hidden="true" /> Lead headline
        </p>
        <h2 id="market-title">{story.title}</h2>
        <p>{story.summary}</p>
      </header>
      <StorySources sources={story.sources} />
    </article>
  )
}

function StoryList({ stories }: { stories: NewsBriefStory[] }) {
  if (!stories.length) return <p className="module-empty">No headlines in this update.</p>

  return (
    <ul className="news-list">
      {stories.map(story => (
        <li key={story.title} className="news-item">
          <details>
            <summary>{story.title}<ChevronDown size={17} aria-hidden="true" /></summary>
            <p className="news-summary">{story.summary}</p>
            <StorySources sources={story.sources} />
          </details>
        </li>
      ))}
    </ul>
  )
}

function DashboardDate({ createdAt }: { createdAt: string | null }) {
  if (!createdAt) return null
  const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(createdAt))
  return <time className="scan-updated" dateTime={createdAt}>{import.meta.env.DEV ? 'Preview · ' : ''}{date}</time>
}

export function Dashboard({ snapshot, loadFailed }: { snapshot: DashboardSnapshot | null; loadFailed: boolean }) {
  const isLoading = !snapshot && !loadFailed
  const leadHeadline = snapshot?.hotTopics[0]

  return (
    <div className="signal-page">
      <section className="market-section" id="market-story" tabIndex={-1} aria-labelledby="market-title" aria-busy={isLoading}>
        {snapshot?.marketDeepDive ? <MarketDeepDiveCard brief={snapshot.marketDeepDive} /> : leadHeadline ? (
          <LeadHeadline story={leadHeadline} />
        ) : (
          <div className="market-missing">
            <h2 id="market-title">Today’s story</h2>
            <p role="status">{isLoading ? 'Loading today’s story…' : 'No market deep dive in this update.'}</p>
          </div>
        )}
      </section>

      <section id="dashboard-section" className="daily-scan" tabIndex={-1} aria-labelledby="scan-title" aria-busy={isLoading}>
        <div className="section-heading">
          <div>
            <h2 id="scan-title">Daily dashboard</h2>
            <p className="section-subheading">See what’s moving in code, new products, tech news and markets.</p>
          </div>
          <DashboardDate createdAt={snapshot?.createdAt ?? null} />
        </div>
        {isLoading && <p className="module-empty" role="status">Loading the dashboard…</p>}
        {loadFailed && <p className="load-note" role="status">The dashboard couldn’t load. Reload to try again.</p>}
        {loadFailed && !snapshot && <MarketMap data={null} />}
        {snapshot && (
          <div className="scan-grid">
            <MarketMap data={snapshot.marketMap} />
            <DashboardPanel title="Headlines" className="headlines-panel">
              <StoryList stories={snapshot.hotTopics} />
            </DashboardPanel>
            <DashboardPanel title="Prediction markets" className="scan-wide" hint={snapshot.predictionSource === 'PredictionScan' ? 'Polymarket via PredictionScan' : snapshot.predictionSource ?? undefined}>
              <MarketPredictions predictions={snapshot.predictions} source={snapshot.predictionSource} />
            </DashboardPanel>
            <DashboardPanel title="GitHub Trending" hint="Activity by language" className="github-panel">
              <GitHubTrending languages={snapshot.languages} />
            </DashboardPanel>
            <DashboardPanel title="Product Hunt" hint={snapshot.productHuntLeaderboard ? undefined : 'Launches by category'}>
              {snapshot.productHuntLeaderboard && <ProductHuntTopLaunches leaderboard={snapshot.productHuntLeaderboard} />}
              <ProductHuntInsights categories={snapshot.launchCategories} />
            </DashboardPanel>
          </div>
        )}
      </section>
    </div>
  )
}
