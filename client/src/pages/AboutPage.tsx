import { Link } from 'react-router-dom'
import './AboutPage.css'

export function AboutPage() {
  return (
    <article className="about-page" aria-labelledby="about-title">
      <header className="about-intro">
        <h1 id="about-title">About HeySignal</h1>
        <p>
          Cut through the noise in tech news and markets. HeySignal helps you find the real signals,
          understand what’s changing, and see what’s worth watching next.
        </p>
      </header>

      <section className="about-section about-explore" aria-labelledby="about-explore">
        <h2 id="about-explore">Explore HeySignal</h2>
        <ul className="about-features">
          <li className="about-feature">
            <h3><Link to="/#market-story">Today’s story</Link></h3>
            <p>
              Get the context behind one big tech story. See who’s affected and what might happen next,
              with links to the reporting behind the analysis.
            </p>
          </li>
          <li className="about-feature">
            <h3><Link to="/#dashboard-section">Daily dashboard</Link></h3>
            <p>
              See where attention is building. Scan GitHub Trending, Product Hunt launches, tech headlines,
              and Polymarket odds to spot patterns worth a closer look.
            </p>
          </li>
          <li className="about-feature">
            <h3><Link to="/#top-search-section" state={{ focusReportTopic: true }}>Create a report</Link></h3>
            <p>
              Get a fuller, more balanced view of a topic you choose. HeySignal looks across publications
              for different voices and brings them into one cited report so you can see where coverage agrees,
              where it differs, and what’s still unclear.
            </p>
          </li>
        </ul>
      </section>

      <footer className="about-section">
        <p>
          HeySignal is built by <a href="https://www.linkedin.com/in/pouyan-sajadi/">Pouyan Sajadi</a>.
          Feedback and contributions are welcome on GitHub.
        </p>
        <ul className="about-code" aria-label="GitHub repositories">
          <li><a href="https://github.com/pouyan-sajadi/signal-news-frontend">Website</a></li>
          <li><a href="https://github.com/pouyan-sajadi/signal-news-backend">Report backend</a></li>
          <li><a href="https://github.com/pouyan-sajadi/tech_pulse_fetcher">Tech Pulse publisher</a></li>
        </ul>
      </footer>
    </article>
  )
}
